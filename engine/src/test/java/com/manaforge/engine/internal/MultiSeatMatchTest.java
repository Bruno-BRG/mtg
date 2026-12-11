package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.bot;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Matches with more than two seats: each seat sees its own prompt, only people answer, and the journal keeps the seat. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class MultiSeatMatchTest {

    private static final String ID = "table-four";
    private static final String COMMANDER_ID = "table-commander";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    /** Seats 0, 1 and 2 are people; seat 3 is a Forge bot. */
    private MatchEngine start(String matchId, long seed) {
        var engine = engine(journal);
        engine.start(matchSeats(matchId, seed, List.of(
                person("Ana", basicDeck("A")),
                person("Bia", basicDeck("B")),
                person("Caio", basicDeck("C")),
                bot(basicDeck("D")))));
        return engine;
    }

    /** The view of the first seat that owes a decision, or null when no seat does. */
    private static MatchView owed(MatchEngine engine, String matchId, int seats) {
        for (int seat = 0; seat < seats; seat++) {
            MatchView view = engine.view(matchId, seat);
            if (view.prompt() != null) {
                return view;
            }
        }
        return null;
    }

    /** Answers with the first option, from the seat that owes it, until seat 0 holds priority. */
    private static MatchView playToSeatZeroPriority(MatchEngine engine, String matchId, int seats) {
        MatchView owing = owed(engine, matchId, seats);
        for (int i = 0; i < 60 && owing != null; i++) {
            if (owing.prompt().seat() == 0 && "priority".equals(owing.prompt().kind())) {
                return owing;
            }
            MatchView ownerView = engine.view(matchId, owing.prompt().seat());
            engine.submit(matchId, owing.prompt().seat(), ownerView.revision(), ownerView.prompt().promptId(), 0);
            owing = owed(engine, matchId, seats);
        }
        throw new AssertionError("Seat 0 never got priority");
    }

    @Test
    void eachSeatSeesEveryPlayerButOnlyItsOwnPrompt() {
        var engine = start(ID, 7);

        MatchView owing = owed(engine, ID, 4);
        assertThat(owing).isNotNull();
        int owner = owing.prompt().seat();
        assertThat(owner).isIn(0, 1, 2);

        for (int seat = 0; seat < 4; seat++) {
            MatchView view = engine.view(ID, seat);
            assertThat(view.seat()).isEqualTo(seat);
            assertThat(view.players()).hasSize(4);
            assertThat(view.prompt() != null).as("prompt visible to seat %d", seat).isEqualTo(seat == owner);
        }
    }

    @Test
    void opponentsHandsStayHiddenFromEveryOtherSeat() {
        // The opening decisions run seat by seat, so the first prompt can come before seat 0's hand is in place.
        var engine = start(ID, 7);
        playToSeatZeroPriority(engine, ID, 4);

        MatchView seatZero = engine.view(ID, 0);
        MatchView seatOne = engine.view(ID, 1);

        assertThat(seatZero.players()).extracting(PlayerView::name).containsExactly("Ana", "Bia", "Caio", "Forge bot");
        assertThat(seatZero.players().get(0).hand()).isNotEmpty();
        assertThat(seatZero.players().get(1).hand()).isEmpty();
        assertThat(seatZero.players().get(2).hand()).isEmpty();
        assertThat(seatZero.players().get(1).handSize()).isEqualTo(seatOne.players().get(1).handSize());
        assertThat(seatOne.players().get(0).hand()).isEmpty();
        assertThat(seatOne.players().get(1).hand()).isNotEmpty();
    }

    @Test
    void aChoiceFromAnotherSeatOrFromABotIsRefused() {
        var engine = start(ID, 7);
        MatchView owing = owed(engine, ID, 4);
        int other = owing.prompt().seat() == 0 ? 1 : 0;
        long revision = owing.revision();
        long promptId = owing.prompt().promptId();

        assertThatThrownBy(() -> engine.submit(ID, other, revision, promptId, 0))
                .isInstanceOf(IllegalChoice.class)
                .hasMessageContaining("Another seat");
        assertThatThrownBy(() -> engine.submit(ID, 3, revision, promptId, 0))
                .isInstanceOf(IllegalChoice.class)
                .hasMessageContaining("bot");
    }

    @Test
    void theJournalRecordsWhoAnsweredAndARestartRebuildsEverySeat() {
        var engine = start(ID, 11);
        MatchView priority = playToSeatZeroPriority(engine, ID, 4);
        assertThat(priority.prompt().kind()).isEqualTo("priority");

        List<Integer> answerers = journal.entries(ID).stream().map(JournalEntry::seat).distinct().toList();
        assertThat(answerers).contains(0, 1, 2).doesNotContain(3);

        var restarted = engine(journal);
        for (int seat = 0; seat < 4; seat++) {
            assertThat(restarted.view(ID, seat)).usingRecursiveComparison().ignoringFields("frame")
                    .isEqualTo(engine.view(ID, seat));
        }
    }

    @Test
    void aFourSeatCommanderGameStartsWithEveryCommanderInItsCommandZone() {
        var commanderDeck = new DeckSpec("Krenko", List.of(card("Mountain", 30), card("Plains", 30), card("Grizzly Bears", 4)),
                List.of(card("Krenko, Mob Boss", 1)));
        var engine = engine(journal);
        engine.start(matchSeats(COMMANDER_ID, 5, List.of(
                person("Ana", commanderDeck),
                person("Bia", commanderDeck),
                person("Caio", commanderDeck),
                bot(commanderDeck))));

        MatchView priority = playToSeatZeroPriority(engine, COMMANDER_ID, 4);

        // The command zone also holds Forge's "Commander Effect": only the commander itself carries the commander flag,
        // so the table never takes another card there for the commander.
        for (PlayerView player : priority.players()) {
            assertThat(EngineTestKit.names(player.command())).as("command zone of %s", player.name())
                    .contains("Krenko, Mob Boss");
            assertThat(player.command()).filteredOn(CardView::commander).extracting(CardView::name)
                    .as("commanders of %s", player.name()).containsExactly("Krenko, Mob Boss");
        }
    }
}
