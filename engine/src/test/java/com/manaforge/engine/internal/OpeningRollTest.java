package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.Opening;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/** Who starts is a d20 roll per seat: the winner picks play or draw (a person is asked, the bot plays), and the view says so. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class OpeningRollTest {

    @Test
    void theHighestRollWinsAndAPersonWhoWinsChoosesWhileTheBotAlwaysPlays() {
        boolean personWon = false;
        boolean botWon = false;
        for (long seed = 1; seed <= 12 && !(personWon && botWon); seed++) {
            var journal = new EngineTestKit.InMemoryJournal();
            var engine = engine(journal);
            MatchView view = engine.start(match("open-" + seed, seed, basicDeck("A"), basicDeck("B")));
            for (int i = 0; i < 10 && view.opening() == null; i++) {
                view = EngineTestKit.answerFirst(engine, view);
            }
            Opening opening = view.opening();
            assertThat(opening).isNotNull();
            assertThat(opening.rolls()).hasSize(2).allSatisfy(roll -> assertThat(roll).isBetween(1, 20));
            assertThat(opening.rolls().get(opening.winnerSeat()))
                    .isEqualTo(opening.rolls().stream().mapToInt(Integer::intValue).max().orElseThrow());
            assertThat(opening.rolls().get(0)).isNotEqualTo(opening.rolls().get(1));

            if (opening.winnerSeat() == 0) {
                personWon = true;
                assertThat(opening.firstSeat()).as("not decided until the winner chooses").isNull();
                assertThat(view.prompt().kind()).isEqualTo("play_or_draw");
                assertThat(labels(view)).containsExactly("Play first", "Draw first");
                view = act(engine, view, "Draw first");
                assertThat(view.opening().firstSeat()).isEqualTo(1);
                assertThat(view.opening().rolls()).isEqualTo(opening.rolls());
            } else {
                botWon = true;
                assertThat(opening.firstSeat()).as("the bot plays first").isEqualTo(1);
            }
            // The roll survives a restart: the same decision rebuilds from the journal.
            assertThat(engine(journal).view("open-" + seed, 0).opening()).isEqualTo(view.opening());
        }
        assertThat(personWon).as("a seed where the person wins the roll").isTrue();
        assertThat(botWon).as("a seed where the bot wins the roll").isTrue();
    }
}
