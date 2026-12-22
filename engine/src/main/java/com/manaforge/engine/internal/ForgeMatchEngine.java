package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.engine.api.PrintingIndex;
import com.manaforge.engine.api.ReplayListener;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;

/**
 * The Forge host behind MatchEngine. Each match runs on its own virtual thread, and every engine step holds
 * EngineLock. A human decision parks the match thread until a choice arrives. Views are published snapshots,
 * so the web layer never runs Forge code. A match not in memory is rebuilt from its journal on first touch.
 */
@Service
final class ForgeMatchEngine implements MatchEngine {

    private static final Duration WAIT = Duration.ofSeconds(60);
    /** A replay's own engine time is bounded by EngineLock; this also counts its turns behind the live matches. */
    private static final Duration REPLAY_WAIT = Duration.ofMinutes(30);
    private static final int MIN_SEATS = 2;
    private static final int MAX_SEATS = 4;

    private final MatchJournal journal;
    private final PrintingIndex printing;
    private final ForgeRuntime runtime;
    private final DeckResolver resolver;
    private final String forgeRevision;
    private final GameFixture fixture;
    /** Monotonic clock for prompt timing; tests pin it through the package constructor below. */
    private final java.util.function.LongSupplier nanoTime;
    private final long clockGraceNanos;
    private final ReplayDriver replays;
    private final Map<String, MatchRuntime> matches = new ConcurrentHashMap<>();
    /** A rebuild already under way for a match, so a second caller waits for it instead of replaying the same game. */
    private final ConcurrentHashMap<String, CompletableFuture<MatchRuntime>> recovering = new ConcurrentHashMap<>();

    @Autowired
    ForgeMatchEngine(MatchJournal journal, PrintingIndex printing, ForgeRuntime runtime,
                     DeckResolver resolver, ForgeProperties properties) {
        this(journal, printing, runtime, resolver, properties, null);
    }

    /** The fixture seam is for tests only: a fixture replaces the decks with an arranged game. */
    ForgeMatchEngine(MatchJournal journal, PrintingIndex printing, ForgeRuntime runtime,
                     DeckResolver resolver, ForgeProperties properties, GameFixture fixture) {
        this(journal, printing, runtime, resolver, properties, fixture, System::nanoTime, ClockBank.GRACE_NANOS);
    }

    ForgeMatchEngine(MatchJournal journal, PrintingIndex printing, ForgeRuntime runtime,
                     DeckResolver resolver, ForgeProperties properties, GameFixture fixture,
                     java.util.function.LongSupplier nanoTime, long clockGraceNanos) {
        this.journal = journal;
        this.printing = printing;
        this.runtime = runtime;
        this.resolver = resolver;
        this.forgeRevision = properties.revision();
        this.fixture = fixture;
        this.nanoTime = nanoTime;
        this.clockGraceNanos = clockGraceNanos;
        this.replays = new ReplayDriver(journal, this::restore);
    }

    /** Starts the match and returns seat 0's view. Seat 0 is the table's host by convention. */
    @Override
    public MatchView start(MatchSpec spec) {
        requireReady();
        if (spec.seats().size() < MIN_SEATS || spec.seats().size() > MAX_SEATS) {
            throw new UnsupportedDeck("A match needs two to four seats.", List.of());
        }
        if (spec.seats().stream().noneMatch(SeatSpec::human)) {
            throw new UnsupportedDeck("A match needs at least one seat for a person.", List.of());
        }
        resolver.check(spec.seats().stream().map(SeatSpec::deck).toList());
        if (matches.containsKey(spec.matchId())) {
            throw new IllegalStateException("Match " + spec.matchId() + " already exists.");
        }
        Integer clockSeconds = spec.clockSeconds() != null && spec.clockSeconds() > 0 ? spec.clockSeconds() : null;
        if (spec.clockSeconds() != null && spec.clockSeconds() < 0) {
            throw new IllegalArgumentException("clockSeconds must not be negative.");
        }
        journal.create(new MatchRecord(spec.matchId(), spec.tableCode(), spec.seed(), spec.seats(),
                MatchRuntime.RUNNING, Instant.now(), forgeRevision, null, clockSeconds));
        MatchRuntime match = newMatch(spec.matchId(), spec.seed(), spec.seats(), null, clockSeconds);
        matches.put(spec.matchId(), match);
        try {
            launch(match);
        } catch (RuntimeException launchFailed) {
            // A match with no thread will never settle. Record the stop and drop it, so a later view does not wait.
            match.fail(launchFailed);
            matches.remove(spec.matchId(), match);
            throw launchFailed;
        }
        if (!match.awaitSettled(WAIT)) {
            match.fail(new EngineUnavailable("Forge did not reach a decision in time."));
        }
        return viewOf(match, 0);
    }

    @Override
    public MatchView view(String matchId, int seat) {
        MatchRuntime match = watched(matchId, seat);
        match.awaitFirstDecision(WAIT);
        return viewOf(match, seat);
    }

    /** The seat must be a person's, and the answer is checked against the prompt that seat owes. */
    @Override
    public MatchView submit(String matchId, int seat, long revision, long promptId, int optionId) {
        MatchRuntime match = personSeat(matchId, seat);
        match.accept(seat, revision, promptId, optionId, entry -> journal.append(matchId, entry));
        match.awaitSettled(WAIT);
        return viewOf(match, seat);
    }

    /** As submit, but answers at the engine's next step. The bot's turn then arrives through awaitChange. */
    @Override
    public MatchView submitStep(String matchId, int seat, long revision, long promptId, int optionId) {
        MatchRuntime match = personSeat(matchId, seat);
        long acceptedAt = match.accept(seat, revision, promptId, optionId, entry -> journal.append(matchId, entry));
        return match.awaitStepAfter(seat, acceptedAt, WAIT)
                .orElseThrow(() -> new EngineUnavailable("Forge has no view of this match yet."));
    }

    /** The open match, once the viewer is checked to be one of its seats or a spectator. Reading only. */
    private MatchRuntime watched(String matchId, int seat) {
        if (seat == SPECTATOR) {
            return open(matchId);
        }
        requireSeatNumber(matchId, seat);
        MatchRuntime match = open(matchId);
        requireSeat(match, matchId, seat);
        return match;
    }

    /** The open match, once the seat is checked to belong to a person. The engine never answers for a bot. */
    private MatchRuntime personSeat(String matchId, int seat) {
        requireSeatNumber(matchId, seat);
        MatchRuntime match = open(matchId);
        requireSeat(match, matchId, seat);
        if (!match.isHuman(seat)) {
            throw new IllegalChoice("The bot does not choose.");
        }
        return match;
    }

    /** Search the pending prompt's full option list. The engine checks the seat owes the prompt and its id is current. */
    @Override
    public List<OptionView> searchOptions(String matchId, int seat, long promptId, String query, int limit) {
        requireSeatNumber(matchId, seat);
        MatchRuntime match = open(matchId);
        requireSeat(match, matchId, seat);
        return match.search(seat, promptId, query, limit);
    }

    /** Only a person's seat may concede. The engine applies it at its next decision, or at once if it is waiting on one. */
    @Override
    public MatchView concede(String matchId, int seat) {
        requireSeatNumber(matchId, seat);
        MatchRuntime match = open(matchId);
        requireSeat(match, matchId, seat);
        if (!match.isHuman(seat)) {
            throw new IllegalChoice("A bot does not concede.");
        }
        match.concede(seat);
        match.awaitSettled(WAIT);
        return viewOf(match, seat);
    }

    @Override
    public List<LogLine> transcript(String matchId, int seat) {
        requireSeatNumber(matchId, seat);
        MatchRuntime match = open(matchId);
        requireSeat(match, matchId, seat);
        List<LogLine> lines = match.transcript(seat);
        if (lines == null) {
            throw new EngineUnavailable("The log is kept once the match is over.");
        }
        return lines;
    }

    @Override
    public void replay(String matchId, ReplayListener listener) {
        requireReady();
        MatchRecord record = journal.find(matchId).orElseThrow(() -> new MatchNotFound(matchId));
        if (!MatchRuntime.FINISHED.equals(record.status())) {
            throw new EngineUnavailable("A match can be watched again once it is over.");
        }
        MatchRuntime match = newMatch(matchId, record.seed(), record.seats(),
                new ArrayDeque<>(journal.entries(matchId)), null, new ReadOnlyJournal(journal));
        match.recordTo(listener);
        launch(match);
        if (!match.awaitSettled(REPLAY_WAIT)) {
            match.release();
            throw new EngineUnavailable("The match took too long to play again.");
        }
        if (match.failureNow() != null) {
            throw new EngineUnavailable("The saved choices no longer match the rules engine.");
        }
    }

    @Override
    public Optional<MatchView> awaitChange(String matchId, int seat, long sinceFrame, Duration timeout) {
        MatchRuntime match = watched(matchId, seat);
        return match.awaitFrameAfter(seat, sinceFrame, timeout);
    }

    /** Drops a match nobody holds any more, ending its thread and its Forge game. Absent and already-dropped is fine. */
    @Override
    public void release(String matchId) {
        MatchRuntime match = matches.remove(matchId);
        if (match != null) {
            match.release();
        }
    }

    /**
     * The match in memory: a live one, or one rebuilt from its journal. A rebuild is single-flight per match, so two
     * callers touching the same cold match share one replay, and a rebuild of one match never blocks another.
     */
    private MatchRuntime open(String matchId) {
        MatchRuntime live = matches.get(matchId);
        if (live != null) {
            return live;
        }
        var mine = new CompletableFuture<MatchRuntime>();
        CompletableFuture<MatchRuntime> flight = recovering.putIfAbsent(matchId, mine);
        if (flight != null) {
            return awaitRebuild(flight);
        }
        try {
            live = matches.get(matchId);
            if (live == null) {
                live = replays.rebuild(matchId);
                matches.put(matchId, live);
            }
            mine.complete(live);
            return live;
        } catch (RuntimeException failed) {
            mine.completeExceptionally(failed);
            throw failed;
        } finally {
            recovering.remove(matchId, mine);
        }
    }

    private static MatchRuntime awaitRebuild(CompletableFuture<MatchRuntime> flight) {
        try {
            return flight.get();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new EngineUnavailable("The match was interrupted while being rebuilt.");
        } catch (ExecutionException failed) {
            Throwable cause = failed.getCause();
            if (cause instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new IllegalStateException(cause);
        }
    }

    /** The runtime held in memory, for tests that check a finished match released its game and frames. */
    MatchRuntime runtime(String matchId) {
        return matches.get(matchId);
    }

    private MatchRuntime restore(MatchRecord record, ArrayDeque<JournalEntry> replay) {
        MatchRuntime match = newMatch(record.matchId(), record.seed(), record.seats(), replay,
                record.clockSeconds());
        if (!MatchRuntime.FINISHED.equals(record.status()) && !forgeRevision.equals(record.forgeRevision())) {
            // A game from another Forge revision may replay to a different game; stop it instead of guessing.
            var mismatch = new EngineUnavailable("The match started on Forge " + record.forgeRevision()
                    + ", engine is on " + forgeRevision + "; not replayed.");
            match.fail(mismatch);
            throw mismatch;
        }
        try {
            launch(match);
        } catch (RuntimeException launchFailed) {
            match.fail(launchFailed);
            throw launchFailed;
        }
        return match;
    }

    private MatchRuntime newMatch(String matchId, long seed, List<SeatSpec> seats, ArrayDeque<JournalEntry> replay) {
        return newMatch(matchId, seed, seats, replay, null);
    }

    private MatchRuntime newMatch(String matchId, long seed, List<SeatSpec> seats, ArrayDeque<JournalEntry> replay,
            Integer clockSeconds) {
        return newMatch(matchId, seed, seats, replay, clockSeconds, journal);
    }

    private MatchRuntime newMatch(String matchId, long seed, List<SeatSpec> seats, ArrayDeque<JournalEntry> replay,
            Integer clockSeconds, MatchJournal journal) {
        var decks = fixture == null
                ? seats.stream().map(seat -> seat.deck()).toList()
                : null;
        var projector = new ViewProjector(matchId, forgeRevision, printing, decks);
        return new MatchRuntime(matchId, forgeRevision, seed, seats, fixture, resolver, projector, journal, replay,
                clockSeconds, clockGraceNanos, nanoTime);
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

    private static void requireSeatNumber(String matchId, int seat) {
        if (seat < 0 || seat >= MAX_SEATS) {
            throw new MatchNotFound(matchId);
        }
    }

    private static void requireSeat(MatchRuntime match, String matchId, int seat) {
        if (seat >= match.seatCount()) {
            throw new MatchNotFound(matchId);
        }
    }
}
