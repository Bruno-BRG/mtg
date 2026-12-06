package com.manaforge.decks;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.cards.CardRecord;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class DeckProfileTest {

    private static long ids = 1;

    static CardRecord card(String name, String type, String text, double cmc, String identity) {
        return new CardRecord(ids++, "sf-" + ids, name, "", cmc, type, text, "", identity, identity, null, null, null,
                "common", "tst", "Test", "1", "", "", "", "");
    }

    static CardRecord creature(String name, String types, String text, String power, double cmc) {
        return new CardRecord(ids++, "sf-" + ids, name, "", cmc, "Creature — " + types, text, "", "G", "G", power,
                power, null, "common", "tst", "Test", "1", "", "", "", "");
    }

    private static List<DeckPower.Entry> tokenDeck() {
        List<DeckPower.Entry> deck = new ArrayList<>();
        deck.add(new DeckPower.Entry(creature("Rhys the Maker", "Elf Warrior",
                "Whenever another creature you control enters, create a 1/1 green Elf Warrior creature token.", "2", 3),
                1, "commander"));
        for (int i = 0; i < 12; i++) {
            deck.add(new DeckPower.Entry(card("Spawn " + i, "Sorcery", "Create two 1/1 green Saproling creature tokens.",
                    2, "G"), 1, "mainboard"));
        }
        for (int i = 0; i < 10; i++) {
            deck.add(new DeckPower.Entry(card("Grower " + i, "Artifact", "{T}: Add {G}.", 2, ""), 1, "mainboard"));
        }
        for (int i = 0; i < 5; i++) {
            deck.add(new DeckPower.Entry(card("Snap " + i, "Instant", "Destroy target creature.", 2, "G"), 1,
                    "mainboard"));
        }
        deck.add(new DeckPower.Entry(card("Plain Bear", "Creature — Bear", "", 2, "G"), 1, "mainboard"));
        deck.add(new DeckPower.Entry(card("Forest", "Basic Land — Forest", "({T}: Add {G}.)", 0, "G"), 36,
                "mainboard"));
        return deck;
    }

    @Test
    void readsAPlanTheRolesAndTheMana() {
        DeckProfile profile = DeckProfile.of(tokenDeck(), "commander");

        assertThat(profile.themes()).isNotEmpty();
        assertThat(profile.themes().getFirst().id()).isEqualTo("tokens");
        assertThat(profile.themes().getFirst().commander()).isTrue();
        assertThat(profile.archetype()).isNotBlank();
        DeckProfile.RoleStat ramp = profile.roles().stream().filter(r -> r.id().equals("ramp")).findFirst().orElseThrow();
        assertThat(ramp.count()).isEqualTo(10);
        assertThat(ramp.status()).isEqualTo("ok");
        DeckProfile.RoleStat draw = profile.roles().stream().filter(r -> r.id().equals("draw")).findFirst().orElseThrow();
        assertThat(draw.status()).isEqualTo("low");
        assertThat(profile.mana().lands()).isEqualTo(36);
        assertThat(profile.notes()).isNotEmpty();
        assertThat(profile.weakest()).extracting(DeckProfile.CardScore::name).contains("Plain Bear");
        assertThat(profile.core()).extracting(DeckProfile.CardScore::name).anyMatch(name -> name.startsWith("Spawn"));
    }

    @Test
    void scoresACardOnThePlanAboveOneOffIt() {
        DeckProfile profile = DeckProfile.of(tokenDeck(), "commander");

        int onPlan = profile.synergy(card("Raise the Swarm", "Sorcery", "Create three 1/1 green Insect creature tokens.",
                3, "G"));
        int offPlan = profile.synergy(card("Big Rock", "Sorcery", "You gain 1 life.", 3, "G"));
        assertThat(onPlan).isGreaterThan(30);
        assertThat(offPlan).isLessThan(onPlan);
        assertThat(profile.servedThemes(card("Make Many", "Instant", "Create a 1/1 token.", 1, "G")))
                .contains("Tokens");
    }

    @Test
    void readsRolesFromRulesText() {
        assertThat(CardTags.roles(card("Look Toward", "Sorcery", "Draw a card. You gain a reward toward it.", 1, "U")))
                .contains("draw")
                .doesNotContain("protection");
        assertThat(CardTags.roles(card("Shield", "Instant", "Target creature gains hexproof until end of turn.", 1,
                "U"))).contains("protection");
        assertThat(CardTags.roles(card("Wrath", "Sorcery", "Destroy all creatures.", 4, "W"))).contains("wipe");
        assertThat(CardTags.produces(card("Dual", "Land", "{T}: Add {U} or {B}.", 0, "U,B"))).contains("U", "B");
        assertThat(CardTags.creatureTypes(creature("Elf Lord", "Elf Warrior", "", "2", 2))).contains("Elf", "Warrior");
    }
}
