package com.manaforge.tables;

/**
 * One seat of a table. A seat holds a person (userId and ownerName set), a Forge bot (isBot), or nothing.
 * Seat 0 is the host's. botLevel (easy, medium, hard or expert) is set for a bot seat only. A bot has a name of its
 * own (ownerName) and a sleeve; a person's sleeve is their deck's. sleeve is null for an empty seat or a seat with no deck.
 */
public record Seat(
        int seat, Long userId, Long deckId, String deckName, String ownerName, boolean isBot, String botLevel, String sleeve) {

    public static final String BOT_NAME = "Forge bot";
}
