package com.manaforge.tables;

import jakarta.validation.constraints.NotNull;

public final class MatchRequests {

    private MatchRequests() {}

    /** revision and promptId must echo the pending prompt; optionId must be one it offered. */
    public record ChoiceRequest(@NotNull Long revision, @NotNull Long promptId, @NotNull Integer optionId) {}

    /** One of {@link MatchEmotes#EMOTES}. */
    public record EmoteRequest(@NotNull String emote) {}
}
