package com.manaforge.tables;

/** A table seat. Seat 0 is the host's browser player; seat 1 is the Forge bot. */
public record Seat(int seat, Long deckId, String deckName, String ownerName, boolean isBot) {}
