package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.persistence.JdbcMatchJournal;
import com.manaforge.web.ApiException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;

/**
 * A person's finished matches and their logs. Someone sees only the matches they sat in, and a log is the one their own
 * seat sees, so nothing here is more than the seat could see at the table.
 */
@Service
public class MatchHistoryService {

    /** The newest matches a history lists. */
    static final int LIMIT = 50;

    private static final String FINISHED = "finished";
    private static final String ERROR = "error";

    /** One seat of a match: its number, the name it played under, and whether a person or the Forge bot held it. */
    public record SeatName(int seat, String name, boolean human) {}

    /**
     * A match from the caller's seat. result is won, lost or draw once the match is over, in_progress while it runs, and
     * stopped when an engine error ended it.
     */
    public record MatchSummary(
            String matchId,
            String tableCode,
            Instant createdAt,
            String status,
            int yourSeat,
            String result,
            List<SeatName> seats) {}

    /** A match with the log from the caller's seat, oldest line first. */
    public record MatchReplay(MatchSummary match, List<LogLine> log) {}

    private final MatchSeatRepository matchSeats;
    private final JdbcMatchJournal journal;
    private final MatchEngine engine;

    public MatchHistoryService(MatchSeatRepository matchSeats, JdbcMatchJournal journal, MatchEngine engine) {
        this.matchSeats = matchSeats;
        this.journal = journal;
        this.engine = engine;
    }

    /** The caller's newest matches, from the seat they played. The matches are read in one query. */
    public List<MatchSummary> matches(AuthPrincipal principal) {
        List<MatchSeatRepository.PersonalSeat> seats = matchSeats.seatsOf(principal.id(), LIMIT);
        Map<String, MatchRecord> records = journal.findAll(seats.stream()
                .map(MatchSeatRepository.PersonalSeat::matchId)
                .toList());
        return seats.stream()
                .map(seat -> {
                    MatchRecord record = records.get(seat.matchId());
                    return record == null ? null : summary(record, seat.seat());
                })
                .filter(Objects::nonNull)
                .toList();
    }

    /** One of the caller's matches with its log. Only a finished match has a log. */
    public MatchReplay replay(AuthPrincipal principal, String matchId) {
        int seat = matchSeats.seatOf(matchId, principal.id())
                .orElseThrow(() -> ApiException.notFound("No match of yours has that id."));
        MatchRecord record = journal.find(matchId)
                .orElseThrow(() -> ApiException.notFound("No match of yours has that id."));
        if (!FINISHED.equals(record.status())) {
            throw ApiException.conflict("The log is kept once the match is over.");
        }
        return new MatchReplay(summary(record, seat), engine.transcript(matchId, seat));
    }

    /** The log as plain text: the match and its seats first, then one line per entry. */
    public static String text(MatchReplay replay) {
        MatchSummary match = replay.match();
        var out = new StringBuilder();
        out.append("ManaForge match ").append(match.matchId()).append('\n');
        out.append("Table: ").append(match.tableCode()).append('\n');
        out.append("Played: ").append(match.createdAt()).append('\n');
        out.append("You: seat ").append(match.yourSeat()).append('\n');
        out.append("Result: ").append(match.result()).append('\n');
        out.append("Seats:\n");
        for (SeatName seat : match.seats()) {
            out.append("  ").append(seat.seat()).append(' ').append(seat.name())
                    .append(seat.human() ? " (player)" : " (bot)").append('\n');
        }
        out.append('\n');
        for (LogLine line : replay.log()) {
            out.append('[').append(line.type()).append("] ").append(line.text());
            if (line.count() > 1) {
                out.append(" (\u00d7").append(line.count()).append(')');
            }
            out.append('\n');
        }
        return out.toString();
    }

    static MatchSummary summary(MatchRecord record, int yourSeat) {
        return new MatchSummary(
                record.matchId(),
                record.tableCode(),
                record.createdAt(),
                record.status(),
                yourSeat,
                result(record, yourSeat),
                seatNames(record));
    }

    static List<SeatName> seatNames(MatchRecord record) {
        List<SeatSpec> specs = record.seats();
        return IntStream.range(0, specs.size())
                .mapToObj(index -> new SeatName(index, specs.get(index).name(), specs.get(index).human()))
                .toList();
    }

    static String result(MatchRecord record, int seat) {
        if (FINISHED.equals(record.status())) {
            if (record.winnerSeat() == null) {
                return "draw";
            }
            return record.winnerSeat() == seat ? "won" : "lost";
        }
        return ERROR.equals(record.status()) ? "stopped" : "in_progress";
    }
}
