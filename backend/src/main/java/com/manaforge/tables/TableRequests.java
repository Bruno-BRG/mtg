package com.manaforge.tables;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class TableRequests {

    private TableRequests() {}

    /**
     * maxPlayers is the number of seats, from two to four. It cannot change after the table is made. bracketMin and
     * bracketMax (1 to 5) and maxDeckPrice (whole US dollars) limit the decks the seats accept; leave them out for none.
     * clockSeconds (0 to 3600) is each person's initial time bank in seconds; leave it out for no clock.
     */
    public record CreateTableRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 32) String format,
            @Min(1) @Max(999) Integer startingLife,
            @Min(2) @Max(4) Integer maxPlayers,
            @Min(1) @Max(5) Integer bracketMin,
            @Min(1) @Max(5) Integer bracketMax,
            @Min(1) @Max(100000) Integer maxDeckPrice,
            @Min(0) @Max(3600) Integer clockSeconds) {}

    /**
     * Every field is optional; a missing field keeps its current value. For the deck limits, bracketMin 1, bracketMax 5
     * and maxDeckPrice 0 remove the limit. clockSeconds 0 turns the clock off; a missing clockSeconds keeps it.
     */
    public record UpdateTableRequest(
            @Size(max = 80) String name,
            @Size(max = 32) String format,
            @Min(1) @Max(999) Integer startingLife,
            @Min(1) @Max(5) Integer bracketMin,
            @Min(1) @Max(5) Integer bracketMax,
            @Min(0) @Max(100000) Integer maxDeckPrice,
            @Min(0) @Max(3600) Integer clockSeconds) {}

    /** The invite link carries the token; a friend sends it to take an open seat, or to watch the table. */
    public record JoinTableRequest(@NotBlank @Size(max = 64) String inviteToken) {}

    /** deckId is left out for the deck GET /api/play names. */
    public record QuickPlayRequest(Long deckId) {}

    public record SeatDeckRequest(@NotNull Long deckId) {}

    /** A deck to check against the table's limits. */
    public record TunePlanRequest(@NotNull Long deckId) {}

    /** Saves the tuned deck under name and seats it. */
    public record TuneSeatRequest(@NotNull Long deckId, @NotBlank @Size(max = 120) String name) {}

    /** level is easy, medium, hard or expert; it may be left out. */
    public record BotSeatRequest(@Size(max = 16) String level) {}
}
