package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.bot;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Giving up a match. The seat loses through Forge, the other seats play on, the concession is journaled at the prompt
 * it landed on, and a restarted engine rebuilds the same game from the journal.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ConcedeTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void aPersonWhoConcedesALoneDuelLosesAndTheBotWins() {
        var engine = engine(journal);
        MatchView start = engine.start(matchSeats("duel", 11, List.of(
                person("Ana", basicDeck("A")), bot(basicDeck("B")))));
        toPriority(engine, start);

        MatchView after = engine.concede("duel", 0);

        assertThat(after.finished()).isTrue();
        assertThat(after.winnerSeat()).isEqualTo(1);
        assertThat(journal.find("duel").orElseThrow().winnerSeat()).isEqualTo(1);
        assertThat(journal.entries("duel")).anySatisfy(entry -> {
            assertThat(entry.seat()).isZero();
            assertThat(entry.optionId()).isEqualTo(-1);
            assertThat(entry.optionKey()).isEqualTo("concede");
        });
    }

    @Test
    void aRestartedEngineRebuildsTheConcededDuel() {
        var engine = engine(journal);
        toPriority(engine, engine.start(matchSeats("rebuilt", 12, List.of(
                person("Ana", basicDeck("A")), bot(basicDeck("B"))))));
        MatchView conceded = engine.concede("rebuilt", 0);

        MatchView rebuilt = engine(journal).view("rebuilt", 0);

        assertThat(rebuilt).usingRecursiveComparison().ignoringFields("frame").isEqualTo(conceded);
        assertThat(rebuilt.finished()).isTrue();
        assertThat(rebuilt.winnerSeat()).isEqualTo(1);
    }

    @Test
    void theOtherPersonWinsWhenASeatConcedesWhileAnotherIsAsked() {
        var engine = engine(journal);
        engine.start(matchSeats("pair", 13, List.of(person("Ana", basicDeck("A")), person("Bia", basicDeck("B")))));
        toPriorityOf(engine, "pair", 0, 2);

        MatchView after = engine.concede("pair", 1);

        assertThat(after.finished()).isTrue();
        assertThat(after.winnerSeat()).isZero();
    }

    @Test
    void aConcededSeatIsNeverAskedAgainAndTheRestOfTheGameGoesOn() {
        var engine = engine(journal);
        engine.start(matchSeats("table", 21, List.of(
                person("Ana", basicDeck("A")),
                person("Bia", basicDeck("B")),
                person("Caio", basicDeck("C")),
                bot(basicDeck("D")))));

        engine.concede("table", 2);
        engine.concede("table", 2);

        assertThatThrownBy(() -> engine.concede("table", 3)).isInstanceOf(IllegalChoice.class);

        int answered = 0;
        for (int step = 0; step < 60; step++) {
            int owing = owing(engine, "table", 3);
            if (owing < 0) {
                break;
            }
            assertThat(owing).as("seat 2 conceded and must not be asked").isNotEqualTo(2);
            answer(engine, "table", owing);
            answered++;
        }

        assertThat(answered).isPositive();
        assertThat(journal.entries("table")).filteredOn(entry -> "concede".equals(entry.optionKey()))
                .singleElement()
                .satisfies(entry -> assertThat(entry.seat()).isEqualTo(2));
        MatchView live = engine.view("table", 0);
        assertThat(engine(journal).view("table", 0)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(live);
    }

    /** Answers whichever seat owes a decision, until the given seat holds priority. */
    private static void toPriorityOf(MatchEngine engine, String id, int seat, int count) {
        for (int i = 0; i < 40; i++) {
            MatchView view = engine.view(id, seat);
            if (view.prompt() != null && "priority".equals(view.prompt().kind())) {
                return;
            }
            answer(engine, id, owing(engine, id, count));
        }
        throw new AssertionError("Seat " + seat + " never reached priority.");
    }

    /** The first of the first count seats that owes a decision now, or -1 when none does. */
    private static int owing(MatchEngine engine, String id, int count) {
        for (int seat = 0; seat < count; seat++) {
            if (engine.view(id, seat).prompt() != null) {
                return seat;
            }
        }
        return -1;
    }

    /** Takes the first option for the seat that owes the decision. */
    private static void answer(MatchEngine engine, String id, int seat) {
        if (seat < 0) {
            throw new AssertionError("No seat owes a decision, but the match is not over.");
        }
        MatchView view = engine.view(id, seat);
        engine.submit(id, seat, view.revision(), view.prompt().promptId(), 0);
    }
}
