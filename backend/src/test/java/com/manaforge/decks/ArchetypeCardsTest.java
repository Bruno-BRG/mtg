package com.manaforge.decks;

import static com.manaforge.decks.DeckProfileTest.card;
import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.cards.CardRecord;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ArchetypeCardsTest {

    @Test
    void thePriciestCardIsTheOneAnArchetypeIsKnownFor() {
        CardRecord bolt = card("Lightning Bolt", "Instant", "", 1, "R");
        CardRecord walker = card("Teferi, Hero of Dominaria", "Legendary Planeswalker — Teferi", "", 5, "WU");
        CardRecord counter = card("Counterspell", "Instant", "", 2, "U");

        var pick = ArchetypeCards.headline(List.of(bolt, walker, counter),
                Map.of("Lightning Bolt", 2.0, "Teferi, Hero of Dominaria", 30.0, "Counterspell", 1.5));

        assertThat(pick).map(CardRecord::name).hasValue("Teferi, Hero of Dominaria");
    }

    @Test
    void withoutPricesTheHighestManaValueWinsAndTheNameBreaksTies() {
        CardRecord small = card("Goblin Guide", "Creature — Goblin Scout", "", 1, "R");
        CardRecord bigB = card("Wurmcoil Engine", "Artifact Creature — Phyrexian Wurm", "", 6, "");
        CardRecord bigA = card("Sundering Titan", "Artifact Creature — Giant", "", 6, "");

        var pick = ArchetypeCards.headline(List.of(small, bigB, bigA), Map.of());

        assertThat(pick).map(CardRecord::name).hasValue("Wurmcoil Engine");
        assertThat(ArchetypeCards.headline(List.of(), Map.of())).isEmpty();
    }
}
