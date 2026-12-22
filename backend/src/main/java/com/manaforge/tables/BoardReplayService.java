package com.manaforge.tables;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.auth.AuthPrincipal;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.replay.BoardReplays;
import com.manaforge.persistence.JdbcMatchJournal;
import com.manaforge.tables.MatchHistoryService.MatchSummary;
import com.manaforge.tables.MatchHistoryService.SeatName;
import com.manaforge.web.ApiException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * A finished match watched again on the table. A player sees it from their own seat, as they saw it then. A player may
 * also share it: whoever has the link sees what a spectator would, so no hand and no hidden card is ever in it.
 */
@Service
public class BoardReplayService {

    /** The matches kept ready in memory, some hundreds of kilobytes each. */
    private static final int KEPT = 24;
    private static final int TOKEN_BYTES = 18;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String FINISHED = "finished";

    /** A match of the caller's, and the token of its link while it is shared. */
    public record ReplayInfo(MatchSummary match, String shareToken) {}

    /** What a shared link tells about its match. winnerSeat is null after a draw. */
    public record SharedMatch(Instant createdAt, List<SeatName> seats, Integer winnerSeat) {}

    public record SharedReplay(SharedMatch match) {}

    public record ShareLink(String shareToken) {}

    private final MatchSeatRepository matchSeats;
    private final MatchShareRepository shares;
    private final JdbcMatchJournal journal;
    private final BoardReplays replays;

    public BoardReplayService(MatchSeatRepository matchSeats, MatchShareRepository shares, JdbcMatchJournal journal,
            MatchEngine engine, ObjectMapper json) {
        this.matchSeats = matchSeats;
        this.shares = shares;
        this.journal = journal;
        this.replays = new BoardReplays(engine, view -> json.convertValue(view, Map.class), tree -> bytes(json, tree),
                KEPT);
    }

    public ReplayInfo info(AuthPrincipal principal, String matchId) {
        int seat = seatOf(principal, matchId);
        return new ReplayInfo(MatchHistoryService.summary(finished(matchId), seat), shares.tokenOf(matchId).orElse(null));
    }

    /** The steps as the caller's own seat saw them. */
    public BoardReplays.Answer board(AuthPrincipal principal, String matchId) {
        int seat = seatOf(principal, matchId);
        finished(matchId);
        return open(matchId, seat);
    }

    /** Any player of the match may share it. A match has one link, whoever of them asks. */
    public ShareLink share(AuthPrincipal principal, String matchId) {
        seatOf(principal, matchId);
        finished(matchId);
        return new ShareLink(shares.share(matchId, newToken()));
    }

    /** Any player of the match may take the link back: what it shows is theirs as much as whoever shared it. */
    public void unshare(AuthPrincipal principal, String matchId) {
        seatOf(principal, matchId);
        shares.unshare(matchId);
    }

    public SharedReplay shared(String token) {
        MatchRecord record = finished(matchOf(token));
        return new SharedReplay(new SharedMatch(
                record.createdAt(), MatchHistoryService.seatNames(record), record.winnerSeat()));
    }

    public BoardReplays.Answer sharedBoard(String token) {
        String matchId = matchOf(token);
        finished(matchId);
        return open(matchId, MatchEngine.SPECTATOR);
    }

    private BoardReplays.Answer open(String matchId, int viewer) {
        BoardReplays.Answer answer;
        try {
            answer = replays.open(matchId, viewer);
        } catch (BoardReplays.Busy busy) {
            throw ApiException.of(HttpStatus.SERVICE_UNAVAILABLE, "Many replays are being prepared. Try again shortly.");
        }
        if (answer.failed()) {
            throw ApiException.of(HttpStatus.UNPROCESSABLE_ENTITY,
                    "This match can no longer be played again with the current rules engine.");
        }
        return answer;
    }

    private int seatOf(AuthPrincipal principal, String matchId) {
        return matchSeats.seatOf(matchId, principal.id())
                .orElseThrow(() -> ApiException.notFound("No match of yours has that id."));
    }

    private String matchOf(String token) {
        return shares.matchOf(token).orElseThrow(() -> ApiException.notFound("This replay is not shared any more."));
    }

    private MatchRecord finished(String matchId) {
        MatchRecord record = journal.find(matchId)
                .orElseThrow(() -> ApiException.notFound("No match has that id."));
        if (!FINISHED.equals(record.status())) {
            throw ApiException.conflict("A match can be watched again once it is over.");
        }
        return record;
    }

    private static String newToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static byte[] bytes(ObjectMapper json, Object tree) {
        try {
            return json.writeValueAsBytes(tree);
        } catch (JsonProcessingException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
