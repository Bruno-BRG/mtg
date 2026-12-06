package com.manaforge.brawl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.manaforge.cards.CardRecord;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;

class BrawlBuilderTest {

    private static CardRecord card(String name, String type, String identity) {
        return new CardRecord(name.hashCode(), "sf-" + name.hashCode(), name, "", 2, type, "", "", identity, identity,
                "2", "2", null, "common", "tst", "Test", "1", "", "", "", "");
    }

    /** A green legendary creature and the given number of green spells. */
    private static List<CardRecord> greenPool(int spells) {
        var pool = new ArrayList<CardRecord>();
        pool.add(card("Ayula", "Legendary Creature - Wolf", "G"));
        for (int i = 0; i < spells; i++) {
            pool.add(card("Green Spell " + i, "Creature - Elf", "G"));
        }
        return pool;
    }

    @Test
    void buildsNinetyNineCardsInTheCommandersColours() {
        var pool = greenPool(60);
        pool.add(card("Blue Spell", "Instant", "U"));
        pool.add(card("Colourless Rock", "Artifact", ""));

        BrawlBuilder.Built built = BrawlBuilder.build(pool, null, new Random(1));

        assertThat(built.commander()).isEqualTo("Ayula");
        assertThat(built.text()).startsWith("Commander\n1 Ayula\n\nDeck\n");
        assertThat(built.text()).doesNotContain("Blue Spell");
        assertThat(built.spells() + built.basics()).isEqualTo(BrawlBuilder.DECK_SIZE);
        assertThat(built.text()).contains("\n38 Forest\n");
    }

    @Test
    void theCommanderIsTheLegendaryWhoseColoursHoldTheMostSpells() {
        var pool = greenPool(50);
        pool.add(card("Red Leader", "Legendary Creature - Goblin", "R"));

        assertThat(BrawlBuilder.build(pool, null, new Random(2)).commander()).isEqualTo("Ayula");
    }

    @Test
    void aRequestedCommanderMustBeALegendaryCreature() {
        var pool = greenPool(50);
        pool.add(card("Forest Dweller", "Creature - Elf", "G"));

        assertThatThrownBy(() -> BrawlBuilder.build(pool, "Forest Dweller", new Random(3)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("not a legendary creature");
    }

    @Test
    void aPoolWithoutALegendaryCreatureMakesNoDeck() {
        var pool = List.of(card("Plain Creature", "Creature - Elf", "G"));

        assertThatThrownBy(() -> BrawlBuilder.build(pool, null, new Random(4)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("no legendary creature");
    }

    @Test
    void aPoolTooSmallForTheColoursNamesWhatItNeeds() {
        assertThatThrownBy(() -> BrawlBuilder.build(greenPool(10), null, new Random(5)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Open more packs");
        assertThat(BrawlBuilder.tryBuild(greenPool(10), new Random(5))).isEmpty();
    }

    @Test
    void basicLandsSplitEvenlyOverTwoColours() {
        var pool = new ArrayList<CardRecord>();
        pool.add(card("Sage Lead", "Legendary Creature - Sage", "GU"));
        for (int i = 0; i < 20; i++) {
            pool.add(card("Blue Spell " + i, "Instant", "U"));
            pool.add(card("Green Spell " + i, "Creature - Elf", "G"));
        }
        for (int i = 0; i < 5; i++) {
            pool.add(card("Simic Spell " + i, "Instant", "GU"));
        }

        BrawlBuilder.Built built = BrawlBuilder.build(pool, null, new Random(6));

        assertThat(built.spells()).isEqualTo(BrawlBuilder.MIN_SPELLS);
        assertThat(built.text()).contains("27 Island\n27 Forest\n");
    }

    @Test
    void aColourlessCommanderGetsWastes() {
        var pool = new ArrayList<CardRecord>();
        pool.add(card("Colourless Lead", "Legendary Artifact Creature - Construct", ""));
        for (int i = 0; i < BrawlBuilder.MIN_SPELLS; i++) {
            pool.add(card("Rock " + i, "Artifact", ""));
        }

        BrawlBuilder.Built built = BrawlBuilder.build(pool, null, new Random(7));

        assertThat(built.text()).contains("54 Wastes\n");
    }

    @Test
    void identityIsWrittenInColourOrder() {
        assertThat(BrawlBuilder.identityText(card("Simic", "Creature", "GU"))).isEqualTo("UG");
        assertThat(BrawlBuilder.identityText(card("Colourless", "Artifact", ""))).isEmpty();
    }
}
