package com.manaforge.tables;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class TableRequests {

    private TableRequests() {}

    public record CreateTableRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 32) String format,
            @Min(1) @Max(999) Integer startingLife) {}

    /** Every field is optional; a missing field keeps its current value. */
    public record UpdateTableRequest(
            @Size(max = 80) String name,
            @Size(max = 32) String format,
            @Min(1) @Max(999) Integer startingLife) {}

    public record SetDecksRequest(@NotNull Long playerDeckId, @NotNull Long botDeckId) {}
}
