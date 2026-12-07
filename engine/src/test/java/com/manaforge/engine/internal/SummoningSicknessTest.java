package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Summoning sickness is a public state: both seats see the marker on a creature that its controller has not controlled
 * continuously since their most recent turn began, and it clears on that controller's next turn. Haste exempts a
 * creature from it from the moment it enters.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class SummoningSicknessTest {

    private static final int MAX_STEPS = 400;

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aCreatureCastThisTurnIsSickForBothSeatsAndWellOnItsControllersNextTurn() {
        DeckSpec mine = new DeckSpec("Sick", List.of(card("Forest", 22), card("Grizzly Bears", 4)), List.of());
        MatchView view = toPriority(engine, engine.start(match("summoning-sick", 7, mine, basicDeck("Bot"))));

        view = castAndResolve(view, "Grizzly Bears");

        // The controller and the opponent both see the same public state.
        assertThat(battlefield(view, 0, "Grizzly Bears").summoningSick())
                .as("a creature cast this turn is sick for its controller").isTrue();
        assertThat(battlefield(engine.view(view.matchId(), 1), 0, "Grizzly Bears").summoningSick())
                .as("summoning sickness is public, so the opponent sees it too").isTrue();

        // Off the battlefield there is no such state, even for a creature card.
        assertThat(view.players().get(0).hand()).allMatch(card -> !card.summoningSick());
        assertThat(view.players().get(0).battlefield()).filteredOn(card -> "Forest".equals(card.name()))
                .allMatch(card -> !card.summoningSick());

        // Passing the turn brings the seat back at its own next main phase, where the creature is no longer sick.
        view = answerUntil(view, state -> labels(state).contains("Pass turn"));
        view = act(engine, view, "Pass turn");
        assertThat(battlefield(view, 0, "Grizzly Bears").summoningSick())
                .as("no longer sick once its controller's next turn begins").isFalse();
    }

    @Test
    void aHasteCreatureIsNeverSick() {
        DeckSpec mine = new DeckSpec("Hasty", List.of(card("Mountain", 22), card("Raging Goblin", 4)), List.of());
        MatchView view = toPriority(engine, engine.start(match("summoning-haste", 9, mine, basicDeck("Bot"))));

        view = castAndResolve(view, "Raging Goblin");

        assertThat(battlefield(view, 0, "Raging Goblin").summoningSick())
                .as("haste exempts the creature from summoning sickness").isFalse();
        assertThat(battlefield(engine.view(view.matchId(), 1), 0, "Raging Goblin").summoningSick()).isFalse();
    }

    // --- driving the match ------------------------------------------------------------------------------------

    /** Plays lands and answers until the named creature is on the battlefield for seat 0. */
    private MatchView castAndResolve(MatchView start, String name) {
        return answerUntil(start, state -> controls(state, 0, name));
    }

    /**
     * Answers prompts until done is true. A cast of the creature in play wins over a land, a land over passing priority,
     * and passing priority over the first option, so the turn is not passed by accident.
     */
    private MatchView answerUntil(MatchView start, Predicate<MatchView> done) {
        MatchView view = start;
        for (int step = 0; step < MAX_STEPS && view.prompt() != null && !done.test(view); step++) {
            view = engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), answer(view).id());
        }
        assertThat(done.test(view)).as("the scenario reached its target").isTrue();
        return view;
    }

    private static OptionView answer(MatchView view) {
        return view.prompt().options().stream()
                .filter(option -> option.label().startsWith("Cast "))
                .findFirst()
                .or(() -> view.prompt().options().stream()
                        .filter(option -> "play_land".equals(option.kind())).findFirst())
                .or(() -> view.prompt().options().stream()
                        .filter(option -> "Pass priority".equals(option.label())).findFirst())
                .orElseGet(() -> view.prompt().options().get(0));
    }

    private static boolean controls(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream()
                .anyMatch(card -> card.name().equals(name) && card.controllerSeat() == seat);
    }

    private static CardView battlefield(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream()
                .filter(card -> card.name().equals(name) && card.controllerSeat() == seat)
                .findFirst()
                .orElseThrow(() -> new AssertionError(name + " is not on seat " + seat + "'s battlefield"));
    }
}
