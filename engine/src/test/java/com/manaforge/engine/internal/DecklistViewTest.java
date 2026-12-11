package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckEntryView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * The seat sees its own deck as the match began, with how many copies of each kind remain in its library, and no
 * seat sees another's.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class DecklistViewTest {

    @Test
    void theViewerSeesItsOwnDeckAndNoOtherSeats() {
        var testEngine = engine(new EngineTestKit.InMemoryJournal());
        DeckSpec mine = new DeckSpec("Mine",
                List.of(card("Forest", 12), card("Grizzly Bears", 4), card("Lightning Bolt", 4)),
                List.of(card("Captain Sisay", 1)),
                card("Lurrus of the Dream-Den", 1));
        DeckSpec theirs = new DeckSpec("Theirs",
                List.of(card("Island", 10), card("Merfolk Spy", 6)),
                List.of(card("Aesi, Tyrant of Gyre Strait", 1)));

        MatchView mineView = testEngine.start(match("decklist", 11, mine, theirs));
        MatchView theirView = testEngine.view("decklist", 1);

        assertThat(mineView.decklist()).extracting(DeckEntryView::name)
                .containsExactly("Forest", "Grizzly Bears", "Lightning Bolt", "Captain Sisay", "Lurrus of the Dream-Den");
        assertThat(mineView.decklist()).filteredOn(e -> e.name().equals("Forest"))
                .singleElement().satisfies(e -> {
                    assertThat(e.copies()).isEqualTo(12);
                    assertThat(e.scryfallId()).isNotBlank();
                });
        assertThat(mineView.decklist()).filteredOn(e -> e.name().equals("Captain Sisay"))
                .singleElement().satisfies(e -> assertThat(e.copies()).isEqualTo(1));
        assertThat(mineView.decklist()).filteredOn(e -> e.name().equals("Lurrus of the Dream-Den"))
                .singleElement().satisfies(e -> assertThat(e.copies()).isEqualTo(1));

        // Opening hands are already drawn: a kind dealt into the hand has fewer copies left in the library.
        int forestCopies = mineView.decklist().stream().filter(e -> e.name().equals("Forest")).findFirst().orElseThrow().copies();
        int forestLibrary = mineView.decklist().stream().filter(e -> e.name().equals("Forest")).findFirst().orElseThrow().inLibrary();
        long forestHand = mineView.players().get(0).hand().stream().filter(c -> c.name().equals("Forest")).count();
        assertThat(forestCopies - forestLibrary).isEqualTo(forestHand);

        assertThat(theirView.decklist()).extracting(DeckEntryView::name)
                .containsExactly("Island", "Merfolk Spy", "Aesi, Tyrant of Gyre Strait");
        assertThat(mineView.toString()).doesNotContain("Merfolk Spy");
        assertThat(theirView.toString()).doesNotContain("Captain Sisay");
    }

    /** A fixture game has no saved decks, so the list is empty rather than invented. */
    @Test
    void aFixtureGameHasNoDecklist() {
        var testEngine = engine(new EngineTestKit.InMemoryJournal(), new RestInPeaceFixture());
        MatchView view = testEngine.start(match("decklist-fixture", 12,
                EngineTestKit.basicDeck("Person"), EngineTestKit.basicDeck("Bot")));
        assertThat(view.decklist()).isEmpty();
    }
}
