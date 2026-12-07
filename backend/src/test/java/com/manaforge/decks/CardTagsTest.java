package com.manaforge.decks;

import static com.manaforge.decks.DeckProfileTest.card;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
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

    // Texts below are current Oracle wording, as the catalog stores it.

    private static Set<String> roles(String name, String type, String text) {
        return CardTags.roles(card(name, type, text, 2, ""));
    }

    private static Set<String> themes(String name, String type, String text) {
        return CardTags.themes(card(name, type, text, 2, ""));
    }

    @Test
    void removalIsAnAnswerToAPermanent() {
        assertThat(roles("Lightning Bolt", "Instant", "Lightning Bolt deals 3 damage to any target."))
                .contains("removal");
        assertThat(roles("Prey Upon", "Sorcery", "Target creature you control fights target creature you don't control."))
                .contains("removal");
        assertThat(roles("Swords to Plowshares", "Instant",
                "Exile target creature. Its controller gains life equal to its power.")).contains("removal");
        assertThat(roles("Unsummon", "Instant", "Return target creature to its owner's hand.")).contains("removal");
        assertThat(roles("Chaos Warp", "Instant", "The owner of target permanent shuffles it into their library, then "
                + "reveals the top card of their library. If it's a permanent card, they put it onto the battlefield."))
                .contains("removal");
        assertThat(CardTags.roles(card("Pacifism", "Enchantment — Aura",
                "Enchant creature\nEnchanted creature can't attack or block.", 2, "W"))).contains("removal");
    }

    @Test
    void graveyardHateFaceBurnBlinkAndRecursionAreNotRemoval() {
        assertThat(roles("Scavenging Ooze", "Creature — Ooze",
                "{G}: Exile target card from a graveyard. If it was a creature card, you gain 1 life."))
                .doesNotContain("removal");
        assertThat(roles("Lava Spike", "Sorcery", "Lava Spike deals 3 damage to target player or planeswalker."))
                .doesNotContain("removal");
        assertThat(roles("Ephemerate", "Instant", "Exile target creature you control, then return it to the "
                + "battlefield under its owner's control.\nRebound")).doesNotContain("removal");
        assertThat(roles("Raise Dead", "Sorcery", "Return target creature card from your graveyard to your hand."))
                .contains("recursion")
                .doesNotContain("removal");
    }

    @Test
    void wipesHitTheBoardNotTheGraveyard() {
        assertThat(roles("Blasphemous Act", "Sorcery", "This spell costs {1} less to cast for each creature on the "
                + "battlefield.\nBlasphemous Act deals 13 damage to each creature.")).contains("wipe");
        assertThat(roles("Evacuation", "Instant", "Return all creatures to their owners' hands.")).contains("wipe");
        assertThat(roles("Relic of Progenitus", "Artifact", "{T}: Target player exiles a card from their graveyard.\n"
                + "{1}, Exile this artifact: Exile all graveyards. Draw a card."))
                .contains("draw")
                .doesNotContain("wipe", "removal");
    }

    @Test
    void drawIsCardsForYou() {
        assertThat(roles("Rhystic Study", "Enchantment",
                "Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.")).contains("draw");
        assertThat(roles("Underworld Dreams", "Enchantment",
                "Whenever an opponent draws a card, Underworld Dreams deals 1 damage to that player."))
                .doesNotContain("draw");
        assertThat(roles("Thought Scour", "Instant", "Target player mills two cards.\nDraw a card.")).contains("draw");
        assertThat(roles("Opt", "Instant", "Scry 1.\nDraw a card.")).contains("draw");
        assertThat(roles("Consider", "Instant", "Surveil 1.\nDraw a card.")).contains("draw");
        assertThat(roles("Discovery", "Sorcery", "Surveil 2.")).doesNotContain("draw");
    }

    @Test
    void rampMakesManaOrPutsLandsOut() {
        assertThat(roles("Cultivate", "Sorcery", "Search your library for up to two basic land cards, reveal those "
                + "cards, put one onto the battlefield tapped and the other into your hand, then shuffle."))
                .contains("ramp");
        assertThat(roles("Sol Ring", "Artifact", "{T}: Add {C}{C}.")).contains("ramp");
        assertThat(roles("Big Score", "Instant", "As an additional cost to cast this spell, discard a card.\n"
                + "Draw two cards and create two Treasure tokens.")).contains("ramp", "draw");
        assertThat(roles("Weathered Wayfarer", "Creature — Human Nomad Cleric", "{W}, {T}: Search your library for a "
                + "land card, reveal it, put it into your hand, then shuffle. Activate only if an opponent controls more "
                + "lands than you.")).doesNotContain("ramp");
    }

    @Test
    void producesOnlyTheManaAnAddClauseMakes() {
        assertThat(CardTags.produces(card("Orzhov Signet", "Artifact", "{1}, {T}: Add {W}{B}.", 2, "W,B")))
                .containsExactlyInAnyOrder("W", "B");
        // An ability paid with {R} that makes {G} is a green source, not a red one.
        assertThat(CardTags.produces(card("Ember Grower", "Artifact", "{R}, {T}: Add {G}.", 2, "R,G")))
                .containsExactly("G");
        assertThat(CardTags.produces(card("Arcane Signet", "Artifact",
                "{T}: Add one mana of any color in your commander's color identity.", 2, "")))
                .contains("W", "U", "B", "R", "G");
        assertThat(CardTags.produces(card("Thalia, Guardian of Thraben", "Legendary Creature — Human Soldier",
                "First strike\nNoncreature spells cost {1} more to cast.", 2, "W"))).isEmpty();
    }

    @Test
    void protectionIsWhatTheCardGivesNotWhatItHas() {
        assertThat(roles("Heroic Intervention", "Instant",
                "Permanents you control gain hexproof and indestructible until end of turn.")).contains("protection");
        assertThat(roles("Lightning Greaves", "Artifact — Equipment",
                "Equipped creature has haste and shroud.\nEquip {0}")).contains("protection");
        assertThat(roles("Mother of Runes", "Creature — Human Cleric",
                "{T}: Target creature you control gains protection from the color of your choice until end of turn."))
                .contains("protection");
        assertThat(roles("Carnage Tyrant", "Creature — Dinosaur", "This spell can't be countered.\nTrample, hexproof"))
                .doesNotContain("protection");
    }

    @Test
    void readsModernTemplating() {
        assertThat(themes("Tatyova, Benthic Druid", "Legendary Creature — Merfolk Druid",
                "Whenever a land you control enters, you gain 1 life and draw a card.")).contains("landfall");
        assertThat(themes("Ephemerate", "Instant", "Exile target creature you control, then return it to the "
                + "battlefield under its owner's control.\nRebound")).contains("blink");
        assertThat(themes("Mulldrifter", "Creature — Elemental", "Flying\nWhen this creature enters, draw two cards.\n"
                + "Evoke {2}{U}")).contains("blink");
        assertThat(themes("Blood Artist", "Creature — Vampire", "Whenever this creature or another creature dies, "
                + "target player loses 1 life and you gain 1 life.")).contains("aristocrats", "lifegain");
    }

    @Test
    void falsePositivesStayOut() {
        assertThat(themes("Pacifism", "Enchantment — Aura", "Enchant creature\nEnchanted creature can't attack or block."))
                .doesNotContain("voltron");
        assertThat(themes("Rancor", "Enchantment — Aura", "Enchant creature\nEnchanted creature gets +2/+0 and has "
                + "trample.\nWhen Rancor is put into a graveyard from the battlefield, return Rancor to its owner's hand."))
                .contains("voltron");
        assertThat(themes("Sulfuric Vortex", "Enchantment", "At the beginning of each player's upkeep, this enchantment "
                + "deals 2 damage to that player.\nIf a player would gain life, that player gains no life instead."))
                .doesNotContain("lifegain");
        assertThat(themes("Big Score", "Instant", "Draw two cards and create two Treasure tokens."))
                .contains("treasure")
                .doesNotContain("tokens");
        assertThat(themes("Scavenging Ooze", "Creature — Ooze",
                "{G}: Exile target card from a graveyard. If it was a creature card, you gain 1 life."))
                .doesNotContain("graveyard");
        assertThat(themes("Millstone", "Artifact", "{2}, {T}: Target player mills two cards.")).contains("mill");
        assertThat(themes("Stormcrow", "Creature — Bird", "Flying")).doesNotContain("spellslinger");
    }

    @Test
    void tribesReadPluralsWordsAndChangelings() {
        assertThat(CardTags.caresAbout(card("Imperious Perfect", "Creature — Elf Warrior",
                "Other Elves you control get +1/+1.\n{G}, {T}: Create a 1/1 green Elf Warrior creature token.", 3, "G"),
                "Elf")).isTrue();
        assertThat(CardTags.caresAbout(card("Pirate Lord", "Creature — Human Pirate",
                "Other Pirates you control get +1/+1.", 3, "U"), "Rat")).isFalse();
        assertThat(CardTags.plural("dwarf")).isEqualTo("dwarves");
        assertThat(CardTags.plural("sphinx")).isEqualTo("sphinxes");
        assertThat(CardTags.isOfType(card("Changeling Outcast", "Creature — Shapeshifter",
                "Changeling (This card is every creature type.)\nThis creature can't block and can't be blocked.", 1, "B"),
                "Elf")).isTrue();
    }
}
