package com.manaforge.decks;

import static com.manaforge.decks.DeckProfileTest.card;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CardTagsTest {

    @Test
    void aLandIsCountedByItsFrontFace() {
        assertThat(CardTags.isLand(card("Forest", "Basic Land — Forest", "", 0, "G"))).isTrue();
        assertThat(CardTags.isLand(card("Mutavault", "Land", "", 0, ""))).isTrue();
        assertThat(CardTags.isLand(card("Dryad Arbor", "Land Creature — Forest Dryad", "", 0, "G"))).isTrue();
        assertThat(CardTags.isLand(card("Blightstep Pathway", "Land // Land", "", 0, "B"))).isTrue();
    }

    @Test
    void aModalSpellWithALandBackIsASpell() {
        // Played as a spell on the front, so it does not fill a land slot in the counts or the Wizard.
        assertThat(CardTags.isLand(card("Bala Ged Recovery", "Sorcery // Land", "", 3, "G"))).isFalse();
        assertThat(CardTags.isLand(card("Sink into Stupor", "Instant // Land", "", 2, "U"))).isFalse();
    }

    @Test
    void nonLandsAreNotLands() {
        assertThat(CardTags.isLand(card("Lightning Bolt", "Instant", "", 1, "R"))).isFalse();
    }
}
