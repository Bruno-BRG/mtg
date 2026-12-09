package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.Opening;
import com.manaforge.engine.api.EngineTypes.PromptView;
import com.manaforge.engine.api.EngineTypes.Selection;
import com.manaforge.engine.api.MatchJournal;
import forge.deck.Deck;
import forge.game.Game;
import forge.game.GameRules;
import forge.game.GameType;
import forge.game.Match;
import forge.game.card.Card;
import forge.game.player.Player;
import forge.game.player.RegisteredPlayer;
import forge.util.MyRandom;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;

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

    /** The answer a prompt takes when its seat has already lost: the first offer, so the game can move on. */
    static final int AUTO_CHOICE = 0;

    /** Journal marker of a concession. Forge option ids are never negative, so the marker cannot clash with a choice. */
    static final int CONCEDE_OPTION = -1;
    static final String CONCEDE_KEY = "concede";

    /** Completes a waiting prompt so a concession that arrived meanwhile is applied before the game goes on. */
    private static final int WAKE = -2;

    private static final System.Logger LOG = System.getLogger(MatchRuntime.class.getName());

    /**
     * One answer the engine offers. payload is the Forge object behind it and never leaves the engine. shown is the card
     * the option names, when the seat may see it; the option then carries that card, so the browser can draw a card that
     * sits in no zone it can see (a card looked at in a library).
     */
    record Offer(String kind, String label, Integer cardId, Object payload, Card shown) {

        Offer(String kind, String label, Integer cardId, Object payload) {
            this(kind, label, cardId, payload, null);
        }
    }

    /** A decision a human seat owes. Its future completes with the chosen option id. */
    record PendingPrompt(long promptId, long revision, int seat, PromptView view, List<OptionView> allOptions,
            CompletableFuture<Integer> answer) {}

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
    private final List<SeatSpec> seats;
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
    private final MatchView[] settled;
    private RuntimeException failure;
    // Monitor: every published view set, newest last, so a watcher sees each step of a bot's turn in order.
    private record Frame(long number, MatchView[] views) {}
    private static final int FRAMES_KEPT = 64;
    private final ArrayDeque<Frame> frames = new ArrayDeque<>();
    private long frame;
    // Match thread only: the last combat damage step a frame was shown for, so a damage burst shows once.
    private String damageShown;
    // Monitor: seats that asked to concede, and those whose request the match thread has not applied yet.
    private final Set<Integer> requested = new HashSet<>();
    private final ArrayDeque<Integer> conceding = new ArrayDeque<>();
    // Monitor: each seat's full public log, kept when the match finishes. Null while the match is still going.
    private List<List<LogLine>> transcripts;

    // Match thread only, under EngineLock: the engine time this match has used, and the reason a budget stopped it.
    private long engineNanos;
    private String budgetStop;

    MatchRuntime(String matchId, long seed, List<SeatSpec> seats, GameFixture fixture, DeckResolver resolver,
                 ViewProjector projector, MatchJournal journal, ArrayDeque<JournalEntry> replay) {
        this.matchId = matchId;
        this.seed = seed;
        this.seats = List.copyOf(seats);
        this.settled = new MatchView[seats.size()];
        this.fixture = fixture;
        this.resolver = resolver;
        this.projector = projector;
        this.journal = journal;
        this.replay = replay;
    }

    String matchId() {
        return matchId;
    }

    /** Engine time this match has held the lock, not counting waits for a human. Call only under EngineLock. */
    long engineNanos() {
        return engineNanos;
    }

    void addEngineNanos(long nanos) {
        engineNanos += nanos;
    }

    /** Records why the time budget stopped this match. Call only under EngineLock. */
    void stoppedForBudget(String reason) {
        budgetStop = reason;
    }

    int seatCount() {
        return seats.size();
    }

    /** Whether a person sits in this seat. Bot seats never answer a prompt. */
    boolean isHuman(int seat) {
        return seats.get(seat).human();
    }

    Game game() {
        return game;
    }

    private int[] rolls;
    private int rollWinner = -1;

    /**
     * Decides who goes first: every seat rolls a d20 from the match's own random stream (ties roll again), and the winner
     * chooses to play or draw. A person is asked; a bot plays first. Replaces Forge's coin flip, so the answer is the same
     * whichever controller Forge happens to ask.
     */
    Player startingPlayer(Game game) {
        int count = seats.size();
        if (rolls == null) {
            rolls = new int[count];
            var contenders = new ArrayList<Integer>();
            for (int seat = 0; seat < count; seat++) {
                contenders.add(seat);
            }
            while (true) {
                int best = 0;
                for (int seat : contenders) {
                    rolls[seat] = random().nextInt(20) + 1;
                    best = Math.max(best, rolls[seat]);
                }
                final int top = best;
                contenders.removeIf(seat -> rolls[seat] != top);
                if (contenders.size() == 1) {
                    rollWinner = contenders.get(0);
                    break;
                }
            }
        }
        var list = new ArrayList<Integer>();
        for (int roll : rolls) {
            list.add(roll);
        }
        projector.opening(new Opening(List.copyOf(list), rollWinner, null));
        boolean first = true;
        if (isHuman(rollWinner)) {
            var offers = List.of(
                    new Offer("play_first", "Play first", null, null),
                    new Offer("draw_first", "Draw first", null, null));
            first = ask(rollWinner, "play_or_draw", "You won the roll: play or draw?", offers) == 0;
        }
        Player winner = projector.player(rollWinner);
        Player chosen = first ? winner : game.getNextPlayerAfter(winner);
        projector.opening(new Opening(List.copyOf(list), rollWinner, projector.seatOf(chosen)));
        return chosen;
    }

    boolean fixture() {
        return fixture != null;
    }

    /** Whether a fixture leaves the seat its own decisions, see {@link GameFixture#asksPerson()}. */
    boolean fixtureAsksPerson() {
        return fixture != null && fixture.asksPerson();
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
            for (int seat = 0; seat < seats.size(); seat++) {
                SeatSpec spec = seats.get(seat);
                if (!spec.human()) {
                    BotSettings.of(spec.botLevel()).applyTo(game.getPlayers().get(seat));
                }
            }
            projector.bind(game);
            game.subscribeToEvents(new Progress());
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
            // A budget stop leaves the interrupt set (see EngineLock.checkBudget). Clear it before the thread is reused.
            Thread.interrupted();
            fail(budgetStop != null ? new IllegalStateException(budgetStop) : cause);
        } finally {
            EngineLock.leave();
        }
    }

    /**
     * Called by a human seat's controller on the match thread, with EngineLock held. Returns the index of the offer
     * chosen. During a recovery replay the recorded choice is taken without waiting; otherwise the game waits for that seat.
     * A concession requested meanwhile is applied here, journaled at this prompt, and the prompt then waits for its seat
     * as before, unless the seat itself lost or one seat is left.
     */
    int ask(int seat, String kind, String title, List<Offer> offers) {
        return ask(seat, kind, title, offers, null, null, null);
    }

    /** One step of a pick of several: the seat's view says how many are chosen and how many must and may be. */
    int ask(int seat, String kind, String title, List<Offer> offers, Selection selection) {
        return ask(seat, kind, title, offers, null, null, selection);
    }

    /** A prompt about one card, such as a spell or ability choosing its target: the seat's view shows that card. */
    int askAbout(int seat, Card source, String kind, String title, List<Offer> offers) {
        return ask(seat, kind, title, offers, null, source, null);
    }

    /** A prompt about one card that is also one step of a pick of several, such as the second of two targets. */
    int askAbout(int seat, Card source, String kind, String title, List<Offer> offers, Selection selection) {
        return ask(seat, kind, title, offers, null, source, selection);
    }

    /**
     * A prompt whose full list of offers is too long for a seat view (a card-name prompt): the published view carries
     * defaults and the seat searches the rest. Every offer stays answerable, and a replay matches by the full list.
     */
    int askSearchable(int seat, String kind, String title, List<Offer> offers, List<Offer> defaults) {
        return ask(seat, kind, title, offers, defaults, null, null);
    }

    private int ask(int seat, String kind, String title, List<Offer> offers, List<Offer> defaults, Card source,
            Selection selection) {
        ensureNotFailed();
        long promptId = ++promptCounter;
        List<OptionView> options = optionsOf(offers, card -> projector.cardView(card, playerAt(seat)));
        boolean searchable = defaults != null;
        List<OptionView> shown = searchable ? subset(offers, options, defaults) : options;
        CardView sourceCard = source != null && ViewProjector.visibleTo(source, playerAt(seat))
                ? projector.cardView(source, playerAt(seat))
                : null;
        while (true) {
            if (playerAt(seat).hasLost()) {
                return AUTO_CHOICE;
            }
            if (replay != null && !replay.isEmpty() && isConcession(replay.peek(), promptId)) {
                JournalEntry entry = replay.poll();
                if (entry.seat() < 0 || entry.seat() >= seats.size()) {
                    throw diverged("The journal names seat " + entry.seat() + " in concession " + entry.seq() + ".");
                }
                incrementAccepted();
                applyConcession(entry.seat());
            } else if (replay != null && !replay.isEmpty()) {
                return replayChoice(replay.poll(), seat, promptId, options);
            } else {
                replay = null;
                Integer conceder = nextConcession();
                if (conceder == null) {
                    int choice = awaitChoice(seat, promptId, kind, title, shown, options, searchable, sourceCard,
                            selection);
                    if (choice != WAKE) {
                        return choice;
                    }
                    continue;
                }
                journalConcession(conceder, promptId);
                applyConcession(conceder);
            }
            if (seatsInGame() <= 1) {
                return AUTO_CHOICE;
            }
        }
    }

    /** The default options, as the views of the same offers in the full list (so their ids still answer the prompt). */
    private static List<OptionView> subset(List<Offer> offers, List<OptionView> options, List<Offer> defaults) {
        var positions = new java.util.IdentityHashMap<Offer, Integer>();
        for (int i = 0; i < offers.size(); i++) {
            positions.put(offers.get(i), i);
        }
        var picked = new ArrayList<OptionView>(defaults.size());
        for (Offer offer : defaults) {
            Integer at = positions.get(offer);
            if (at == null) {
                at = offers.indexOf(offer);
            }
            if (at >= 0) {
                picked.add(options.get(at));
            }
        }
        return List.copyOf(picked);
    }

    /** Publishes the prompt and parks the match thread until a choice, or a concession, wakes it. */
    private int awaitChoice(int seat, long promptId, String kind, String title, List<OptionView> options,
            List<OptionView> allOptions, boolean searchable, CardView sourceCard, Selection selection) {
        long revision = acceptedNow();
        var answer = new CompletableFuture<Integer>();
        var prompt = new PromptView(promptId, revision, seat, kind, title, options, searchable, allOptions.size(),
                sourceCard, selection);
        publishWaiting(new PendingPrompt(promptId, revision, seat, prompt, allOptions, answer));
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

    /**
     * Records that a person gives up their seat. The request is applied on the match thread: at once when the engine is
     * waiting on a prompt, otherwise at its next prompt. A seat that already asked changes nothing.
     */
    void concede(int seat) {
        CompletableFuture<Integer> waiting = null;
        monitor.lock();
        try {
            if (failure != null) {
                throw new EngineUnavailable("The match stopped after an engine error.");
            }
            if (FINISHED.equals(status)) {
                throw new IllegalChoice("The match is over.");
            }
            if (!requested.add(seat)) {
                return;
            }
            conceding.add(seat);
            if (pending != null) {
                waiting = pending.answer();
                pending = null;
                status = RUNNING;
                changed.signalAll();
            }
        } finally {
            monitor.unlock();
        }
        if (waiting != null) {
            waiting.complete(WAKE);
        }
    }

    /** Takes the next seat that asked to concede, or null. Under the monitor, so a request is never lost. */
    private Integer nextConcession() {
        monitor.lock();
        try {
            return conceding.poll();
        } finally {
            monitor.unlock();
        }
    }

    /** Writes a concession to the journal before it is applied, as a choice is written before the engine moves on. */
    private void journalConcession(int seat, long promptId) {
        journal.append(matchId, new JournalEntry(Math.toIntExact(acceptedNow() + 1), seat, promptId,
                CONCEDE_OPTION, CONCEDE_KEY));
        incrementAccepted();
    }

    /** Forge's own concession: the seat loses, and Forge removes it at its next state check. The rest of the game goes on. */
    private void applyConcession(int seat) {
        Player player = playerAt(seat);
        if (!player.hasLost()) {
            player.concede();
        }
    }

    private Player playerAt(int seat) {
        return projector.player(seat);
    }

    /** Seats whose player has not lost, by concession or otherwise. */
    private int seatsInGame() {
        int count = 0;
        for (int seat = 0; seat < seats.size(); seat++) {
            if (!playerAt(seat).hasLost()) {
                count++;
            }
        }
        return count;
    }

    private static boolean isConcession(JournalEntry entry, long promptId) {
        return entry.optionId() == CONCEDE_OPTION && CONCEDE_KEY.equals(entry.optionKey())
                && entry.promptId() == promptId;
    }

    private ReplayDivergence diverged(String message) {
        var divergence = new ReplayDivergence(message);
        fail(divergence);
        return divergence;
    }

    private int replayChoice(JournalEntry entry, int seat, long promptId, List<OptionView> options) {
        boolean sameDecision = entry.seat() == seat
                && entry.promptId() == promptId
                && entry.optionId() >= 0 && entry.optionId() < options.size()
                && optionKey(options.get(entry.optionId())).equals(entry.optionKey());
        if (!sameDecision) {
            var divergence = new ReplayDivergence("The game asked prompt " + promptId + " of seat " + seat
                    + " in a different state than the journal recorded at choice " + entry.seq() + ".");
            fail(divergence);
            throw divergence;
        }
        incrementAccepted();
        return entry.optionId();
    }

    /**
     * Accepts one choice from a seat. The seat must owe the pending prompt, the choice must echo it, and the option
     * must be one it offered. The journal write comes first; if it fails, nothing changes and the error propagates.
     * Returns the frame current at acceptance, so the caller can wait for the engine's next published step.
     */
    long accept(int seat, long revision, long promptId, int optionId, JournalWriter writer) {
        CompletableFuture<Integer> answer;
        long acceptedAt;
        monitor.lock();
        try {
            if (pending == null) {
                throw notWaiting();
            }
            if (pending.seat() != seat) {
                throw new IllegalChoice("Another seat owes this decision.");
            }
            if (revision != pending.revision() || promptId != pending.promptId()) {
                throw new StaleChoice();
            }
            List<OptionView> options = pending.allOptions();
            if (optionId < 0 || optionId >= options.size()) {
                throw new IllegalChoice("That option was not offered.");
            }
            writer.write(new JournalEntry(Math.toIntExact(accepted + 1), seat, promptId, optionId,
                    optionKey(options.get(optionId))));
            accepted++;
            answer = pending.answer();
            pending = null;
            status = RUNNING;
            acceptedAt = frame;
            changed.signalAll();
        } finally {
            monitor.unlock();
        }
        answer.complete(optionId);
        return acceptedAt;
    }

    /** Caps on a search answer. A browser asks for about fifty names. */
    private static final int DEFAULT_SEARCH_LIMIT = 50;
    private static final int MAX_SEARCH_LIMIT = 100;

    /**
     * Matching options of the pending prompt, for a searchable prompt's search box. It reads the pending prompt's full
     * option list and never touches Forge. A stale prompt id, or a seat that does not owe the decision, is rejected.
     */
    List<OptionView> search(int seat, long promptId, String query, int limit) {
        monitor.lock();
        try {
            PendingPrompt owed = pending;
            if (owed == null) {
                throw notWaiting();
            }
            if (owed.seat() != seat) {
                throw new IllegalChoice("Another seat owes this decision.");
            }
            if (owed.promptId() != promptId) {
                throw new StaleChoice();
            }
            return matching(owed.allOptions(), query, limit);
        } finally {
            monitor.unlock();
        }
    }

    /** Case-insensitive matches, names that start with the query first, capped to the limit. */
    static List<OptionView> matching(List<OptionView> options, String query, int limit) {
        int cap = limit <= 0 ? DEFAULT_SEARCH_LIMIT : Math.min(limit, MAX_SEARCH_LIMIT);
        String needle = query == null ? "" : query.strip().toLowerCase(java.util.Locale.ROOT);
        if (needle.isEmpty()) {
            return List.copyOf(options.subList(0, Math.min(cap, options.size())));
        }
        var prefix = new ArrayList<OptionView>();
        var rest = new ArrayList<OptionView>();
        for (OptionView option : options) {
            String label = option.label().toLowerCase(java.util.Locale.ROOT);
            if (label.startsWith(needle)) {
                prefix.add(option);
            } else if (label.contains(needle)) {
                rest.add(option);
            }
        }
        var found = new ArrayList<OptionView>(Math.min(cap, prefix.size() + rest.size()));
        for (OptionView option : prefix) {
            if (found.size() >= cap) {
                return List.copyOf(found);
            }
            found.add(option);
        }
        for (OptionView option : rest) {
            if (found.size() >= cap) {
                break;
            }
            found.add(option);
        }
        return List.copyOf(found);
    }

    /** The card names in a seat's own deck lists: its mainboard, commanders and companion. */
    java.util.Set<String> deckCardNames(int seat) {
        SeatSpec spec = seats.get(seat);
        var names = new java.util.LinkedHashSet<String>();
        for (var ref : spec.deck().mainboard()) {
            names.add(ref.name());
        }
        for (var ref : spec.deck().commanders()) {
            names.add(ref.name());
        }
        if (spec.deck().companion() != null) {
            names.add(spec.deck().companion().name());
        }
        return names;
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
            if (settled[0] != null) {
                System.arraycopy(addFrame(settled.clone()), 0, settled, 0, settled.length);
            }
            changed.signalAll();
        } finally {
            monitor.unlock();
        }
        if (waiting != null) {
            waiting.completeExceptionally(new MatchAborted());
        }
        LOG.log(System.Logger.Level.ERROR, "Match " + matchId + " stopped", failure);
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

    /** A seat's full public log once the match is over; null while it is still going. */
    List<LogLine> transcript(int seat) {
        monitor.lock();
        try {
            return transcripts == null ? null : transcripts.get(seat);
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

    /**
     * Waits until the engine has stepped past the frame atFrame, that is a frame was published since or the match left
     * RUNNING, or until timeout. Returns the newest view for the seat: the step's own frame, or the running placeholder
     * when the engine has not published yet. Empty when the seat has no view at all.
     */
    Optional<MatchView> awaitStepAfter(int seat, long atFrame, Duration timeout) {
        long nanos = timeout.toNanos();
        monitor.lock();
        try {
            try {
                while (frame == atFrame && RUNNING.equals(status) && nanos > 0) {
                    nanos = changed.awaitNanos(nanos);
                }
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            }
            return Optional.ofNullable(newestView(seat, atFrame));
        } finally {
            monitor.unlock();
        }
    }

    /**
     * The view of the newest frame for the seat when the engine has published past atFrame; otherwise the running
     * placeholder, so the caller never receives the prompt the choice just answered. Called under the monitor.
     */
    private MatchView newestView(int seat, long atFrame) {
        Frame newest = frames.peekLast();
        if (frame > atFrame && newest != null && newest.views()[seat] != null) {
            return newest.views()[seat];
        }
        return snapshot(seat);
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

    /**
     * Waits for the first published view after the given frame: a settled one or a step of the engine's work. Each
     * frame is returned once, in order, so a bot's turn plays out step by step. Empty on timeout.
     */
    Optional<MatchView> awaitFrameAfter(int seat, long sinceFrame, Duration timeout) {
        long nanos = timeout.toNanos();
        monitor.lock();
        try {
            while (true) {
                for (Frame published : frames) {
                    if (published.number() > sinceFrame && published.views()[seat] != null) {
                        return Optional.of(published.views()[seat]);
                    }
                }
                if (nanos <= 0) {
                    return Optional.empty();
                }
                nanos = changed.awaitNanos(nanos);
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return Optional.empty();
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
        for (int seat = 0; seat < seats.size(); seat++) {
            built.add(fixture == null ? resolver.build(seats.get(seat).deck()) : new Deck("Fixture deck " + (seat + 1)));
        }
        boolean commander = !built.get(0).getCommanders().isEmpty();
        var players = new ArrayList<RegisteredPlayer>();
        for (int seat = 0; seat < seats.size(); seat++) {
            SeatSpec spec = seats.get(seat);
            Deck deck = built.get(seat);
            RegisteredPlayer registered = commander ? RegisteredPlayer.forCommander(deck) : new RegisteredPlayer(deck);
            players.add(registered.setPlayer(spec.human()
                    ? new HumanController.Seat(spec.name(), this, seat)
                    : BotSettings.of(spec.botLevel()).lobby(spec.name())));
        }
        var rules = new GameRules(commander ? GameType.Commander : GameType.Constructed);
        if (commander) {
            rules.setAppliedVariants(Set.of(GameType.Commander));
        }
        return new Match(rules, players, "ManaForge " + matchId);
    }

    private void finish() {
        if (replay != null && !replay.isEmpty()) {
            fail(new ReplayDivergence("The journal holds choices the game never asked for."));
            return;
        }
        MatchView[] views = projectAll(FINISHED, null);
        keepTranscripts();
        journal.finish(matchId, views[0].winnerSeat());
        publish(FINISHED, views, acceptedNow());
    }

    /** Runs on the match thread at game over, while Forge is still held, so the full logs are read in one place. */
    private void keepTranscripts() {
        var lines = new ArrayList<List<LogLine>>();
        for (int seat = 0; seat < seats.size(); seat++) {
            lines.add(projector.fullLog(game, seat));
        }
        monitor.lock();
        try {
            transcripts = List.copyOf(lines);
        } finally {
            monitor.unlock();
        }
    }

    private void publishWaiting(PendingPrompt prompt) {
        MatchView[] views = projectAll(WAITING, prompt.view());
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
            System.arraycopy(addFrame(views), 0, settled, 0, settled.length);
            changed.signalAll();
        } finally {
            monitor.unlock();
        }
    }

    /** Stamps a view set with the next frame number and keeps it for watchers. Under the monitor. */
    private MatchView[] addFrame(MatchView[] views) {
        frame++;
        var stamped = new MatchView[views.length];
        for (int seat = 0; seat < views.length; seat++) {
            stamped[seat] = views[seat] == null ? null : ViewProjector.withFrame(views[seat], frame);
        }
        frames.addLast(new Frame(frame, stamped));
        while (frames.size() > FRAMES_KEPT) {
            frames.removeFirst();
        }
        return stamped;
    }

    /**
     * Publishes the board as it stands while the engine keeps working: a turn starting, a land, a spell, attackers,
     * blockers, combat damage. Without these frames a bot's whole turn reached the table as one jump. Nothing is
     * shown during a recovery replay or in a fixture, and the engine never waits for a watcher.
     */
    private void showProgress() {
        if (fixture != null || (replay != null && !replay.isEmpty()) || game == null) {
            return;
        }
        MatchView[] views = projectAll(RUNNING, null);
        monitor.lock();
        try {
            if (failure != null || settled[0] == null || !RUNNING.equals(status)) {
                return;
            }
            addFrame(views);
            changed.signalAll();
        } finally {
            monitor.unlock();
        }
    }

    /** Forge's game events that change what the table shows. Called on the match thread, under EngineLock. */
    private final class Progress {
        @com.google.common.eventbus.Subscribe
        public void on(forge.game.event.GameEvent event) {
            if (event instanceof forge.game.event.GameEventTurnBegan
                    || event instanceof forge.game.event.GameEventLandPlayed
                    || event instanceof forge.game.event.GameEventSpellAbilityCast
                    || event instanceof forge.game.event.GameEventSpellResolved
                    || event instanceof forge.game.event.GameEventAttackersDeclared
                    || event instanceof forge.game.event.GameEventBlockersDeclared
                    || event instanceof forge.game.event.GameEventCombatEnded) {
                showProgress();
            } else if (event instanceof forge.game.event.GameEventPlayerDamaged
                    || event instanceof forge.game.event.GameEventCardDamaged) {
                var phases = game.getPhaseHandler();
                String step = phases.getTurn() + ":" + phases.getPhase();
                if (phases.inCombat() && !step.equals(damageShown)) {
                    damageShown = step;
                    showProgress();
                }
            }
        }
    }

    /** One view per seat, in seat order. The prompt is attached only to the seat that owes it. */
    private MatchView[] projectAll(String newStatus, PromptView prompt) {
        long revision = acceptedNow();
        var views = new MatchView[seats.size()];
        for (int seat = 0; seat < views.length; seat++) {
            views[seat] = projector.project(game, seat, revision, newStatus, prompt);
        }
        return views;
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

    static List<OptionView> optionsOf(List<Offer> offers, Function<Card, CardView> cards) {
        var options = new ArrayList<OptionView>(offers.size());
        for (int id = 0; id < offers.size(); id++) {
            Offer offer = offers.get(id);
            CardView card = offer.shown() == null ? null : cards.apply(offer.shown());
            options.add(new OptionView(id, offer.kind(), offer.label(), offer.cardId(), card));
        }
        return List.copyOf(options);
    }

    /** Stable fingerprint of an offered option. The journal stores it so a replay can prove it reached the same decision. */
    static String optionKey(OptionView option) {
        return option.kind() + "|" + option.label() + "|" + (option.cardId() == null ? "" : option.cardId());
    }
}
