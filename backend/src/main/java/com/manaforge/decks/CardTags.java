package com.manaforge.decks;

import com.manaforge.cards.CardRecord;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * What a card does in a deck, read from its rules text and type line: its roles (ramp, removal, card draw…) and the
 * strategies it belongs to (tokens, aristocrats, +1/+1 counters…). Plain text matching, so it errs on the side of a
 * card players would recognise as part of the plan; it is a guide for analysis and tuning, not a rules engine.
 */
public final class CardTags {

    /** A deck strategy: how players name it, the phrases that mark a card as part of it, and what it does. */
    public record Theme(String id, String label, List<String> phrases, List<String> types, String blurb) {

        boolean matches(String text, String type) {
            for (String phrase : phrases) {
                if (text.contains(phrase)) {
                    return true;
                }
            }
            for (String t : types) {
                if (type.contains(t)) {
                    return true;
                }
            }
            return false;
        }
    }

    /** The strategies a Commander deck is built around, most specific first. */
    public static final List<Theme> THEMES = List.of(
            new Theme("tokens", "Tokens", List.of("create a", "create two", "create three", "create x", "token",
                    "populate", "for each creature you control"), List.of(),
                    "Goes wide with token makers and rewards a full board."),
            new Theme("aristocrats", "Aristocrats", List.of("sacrifice a creature", "sacrifice another",
                    "sacrifice an artifact or creature", "whenever a creature you control dies",
                    "whenever another creature you control dies", "whenever another creature dies", "or another creature dies", "another creature you control dies",
                    "creature you control dies",
                    "whenever a creature dies", "each opponent loses", "sacrifice a permanent"), List.of(),
                    "Sacrifices its own creatures for value and drains the table as they die."),
            new Theme("counters", "+1/+1 Counters", List.of("+1/+1 counter", "proliferate", "counter on each",
                    "with a counter on it"), List.of(),
                    "Grows creatures with +1/+1 counters and multiplies them."),
            new Theme("spellslinger", "Spellslinger", List.of("instant or sorcery", "noncreature spell",
                    "whenever you cast an instant", "whenever you cast a sorcery", "magecraft", "copy target instant",
                    "copy that spell", "prowess", "storm"), List.of(),
                    "Chains instants and sorceries and rewards every spell cast."),
            new Theme("graveyard", "Graveyard", List.of("from your graveyard", "mill", "surveil", "dredge",
                    "flashback", "unearth", "escape", "embalm", "eternalize", "return target creature card",
                    "cards in your graveyard", "into your graveyard", "disturb", "delve"), List.of(),
                    "Fills its graveyard and uses it as a second hand."),
            new Theme("reanimator", "Reanimator", List.of("return target creature card from your graveyard to the battlefield",
                    "from a graveyard onto the battlefield", "from your graveyard to the battlefield",
                    "put target creature card from a graveyard"), List.of(),
                    "Cheats big creatures from the graveyard onto the battlefield."),
            new Theme("landfall", "Landfall", List.of("landfall", "whenever a land enters",
                    "play an additional land", "you may play an additional land", "lands you control",
                    "land card from your graveyard"), List.of(),
                    "Plays extra lands and triggers on every one."),
            new Theme("lifegain", "Lifegain", List.of("gain life", "gains life", "lifelink", "whenever you gain life",
                    "life total"), List.of(),
                    "Gains life every turn and turns it into threats."),
            new Theme("artifacts", "Artifacts", List.of("artifact you control", "artifacts you control",
                    "artifact spell", "whenever an artifact", "affinity for artifacts", "improvise", "metalcraft"),
                    List.of("artifact"),
                    "Leans on artifacts as threats, engines and mana."),
            new Theme("enchantress", "Enchantress", List.of("enchantment spell", "whenever you cast an enchantment",
                    "constellation", "enchantments you control", "whenever an enchantment"), List.of("enchantment"),
                    "Draws cards off enchantments and wins with them."),
            new Theme("voltron", "Voltron", List.of("equipped creature", "enchanted creature gets", "equip ",
                    "attach", "double strike", "commander damage"), List.of("equipment", "aura"),
                    "Suits up one creature, often the commander, and wins with it."),
            new Theme("blink", "Blink", List.of("exile another target creature you control, then return",
                    "return it to the battlefield", "return that card to the battlefield", "flicker",
                    "exile target creature you control, then return", "enters the battlefield or"), List.of(),
                    "Exiles and returns creatures to reuse their enter abilities."),
            new Theme("treasure", "Treasure", List.of("treasure"), List.of(),
                    "Makes Treasure for mana and turns it into value."),
            new Theme("wheels", "Wheels & Draw", List.of("each player discards their hand", "whenever you draw",
                    "draw your second card", "each player draws", "whenever an opponent draws"), List.of(),
                    "Draws piles of cards and punishes the table for it."),
            new Theme("discard", "Discard", List.of("discards a card", "each opponent discards",
                    "target player discards", "target opponent discards", "madness"), List.of(),
                    "Strips opponents' hands or profits from discarding."),
            new Theme("mill", "Mill", List.of("target player mills", "each opponent mills", "target opponent mills",
                    "mills that many"), List.of(),
                    "Wins by emptying opponents' libraries."),
            new Theme("combat", "Go-wide Combat", List.of("creatures you control get +", "extra combat",
                    "additional combat", "whenever one or more creatures you control attack", "attacking creatures",
                    "battle cry", "myriad", "gain trample"), List.of(),
                    "Swings with everything and pumps the team."),
            new Theme("superfriends", "Superfriends", List.of("planeswalker", "loyalty"), List.of("planeswalker"),
                    "Protects a crew of planeswalkers and ticks them up."),
            new Theme("grouphug", "Group Hug", List.of("each player may", "each player draws", "each player adds",
                    "each player gains", "target player draws"), List.of(),
                    "Helps every player and wins in the chaos."),
            new Theme("stax", "Stax", List.of("can't untap", "don't untap", "costs {1} more", "costs {2} more",
                    "each player can't", "players can't", "can't cast more than", "can't search"), List.of(),
                    "Locks the table down with taxes and restrictions."),
            new Theme("dragons", "Big Flyers", List.of("flying"), List.of("dragon", "angel", "demon"),
                    "Lands huge evasive threats."));

    /** Roles every deck fills, with how players count them. */
    public static final List<String> ROLES = List.of(
            "ramp", "draw", "removal", "wipe", "counter", "protection", "recursion", "tutor", "wincon", "sacOutlet",
            "tokenMaker", "evasion");

    private static final List<String> CREATURE_TYPES_SKIP = List.of(
            "legendary", "creature", "artifact", "enchantment", "snow", "basic", "token", "—", "-", "tribal", "kindred");

    private CardTags() {}

    static String text(CardRecord card) {
        return (card.oracleText() == null ? "" : card.oracleText()).toLowerCase(Locale.ROOT);
    }

    static String type(CardRecord card) {
        return (card.typeLine() == null ? "" : card.typeLine()).toLowerCase(Locale.ROOT);
    }

    public static boolean isLand(CardRecord card) {
        return type(card).split("//")[0].contains("land");
    }

    public static boolean isCreature(CardRecord card) {
        return type(card).contains("creature");
    }

    /** The themes this card belongs to, as theme ids. */
    public static Set<String> themes(CardRecord card) {
        Set<String> found = new LinkedHashSet<>();
        if (isLand(card) && !text(card).contains("landfall")) {
            String text = text(card);
            if (text.contains("whenever a land") || text.contains("additional land")) {
                found.add("landfall");
            }
            return found;
        }
        String text = text(card);
        String type = type(card);
        for (Theme theme : THEMES) {
            if (theme.matches(text, type)) {
                found.add(theme.id());
            }
        }
        // "Flying" alone is too common to make a Big Flyers card: it needs to be big.
        if (found.contains("dragons") && !type.contains("dragon") && !type.contains("angel") && !type.contains("demon")
                && power(card) < 5) {
            found.remove("dragons");
        }
        // A creature that comes back from the graveyard by itself is sacrifice fodder an aristocrats deck wants.
        if (isCreature(card) && (text.contains("cast this card from your graveyard")
                || text.contains("from your graveyard to the battlefield")
                || text.contains("from your graveyard onto the battlefield"))
                && (text.contains("this card") || text.contains("return this creature")
                        || text.contains(card.name().toLowerCase(Locale.ROOT).split(",")[0]))) {
            found.add("aristocrats");
        }
        // A lone "token" mention (e.g. "isn't a token") does not make a token maker.
        if (found.contains("tokens") && !text.contains("create") && !text.contains("populate")
                && !text.contains("tokens you control") && !text.contains("for each creature you control")) {
            found.remove("tokens");
        }
        return found;
    }

    /** The jobs this card does. */
    public static Set<String> roles(CardRecord card) {
        String text = text(card);
        String type = type(card);
        Set<String> roles = new LinkedHashSet<>();
        boolean land = isLand(card);
        if (!land && (text.contains("add {") || text.contains("add one mana") || text.contains("add two mana")
                || text.contains("add three mana") || text.contains("mana of any")
                || (text.contains("search your library for") && (text.contains("land") || text.contains("forest")
                        || text.contains("plains") || text.contains("island") || text.contains("swamp")
                        || text.contains("mountain")) && text.contains("battlefield"))
                || text.contains("treasure token") || text.contains("additional land"))) {
            roles.add("ramp");
        }
        if (text.contains("draw a card") || text.contains("draw two") || text.contains("draw three")
                || text.contains("draws a card") || text.contains("draw cards") || text.contains("draw x")
                || text.contains("draw that many") || text.contains("investigate")
                || (text.contains("exile the top") && text.contains("you may play"))) {
            roles.add("draw");
        }
        if (text.contains("destroy all") || text.contains("exile all") || text.contains("destroy each")
                || text.contains("exile each creature") || text.contains("damage to each creature")
                || text.contains("each creature gets -") || text.contains("all creatures get -")
                || text.contains("return all")) {
            roles.add("wipe");
        } else if (text.contains("destroy target") || text.contains("exile target") || text.contains("fights")
                || text.contains("fight target") || (text.contains("damage to") && text.contains("target"))
                || text.contains("target creature gets -") || text.contains("return target nonland permanent")
                || text.contains("put target") && text.contains("on the bottom")
                || text.contains("sacrifices a creature") || text.contains("each opponent sacrifices")
                || text.contains("shuffles it into their library") || text.contains("gain control of target")) {
            roles.add("removal");
        }
        if (text.contains("counter target")) {
            roles.add("counter");
        }
        if (text.contains("hexproof") || text.contains("indestructible") || text.contains("protection from")
                || text.contains("phase out") || text.contains("shroud") || text.contains("can't be countered")
                || text.contains("ward {") || text.contains("ward—")) {
            roles.add("protection");
        }
        if ((text.contains("from your graveyard to your hand") || text.contains("from your graveyard to the battlefield")
                || text.contains("from your graveyard onto the battlefield")
                || text.contains("return target card from your graveyard")
                || text.contains("return target creature card from your graveyard"))) {
            roles.add("recursion");
        }
        if (!land && (DeckPower.isTutor(text) || text.contains("search your library and/or graveyard for a"))) {
            roles.add("tutor");
        }
        if (text.contains("you win the game") || text.contains("each opponent loses")
                || text.contains("extra combat") || text.contains("additional combat")
                || (text.contains("creatures you control") && text.contains("trample") && text.contains("+x/+x"))
                || (text.contains("creatures you control get +") && text.contains("trample"))
                || text.contains("gain control of all")
                || (text.contains("double") && text.contains("damage")) || text.contains("infect")
                || (isCreature(card) && power(card) >= 7)) {
            roles.add("wincon");
        }
        if (text.contains("sacrifice a creature:") || text.contains("sacrifice another creature:")
                || text.contains("sacrifice a creature, ") || text.contains("sacrifice an artifact or creature:")
                || text.contains("sacrifice a permanent:")) {
            roles.add("sacOutlet");
        }
        if (text.contains("create") && text.contains("token")) {
            roles.add("tokenMaker");
        }
        if (isCreature(card) && (text.contains("flying") || text.contains("can't be blocked")
                || text.contains("menace") || text.contains("trample") || text.contains("shadow")
                || text.contains("horsemanship"))) {
            roles.add("evasion");
        }
        return roles;
    }

    /** The creature types on its type line, for tribal decks. */
    public static List<String> creatureTypes(CardRecord card) {
        String type = card.typeLine() == null ? "" : card.typeLine();
        int dash = type.indexOf('—');
        if (dash < 0 || !(isCreature(card) || type.toLowerCase(Locale.ROOT).contains("kindred")
                || type.toLowerCase(Locale.ROOT).contains("tribal"))) {
            return List.of();
        }
        String sub = type.substring(dash + 1).split("//")[0].strip();
        List<String> found = new ArrayList<>();
        for (String word : sub.split("\\s+")) {
            String lower = word.toLowerCase(Locale.ROOT);
            if (!word.isBlank() && !CREATURE_TYPES_SKIP.contains(lower)) {
                found.add(word);
            }
        }
        return found;
    }

    /** Whether the card's text cares about a creature type, as lords and tribal payoffs do. */
    public static boolean caresAbout(CardRecord card, String creatureType) {
        String text = text(card);
        String lower = creatureType.toLowerCase(Locale.ROOT);
        return text.contains(lower + "s you control") || text.contains("other " + lower)
                || text.contains(lower + " spell") || text.contains(lower + " card") || text.contains("each " + lower)
                || text.contains("chosen type") || text.contains("creature type");
    }

    /** The colours of mana the card can make, as letters WUBRG and C. Empty for a card that makes none. */
    public static Set<String> produces(CardRecord card) {
        String text = text(card);
        Set<String> colors = new LinkedHashSet<>();
        if (text.contains("mana of any color") || text.contains("mana of any one color")
                || text.contains("one mana of any") || text.contains("any color")) {
            colors.addAll(List.of("W", "U", "B", "R", "G"));
        }
        for (String c : List.of("W", "U", "B", "R", "G", "C")) {
            if (text.contains("{" + c.toLowerCase(Locale.ROOT) + "}") && (text.contains("add") || isLand(card))) {
                colors.add(c);
            }
        }
        String type = type(card);
        if (type.contains("plains")) colors.add("W");
        if (type.contains("island")) colors.add("U");
        if (type.contains("swamp")) colors.add("B");
        if (type.contains("mountain")) colors.add("R");
        if (type.contains("forest")) colors.add("G");
        if (isLand(card) && text.contains("search your library for a basic land")) {
            colors.addAll(List.of("W", "U", "B", "R", "G"));
        }
        // A fetch land makes the colours of the land types it finds.
        if (isLand(card) && text.contains("search your library for")) {
            if (text.contains("plains")) colors.add("W");
            if (text.contains("island")) colors.add("U");
            if (text.contains("swamp")) colors.add("B");
            if (text.contains("mountain")) colors.add("R");
            if (text.contains("forest")) colors.add("G");
        }
        return colors;
    }

    static int power(CardRecord card) {
        try {
            return card.power() == null ? 0 : Integer.parseInt(card.power().strip());
        } catch (NumberFormatException ex) {
            return 0;
        }
    }

    /** Whether a spell can be cast at instant speed. */
    public static boolean instantSpeed(CardRecord card) {
        return type(card).contains("instant") || text(card).contains("flash");
    }

    public static Theme theme(String id) {
        return THEMES.stream().filter(theme -> theme.id().equals(id)).findFirst().orElseThrow();
    }
}
