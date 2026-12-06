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

/** A seat with nothing to do is not asked to pass step by step; a playable land still stops the step. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class AutoPassTest {

    /**
     * The option kinds an idle seat answers: the opening decisions, and the discard it owes at a cleanup over seven
     * cards (CR 514.1). Nothing else is asked of it.
     */
    private static final List<String> IDLE_KINDS = List.of("keep", "mulligan", "play_first", "draw_first", "choose_card");

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aSeatWithNothingToDoIsNeverAskedToPassOrDeclare() {
        // Thragtusk costs five and the deck holds no land, so this seat never has a play, an attack or a block.
        DeckSpec thragtusks = new DeckSpec("Thragtusks", List.of(card("Thragtusk", 40)), List.of());
        MatchView view = toOpeningHand(engine, engine.start(match("auto-pass-idle", 7, thragtusks, basicDeck("Bot"))));

        // Each draw takes the hand past seven, so the seat owes a discard at cleanup. Any other question fails the test.
        for (int i = 0; i < 5 && view.prompt() != null; i++) {
            assertThat(view.prompt().kind()).isEqualTo("choose_card");
            view = answerFirst(engine, view);
        }
        var mine = journal.entries("auto-pass-idle").stream().filter(entry -> entry.seat() == 0).toList();
        assertThat(mine).isNotEmpty();
        assertThat(mine).allMatch(entry -> IDLE_KINDS.contains(entry.optionKey().split("\\|", -1)[0]));
    }

    @Test
    void aPlayableLandStillStopsTheStep() {
        // Every card is a Forest, so the opening hand always holds one and the seat can play it.
        DeckSpec forests = new DeckSpec("Forests", List.of(card("Forest", 40)), List.of());
        MatchView view = toPriority(engine, engine.start(match("auto-pass-land", 7, forests, basicDeck("Bot"))));

        assertThat(labels(view)).anyMatch(label -> label.startsWith("Play Forest"));
    }
}
