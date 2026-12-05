package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toOpeningHand;
import static org.assertj.core.api.Assertions.assertThat;

/** The printed face a seat's cards carry, which the table draws the proxy frame from. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class CardFaceViewTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aSpellCarriesItsRulesTextCostAndColour() {
        // Four Mountains and twenty Lightning Bolts: any seven cards hold at least three bolts.
        DeckSpec bolts = new DeckSpec("Bolts", List.of(card("Mountain", 4), card("Lightning Bolt", 20)), List.of());
        MatchView view = toOpeningHand(engine, engine.start(match("card-face-bolt", 7, bolts, basicDeck("Bot"))));

        CardView bolt = cardNamed(human(view), "Lightning Bolt");
        assertThat(bolt.oracleText()).contains("deals 3 damage");
        assertThat(bolt.manaCost()).isEqualTo("{R}");
        assertThat(bolt.colors()).isEqualTo("R");
    }

    @Test
    void aLandHasItsReminderTextButNoCostAndNoColour() {
        // Every card is a Mountain, so the opening hand is all lands. A basic land's printed text is only its mana ability.
        DeckSpec mountains = new DeckSpec("Mountains", List.of(card("Mountain", 24)), List.of());
        MatchView view = toOpeningHand(engine, engine.start(match("card-face-land", 7, mountains, basicDeck("Bot"))));

        CardView mountain = cardNamed(human(view), "Mountain");
        assertThat(mountain.oracleText()).contains("Add {R}");
        assertThat(mountain.manaCost()).isNull();
        assertThat(mountain.colors()).isNull();
    }

    @Test
    void aTwoColourCardListsItsColoursInWubrgOrder() {
        // Lightning Helix is red and white; the catalog writes its colours as W,R.
        DeckSpec helix = new DeckSpec("Helix", List.of(card("Mountain", 4), card("Lightning Helix", 20)), List.of());
        MatchView view = toOpeningHand(engine, engine.start(match("card-face-helix", 7, helix, basicDeck("Bot"))));

        CardView card = cardNamed(human(view), "Lightning Helix");
        assertThat(card.colors()).isEqualTo("W,R");
        assertThat(card.manaCost()).contains("{R}").contains("{W}");
    }

    @Test
    void aMultiLineRulesTextKeepsItsLineBreaks() {
        // Every card is a Thragtusk, so any opening hand holds one. Its printed text has two lines.
        DeckSpec thragtusks = new DeckSpec("Thragtusks", List.of(card("Thragtusk", 24)), List.of());
        MatchView view = toOpeningHand(engine, engine.start(match("card-face-thragtusk", 7, thragtusks, basicDeck("Bot"))));

        CardView thragtusk = cardNamed(human(view), "Thragtusk");
        assertThat(thragtusk.oracleText()).contains("\n");
        assertThat(thragtusk.oracleText()).doesNotContain("\\n");
    }

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    private static CardView cardNamed(PlayerView player, String name) {
        return player.hand().stream()
                .filter(c -> name.equals(c.name()))
                .findFirst()
                .orElseThrow(() -> new AssertionError(name + " is not in the opening hand"));
    }
}
