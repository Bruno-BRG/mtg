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
import static org.assertj.core.api.Assertions.assertThat;

/** "Pass turn" passes every step until the seat's own next main phase, with nothing on the stack to answer. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class PassTurnTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void passTurnStopsAtTheSeatsNextMainPhaseAndAskesNothingInBetween() {
        DeckSpec islands = new DeckSpec("Islands", List.of(card("Island", 40)), List.of());
        MatchView view = engine.start(match("pass-turn", 6, islands, basicDeck("Bot")));
        for (int i = 0; i < 10 && view.prompt() != null && !"priority".equals(view.prompt().kind()); i++) {
            view = answerFirst(engine, view);
        }
        // Walk to the seat's first main phase where a land is offered.
        for (int i = 0; i < 100 && !(myMainWithLand(view)); i++) {
            view = answerFirst(engine, view);
        }
        assertThat(myMainWithLand(view)).as("seat reaches its own main phase with a land to play").isTrue();

        int turn = view.turn();
        view = act(engine, view, "Pass turn");

        // The next question the seat gets is its own main phase two turns on, not any step in between.
        assertThat(view.prompt()).isNotNull();
        assertThat(view.turn()).isEqualTo(turn + 2);
        assertThat(view.phase()).isEqualTo("MAIN1");
        assertThat(view.activeSeat()).isEqualTo(view.seat());
        assertThat(labels(view)).contains("Play Island");
    }

    private static boolean myMainWithLand(MatchView view) {
        return view.prompt() != null
                && "priority".equals(view.prompt().kind())
                && view.activeSeat() == view.seat()
                && view.phase().startsWith("MAIN")
                && labels(view).contains("Play Island");
    }
}
