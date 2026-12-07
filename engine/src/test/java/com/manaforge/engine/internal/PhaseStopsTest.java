package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/** Phase stops the person sets: a stop asks them at that step, even with nothing to play and while passing the turn. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class PhaseStopsTest {

    private static final DeckSpec FORESTS = new DeckSpec("Forests", List.of(card("Forest", 40)), List.of());

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aStopAtTheBotsUpkeepAsksThePersonEvenThroughPassTurn() {
        MatchView view = toPriority(engine, engine.start(match("stop-upkeep", 11, FORESTS, basicDeck("Bot"))));
        int bot = 1 - view.seat();
        view = act(engine, view, "Stop at Beginning: off");
        assertThat(labels(view)).contains("Stop at Beginning: on");
        view = act(engine, view, "Pass turn");

        int turn = view.turn();
        for (int i = 0; i < 400 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind()) && view.activeSeat() == bot) {
                break;
            }
            assertThat(view.turn()).as("the person's next turn came without a stop on the bot's turn").isLessThanOrEqualTo(turn + 1);
            view = answerFirst(engine, view);
        }

        assertThat(view.prompt()).as("asked at the bot's beginning step").isNotNull();
        assertThat(view.activeSeat()).isEqualTo(bot);
        assertThat(view.phase()).isIn("UNTAP", "UPKEEP", "DRAW");
    }

    @Test
    void passTurnWithoutAStopGoesStraightToThePersonsNextMain() {
        MatchView view = toPriority(engine, engine.start(match("no-stop", 13, FORESTS, basicDeck("Bot"))));
        int me = view.seat();
        int bot = 1 - me;
        int turn = view.turn();
        view = act(engine, view, "Pass turn");

        for (int i = 0; i < 400 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind()) && view.activeSeat() == me && view.turn() > turn) {
                break;
            }
            assertThat(view.activeSeat()).as("asked on the bot's turn without a stop").isNotEqualTo(bot);
            view = answerFirst(engine, view);
        }

        assertThat(view.turn()).isGreaterThan(turn);
        assertThat(view.phase()).isEqualTo("MAIN1");
    }

    @Test
    void aStopCanBeTakenOffAgain() {
        MatchView view = toPriority(engine, engine.start(match("stop-toggle", 17, FORESTS, basicDeck("Bot"))));
        view = act(engine, view, "Stop at End Step: off");
        assertThat(labels(view)).contains("Stop at End Step: on");
        view = act(engine, view, "Stop at End Step: on");
        assertThat(labels(view)).contains("Stop at End Step: off");
    }
}
