package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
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

/**
 * Reproduction: a seat holding an Island is offered its land drop on each of its own main phases, turn after turn,
 * whichever seat starts. Several seeds, because the coin flip decides who starts.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class LandDropTest {

    private static final String LAND = "Play Island";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void theSeatIsOfferedItsLandDropOnEveryOwnMainPhase() {
        DeckSpec islands = new DeckSpec("Islands", List.of(card("Island", 40)), List.of());
        List<String> trace = new ArrayList<>();
        List<String> problems = new ArrayList<>();
        for (long seed = 1; seed <= 6; seed++) {
            playOut(islands, seed, trace, problems);
        }
        assertThat(trace).anyMatch(line -> line.contains(" turn 3 ") && line.contains(" MAIN"));
        assertThat(problems).as(String.join("\n", problems) + "\n--- trace ---\n" + String.join("\n", trace)).isEmpty();
    }

    private void playOut(DeckSpec islands, long seed, List<String> trace, List<String> problems) {
        String tag = "seed=" + seed + " ";
        MatchView view = engine.start(match("land-drop-" + seed, seed, islands, basicDeck("Bot")));
        for (int i = 0; i < 10 && view.prompt() != null && !"priority".equals(view.prompt().kind()); i++) {
            view = answerFirst(engine, view);
        }
        int landPlayedOnTurn = -1;
        for (int step = 0; step < 300 && !view.finished() && view.turn() <= 8; step++) {
            if (view.prompt() == null) {
                trace.add(tag + "turn " + view.turn() + " " + view.phase() + ": no prompt, status " + view.status());
                return;
            }
            int me = view.seat();
            PlayerView self = view.players().stream().filter(player -> player.seat() == me).findFirst().orElseThrow();
            boolean holdsIsland = self.hand().stream().anyMatch(c -> "Island".equals(c.name()));
            boolean myMain = view.activeSeat() == me
                    && view.phase().startsWith("MAIN")
                    && "priority".equals(view.prompt().kind());
            if (myMain) {
                boolean offered = labels(view).contains(LAND);
                String where = tag + "turn " + view.turn() + " " + view.phase();
                trace.add(where + " hand=" + self.handSize() + " holdsIsland=" + holdsIsland
                        + " landPlayedThisTurn=" + (landPlayedOnTurn == view.turn()) + " offered=" + offered
                        + " options=" + labels(view));
                if (holdsIsland && landPlayedOnTurn != view.turn() && !offered) {
                    problems.add(where + ": Island in hand but " + LAND + " not offered");
                }
                if (offered && landPlayedOnTurn == view.turn()) {
                    problems.add(where + ": " + LAND + " offered after a land was already played this turn");
                }
                if (offered) {
                    landPlayedOnTurn = view.turn();
                    view = act(engine, view, LAND);
                    continue;
                }
            }
            view = answerFirst(engine, view);
        }
    }
}
