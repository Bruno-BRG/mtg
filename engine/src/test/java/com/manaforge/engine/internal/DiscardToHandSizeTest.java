package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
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
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * At cleanup a seat over its hand limit (CR 514.1) chooses its own discards: the engine asks for each card, and the
 * card the seat names is the one that goes to the graveyard.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class DiscardToHandSizeTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void theSeatChoosesWhichCardGoesAtCleanup() {
        DeckSpec mixed = new DeckSpec("Mixed", List.of(card("Island", 20), card("Grizzly Bears", 20)), List.of());
        MatchView view = toPriority(engine, engine.start(match("discard-choice", 3, mixed, basicDeck("Bot"))));

        // Passing every main phase keeps each card in hand, so the hand grows past seven at a cleanup.
        for (int i = 0; i < 300 && !isDiscardPrompt(view); i++) {
            view = answerFirst(engine, view);
        }
        assertThat(isDiscardPrompt(view)).as("the seat is asked which cards to discard").isTrue();
        assertThat(view.prompt().seat()).isEqualTo(view.seat());

        int inHand = mine(view).hand().size();
        assertThat(labels(view)).as("every card in hand is a choice").hasSize(inHand);
        assertThat(labels(view)).allMatch(label -> label.startsWith("Discard "));
        if (inHand - 7 == 1) {
            assertThat(view.prompt().selection()).as("a single discard needs no counter").isNull();
        } else {
            assertThat(view.prompt().selection()).as("several discards report their progress").isNotNull();
        }

        // Name the Bears when they are in hand, so the test shows the seat's choice is what goes.
        OptionView chosen = view.prompt().options().stream()
                .filter(option -> "Discard Grizzly Bears".equals(option.label()))
                .findFirst()
                .orElse(view.prompt().options().get(0));
        String chosenName = chosen.label().substring("Discard ".length());

        view = engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), chosen.id());

        assertThat(names(mine(view).graveyard())).as("the card the seat chose is discarded").containsExactly(chosenName);
    }

    private static boolean isDiscardPrompt(MatchView view) {
        return view.prompt() != null
                && "choose_card".equals(view.prompt().kind())
                && view.prompt().title().startsWith("Discard");
    }

    private static PlayerView mine(MatchView view) {
        return view.players().stream().filter(player -> player.seat() == view.seat()).findFirst().orElseThrow();
    }

}
