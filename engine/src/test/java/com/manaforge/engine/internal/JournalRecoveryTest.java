package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineTypes.BotLevel;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import forge.ai.simulation.FlatMonteCarloPicker;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static com.manaforge.engine.internal.EngineTestKit.untilPrompt;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A match that is not in memory is rebuilt from its journal: the same seed and choices must reach the same state. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class JournalRecoveryTest {

    private static final String ID = "recover";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void aRestartedEngineRebuildsTheSameDecisionFromTheJournal() {
        var first = engine(journal);
        MatchView view = toPriority(first, first.start(match(ID, 99, basicDeck("A"), basicDeck("B"))));
        for (int i = 0; i < 12; i++) {
            view = answerFirst(first, view);
        }

        var restarted = engine(journal);
        MatchView rebuilt = restarted.view(ID, 0);

        // The frame numbers what was published; a replay publishes no steps, so only the game state must match.
        assertThat(rebuilt).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
        assertThat(journal.entries(ID)).hasSize((int) view.revision());

        MatchView next = answerFirst(restarted, rebuilt);
        assertThat(next.revision()).isEqualTo(view.revision() + 1);
    }

    /** Choices answered at their next step are journaled the same way, so a restart rebuilds the same decision. */
    @Test
    void aMatchAnsweredStepByStepReplaysTheSameDecision() {
        var first = engine(journal);
        MatchView current = toPriority(first, first.start(match(ID, 99, basicDeck("A"), basicDeck("B"))));
        for (int i = 0; i < 12; i++) {
            MatchView step = first.submitStep(ID, 0, current.revision(), current.prompt().promptId(), 0);
            current = untilPrompt(first, step);
        }

        var restarted = engine(journal);
        MatchView rebuilt = restarted.view(ID, 0);

        assertThat(rebuilt).usingRecursiveComparison().ignoringFields("frame").isEqualTo(current);
        assertThat(journal.entries(ID)).hasSize((int) current.revision());
    }

    /** The easy bot's slips and the expert bot's search (scored by the learned model) must both replay exactly. */
    @ParameterizedTest
    @EnumSource(value = BotLevel.class, names = {"EASY", "EXPERT"})
    void aBotOfEveryKindReplaysTheSameGameFromTheJournal(BotLevel level) {
        DeckSpec deck = new DeckSpec("RG", BotArena.DECKS.get("rg-midrange"), List.of());
        int rolloutsBefore = FlatMonteCarloPicker.getTotalRollouts();
        var first = engine(journal);
        MatchView view = toPriority(first, first.start(matchSeats(ID, 8,
                List.of(person("You", deck), new SeatSpec("Forge bot", false, deck, level)))));
        for (int i = 0; i < 20 && view.prompt() != null; i++) {
            view = answerFirst(first, view);
        }
        if (level == BotLevel.EXPERT) {
            assertThat(FlatMonteCarloPicker.getTotalRollouts()).isGreaterThan(rolloutsBefore);
        }

        MatchView rebuilt = engine(journal).view(ID, 0);

        // The frame numbers what was published; a replay publishes no steps, so only the game state must match.
        assertThat(rebuilt).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    /** The companion is chosen before the first turn; the journal must rebuild that choice and its command zone. */
    @Test
    void aMatchWithACompanionReplaysTheSameCompanion() {
        DeckSpec companionDeck = new DeckSpec("Companion",
                List.of(card("Plains", 20), card("Swamp", 12)),
                List.of(card("Grizzly Bears", 1)),
                card("Lurrus of the Dream-Den", 1));
        DeckSpec botDeck = new DeckSpec("B",
                List.of(card("Forest", 24), card("Grizzly Bears", 8)),
                List.of(card("Grizzly Bears", 1)));
        var first = engine(journal);
        MatchView view = first.start(match(ID, 123, companionDeck, botDeck));
        for (int i = 0; i < 10 && view.prompt() != null && !"priority".equals(view.prompt().kind()); i++) {
            view = "choose_card".equals(view.prompt().kind())
                    ? act(first, view, "Lurrus of the Dream-Den")
                    : answerFirst(first, view);
        }
        assertThat(view.players().get(0).command()).extracting(card -> card.name())
                .contains("Lurrus of the Dream-Den");

        MatchView rebuilt = engine(journal).view(ID, 0);

        // The frame numbers what was published; a replay publishes no steps, so only the game state must match.
        assertThat(rebuilt).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    @Test
    void aJournalEntryThatNoLongerMatchesTheGameStopsTheMatch() {
        var first = engine(journal);
        MatchView view = answerFirst(first, toPriority(first, first.start(match(ID, 99, basicDeck("A"), basicDeck("B")))));
        assertThat(view.revision()).isPositive();

        JournalEntry recorded = journal.entries(ID).get(0);
        journal.replaceEntry(ID, 0, new JournalEntry(recorded.seq(), recorded.seat(), recorded.promptId(),
                recorded.optionId(), "other|tampered|"));

        var restarted = engine(journal);
        assertThatThrownBy(() -> restarted.view(ID, 0)).isInstanceOf(EngineUnavailable.class);
        assertThat(journal.status(ID)).isEqualTo("error");
        assertThatThrownBy(() -> restarted.view(ID, 0)).isInstanceOf(EngineUnavailable.class);
    }

    @Test
    void aMatchStartedOnAnotherForgeRevisionIsNotReplayed() {
        String stale = ID + "-stale";
        String current = ID + "-current";
        var first = engine(journal);
        answerFirst(first, toPriority(first, first.start(match(stale, 99, basicDeck("A"), basicDeck("B")))));
        MatchView currentView = answerFirst(first, toPriority(first,
                first.start(match(current, 100, basicDeck("A"), basicDeck("B")))));
        int staleEntries = journal.entries(stale).size();

        journal.setForgeRevision(stale, "00000000");

        var restarted = engine(journal);

        assertThatThrownBy(() -> restarted.view(stale, 0))
                .isInstanceOf(EngineUnavailable.class)
                .hasMessageContaining("not replayed");
        assertThat(journal.status(stale)).isEqualTo("error");
        assertThat(journal.entries(stale)).hasSize(staleEntries);
        assertThatThrownBy(() -> restarted.view(stale, 0)).isInstanceOf(EngineUnavailable.class);

        MatchView rebuilt = restarted.view(current, 0);
        assertThat(rebuilt).usingRecursiveComparison().ignoringFields("frame").isEqualTo(currentView);
        assertThat(journal.status(current)).isNotEqualTo("error");
    }
}
