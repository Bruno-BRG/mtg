package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toOpeningHand;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * A seat is not asked to pass step by step. It is asked at its own main phases when it can play something, and each time
 * something waits on the stack, so every person sees it and may answer before it resolves.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class AutoPassTest {

    /**
     * What an idle seat answers: the opening decisions, the discard it owes at a cleanup over seven cards (CR 514.1), and
     * "Resolve" while the bot's spells wait on the stack. Nothing else is asked of it.
     */
    private static final List<String> IDLE_KEYS =
            List.of("keep|", "mulligan|", "play_first|", "draw_first|", "choose_card|", "pass|Resolve|");

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aSeatWithNothingToDoIsOnlyAskedToDiscardAndToLetTheStackResolve() {
        // Thragtusk costs five and the deck holds no land, so this seat never has a play, an attack or a block.
        DeckSpec thragtusks = new DeckSpec("Thragtusks", List.of(card("Thragtusk", 40)), List.of());
        MatchView view = toOpeningHand(engine, engine.start(match("auto-pass-idle", 7, thragtusks, basicDeck("Bot"))));

        boolean resolved = false;
        for (int i = 0; i < 40 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind())) {
                // The only priority a seat with no play gets: the bot's spell on the stack, with Resolve its one answer.
                assertThat(labels(view)).containsExactly("Resolve", "Full control: off");
                assertThat(view.stack()).isNotEmpty();
                assertThat(view.prompt().title()).endsWith("is on the stack");
                resolved = true;
            } else {
                assertThat(view.prompt().kind()).isEqualTo("choose_card");
            }
            view = answerFirst(engine, view);
        }
        assertThat(resolved).as("the bot cast a spell and the seat saw it on the stack").isTrue();
        var mine = journal.entries("auto-pass-idle").stream().filter(entry -> entry.seat() == 0).toList();
        assertThat(mine).isNotEmpty();
        assertThat(mine).allMatch(entry -> IDLE_KEYS.stream().anyMatch(key -> entry.optionKey().startsWith(key)));
    }

    @Test
    void aPlayableLandStillStopsTheStep() {
        // Every card is a Forest, so the opening hand always holds one and the seat can play it.
        DeckSpec forests = new DeckSpec("Forests", List.of(card("Forest", 40)), List.of());
        MatchView view = toPriority(engine, engine.start(match("auto-pass-land", 7, forests, basicDeck("Bot"))));

        assertThat(labels(view)).anyMatch(label -> label.startsWith("Play Forest"));
    }

    @Test
    void aSeatHoldingAnInstantStopsOnlyAtItsMainPhasesAndOtherSeatsEndSteps() {
        // Opt can be cast at any step, so before this change the seat was asked at every step of every turn.
        DeckSpec opts = new DeckSpec("Opts", List.of(card("Island", 20), card("Opt", 20)), List.of());
        MatchView view = toPriority(engine, engine.start(match("auto-pass-stops", 4, opts, basicDeck("Bot"))));

        int endSteps = 0;
        for (int i = 0; i < 80 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind()) && view.stack().isEmpty()) {
                boolean myTurn = view.activeSeat() == view.seat();
                assertThat(myTurn ? view.phase().startsWith("MAIN") || "COMBAT_DECLARE_BLOCKERS".equals(view.phase())
                        : "END_OF_TURN".equals(view.phase()) || "COMBAT_DECLARE_BLOCKERS".equals(view.phase()))
                        .as("seat %s stopped at %s on turn %s", view.seat(), view.phase(), view.turn())
                        .isTrue();
                if (!myTurn && "END_OF_TURN".equals(view.phase())) {
                    endSteps++;
                }
            }
            // Lands go down, so an Island stays open for Opt; everything else is passed.
            var land = EngineTestKit.option(view, "Play Island");
            view = land.isPresent()
                    ? engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), land.get().id())
                    : answerFirst(engine, view);
        }
        assertThat(endSteps).as("the seat may still cast its instant at the bot's end step").isPositive();
    }
}
