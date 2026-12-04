package com.manaforge.engine.api;

import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchRecord;

import java.util.List;
import java.util.Optional;

/**
 * Persistence for matches. Implemented by the web/persistence layer with JDBC. The engine uses it
 * to write ahead every accepted choice and to replay after a restart.
 */
public interface MatchJournal {

    void create(MatchRecord record);

    Optional<MatchRecord> find(String matchId);

    /** The open (not finished, not error) match of a table, if any. */
    Optional<MatchRecord> findOpenByTable(String tableCode);

    /** The newest match of a table, whatever its status. */
    Optional<MatchRecord> findLatestByTable(String tableCode);

    /** Must be durable before it returns: the engine advances only after this succeeds. */
    void append(String matchId, JournalEntry entry);

    /** Accepted choices in seq order. */
    List<JournalEntry> entries(String matchId);

    void setStatus(String matchId, String status);

    /** Marks the match finished and records its winner in the same write. A draw has a null winner. */
    void finish(String matchId, Integer winnerSeat);
}
