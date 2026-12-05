package com.manaforge.engine.internal;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.bot;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/**
 * A match that uses up its engine time budget stops and is recorded as an error. The engine lock is then free, so the
 * next match still runs to its end. A match needs one person seat, so the person answers with the first option.
 */
@Timeout(value = 5, unit = TimeUnit.MINUTES)
class MatchBudgetTest {

    private static final int MAX_ANSWERS = 50_000;

    @AfterEach
    void restoreTheDefaultBudgets() {
        EngineLock.setLimits(EngineLock.STEP_NANOS, EngineLock.MATCH_NANOS);
    }

    /** Any bot decision takes more than one nanosecond, so the first one after the limit is passed stops the match. */
    @Test
    void aStepPastItsBudgetStopsTheMatch() {
        EngineLock.setLimits(1L, EngineLock.MATCH_NANOS);
        var engine = engine(new EngineTestKit.InMemoryJournal());

        assertThat(playToTheEnd(engine, personAndBot("budget-step", 2026)).status()).isEqualTo("error");
    }

    @Test
    void aMatchPastItsTotalBudgetStopsAndTheNextMatchStillRuns() {
        var engine = engine(new EngineTestKit.InMemoryJournal());
        EngineLock.setLimits(EngineLock.STEP_NANOS, 1L);
        assertThat(playToTheEnd(engine, personAndBot("budget-total", 2027)).status()).isEqualTo("error");

        EngineLock.setLimits(EngineLock.STEP_NANOS, EngineLock.MATCH_NANOS);
        assertThat(playToTheEnd(engine, personAndBot("after-budget", 2028)).status()).isEqualTo("finished");
    }

    private static MatchSpec personAndBot(String matchId, long seed) {
        return matchSeats(matchId, seed, List.of(person("Ana", basicDeck("Red")), bot(basicDeck("Green"))));
    }

    /** Answers the person's prompts with the first option until the match stops or ends. */
    private static MatchView playToTheEnd(MatchEngine engine, MatchSpec spec) {
        MatchView view = engine.start(spec);
        for (int i = 0; i < MAX_ANSWERS && view.prompt() != null; i++) {
            view = answerFirst(engine, view);
        }
        return view;
    }
}
