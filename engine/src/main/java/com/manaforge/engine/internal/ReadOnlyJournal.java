package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.MatchJournal;

import java.util.List;
import java.util.Optional;

/**
 * The journal of a match played again only to be watched. Its writes go nowhere: the match is already over, and a
 * replay that fails must not mark the finished match as stopped.
 */
final class ReadOnlyJournal implements MatchJournal {

    private final MatchJournal journal;

    ReadOnlyJournal(MatchJournal journal) {
        this.journal = journal;
    }

    @Override
    public void create(MatchRecord record) {}

    @Override
    public Optional<MatchRecord> find(String matchId) {
        return journal.find(matchId);
    }

    @Override
    public Optional<MatchRecord> findOpenByTable(String tableCode) {
        return journal.findOpenByTable(tableCode);
    }

    @Override
    public Optional<MatchRecord> findLatestByTable(String tableCode) {
        return journal.findLatestByTable(tableCode);
    }

    @Override
    public void append(String matchId, JournalEntry entry) {
        throw new IllegalStateException("A replay takes no new choice.");
    }

    @Override
    public List<JournalEntry> entries(String matchId) {
        return journal.entries(matchId);
    }

    @Override
    public void setStatus(String matchId, String status) {}

    @Override
    public void finish(String matchId, Integer winnerSeat) {}
}
