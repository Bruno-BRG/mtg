package com.manaforge.decks;

import static com.manaforge.decks.DeckProfileTest.card;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class DeckPowerTest {

    @Test
    void cardsWithoutAFlagStayInTheBandTheScoreShows() {
        assertThat(DeckPower.bracketFor(10, 0, 0, 0, 0)).isEqualTo(1);
        assertThat(DeckPower.bracketFor(30, 0, 0, 0, 0)).isEqualTo(2);
        assertThat(DeckPower.bracketFor(50, 0, 0, 0, 0)).isEqualTo(3);
        assertThat(DeckPower.bracketFor(70, 0, 0, 0, 0)).isEqualTo(4);
        assertThat(DeckPower.bracketFor(90, 0, 0, 0, 0)).isEqualTo(4);
    }

    @Test
    void gameChangersRaiseTheFloorAsTheRulesDo() {
        assertThat(DeckPower.bracketFor(5, 1, 0, 0, 0)).isEqualTo(3);
        assertThat(DeckPower.bracketFor(5, 3, 0, 0, 0)).isEqualTo(3);
        assertThat(DeckPower.bracketFor(5, 4, 0, 0, 0)).isEqualTo(4);
        assertThat(DeckPower.bracketFor(90, 4, 0, 0, 0)).isEqualTo(5);
    }

    @Test
    void massLandDenialAndExtraTurnsRaiseTheFloor() {
        assertThat(DeckPower.bracketFor(5, 0, 1, 0, 0)).isEqualTo(4);
        assertThat(DeckPower.bracketFor(5, 0, 0, 1, 0)).isEqualTo(2);
        assertThat(DeckPower.bracketFor(5, 0, 0, 2, 0)).isEqualTo(4);
    }

    @Test
    void twoCardWinsRaiseTheFloor() {
        assertThat(DeckPower.bracketFor(5, 0, 0, 0, 1)).isEqualTo(3);
        assertThat(DeckPower.bracketFor(5, 0, 0, 0, 2)).isEqualTo(4);
        assertThat(DeckPower.bracketFor(90, 0, 0, 0, 1)).isEqualTo(5);
    }

    @Test
    void estimateFindsTheTwoCardWinAndTheGameChangersInTheList() {
        // Thassa's Oracle is an official Game Changer; Demonic Consultation is not, so only one counts.
        List<DeckPower.Entry> deck = List.of(
                new DeckPower.Entry(card("Thassa's Oracle", "Creature — Merfolk Wizard", "", 2, "U"), 1, "mainboard"),
                new DeckPower.Entry(card("Demonic Consultation", "Sorcery", "", 2, "B"), 1, "mainboard"),
                new DeckPower.Entry(card("Forest", "Basic Land — Forest", "", 0, "G"), 98, "mainboard"));

        DeckPower power = DeckPower.estimate(deck);

        assertThat(power.combos()).isEqualTo(1);
        assertThat(power.gameChangers()).isEqualTo(1);
        assertThat(power.bracket()).isGreaterThanOrEqualTo(3);
    }

    @Test
    void tutorsAddToTheScoreButDoNotRaiseTheFloor() {
        List<DeckPower.Entry> deck = List.of(
                new DeckPower.Entry(card("Tutor Scout", "Sorcery",
                        "Search your library for a card, put it into your hand, then shuffle.", 2, "G"), 2, "mainboard"),
                new DeckPower.Entry(card("Forest", "Basic Land — Forest", "", 0, "G"), 98, "mainboard"));

        DeckPower power = DeckPower.estimate(deck);

        assertThat(power.gameChangers()).isZero();
        assertThat(power.combos()).isZero();
        assertThat(power.bracket()).isEqualTo(2);
    }
}
