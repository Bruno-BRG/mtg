package com.manaforge.tables;

import java.time.Instant;

/**
 * A lobby table. Its JSON shape is GameTable in mtg.ts, without the legacy state_json column. bracketMin, bracketMax and
 * maxDeckPrice (whole US dollars) limit the decks its seats accept; each is null when the table sets no limit.
 * clockSeconds is each person's initial time bank for matches started here, in seconds; null means no clock.
 */
public record GameTable(
        long id,
        String code,
        Long hostUserId,
        String name,
        String format,
        int maxPlayers,
        int startingLife,
        String status,
        int turnNumber,
        int activeSeat,
        String currentPhase,
        Instant createdAt,
        Instant updatedAt,
        Integer bracketMin,
        Integer bracketMax,
        Integer maxDeckPrice,
        Integer clockSeconds) {

    public GameTable(long id, String code, Long hostUserId, String name, String format, int maxPlayers,
            int startingLife, String status, int turnNumber, int activeSeat, String currentPhase, Instant createdAt,
            Instant updatedAt, Integer bracketMin, Integer bracketMax, Integer maxDeckPrice) {
        this(id, code, hostUserId, name, format, maxPlayers, startingLife, status, turnNumber, activeSeat,
                currentPhase, createdAt, updatedAt, bracketMin, bracketMax, maxDeckPrice, null);
    }

    /** Whether the table limits its decks at all. */
    public boolean limitsDecks() {
        return bracketMin != null || bracketMax != null || maxDeckPrice != null;
    }
}
