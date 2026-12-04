package com.manaforge.decks;

import java.time.Instant;

/** A deck row. Its JSON shape is the Deck type in resources/js/types/mtg.ts. */
public record DeckRecord(
        long id,
        long userId,
        String name,
        String format,
        String description,
        String commanderName,
        String colorIdentity,
        String sleeveStyle,
        String playmatStyle,
        boolean isPublic,
        Instant createdAt,
        Instant updatedAt) {}
