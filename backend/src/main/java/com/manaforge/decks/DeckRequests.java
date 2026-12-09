package com.manaforge.decks;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class DeckRequests {

    static final String ZONES = "mainboard|commander|sideboard|maybeboard";
    static final String FINISHES = "standard|foil|gilded|prismatic|ghost|nebula|borderless";

    private DeckRequests() {}

    public record CreateDeckRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Size(max = 32) String format,
            @Size(max = 4000) String description) {}

    public record ImportDeckRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Size(max = 32) String format,
            @NotBlank String text,
            /** Where the list was exported from. Missing means plain text. See DeckParser.LIST_FORMATS. */
            @Size(max = 32) String listFormat) {

        /** An import from inside the app, where the text is always plain. */
        public ImportDeckRequest(String name, String format, String text) {
            this(name, format, text, null);
        }
    }

    /** Every field is optional; a missing field keeps its current value. */
    public record UpdateDeckRequest(
            @Size(max = 100) String name,
            @Size(max = 32) String format,
            @Size(max = 4000) String description,
            Boolean isPublic,
            @Size(max = 40) String sleeveStyle,
            @Size(max = 40) String playmatStyle) {}

    public record AddCardRequest(
            @NotBlank String scryfallId,
            @Min(1) @Max(99) Integer quantity,
            @Pattern(regexp = ZONES) String zone,
            @Pattern(regexp = FINISHES) String finish) {}

    public record UpdateCardRequest(
            @Min(1) @Max(99) Integer quantity,
            @Pattern(regexp = ZONES) String zone,
            @Pattern(regexp = FINISHES) String finish,
            @Size(max = 64) String customArtSeed,
            /** Another printing of this same card to show for the line: the player's chosen art. */
            @Size(max = 64) String scryfallId) {}
}
