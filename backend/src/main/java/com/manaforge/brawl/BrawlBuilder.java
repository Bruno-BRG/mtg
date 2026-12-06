package com.manaforge.brawl;

import com.manaforge.cards.CardRecord;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.TreeSet;

/**
 * Builds a Brawl deck from the cards a player holds: a legendary creature for the commander, then singleton spells
 * whose colour identity sits inside the commander's, then basic lands of those colours to make 99. Basic lands are the
 * only cards that repeat, as in Brawl.
 */
final class BrawlBuilder {

    static final int DECK_SIZE = 99;
    /** The spells the pool must hold in the commander's colours before a deck is built. */
    static final int MIN_SPELLS = 45;

    private static final String COLOURS = "WUBRG";
    private static final Map<Character, String> BASIC_OF = Map.of(
            'W', "Plains", 'U', "Island", 'B', "Swamp", 'R', "Mountain", 'G', "Forest");
    private static final String WASTES = "Wastes";

    /** A built deck: its commander and the deck text the import reads. */
    record Built(String commander, String text, int spells, int basics) {}

    private BrawlBuilder() {}

    /** Whether a card can lead a Brawl deck: a legendary creature. */
    static boolean isCommander(CardRecord card) {
        String type = card.typeLine() == null ? "" : card.typeLine();
        return type.contains("Legendary") && type.contains("Creature");
    }

    /** The colour identity letters of a card, in WUBRG order: "WU" for a white-blue card, "" for a colourless one. */
    static String identityText(CardRecord card) {
        StringBuilder text = new StringBuilder();
        for (char colour : COLOURS.toCharArray()) {
            if (identity(card).contains(colour)) {
                text.append(colour);
            }
        }
        return text.toString();
    }

    /**
     * Builds the deck. The commander is the requested legendary creature, or else the one whose colours hold the most
     * spells in the pool. Throws IllegalArgumentException when no commander fits, and IllegalStateException when the
     * commander's colours hold fewer than MIN_SPELLS spells.
     */
    static Built build(Collection<CardRecord> pool, String requested, Random random) {
        List<CardRecord> cards = distinct(pool);
        CardRecord commander = requested == null || requested.isBlank()
                ? bestCommander(cards)
                : requestedCommander(cards, requested.strip());
        Set<Character> identity = identity(commander);
        List<CardRecord> spells = new ArrayList<>(spellsIn(cards, commander));
        if (spells.size() < MIN_SPELLS) {
            throw new IllegalStateException("Open more packs: " + commander.name() + " needs " + MIN_SPELLS
                    + " spells in its colours, and the pool has " + spells.size() + ".");
        }
        Collections.shuffle(spells, random);
        List<CardRecord> chosen = spells.subList(0, Math.min(DECK_SIZE, spells.size()));
        Map<String, Integer> basics = basicLands(identity, DECK_SIZE - chosen.size());

        var text = new StringBuilder("Commander\n1 ").append(commander.name()).append("\n\nDeck\n");
        for (CardRecord card : chosen) {
            text.append("1 ").append(card.name()).append('\n');
        }
        basics.forEach((name, count) -> text.append(count).append(' ').append(name).append('\n'));
        return new Built(commander.name(), text.toString(), chosen.size(), DECK_SIZE - chosen.size());
    }

    /** As build, but returns empty instead of throwing when the pool cannot make a deck yet. */
    static Optional<Built> tryBuild(Collection<CardRecord> pool, Random random) {
        try {
            return Optional.of(build(pool, null, random));
        } catch (IllegalArgumentException | IllegalStateException notYet) {
            return Optional.empty();
        }
    }

    /** The non-basic spells in the commander's colours, one per name, and not the commander itself. */
    private static List<CardRecord> spellsIn(List<CardRecord> cards, CardRecord commander) {
        Set<Character> identity = identity(commander);
        return cards.stream()
                .filter(card -> !card.name().equals(commander.name()))
                .filter(card -> !isBasic(card))
                .filter(card -> identity.containsAll(identity(card)))
                .toList();
    }

    private static CardRecord bestCommander(List<CardRecord> cards) {
        return cards.stream()
                .filter(BrawlBuilder::isCommander)
                .max(Comparator.comparingInt((CardRecord card) -> spellsIn(cards, card).size())
                        .thenComparing(CardRecord::name, Comparator.reverseOrder()))
                .orElseThrow(() -> new IllegalArgumentException(
                        "Your pool has no legendary creature to lead a deck. Open more packs."));
    }

    private static CardRecord requestedCommander(List<CardRecord> cards, String name) {
        return cards.stream()
                .filter(card -> card.name().equalsIgnoreCase(name) && isCommander(card))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(name + " is not a legendary creature in your pool."));
    }

    /** The basic lands for the count, split evenly over the colours; Wastes when the commander is colourless. */
    private static Map<String, Integer> basicLands(Set<Character> identity, int count) {
        List<String> names = COLOURS.chars()
                .mapToObj(colour -> (char) colour)
                .filter(identity::contains)
                .map(BASIC_OF::get)
                .toList();
        List<String> lands = names.isEmpty() ? List.of(WASTES) : names;
        Map<String, Integer> out = new LinkedHashMap<>();
        for (int i = 0; i < count; i++) {
            out.merge(lands.get(i % lands.size()), 1, Integer::sum);
        }
        return out;
    }

    /** One card per name: the first printing the pool holds of each. */
    private static List<CardRecord> distinct(Collection<CardRecord> pool) {
        Map<String, CardRecord> byName = new LinkedHashMap<>();
        for (CardRecord card : pool) {
            byName.putIfAbsent(card.name().toLowerCase(Locale.ROOT), card);
        }
        return List.copyOf(byName.values());
    }

    private static boolean isBasic(CardRecord card) {
        String type = card.typeLine() == null ? "" : card.typeLine();
        return type.contains("Basic") && type.contains("Land");
    }

    private static Set<Character> identity(CardRecord card) {
        Set<Character> colours = new HashSet<>();
        String text = card.colorIdentity() == null ? "" : card.colorIdentity().toUpperCase(Locale.ROOT);
        for (char colour : text.toCharArray()) {
            if (COLOURS.indexOf(colour) >= 0) {
                colours.add(colour);
            }
        }
        return new TreeSet<>(colours);
    }
}
