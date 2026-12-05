package com.manaforge.tables;

/**
 * One seat of a table. A seat holds a person (userId and ownerName set), the Forge bot (isBot), or nothing.
 * Seat 0 is the host's. botLevel (easy, medium, hard or expert) is set for a bot seat only.
 */
public record Seat(int seat, Long userId, Long deckId, String deckName, String ownerName, boolean isBot, String botLevel) {

    public static final String BOT_NAME = "Forge bot";
}
