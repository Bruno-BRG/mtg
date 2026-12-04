package com.manaforge.tables;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.manaforge.engine.api.EngineTypes.MatchView;
import java.util.List;

/** JSON shapes for the table and match endpoints. */
public final class TableViews {

    private TableViews() {}

    /**
     * A table with its seats. inviteToken is sent only to the host, so friends cannot read the link from the page.
     */
    public record TableDetail(
            GameTable table,
            Long hostUserId,
            List<Seat> seats,
            String matchStatus,
            @JsonInclude(JsonInclude.Include.NON_NULL) String inviteToken) {}

    public record SeatsResponse(GameTable table, List<Seat> seats) {}

    public record TableEnvelope(GameTable table) {}

    /** A lobby row: the table's own fields, flattened into the object, plus its seats and host name. */
    public record TableSummary(@JsonUnwrapped GameTable table, List<Seat> seats, String hostName) {}

    public record TablesEnvelope(List<TableSummary> tables) {}

    /** {match: MatchView | null}. The match is null when no match is open on the table. */
    public record MatchEnvelope(MatchView match) {}
}
