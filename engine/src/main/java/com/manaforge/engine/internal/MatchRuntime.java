package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PromptView;
import com.manaforge.engine.api.MatchJournal;
import forge.ai.LobbyPlayerAi;
import forge.deck.Deck;
import forge.game.Game;
import forge.game.GameRules;
import forge.game.GameType;
import forge.game.Match;
import forge.game.player.RegisteredPlayer;
import forge.util.MyRandom;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;

/**
 * One match in memory: its Forge game, random stream, pending prompt and the views last published for each seat.
 * Forge objects are touched only on the match thread under EngineLock. The web layer reads published views under
 * the match monitor and never reaches into Forge.
 *
 * <p>revision is the number of accepted choices. It changes only when the engine settles (waiting, finished or
 * error), so a watcher that has seen revision r waits for a settled state above r. While the engine works, the
 * view reports status running at the old revision.
 */
final class MatchRuntime {

    static final String RUNNING = "running";
    static final String WAITING = "waiting";
    static final String FINISHED = "finished";
    static final String ERROR = "error";

    private static final System.Logger LOG = System.getLogger(MatchRuntime.class.getName());

    /** One answer the engine offers. payload is the Forge object behind it and never leaves the engine. */
    record Offer(String kind, String label, Integer cardId, Object payload) {}

    /** A decision the human owes. Its future completes with the chosen option id. */
    record PendingPrompt(long promptId, long revision, PromptView view, CompletableFuture<Integer> answer) {}

    /** Writes one accepted choice to the journal. Called before the engine is released. */
    @FunctionalInterface
    interface JournalWriter {
        void write(JournalEntry entry);
    }

    /** The recorded choices no longer lead through the same decisions. The match is stopped. */
    static final class ReplayDivergence extends RuntimeException {
        ReplayDivergence(String message) {
            super(message);
        }
    }

    /** The match was stopped while the engine was waiting. The match thread unwinds with this. */
    static final class MatchAborted extends RuntimeException {
        MatchAborted() {
            super("The match was stopped.");
        }
    }

    private final String matchId;
    private final long seed;
    private final List<DeckSpec> decks;
    private final GameFixture fixture;
    private final DeckResolver resolver;
    private final ViewProjector projector;
    private final MatchJournal journal;

    // Match thread only, under EngineLock.
    private Random random;
    private Game game;
    private int promptCounter;
    private ArrayDeque<JournalEntry> replay;

    private final ReentrantLock monitor = new ReentrantLock();
    private final Condition changed = monitor.newCondition();
    private String status = RUNNING;
    private long accepted;
    private long settledRevision;
    private PendingPrompt pending;
    private final MatchView[] settled = new MatchView[2];
    private RuntimeException failure;

    MatchRuntime(String matchId, long seed, List<DeckSpec> decks, GameFixture fixture, DeckResolver resolver,
                 ViewProjector projector, MatchJournal journal, ArrayDeque<JournalEntry> replay) {
        this.matchId = matchId;
        this.seed = seed;
        this.decks = List.copyOf(decks);
        this.fixture = fixture;
        this.resolver = resolver;
        this.projector = projector;
        this.journal = journal;
        this.replay = replay;
    }

    String matchId() {
        return matchId;
    }

    Game game() {
        return game;
    }

    boolean fixture() {
        return fixture != null;
    }

    /**
     * The match's own random stream, seeded on first use. Forge wraps the stream it is given, so the wrapper is
     * kept and reinstalled on every lock step; the draw count then stays with this match. Call only under EngineLock.
     */
    Random random() {
        if (random == null) {
            MyRandom.setRandom(new Random(seed));
            random = MyRandom.getRandom();
        }
        return random;
    }

    /** Match thread body. Runs the game to its end or to its first decision that waits for a human. */
    void run() {
        EngineLock.enter(this);
        try {
            Match match = newMatch();
            game = match.createGame();
            projector.bind(game);
            if (fixture == null) {
                match.startGame(game);
            } else {
                fixture.arrange(game);
                game.getPhaseHandler().mainGameLoop();
            }
            if (failureNow() == null) {
                finish();
            }
        } catch (Throwable cause) {
            fail(cause);
        } finally {
            EngineLock.leave();
        }
    }

    /**
     * Called by a controller on the match thread, with EngineLock held. Returns the index of the offer chosen.
     * During a recovery replay the recorded choice is taken without waiting; otherwise the game waits for a human.
     */
    int ask(String kind, String title, List<Offer> offers) {
        ensureNotFailed();
        long promptId = ++promptCounter;
        List<OptionView> options = optionsOf(offers);
        if (replay != null) {
            if (!replay.isEmpty()) {
                return replayChoice(replay.poll(), promptId, options);
            }
            replay = null;
        }
        long revision = acceptedNow();
        var answer = new CompletableFuture<Integer>();
        var prompt = new PromptView(promptId, revision, 0, kind, title, options);
        publishWaiting(new PendingPrompt(promptId, revision, prompt, answer));
        int holds = EngineLock.suspend();
        try {
            return answer.get();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new MatchAborted();
        } catch (ExecutionException stopped) {
            throw new MatchAborted();
        } finally {
            EngineLock.resume(this, holds);
        }
    }

    private int replayChoice(JournalEntry entry, long promptId, List<OptionView> options) {
        boolean sameDecision = entry.promptId() == promptId
                && entry.optionId() >= 0 && entry.optionId() < options.size()
                && optionKey(options.get(entry.optionId())).equals(entry.optionKey());
        if (!sameDecision) {
            var divergence = new ReplayDivergence("The game asked prompt " + promptId
                    + " in a different state than the journal recorded at choice " + entry.seq() + ".");
            fail(divergence);
            throw divergence;
        }
        incrementAccepted();
        return entry.optionId();
    }

    /**
     * Accepts one choice from the web layer. The choice must match the pending prompt and offer the option.
     * The journal write comes first; if it fails, nothing changes and the error propagates.
     */
    void accept(long revision, long promptId, int optionId, JournalWriter writer) {
        CompletableFuture<Integer> answer;
        monitor.lock();
        try {
            if (pending == null) {
                throw notWaiting();
            }
            if (revision != pending.revision() || promptId != pending.promptId()) {
                throw new StaleChoice();
            }
            List<OptionView> options = pending.view().options();
            if (optionId < 0 || optionId >= options.size()) {
                throw new IllegalChoice("That option was not offered.");
            }
            writer.write(new JournalEntry(Math.toIntExact(accepted + 1), promptId, optionId,
                    optionKey(options.get(optionId))));
            accepted++;
            answer = pending.answer();
            pending = null;
            status = RUNNING;
            changed.signalAll();
        } finally {
            monitor.unlock();
        }
        answer.complete(optionId);
    }

    /** Stops the match, records it as error, and wakes anything waiting on it. Idempotent. */
    void fail(Throwable cause) {
        CompletableFuture<Integer> waiting = null;
        monitor.lock();
        try {
            if (failure != null) {
                return;
            }
            failure = cause instanceof RuntimeException runtime ? runtime : new IllegalStateException(cause);
            recordStopped();
            status = ERROR;
            if (pending != null) {
                waiting = pending.answer();
                pending = null;
            }
            for (int seat = 0; seat < settled.length; seat++) {
                if (settled[seat] != null) {
                    settled[seat] = ViewProjector.restate(settled[seat], settledRevision, ERROR, null);
                }
            }
            changed.signalAll();
        } finally {
            monitor.unlock();
        }
        if (waiting != null) {
            waiting.completeExceptionally(new MatchAborted());
        }
        LOG.log(System.Logger.Level.ERROR, "Match {0} stopped: {1}", matchId, failure);
    }

    /** Recorded under the monitor, before the stop is visible, so a reader that sees the stop finds it in the journal. */
    private void recordStopped() {
        try {
            journal.setStatus(matchId, ERROR);
        } catch (RuntimeException journalFailure) {
            LOG.log(System.Logger.Level.ERROR, "Could not record match {0} as stopped", matchId, journalFailure);
        }
    }

    /** The last published view for a seat: the settled one, or a running placeholder while the engine works. */
    MatchView snapshot(int seat) {
        monitor.lock();
        try {
            MatchView view = settled[seat];
            if (view == null) {
                return null;
            }
            return RUNNING.equals(status) ? ViewProjector.restate(view, settledRevision, RUNNING, null) : view;
        } finally {
            monitor.unlock();
        }
    }

    /** Waits until the engine settles (waiting, finished or error). False on timeout. */
    boolean awaitSettled(Duration timeout) {
        long nanos = timeout.toNanos();
        monitor.lock();
        try {
            while (RUNNING.equals(status)) {
                if (nanos <= 0) {
                    return false;
                }
                nanos = changed.awaitNanos(nanos);
            }
            return true;
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return false;
        } finally {
            monitor.unlock();
        }
    }

    /** Waits until the first decision exists or the match has failed. Used so a view never reads an empty match. */
    void awaitFirstDecision(Duration timeout) {
        long nanos = timeout.toNanos();
        monitor.lock();
        try {
            while (settled[0] == null && failure == null && nanos > 0) {
                nanos = changed.awaitNanos(nanos);
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        } finally {
            monitor.unlock();
        }
    }

    /** Waits for a settled view newer than sinceRevision. Empty on timeout. */
    Optional<MatchView> awaitRevisionAfter(int seat, long sinceRevision, Duration timeout) {
        long nanos = timeout.toNanos();
        monitor.lock();
        try {
            while (!(settled[seat] != null && !RUNNING.equals(status) && settledRevision > sinceRevision)) {
                if (nanos <= 0) {
                    return Optional.empty();
                }
                nanos = changed.awaitNanos(nanos);
            }
            return Optional.of(settled[seat]);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } finally {
            monitor.unlock();
        }
    }

    RuntimeException failureNow() {
        monitor.lock();
        try {
            return failure;
        } finally {
            monitor.unlock();
        }
    }

    private void ensureNotFailed() {
        if (failureNow() != null) {
            throw new MatchAborted();
        }
    }

    private Match newMatch() {
        var built = new ArrayList<Deck>();
        for (int seat = 0; seat < 2; seat++) {
            built.add(fixture == null ? resolver.build(decks.get(seat)) : new Deck("Fixture deck " + (seat + 1)));
        }
        boolean commander = !built.get(0).getCommanders().isEmpty();
        RegisteredPlayer first = commander ? RegisteredPlayer.forCommander(built.get(0)) : new RegisteredPlayer(built.get(0));
        RegisteredPlayer second = commander ? RegisteredPlayer.forCommander(built.get(1)) : new RegisteredPlayer(built.get(1));
        List<RegisteredPlayer> seats = List.of(
                first.setPlayer(new HumanController.Seat(this)),
                second.setPlayer(new LobbyPlayerAi("Forge bot", null)));
        var rules = new GameRules(commander ? GameType.Commander : GameType.Constructed);
        if (commander) {
            rules.setAppliedVariants(Set.of(GameType.Commander));
        }
        return new Match(rules, seats, "ManaForge " + matchId);
    }

    private void finish() {
        if (replay != null && !replay.isEmpty()) {
            fail(new ReplayDivergence("The journal holds choices the game never asked for."));
            return;
        }
        MatchView[] views = projectBoth(FINISHED, null);
        journal.setStatus(matchId, FINISHED);
        publish(FINISHED, views, acceptedNow());
    }

    private void publishWaiting(PendingPrompt prompt) {
        MatchView[] views = projectBoth(WAITING, prompt.view());
        publish(WAITING, views, prompt.revision(), prompt);
    }

    private void publish(String newStatus, MatchView[] views, long revision) {
        publish(newStatus, views, revision, null);
    }

    private void publish(String newStatus, MatchView[] views, long revision, PendingPrompt prompt) {
        monitor.lock();
        try {
            if (prompt != null) {
                pending = prompt;
            }
            status = newStatus;
            settledRevision = revision;
            settled[0] = views[0];
            settled[1] = views[1];
            changed.signalAll();
        } finally {
            monitor.unlock();
        }
    }

    private MatchView[] projectBoth(String newStatus, PromptView prompt) {
        long revision = acceptedNow();
        return new MatchView[] {
                projector.project(game, 0, revision, newStatus, prompt),
                projector.project(game, 1, revision, newStatus, prompt),
        };
    }

    private long acceptedNow() {
        monitor.lock();
        try {
            return accepted;
        } finally {
            monitor.unlock();
        }
    }

    private void incrementAccepted() {
        monitor.lock();
        try {
            accepted++;
        } finally {
            monitor.unlock();
        }
    }

    private RuntimeException notWaiting() {
        if (ERROR.equals(status)) {
            return new EngineUnavailable("The match stopped after an engine error.");
        }
        if (FINISHED.equals(status)) {
            return new IllegalChoice("The match is over.");
        }
        return new StaleChoice();
    }

    static List<OptionView> optionsOf(List<Offer> offers) {
        var options = new ArrayList<OptionView>(offers.size());
        for (int id = 0; id < offers.size(); id++) {
            Offer offer = offers.get(id);
            options.add(new OptionView(id, offer.kind(), offer.label(), offer.cardId()));
        }
        return List.copyOf(options);
    }

    /** Stable fingerprint of an offered option. The journal stores it so a replay can prove it reached the same decision. */
    static String optionKey(OptionView option) {
        return option.kind() + "|" + option.label() + "|" + (option.cardId() == null ? "" : option.cardId());
    }
}
