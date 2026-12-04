package com.manaforge.tables;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class TableRequests {

    private TableRequests() {}

    /** maxPlayers is the number of seats, from two to four. It cannot change after the table is made. */
    public record CreateTableRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 32) String format,
            @Min(1) @Max(999) Integer startingLife,
            @Min(2) @Max(4) Integer maxPlayers) {}

    /** Every field is optional; a missing field keeps its current value. */
    public record UpdateTableRequest(
            @Size(max = 80) String name,
            @Size(max = 32) String format,
            @Min(1) @Max(999) Integer startingLife) {}

    /** The invite link carries the token; a friend sends it to take an open seat. */
    public record JoinTableRequest(@NotBlank @Size(max = 64) String inviteToken) {}

    public record SeatDeckRequest(@NotNull Long deckId) {}

    /** The difficulty's API key: beginner, casual, standard, advanced or expert. */
    public record SetBotLevelRequest(@NotBlank @Size(max = 16) String aiLevel) {}
}
