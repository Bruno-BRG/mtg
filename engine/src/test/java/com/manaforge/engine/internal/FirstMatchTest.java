package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/** A full match from two decks to game over, with timings for the first prompt and the whole match. */
@Timeout(value = 15, unit = TimeUnit.MINUTES)
class FirstMatchTest {

    private static final int MAX_DECISIONS = 50_000;

    @Test
    void aMatchFromTwoDecksRunsToGameOver() {
        var engine = engine(new EngineTestKit.InMemoryJournal());

        long started = System.nanoTime();
        MatchView view = engine.start(match("first", 2026, basicDeck("Red"), basicDeck("Green")));
        long firstPrompt = System.nanoTime() - started;

        int decisions = 1;
        while (view.prompt() != null && decisions < MAX_DECISIONS) {
            view = answerFirst(engine, view);
            decisions++;
        }
        long whole = System.nanoTime() - started;

        System.out.printf("TIMING first prompt: %.1f ms%n", firstPrompt / 1e6);
        System.out.printf("TIMING first match: %.1f ms over %d decisions, status %s%n", whole / 1e6, decisions, view.status());
        assertThat(view.prompt()).isNull();
        assertThat(view.finished()).isTrue();
        assertThat(view.status()).isEqualTo("finished");
    }
}
