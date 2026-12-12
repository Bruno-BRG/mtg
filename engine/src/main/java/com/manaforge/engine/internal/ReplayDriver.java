package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.MatchJournal;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.function.BiFunction;

/**
 * Rebuilds a match that is not in memory, after a restart, by replaying its journal through a new Forge game from
 * the stored seed and decks. The replayed choices are auto-answered and not journaled again. When the journal runs
 * out, the game stops at its live prompt. A mismatch marks the match as error and fails the rebuild.
 */
final class ReplayDriver {

    static final Duration WAIT = Duration.ofSeconds(60);
    private static final String ABANDONED = "abandoned";

    private final MatchJournal journal;
    private final BiFunction<MatchRecord, ArrayDeque<JournalEntry>, MatchRuntime> start;

    /** start creates the runtime with the replay queue and launches its match thread. */
    ReplayDriver(MatchJournal journal, BiFunction<MatchRecord, ArrayDeque<JournalEntry>, MatchRuntime> start) {
        this.journal = journal;
        this.start = start;
    }

    MatchRuntime rebuild(String matchId) {
        MatchRecord record = journal.find(matchId).orElseThrow(() -> new MatchNotFound(matchId));
        if (MatchRuntime.ERROR.equals(record.status())) {
            throw new EngineUnavailable("This match stopped after an engine error.");
        }
        if (ABANDONED.equals(record.status())) {
            throw new EngineUnavailable("This match was abandoned with its table.");
        }
        var replay = new ArrayDeque<>(journal.entries(matchId));
        MatchRuntime match = start.apply(record, replay);
        if (!match.awaitSettled(WAIT)) {
            match.fail(new EngineUnavailable("The replay did not reach a decision in time."));
        }
        if (match.failureNow() != null) {
            throw new EngineUnavailable("The saved choices no longer match the rules engine. The match is stopped.");
        }
        return match;
    }
}
