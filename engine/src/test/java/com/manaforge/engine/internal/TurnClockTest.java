package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.LongSupplier;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static com.manaforge.engine.internal.EngineTestKit.bot;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The chess clock end to end, through MatchEngine only: a timed prompt, a debit journaled with the answer, a
 * flag-fall journaled like a concession, and a restart that restores banks from the journal instead of the wall.
 * Time is a pinned supplier the test advances by hand, so nothing sleeps for the bank itself.
 */
@Timeout(value = 3, unit = TimeUnit.MINUTES)
class TurnClockTest {

    /** A monotonic time source the test drives explicitly. */
    static final class ManualTime implements LongSupplier {
        private long now;

        @Override
        public synchronized long getAsLong() {
            return now;
        }

        synchronized void advanceMillis(long millis) {
            now += TimeUnit.MILLISECONDS.toNanos(millis);
        }
    }

    private ForgeMatchEngine clockEngine(EngineTestKit.InMemoryJournal journal, ManualTime time, long graceNanos) {
        ForgeRuntime loaded = EngineTestKit.runtime();
        return new ForgeMatchEngine(journal, EngineTestKit.PRINTING, loaded, new DeckResolver(loaded),
                new ForgeProperties(EngineTestKit.RES_DIR, EngineTestKit.REVISION), null, time, graceNanos);
    }

    private MatchSpec clocked(String id, int bankSeconds) {
        return new MatchSpec(id, "table-" + id, 42,
                List.of(person("You", basicDeck("A")), bot(basicDeck("B"))), bankSeconds);
    }

    /** Waits until seat 0 owes a prompt whose clock is running, returning its view. */
    private MatchView awaitPrompt(ForgeMatchEngine testEngine, String id, MatchView from) {
        MatchView view = from;
        for (int i = 0; i < 40; i++) {
            if (view.prompt() != null && view.clock() != null && view.clock().enabled()
                    && view.clock().seats().stream().anyMatch(s -> s.seat() == 0 && s.running())) {
                return view;
            }
            view = testEngine.awaitChange(id, 0, view.frame(), Duration.ofSeconds(2)).orElse(view);
        }
        throw new AssertionError("No running clock prompt: " + view.prompt());
    }

    @Test
    void answeringDebitsBeyondGraceAndJournalsTheBankAfter() {
        var journal = new EngineTestKit.InMemoryJournal();
        var time = new ManualTime();
        var testEngine = clockEngine(journal, time, 0);
        MatchView view = testEngine.start(clocked("clock-debit", 20));
        view = awaitPrompt(testEngine, "clock-debit", view);

        assertThat(view.clock().enabled()).isTrue();
        assertThat(view.clock().seats()).extracting(s -> s.remainingMs())
                .containsExactly(20_000L, null);
        time.advanceMillis(2_500);
        long promptId = view.prompt().promptId();
        testEngine.submit("clock-debit", 0, view.revision(), promptId, 0);

        List<JournalEntry> entries = journal.entries("clock-debit");
        JournalEntry answered = entries.stream().filter(e -> e.promptId() == promptId).findFirst().orElseThrow();
        assertThat(answered.bankAfterMs()).as("bank after answering 2.5s beyond a zero grace").isNotNull();
        assertThat(answered.bankAfterMs()).isBetween(17_000L, 17_600L);
        assertThat(entries.stream().map(JournalEntry::bankAfterMs).filter(java.util.Objects::nonNull).count())
                .isEqualTo(entries.size());
    }

    @Test
    void lettingTheBankRunOutForfeitsAsAJournaledTimeout() {
        var journal = new EngineTestKit.InMemoryJournal();
        var time = new ManualTime();
        var testEngine = clockEngine(journal, time, 0);
        MatchView view = testEngine.start(clocked("clock-flag", 1));
        view = awaitPrompt(testEngine, "clock-flag", view);
        long promptId = view.prompt().promptId();
        long revision = view.revision();
        time.advanceMillis(5_000);

        // The parked prompt expires on its own: the view settles without any submit from us.
        MatchView settled = untilSettled(testEngine, "clock-flag", view);
        assertThat(settled.clock().seats().get(0).remainingMs()).isZero();

        List<JournalEntry> entries = journal.entries("clock-flag");
        JournalEntry timeout = entries.stream()
                .filter(e -> "__timeout__".equals(e.optionKey())).findFirst().orElseThrow();
        assertThat(timeout.seat()).isZero();
        assertThat(timeout.promptId()).isEqualTo(promptId);
        assertThat(timeout.bankAfterMs()).isZero();

        // A late answer to the expired prompt is stale, exactly like any raced choice.
        assertThatThrownByStale(testEngine, "clock-flag", revision, promptId);

        // A restart replays the flag-fall: seat 0 has lost, banks restored from the journal, clock still off-free.
        var restarted = clockEngine(journal, new ManualTime(), 0);
        MatchView rebuilt = restarted.view("clock-flag", 0);
        assertThat(rebuilt.clock().seats().get(0).remainingMs()).isZero();
        assertThat(rebuilt.finished()).as("the flag-fall ended the two-seat match").isTrue();
        assertThat(rebuilt.winnerSeat()).isEqualTo(1);

        // Every entry before the timeout carries its bank snapshot, so recovery never recomputes wall time.
        assertThat(entries.stream().filter(e -> !"__timeout__".equals(e.optionKey()))
                .allMatch(e -> e.bankAfterMs() != null)).isTrue();
    }

    @Test
    void bankSurvivesARestartFromTheLastJournaledSnapshot() {
        var journal = new EngineTestKit.InMemoryJournal();
        var time = new ManualTime();
        var testEngine = clockEngine(journal, time, 0);
        MatchView view = testEngine.start(clocked("clock-restart", 20));
        view = answerFirst(testEngine, awaitPrompt(testEngine, "clock-restart", view));
        time.advanceMillis(1_000);
        view = answerFirst(testEngine, awaitPrompt(testEngine, "clock-restart", view));

        var restarted = clockEngine(journal, new ManualTime(), 0);
        MatchView rebuilt = restarted.view("clock-restart", 0);
        assertThat(rebuilt.clock().enabled()).isTrue();
        assertThat(rebuilt.clock().seats().get(0).remainingMs())
                .as("restored from the last bankAfterMs, not recomputed").isLessThan(20_000L);
        assertThat(rebuilt.clock().seats().get(1).remainingMs()).isNull();
    }

    @Test
    void aMatchWithoutAClockParksIndefinitelyAsBefore() {
        var journal = new EngineTestKit.InMemoryJournal();
        var testEngine = engine(journal);
        MatchView view = testEngine.start(clocked("clock-off", 0));
        assertThat(view.clock()).isNotNull();
        assertThat(view.clock().enabled()).isFalse();
        assertThat(view.clock().seats()).isEmpty();
        // Answering still journals a null bank: pre-clock and clock-off matches replay unchanged.
        MatchView answered = answerFirst(testEngine, view);
        assertThat(journal.entries("clock-off")).allSatisfy(
                e -> assertThat(e.bankAfterMs()).isNull());
        assertThat(answered.prompt()).isNotNull();
    }

    @Test
    void aFailedJournalWriteLeavesTheBankUntouched() {
        var journal = new EngineTestKit.InMemoryJournal();
        var time = new ManualTime();
        var testEngine = clockEngine(journal, time, 0);
        MatchView view = awaitPrompt(testEngine, "clock-write", testEngine.start(clocked("clock-write", 20)));
        MatchRuntime runtime = testEngine.runtime("clock-write");
        assertThat(runtime.bankAt(0)).isEqualTo(TimeUnit.SECONDS.toNanos(20));

        time.advanceMillis(2_500);
        journal.failNextAppends(1);
        assertThatThrownBy(() -> testEngine.submit("clock-write", 0, view.revision(), view.prompt().promptId(), 0))
                .isInstanceOf(IllegalStateException.class);
        assertThat(runtime.bankAt(0)).as("a choice that was not journaled did not move the clock")
                .isEqualTo(TimeUnit.SECONDS.toNanos(20));

        testEngine.submit("clock-write", 0, view.revision(), view.prompt().promptId(), 0);
        assertThat(runtime.bankAt(0)).isBetween(TimeUnit.SECONDS.toNanos(17), TimeUnit.SECONDS.toNanos(17_600));
    }

    @Test
    void aFlagFallThatCannotBeJournaledStopsTheMatchInsteadOfSpinning() throws Exception {
        var journal = new EngineTestKit.InMemoryJournal();
        var time = new ManualTime();
        var testEngine = clockEngine(journal, time, 0);
        MatchView view = testEngine.start(clocked("clock-stuck", 1));
        // Every flag-fall write is refused from here on. With a spent bank the wait must not spin on get(0).
        journal.failNextAppends(10_000);
        view = awaitPrompt(testEngine, "clock-stuck", view);
        time.advanceMillis(5_000);

        MatchView stopped = view;
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
        while (!"error".equals(stopped.status()) && System.nanoTime() < deadline) {
            stopped = testEngine.awaitChange("clock-stuck", 0, stopped.frame(), Duration.ofSeconds(5)).orElse(stopped);
            if (!"error".equals(stopped.status())) {
                Thread.sleep(50);
            }
        }

        assertThat(stopped.status()).isEqualTo("error");
        assertThat(journal.status("clock-stuck")).isEqualTo("error");
        assertThat(journal.entries("clock-stuck")).as("nothing unjournaled was applied")
                .noneMatch(entry -> "__timeout__".equals(entry.optionKey()));
    }

    private MatchView untilSettled(ForgeMatchEngine testEngine, String id, MatchView from) {
        MatchView view = from;
        for (int i = 0; i < 40; i++) {
            if ("finished".equals(view.status()) || "error".equals(view.status())) {
                return view;
            }
            view = testEngine.awaitChange(id, 0, view.frame(), Duration.ofSeconds(2)).orElse(view);
        }
        return view;
    }

    private void assertThatThrownByStale(ForgeMatchEngine testEngine, String id, long revision, long promptId) {
        try {
            testEngine.submit(id, 0, revision, promptId, 0);
            throw new AssertionError("expected a stale choice");
        } catch (com.manaforge.engine.api.EngineExceptions.StaleChoice expected) {
            // The expired prompt is gone; a late answer must not move the game.
        } catch (com.manaforge.engine.api.EngineExceptions.IllegalChoice alsoFine) {
            // The match has moved past this prompt (or ended): refused either way, never applied.
        }
    }
}
