package com.manaforge.tables;

/**
 * One seat of a table. A seat holds a person (userId and ownerName set), the Forge bot (isBot), or nothing.
 * Seat 0 is the host's.
 */
public record Seat(int seat, Long userId, Long deckId, String deckName, String ownerName, boolean isBot) {

    public static final String BOT_NAME = "Forge bot";
}
