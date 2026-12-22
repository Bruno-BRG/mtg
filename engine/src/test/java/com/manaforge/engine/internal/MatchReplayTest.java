package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.ReplayListener;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A finished match played again from its journal, step by step, for people to watch. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class MatchReplayTest {

    private static final int BOT = 1;
    private static final int SPECTATOR_SLOT = 2;

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void theStepsLeadToTheSameEndAndEachViewerSeesOnlyTheirOwn() {
        ForgeMatchEngine engine = engine(journal);
        MatchView finished = playSomeTurns(engine, "replay-steps", 31L);

        List<List<MatchView>> steps = steps(engine, "replay-steps");

        MatchView last = steps.getLast().getFirst();
        assertThat(last.finished()).isTrue();
        assertThat(last.players()).isEqualTo(finished.players());
        assertThat(last.log()).isEqualTo(finished.log());
        assertThat(steps).anyMatch(step -> step.getFirst().turn() == 1).anyMatch(step -> step.getFirst().turn() > 2);
        assertThat(steps).allSatisfy(step -> {
            assertThat(step).hasSize(3).allSatisfy(view -> assertThat(view.prompt()).isNull());
            MatchView mine = step.getFirst();
            MatchView spectator = step.get(SPECTATOR_SLOT);
            assertThat(mine.seat()).isZero();
            assertThat(spectator.seat()).isEqualTo(MatchEngine.SPECTATOR);
            // The other hand is a count to the seat, and every hand is one to a spectator.
            assertThat(player(mine, BOT).hand()).isEmpty();
            assertThat(spectator.players()).allSatisfy(player -> assertThat(player.hand()).isEmpty());
            assertThat(spectator.decklist()).isEmpty();
        });
        assertThat(steps).anySatisfy(step -> {
            assertThat(player(step.getFirst(), 0).hand()).isNotEmpty();
            assertThat(player(step.get(SPECTATOR_SLOT), 0).handSize()).isPositive();
        });
    }

    @Test
    void everyTurnEndsWithTheChancesOfTheSeatsPeopleHold() {
        ForgeMatchEngine engine = engine(journal);
        MatchView finished = playSomeTurns(engine, "replay-chances", 36L);
        var turns = new ArrayList<Integer>();
        var last = new MatchView[1];

        engine.replay("replay-chances", new ReplayListener() {
            @Override
            public void step(List<MatchView> views, int played, int total) {
                last[0] = views.getFirst();
            }

            @Override
            public void turnEnded(int turn, List<List<Integer>> chances) {
                turns.add(turn);
                assertThat(last[0].turn()).isEqualTo(turn);
                assertThat(chances).hasSize(2);
                assertThat(chances.getFirst()).hasSize(2).allMatch(percent -> percent >= 0 && percent <= 100);
                assertThat(chances.getFirst().stream().mapToInt(Integer::intValue).sum()).isEqualTo(100);
                assertThat(chances.get(BOT)).isEmpty();
            }
        });

        assertThat(turns).startsWith(1, 2, 3).isSorted().doesNotHaveDuplicates();
        // Judging the turns leaves the game as it was: it still ends the same way.
        assertThat(last[0].players()).isEqualTo(finished.players());
    }

    @Test
    void aMatchStillGoingOrUnknownIsNotReplayed() {
        ForgeMatchEngine engine = engine(journal);
        toPriority(engine, engine.start(match("replay-open", 32L, basicDeck("Mine"), basicDeck("Bot"))));

        assertThatThrownBy(() -> steps(engine, "replay-open")).isInstanceOf(EngineUnavailable.class);
        assertThatThrownBy(() -> steps(engine, "replay-nowhere")).isInstanceOf(MatchNotFound.class);
    }

    @Test
    void aRecordThatLeadsElsewhereFailsWithoutTouchingTheFinishedMatch() {
        ForgeMatchEngine engine = engine(journal);
        playSomeTurns(engine, "replay-tampered", 33L);
        JournalEntry second = journal.entries("replay-tampered").get(1);
        journal.replaceEntry("replay-tampered", 1, new JournalEntry(second.seq(), second.seat(), second.promptId(),
                second.optionId(), "something|else|"));

        assertThatThrownBy(() -> steps(engine, "replay-tampered")).isInstanceOf(EngineUnavailable.class);

        assertThat(journal.status("replay-tampered")).isEqualTo("finished");
    }

    @Test
    void aLiveMatchPlaysOnWhileAnotherIsReplayed() {
        ForgeMatchEngine engine = engine(journal);
        playSomeTurns(engine, "replay-beside", 34L);
        MatchView live = toPriority(engine, engine.start(match("replay-live", 35L, basicDeck("Mine"), basicDeck("Bot"))));
        long before = live.revision();
        var next = new MatchView[] {live};

        // Every step is handed over without the engine lock, so a choice made here is played before the replay goes on.
        engine.replay("replay-beside", (views, played, total) -> {
            if (next[0].prompt() != null && next[0].revision() < before + 3) {
                next[0] = answerFirst(engine, next[0]);
            }
        });

        assertThat(next[0].revision()).isEqualTo(before + 3);
        assertThat(next[0].status()).isEqualTo("waiting");
    }

    /** Plays the first offer for a few turns, then concedes. */
    private static MatchView playSomeTurns(ForgeMatchEngine engine, String matchId, long seed) {
        MatchView view = toPriority(engine, engine.start(match(matchId, seed, basicDeck("Mine"), basicDeck("Bot"))));
        for (int i = 0; i < 200 && view.turn() < 5 && !view.finished(); i++) {
            view = answerFirst(engine, view);
        }
        return view.finished() ? view : engine.concede(matchId, 0);
    }

    private static List<List<MatchView>> steps(ForgeMatchEngine engine, String matchId) {
        var steps = new ArrayList<List<MatchView>>();
        engine.replay(matchId, (views, played, total) -> {
            assertThat(played).isLessThanOrEqualTo(total);
            steps.add(views);
        });
        return steps;
    }

    private static PlayerView player(MatchView view, int seat) {
        return view.players().stream().filter(player -> player.seat() == seat).findFirst().orElseThrow();
    }
}
