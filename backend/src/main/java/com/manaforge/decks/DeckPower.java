package com.manaforge.decks;

import com.manaforge.cards.CardRecord;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TreeSet;

/**
 * Bracket estimate for a deck list. A port of the scoring in the old deck_power.rs; keep the two in step
 * with resources/js/lib/deckAnalytics.ts until the old code is removed.
 */
public record DeckPower(int bracket, String label, int score, int gameChangers, int combos) {

    /** One deck line: printing, quantity and zone. */
    public record Entry(CardRecord card, int quantity, String zone) {}

    private static final Set<String> GAME_CHANGERS = lower(
            "Rhystic Study", "Cyclonic Rift", "Demonic Tutor", "Vampiric Tutor", "Imperial Seal", "Mystical Tutor",
            "Enlightened Tutor", "Worldly Tutor", "Fierce Guardianship", "Deflecting Swat", "Deadly Rollick",
            "Force of Will", "Force of Negation", "Smothering Tithe", "The One Ring", "Ancient Tomb",
            "Gaea's Cradle", "Mana Vault", "Grim Monolith", "Chrome Mox", "Mox Diamond", "Jeska's Will",
            "Bolas's Citadel", "Teferi's Protection", "Thassa's Oracle", "Ad Nauseam", "Underworld Breach",
            "Esper Sentinel", "Trouble in Pairs", "Drannith Magistrate", "Opposition Agent", "Notion Thief",
            "Expropriate", "Vorinclex, Voice of Hunger", "Jin-Gitaxias, Core Augur", "Survival of the Fittest",
            "Demonic Consultation", "Tainted Pact", "Necropotence", "Grand Arbiter Augustin IV",
            "Tergrid, God of Fright", "Armageddon", "Ravages of War", "Winter Orb", "Static Orb", "Stasis");

    private static final Set<String> FAST_MANA = lower(
            "Sol Ring", "Mana Vault", "Chrome Mox", "Mox Diamond", "Grim Monolith", "Lotus Petal", "Ancient Tomb",
            "Dark Ritual", "Cabal Ritual", "Jeska's Will", "Simian Spirit Guide", "Elvish Spirit Guide",
            "Gaea's Cradle");

    private static final Set<String> MASS_LAND_DENIAL = lower(
            "Armageddon", "Ravages of War", "Winter Orb", "Static Orb", "Stasis", "Blood Moon", "Ruination",
            "Obliterate", "Jokulhaups", "Sunder", "Cataclysm", "Destructive Force");

    private static final Set<String> EXTRA_TURNS = lower(
            "Expropriate", "Time Warp", "Time Stretch", "Temporal Manipulation", "Capture of Jingzhou",
            "Nexus of Fate", "Temporal Trespass", "Alrund's Epiphany", "Walk the Aeons", "Karn's Temporal Sundering");

    private static final String[][] COMBOS = {
        {"Thassa's Oracle", "Demonic Consultation"},
        {"Thassa's Oracle", "Tainted Pact"},
        {"Exquisite Blood", "Sanguine Bond"},
        {"Vito, Thorn of the Dusk Rose", "Exquisite Blood"},
        {"Heliod, Sun-Crowned", "Walking Ballista"},
        {"Dramatic Reversal", "Isochron Scepter"},
        {"Kiki-Jiki, Mirror Breaker", "Zealous Conscripts"},
        {"Mikaeus, the Unhallowed", "Triskelion"},
        {"Niv-Mizzet, Parun", "Curiosity"},
        {"Splinter Twin", "Pestermite"},
        {"Kinnan, Bonder Prodigy", "Basalt Monolith"},
        {"Underworld Breach", "Lion's Eye Diamond"},
    };

    private static final String[] MASS_LAND_PHRASES = {
        "destroy all lands", "lands don't untap", "players skip their untap"
    };

    private static final String SEARCH = "search your library for ";

    /** Entries from sideboard and maybeboard are ignored, as they are in the old code. */
    public static DeckPower estimate(List<Entry> entries) {
        long total = 0;
        long tutors = 0;
        long nonLand = 0;
        double nonLandCmc = 0;
        Set<String> present = new HashSet<>();
        Set<String> gameChangers = new TreeSet<>();
        Set<String> fastMana = new TreeSet<>();
        Set<String> massLandDenial = new TreeSet<>();
        Set<String> extraTurns = new TreeSet<>();

        for (Entry entry : entries) {
            if (entry.zone().equals("sideboard") || entry.zone().equals("maybeboard")) {
                continue;
            }
            CardRecord card = entry.card();
            long quantity = entry.quantity();
            total += quantity;

            String oracle = card.oracleText().toLowerCase(Locale.ROOT);
            boolean isLand = card.typeLine().toLowerCase(Locale.ROOT).contains("land");
            if (!isLand) {
                nonLand += quantity;
                nonLandCmc += card.cmc() * quantity;
                if (isTutor(oracle)) {
                    tutors += quantity;
                }
            }

            List<String> names = baseNames(card.name());
            present.addAll(names);
            if (listed(names, GAME_CHANGERS)) {
                gameChangers.add(card.name());
            }
            if (listed(names, FAST_MANA)) {
                fastMana.add(card.name());
            }
            if (listed(names, MASS_LAND_DENIAL) || containsAny(oracle, MASS_LAND_PHRASES)) {
                massLandDenial.add(card.name());
            }
            if (listed(names, EXTRA_TURNS) || oracle.contains("take an extra turn")) {
                extraTurns.add(card.name());
            }
        }

        int combos = 0;
        int nearCombos = 0;
        for (String[] pair : COMBOS) {
            int missing = 0;
            for (String name : pair) {
                if (!present.contains(name.toLowerCase(Locale.ROOT))) {
                    missing++;
                }
            }
            if (missing == 0) {
                combos++;
            } else if (missing == 1) {
                nearCombos++;
            }
        }

        int gc = gameChangers.size();
        int fast = fastMana.size();
        double avgCmc = nonLand > 0 ? nonLandCmc / nonLand : 0.0;

        double score = 18.0
                + Math.min(gc * 8.0, 36.0)
                + Math.min(fast * 4.0, 18.0)
                + Math.min(tutors * 3.5, 15.0)
                + Math.min(combos * 14.0, 20.0)
                + Math.min(nearCombos * 2.0, 6.0)
                + Math.min(massLandDenial.size() * 6.0, 10.0)
                + Math.min(extraTurns.size() * 4.0, 8.0);
        if (nonLand > 0) {
            score += cmcAdjustment(avgCmc);
        }
        int finalScore = total == 0 ? 0 : (int) Math.clamp(Math.round(score), 5, 100);

        int bracket;
        if ((gc >= 6 && fast >= 4 && tutors >= 3 && avgCmc <= 2.6)
                || (finalScore >= 84 && combos >= 1 && fast >= 3)) {
            bracket = 5;
        } else if (gc >= 4 || !massLandDenial.isEmpty()
                || (combos >= 1 && (tutors >= 2 || fast >= 3)) || finalScore >= 64) {
            bracket = 4;
        } else if (gc >= 1 || combos >= 1 || tutors >= 2 || fast >= 2 || extraTurns.size() >= 2
                || finalScore >= 42) {
            bracket = 3;
        } else if (total > 0 && gc == 0 && fast == 0 && tutors == 0 && combos == 0
                && (avgCmc >= 3.4 || finalScore <= 22)) {
            bracket = 1;
        } else {
            bracket = 2;
        }

        return new DeckPower(bracket, label(bracket), finalScore, gc, combos);
    }

    /**
     * What raises a deck's bracket in this card alone, strongest first: Game changer, Mass land denial, Extra turn,
     * Fast mana, Tutor. Empty for a card that adds no bracket weight of its own.
     */
    public static List<String> flags(CardRecord card) {
        List<String> names = baseNames(card.name());
        String oracle = card.oracleText().toLowerCase(Locale.ROOT);
        boolean isLand = card.typeLine().toLowerCase(Locale.ROOT).contains("land");
        List<String> flags = new ArrayList<>();
        if (listed(names, GAME_CHANGERS)) {
            flags.add("Game changer");
        }
        if (listed(names, MASS_LAND_DENIAL) || containsAny(oracle, MASS_LAND_PHRASES)) {
            flags.add("Mass land denial");
        }
        if (listed(names, EXTRA_TURNS) || oracle.contains("take an extra turn")) {
            flags.add("Extra turn");
        }
        if (listed(names, FAST_MANA)) {
            flags.add("Fast mana");
        }
        if (!isLand && isTutor(oracle)) {
            flags.add("Tutor");
        }
        return flags;
    }

    /** The names (as given) of the cards that complete a two-card combo with another card among them. */
    public static Set<String> comboPieces(Set<String> names) {
        Set<String> lowered = new HashSet<>();
        for (String name : names) {
            lowered.addAll(baseNames(name));
        }
        Set<String> pieces = new HashSet<>();
        for (String[] pair : COMBOS) {
            if (lowered.contains(pair[0].toLowerCase(Locale.ROOT)) && lowered.contains(pair[1].toLowerCase(Locale.ROOT))) {
                for (String name : names) {
                    List<String> base = baseNames(name);
                    if (base.contains(pair[0].toLowerCase(Locale.ROOT)) || base.contains(pair[1].toLowerCase(Locale.ROOT))) {
                        pieces.add(name);
                    }
                }
            }
        }
        return pieces;
    }

    private static double cmcAdjustment(double avgCmc) {
        if (avgCmc <= 2.1) {
            return 12.0;
        }
        if (avgCmc <= 2.6) {
            return 7.0;
        }
        if (avgCmc <= 3.1) {
            return 3.0;
        }
        if (avgCmc >= 3.9) {
            return -6.0;
        }
        return 0.0;
    }

    private static String label(int bracket) {
        return switch (bracket) {
            case 1 -> "Exhibition";
            case 2 -> "Core";
            case 3 -> "Upgraded";
            case 4 -> "Optimized";
            default -> "cEDH";
        };
    }

    /** The full name plus each face of a split or double-faced card, lowercased. */
    private static List<String> baseNames(String name) {
        String trimmed = name.strip();
        List<String> names = new ArrayList<>();
        names.add(trimmed.toLowerCase(Locale.ROOT));
        for (String face : trimmed.split("//")) {
            names.add(face.strip().toLowerCase(Locale.ROOT));
        }
        return names;
    }

    private static boolean listed(List<String> names, Set<String> list) {
        return names.stream().anyMatch(list::contains);
    }

    private static boolean containsAny(String text, String[] phrases) {
        for (String phrase : phrases) {
            if (text.contains(phrase)) {
                return true;
            }
        }
        return false;
    }

    /** A search for any card, not just a basic land fetch. */
    static boolean isTutor(String oracle) {
        List<String> rests = new ArrayList<>();
        int index = oracle.indexOf(SEARCH);
        while (index >= 0) {
            rests.add(oracle.substring(index + SEARCH.length()));
            index = oracle.indexOf(SEARCH, index + SEARCH.length());
        }
        boolean anyCard = rests.stream().anyMatch(rest -> startsWithAny(rest, "a ", "an ", "up to "));
        return anyCard && rests.stream().noneMatch(DeckPower::fetchesLand);
    }

    static boolean fetchesLand(String rest) {
        String text = rest;
        if (text.startsWith("up to ")) {
            String afterUpTo = text.substring("up to ".length());
            int space = afterUpTo.indexOf(' ');
            if (space >= 0) {
                String count = afterUpTo.substring(0, space);
                if (count.equals("one") || count.equals("two") || count.equals("three") || allDigits(count)) {
                    text = afterUpTo.substring(space + 1);
                }
            }
        }
        if (text.startsWith("a ")) {
            text = text.substring(2);
        } else if (text.startsWith("an ")) {
            text = text.substring(3);
        }
        if (text.startsWith("basic ")) {
            text = text.substring("basic ".length());
        }
        return startsWithAny(text, "land", "plains", "island", "swamp", "mountain", "forest");
    }

    private static boolean allDigits(String value) {
        return value.chars().allMatch(c -> c >= '0' && c <= '9');
    }

    private static boolean startsWithAny(String text, String... prefixes) {
        for (String prefix : prefixes) {
            if (text.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }

    private static Set<String> lower(String... names) {
        Set<String> out = new HashSet<>();
        for (String name : names) {
            out.add(name.toLowerCase(Locale.ROOT));
        }
        return Set.copyOf(out);
    }
}
