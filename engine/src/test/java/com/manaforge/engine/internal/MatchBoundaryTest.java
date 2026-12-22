package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static com.manaforge.engine.internal.EngineTestKit.untilPrompt;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** What the engine refuses, and what each seat is allowed to see. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class MatchBoundaryTest {

    private static final String ID = "boundary";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void rejectsAChoiceWithAStaleRevisionOrPromptId() {
        MatchView view = started();
        long promptId = view.prompt().promptId();

        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision() + 1, promptId, 0)).isInstanceOf(StaleChoice.class);
        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId + 1, 0)).isInstanceOf(StaleChoice.class);
        assertThat(engine.view(ID, 0)).isEqualTo(view);
    }

    @Test
    void rejectsAnOptionThatWasNotOffered() {
        MatchView view = started();
        long promptId = view.prompt().promptId();

        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId, 999)).isInstanceOf(IllegalChoice.class);
        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId, -1)).isInstanceOf(IllegalChoice.class);
        assertThat(engine.view(ID, 0)).isEqualTo(view);
    }

    @Test
    void theBotNeverChooses() {
        MatchView view = started();

        assertThatThrownBy(() -> engine.submit(ID, 1, view.revision(), view.prompt().promptId(), 0))
                .isInstanceOf(IllegalChoice.class)
                .hasMessage("The bot does not choose.");
    }

    @Test
    void eachSeatSeesOnlyItsOwnHandAndPrompt() {
        MatchView view = started();

        MatchView human = engine.view(ID, 0);
        assertThat(human.players().get(0).hand()).isNotEmpty();
        assertThat(human.players().get(1).hand()).isEmpty();
        assertThat(human.players().get(1).handSize()).isPositive();
        assertThat(human.prompt()).isNotNull();

        MatchView bot = engine.view(ID, 1);
        assertThat(bot.prompt()).isNull();
        assertThat(bot.players().get(0).hand()).isEmpty();
        assertThat(bot.players().get(0).handSize()).isEqualTo(human.players().get(0).hand().size());
        assertThat(bot.revision()).isEqualTo(view.revision());
    }

    @Test
    void aSpectatorSeesNoHandNoDecklistAndNoPromptAndMayDoNothing() {
        MatchView view = started();

        MatchView watched = engine.view(ID, MatchEngine.SPECTATOR);

        assertThat(watched.seat()).isEqualTo(MatchEngine.SPECTATOR);
        assertThat(watched.prompt()).isNull();
        assertThat(watched.waitingSeat()).as("who is thinking is public").isZero();
        assertThat(watched.decklist()).isEmpty();
        assertThat(watched.players()).hasSize(2).allSatisfy(player -> {
            assertThat(player.hand()).isEmpty();
            assertThat(player.handSize()).isPositive();
            assertThat(player.libraryTop()).isNull();
        });
        assertThat(watched.revision()).isEqualTo(view.revision());

        long promptId = view.prompt().promptId();
        assertThatThrownBy(() -> engine.submit(ID, MatchEngine.SPECTATOR, view.revision(), promptId, 0))
                .isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.submitStep(ID, MatchEngine.SPECTATOR, view.revision(), promptId, 0))
                .isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.searchOptions(ID, MatchEngine.SPECTATOR, promptId, "", 10))
                .isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.concede(ID, MatchEngine.SPECTATOR)).isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.transcript(ID, MatchEngine.SPECTATOR)).isInstanceOf(MatchNotFound.class);

        MatchView after = engine.submit(ID, 0, view.revision(), promptId, 0);
        assertThat(engine.awaitChange(ID, MatchEngine.SPECTATOR, watched.frame(), Duration.ofSeconds(30)))
                .as("the stream brings the spectator the next frame").hasValueSatisfying(next -> {
                    assertThat(next.seat()).isEqualTo(MatchEngine.SPECTATOR);
                    assertThat(next.frame()).isGreaterThan(watched.frame()).isLessThanOrEqualTo(after.frame());
                });
    }

    @Test
    void aRepeatedChoiceIsStale() {
        MatchView view = started();
        long promptId = view.prompt().promptId();

        MatchView after = engine.submit(ID, 0, view.revision(), promptId, 0);
        assertThat(after.revision()).isEqualTo(view.revision() + 1);
        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId, 0)).isInstanceOf(StaleChoice.class);
        assertThat(engine.view(ID, 0)).isEqualTo(after);
    }

    @Test
    void aFailedJournalWriteLeavesTheMatchUnchanged() {
        MatchView before = started();
        long promptId = before.prompt().promptId();

        journal.failNextAppends(1);
        assertThatThrownBy(() -> engine.submit(ID, 0, before.revision(), promptId, 0))
                .isInstanceOf(IllegalStateException.class);
        assertThat(engine.view(ID, 0)).isEqualTo(before);
        assertThat(journal.entries(ID)).hasSize((int) before.revision());

        MatchView after = answerFirst(engine, before);
        assertThat(after.revision()).isEqualTo(before.revision() + 1);
        assertThat(journal.entries(ID)).hasSize((int) after.revision());
    }

    @Test
    void unknownMatchesAndSeatsAreNotFound() {
        started();

        assertThatThrownBy(() -> engine.view("missing", 0)).isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.view(ID, 2)).isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.submit(ID, 2, 0, 1, 0)).isInstanceOf(MatchNotFound.class);
    }

    @Test
    void aDeckTheEngineCannotPlayIsRefusedBeforeItIsJournaled() {
        var short6 = new DeckSpec("Short", List.of(card("Forest", 6)), List.of());

        assertThatThrownBy(() -> engine.start(match("short", 1, short6, basicDeck("B"))))
                .isInstanceOf(UnsupportedDeck.class);
        assertThat(journal.find("short")).isEmpty();
    }

    @Test
    void aMatchIdCanBeStartedOnlyOnce() {
        MatchView view = started();

        assertThatThrownBy(() -> engine.start(match(ID, 1, basicDeck("A"), basicDeck("B"))))
                .isInstanceOf(IllegalStateException.class);
        assertThat(journal.entries(ID)).hasSize((int) view.revision());
    }

    @Test
    void aStepAnswerRejectsWhatASettledAnswerRejects() {
        MatchView view = started();
        long promptId = view.prompt().promptId();

        assertThatThrownBy(() -> engine.submitStep(ID, 0, view.revision() + 1, promptId, 0)).isInstanceOf(StaleChoice.class);
        assertThatThrownBy(() -> engine.submitStep(ID, 0, view.revision(), promptId + 1, 0)).isInstanceOf(StaleChoice.class);
        assertThatThrownBy(() -> engine.submitStep(ID, 0, view.revision(), promptId, 999)).isInstanceOf(IllegalChoice.class);
        assertThatThrownBy(() -> engine.submitStep(ID, 1, view.revision(), promptId, 0))
                .isInstanceOf(IllegalChoice.class)
                .hasMessage("The bot does not choose.");
        assertThat(engine.view(ID, 0)).isEqualTo(view);
        assertThat(journal.entries(ID)).hasSize((int) view.revision());
    }

    @Test
    void aStepAnswerReturnsTheNextFrameAndTheRestOfTheTurnFollowsOnTheStream() {
        MatchView view = started();

        MatchView step = engine.submitStep(ID, 0, view.revision(), view.prompt().promptId(), 0);
        assertThat(step.frame()).isGreaterThan(view.frame());
        assertThat(step.players().get(1).hand()).isEmpty();
        assertThat(journal.entries(ID)).hasSize((int) view.revision() + 1);

        MatchView next = untilPrompt(engine, step);
        assertThat(next.prompt().options()).isNotEmpty();
        assertThat(engine.view(ID, 0)).isEqualTo(next);
    }

    private MatchView started() {
        return toPriority(engine, engine.start(match(ID, 3, basicDeck("A"), basicDeck("B"))));
    }
}
