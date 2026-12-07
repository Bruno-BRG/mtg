package com.manaforge.decks;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.cards.CardRecord;
import java.util.List;
import org.junit.jupiter.api.Test;

class DeckCoverTest {

    private static long ids = 1;

    @Test
    void theCommanderIsTheCover() {
        DeckViews.DeckCover cover = DeckService.cover(List.of(
                row("mainboard", card("Mythic Dragon", "Legendary Creature — Dragon", "mythic", 7)),
                row("commander", card("Leader", "Legendary Creature — Human", "uncommon", 2))));
        assertThat(cover.name()).isEqualTo("Leader");
        assertThat(cover.isCommander()).isTrue();
    }

    @Test
    void withoutACommanderALegendaryCreatureComesFirst() {
        DeckViews.DeckCover cover = DeckService.cover(List.of(
                row("mainboard", card("Big Mythic", "Sorcery", "mythic", 8)),
                row("mainboard", card("Small Legend", "Legendary Creature — Elf", "uncommon", 1)),
                row("mainboard", card("Plain Bear", "Creature — Bear", "rare", 2))));
        assertThat(cover.name()).isEqualTo("Small Legend");
        assertThat(cover.isCommander()).isFalse();
    }

    @Test
    void elseTheRarestCardWithTiesToTheHigherManaValue() {
        DeckViews.DeckCover cover = DeckService.cover(List.of(
                row("mainboard", card("Cheap Rare", "Instant", "rare", 1)),
                row("mainboard", card("Costly Rare", "Sorcery", "rare", 5)),
                row("mainboard", card("Uncommon", "Creature — Bear", "uncommon", 6)),
                row("sideboard", card("Sideboard Mythic", "Instant", "mythic", 3))));
        assertThat(cover.name()).isEqualTo("Costly Rare");
    }

    private static DeckCardRow row(String zone, CardRecord card) {
        return new DeckCardRow(ids++, 1, card.id(), 1, zone, "nonfoil", null, card);
    }

    private static CardRecord card(String name, String type, String rarity, double cmc) {
        long id = ids++;
        return new CardRecord(id, "sf-" + id, name, "", cmc, type, "", "", "G", "G", null, null, null, rarity, "tst",
                "Test", "1", "", "", "", "");
    }
}
