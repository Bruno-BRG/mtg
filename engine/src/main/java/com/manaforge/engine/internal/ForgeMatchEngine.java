package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.engine.api.PrintingIndex;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

/**
 * The Forge host behind MatchEngine. Each match runs on its own virtual thread, and every engine step holds
 * EngineLock. A human decision parks the match thread until a choice arrives. Views are published snapshots,
 * so the web layer never runs Forge code. A match not in memory is rebuilt from its journal on first touch.
 */
@Service
final class ForgeMatchEngine implements MatchEngine {

    private static final Duration WAIT = Duration.ofSeconds(60);

    private final MatchJournal journal;
    private final PrintingIndex printing;
    private final ForgeRuntime runtime;
    private final DeckResolver resolver;
    private final String forgeRevision;
    private final GameFixture fixture;
    private final ReplayDriver replays;
    private final Map<String, MatchRuntime> matches = new ConcurrentHashMap<>();
    private final ReentrantLock recovery = new ReentrantLock();

    @Autowired
    ForgeMatchEngine(MatchJournal journal, PrintingIndex printing, ForgeRuntime runtime,
                     DeckResolver resolver, ForgeProperties properties) {
        this(journal, printing, runtime, resolver, properties, null);
    }

    /** The fixture seam is for tests only: a fixture replaces the decks with an arranged game. */
    ForgeMatchEngine(MatchJournal journal, PrintingIndex printing, ForgeRuntime runtime,
                     DeckResolver resolver, ForgeProperties properties, GameFixture fixture) {
        this.journal = journal;
        this.printing = printing;
        this.runtime = runtime;
        this.resolver = resolver;
        this.forgeRevision = properties.revision();
        this.fixture = fixture;
        this.replays = new ReplayDriver(journal, this::restore);
    }

    @Override
    public MatchView start(MatchSpec spec) {
        requireReady();
        if (spec.decks().size() != 2) {
            throw new UnsupportedDeck("A match needs two decks.", List.of());
        }
        resolver.check(spec.decks().get(0), spec.decks().get(1));
        if (matches.containsKey(spec.matchId())) {
            throw new IllegalStateException("Match " + spec.matchId() + " already exists.");
        }
        journal.create(new MatchRecord(spec.matchId(), spec.tableCode(), spec.seed(), spec.decks(),
                MatchRuntime.RUNNING, Instant.now(), forgeRevision));
        MatchRuntime match = newMatch(spec.matchId(), spec.seed(), spec.decks(), null);
        matches.put(spec.matchId(), match);
        launch(match);
        if (!match.awaitSettled(WAIT)) {
            match.fail(new EngineUnavailable("Forge did not reach a decision in time."));
        }
        return viewOf(match, 0);
    }

    @Override
    public MatchView view(String matchId, int seat) {
        requireSeat(matchId, seat);
        MatchRuntime match = open(matchId);
        match.awaitFirstDecision(WAIT);
        return viewOf(match, seat);
    }

    @Override
    public MatchView submit(String matchId, int seat, long revision, long promptId, int optionId) {
        requireSeat(matchId, seat);
        if (seat != 0) {
            throw new IllegalChoice("The bot does not choose.");
        }
        MatchRuntime match = open(matchId);
        match.accept(revision, promptId, optionId, entry -> journal.append(matchId, entry));
        match.awaitSettled(WAIT);
        return viewOf(match, 0);
    }

    @Override
    public Optional<MatchView> awaitChange(String matchId, int seat, long sinceRevision, Duration timeout) {
        requireSeat(matchId, seat);
        return open(matchId).awaitRevisionAfter(seat, sinceRevision, timeout);
    }

    private MatchRuntime open(String matchId) {
        MatchRuntime live = matches.get(matchId);
        if (live != null) {
            return live;
        }
        recovery.lock();
        try {
            live = matches.get(matchId);
            if (live != null) {
                return live;
            }
            MatchRuntime rebuilt = replays.rebuild(matchId);
            matches.put(matchId, rebuilt);
            return rebuilt;
        } finally {
            recovery.unlock();
        }
    }

    private MatchRuntime restore(MatchRecord record, ArrayDeque<JournalEntry> replay) {
        MatchRuntime match = newMatch(record.matchId(), record.seed(), record.decks(), replay);
        launch(match);
        return match;
    }

    private MatchRuntime newMatch(String matchId, long seed, List<DeckSpec> decks, ArrayDeque<JournalEntry> replay) {
        var projector = new ViewProjector(matchId, forgeRevision, printing);
        return new MatchRuntime(matchId, seed, decks, fixture, resolver, projector, journal, replay);
    }

    private static void launch(MatchRuntime match) {
        Thread.ofVirtual().name("forge-match-" + match.matchId()).start(match::run);
    }

    private static MatchView viewOf(MatchRuntime match, int seat) {
        MatchView view = match.snapshot(seat);
        if (view == null) {
            throw new EngineUnavailable("Forge stopped this match before its first decision.");
        }
        return view;
    }

    private void requireReady() {
        if (!runtime.ready()) {
            throw new EngineUnavailable(runtime.failure().isPresent()
                    ? "The Forge card database is not available."
                    : "The Forge card database is still loading.");
        }
    }

    private static void requireSeat(String matchId, int seat) {
        if (seat != 0 && seat != 1) {
            throw new MatchNotFound(matchId);
        }
    }
}
