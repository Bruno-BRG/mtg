package com.manaforge.tables;

import java.time.Instant;

/** A lobby table. Its JSON shape is GameTable in mtg.ts, without the legacy state_json column. */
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
        Instant updatedAt) {}
