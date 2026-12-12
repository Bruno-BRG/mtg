package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * What a match leaves behind once it is over. A finished match drops its Forge game and the frames kept for watchers,
 * but keeps the views and the log it must still answer. An abandoned match is released outright and is never rebuilt.
 */
@Timeout(value = 5, unit = TimeUnit.MINUTES)
class MatchReleaseTest {

    private static final String FINISHED = "release-finished";
    private static final String ABANDONED = "release-abandoned";
    private static final String STOPPED = "release-stopped";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void aFinishedMatchDropsItsGameAndFramesButKeepsItsViewAndLog() throws Exception {
        ForgeMatchEngine testEngine = engine(journal);
        toPriority(testEngine, testEngine.start(match(FINISHED, 31, basicDeck("Mine"), basicDeck("Bot"))));
        MatchView finished = testEngine.concede(FINISHED, 0);

        // The match thread drops the game just after it publishes the end, so wait for the release.
        MatchRuntime runtime = testEngine.runtime(FINISHED);
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (!runtime.forgeReleased() && System.nanoTime() < deadline) {
            Thread.sleep(10);
        }

        assertThat(runtime.forgeReleased()).as("the Forge game is freed").isTrue();
        assertThat(testEngine.view(FINISHED, 0)).isEqualTo(finished);
        assertThat(testEngine.transcript(FINISHED, 0)).isNotEmpty();
        // The stream still learns the match ended even though the frames were dropped with the game.
        assertThat(testEngine.awaitChange(FINISHED, 0, finished.frame() - 1, Duration.ofMillis(150)))
                .contains(finished);
    }

    @Test
    void aReleasedAbandonedMatchIsNotRebuiltFromItsJournal() {
        ForgeMatchEngine testEngine = engine(journal);
        toPriority(testEngine, testEngine.start(match(ABANDONED, 32, basicDeck("Mine"), basicDeck("Bot"))));
        journal.setStatus(ABANDONED, "abandoned");

        testEngine.release(ABANDONED);
        testEngine.release(ABANDONED);

        assertThat(testEngine.runtime(ABANDONED)).as("the runtime is removed from memory").isNull();
        assertThatThrownBy(() -> testEngine.view(ABANDONED, 0)).isInstanceOf(EngineUnavailable.class);
    }

    @Test
    void aMatchStoppedBeforeItsFirstDecisionAnswersAnErrorView() {
        ForgeMatchEngine testEngine = engine(journal, game -> {
            throw new IllegalStateException("the fixture failed to arrange the game");
        });

        MatchView view = testEngine.start(match(STOPPED, 33, basicDeck("Mine"), basicDeck("Bot")));

        assertThat(view.status()).isEqualTo("error");
        assertThat(view.players()).isEmpty();
        assertThat(testEngine.view(STOPPED, 0).status()).isEqualTo("error");
    }
}
