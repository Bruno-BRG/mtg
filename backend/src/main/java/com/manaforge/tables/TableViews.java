package com.manaforge.tables;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import java.util.List;

/** JSON shapes for the table and match endpoints. */
public final class TableViews {

    private TableViews() {}

    /**
     * A table with its seats. inviteToken is sent only to the host, so friends cannot read the link from the page.
     * watching is true for a caller who may watch the table's matches without a seat, and watchers names everyone who
     * may, so the players know who can see their table.
     */
    public record TableDetail(
            GameTable table,
            Long hostUserId,
            List<Seat> seats,
            String matchStatus,
            LastMatch lastMatch,
            boolean watching,
            List<String> watchers,
            @JsonInclude(JsonInclude.Include.NON_NULL) String inviteToken) {}

    /**
     * How the table's newest match ended, shown until the next match starts. winnerSeat and winnerName are null when
     * the match had no winner. An error means the match stopped before it finished.
     */
    public record LastMatch(String status, Integer winnerSeat, String winnerName) {}

    public record SeatsResponse(GameTable table, List<Seat> seats) {}

    /** The tuned deck that now sits in the seat, and the seats after it. */
    public record TunedSeat(long deckId, String deckName, GameTable table, List<Seat> seats) {}

    public record TableEnvelope(GameTable table) {}

    /** A lobby row: the table's own fields, flattened into the object, plus its seats and host name. */
    public record TableSummary(@JsonUnwrapped GameTable table, List<Seat> seats, String hostName) {}

    public record TablesEnvelope(List<TableSummary> tables) {}

    /** {match: MatchView | null}. The match is null when no match is open on the table. */
    public record MatchEnvelope(MatchView match) {}

    /** The matching options of a searchable prompt, for a card-name search box. */
    public record OptionsEnvelope(List<OptionView> options) {}

    /** The caller's finished and running matches, newest first. */
    public record MatchHistoryEnvelope(List<MatchHistoryService.MatchSummary> matches) {}
}
