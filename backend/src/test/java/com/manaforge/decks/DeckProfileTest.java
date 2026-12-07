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
        assertThat(profile.servedThemes(card("Make Many", "Instant", "Create a 1/1 white Soldier creature token.", 1,
                "G"))).contains("Tokens");
        // A Treasure is a token but not a body for a go-wide deck.
        assertThat(profile.servedThemes(card("Big Score", "Instant", "Draw two cards and create two Treasure tokens.",
                4, "R"))).doesNotContain("Tokens");
    }

    private static List<DeckPower.Entry> deckOf(int copies, CardRecord card, List<CardRecord> rest) {
        List<DeckPower.Entry> deck = new ArrayList<>();
        deck.add(new DeckPower.Entry(card, copies, "mainboard"));
        rest.forEach(c -> deck.add(new DeckPower.Entry(c, 1, "mainboard")));
        deck.add(new DeckPower.Entry(card("Forest", "Basic Land — Forest", "({T}: Add {G}.)", 0, "G"), 36,
                "mainboard"));
        return deck;
    }

    @Test
    void artifactsWithNothingThatRewardsThemAreNotAnArtifactDeck() {
        CardRecord rock = card("Mind Stone", "Artifact", "{T}: Add {C}.\n{1}, {T}, Sacrifice this artifact: Draw a card.",
                2, "");
        DeckProfile plain = DeckProfile.of(deckOf(14, rock, List.of()), "commander");
        assertThat(plain.themes()).extracting(DeckProfile.ThemeScore::id).doesNotContain("artifacts");

        CardRecord payoff = card("Reckless Fireweaver", "Creature — Human Artificer",
                "Whenever an artifact you control enters, this creature deals 1 damage to each opponent.", 2, "R");
        CardRecord another = card("Thopter Spy Network", "Enchantment",
                "At the beginning of your upkeep, if you control an artifact, create a 1/1 colorless Thopter artifact "
                        + "creature token with flying.\nWhenever one or more artifact creatures you control deal combat "
                        + "damage to a player, draw a card.", 4, "U");
        DeckProfile artifacts = DeckProfile.of(deckOf(14, rock, List.of(payoff, another)), "commander");
        DeckProfile.ThemeScore theme = artifacts.themes().stream().filter(t -> t.id().equals("artifacts"))
                .findFirst().orElseThrow();
        assertThat(theme.payoffs()).isGreaterThanOrEqualTo(2);
        assertThat(theme.enablers()).isGreaterThanOrEqualTo(14);
    }

    @Test
    void creaturesThatShareATypeByChanceAreNotATribe() {
        CardRecord human = creature("Village Guard", "Human Soldier", "Vigilance", "2", 2);
        assertThat(DeckProfile.of(deckOf(14, human, List.of()), "commander").tribe()).isNull();

        CardRecord lord = creature("Thalia's Lieutenant", "Human Soldier",
                "When this creature enters, put a +1/+1 counter on each other Human you control.\n"
                        + "Whenever another Human you control enters, put a +1/+1 counter on this creature.", "1", 2);
        CardRecord banner = card("Champion of the Parish", "Creature — Human Soldier",
                "Whenever another Human you control enters, put a +1/+1 counter on this creature.", 1, "W");
        DeckProfile tribal = DeckProfile.of(deckOf(14, human, List.of(lord, banner)), "commander");
        assertThat(tribal.tribe()).isNotNull();
        assertThat(tribal.tribe().type()).isEqualTo("Human");
    }

    @Test
    void aSeedProfileRanksCardsForTheKeyCard() {
        CardRecord commander = creature("Lathril, Blade of the Elves", "Elf Noble",
                "Menace\nWhenever Lathril deals combat damage to a player, create that many 1/1 green Elf Warrior "
                        + "creature tokens.\n{T}, Tap ten untapped Elves you control: Each opponent loses 10 life.", "2", 4);
        DeckProfile seed = DeckProfile.seed(commander, "commander");
        int elf = seed.synergy(creature("Llanowar Elves", "Elf Druid", "{T}: Add {G}.", "1", 1));
        int bear = seed.synergy(creature("Grizzly Bears", "Bear", "", "2", 2));
        assertThat(seed.tribe()).isNotNull();
        assertThat(elf).isGreaterThan(bear);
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
