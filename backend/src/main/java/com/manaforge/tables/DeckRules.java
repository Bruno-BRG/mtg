package com.manaforge.tables;

import com.manaforge.web.ApiException;

/**
 * The decks a table accepts: a bracket from bracketMin to bracketMax and a value of at most maxDeckPrice US dollars. A
 * null bound is no limit. Bracket 1 as a minimum and 5 as a maximum mean no limit too, and are stored as null.
 */
public record DeckRules(Integer bracketMin, Integer bracketMax, Integer maxDeckPrice) {

    public static final DeckRules NONE = new DeckRules(null, null, null);

    /** Normalised rules, refusing a range whose lowest bracket is above its highest. */
    public static DeckRules of(Integer bracketMin, Integer bracketMax, Integer maxDeckPrice) {
        Integer min = bracketMin == null || bracketMin <= 1 ? null : bracketMin;
        Integer max = bracketMax == null || bracketMax >= 5 ? null : bracketMax;
        Integer price = maxDeckPrice == null || maxDeckPrice <= 0 ? null : maxDeckPrice;
        if (min != null && max != null && min > max) {
            throw ApiException.invalid("bracket_min", "The lowest bracket cannot be above the highest.");
        }
        return new DeckRules(min, max, price);
    }

    public static DeckRules of(GameTable table) {
        return new DeckRules(table.bracketMin(), table.bracketMax(), table.maxDeckPrice());
    }

    public int lowest() {
        return bracketMin == null ? 1 : bracketMin;
    }

    public int highest() {
        return bracketMax == null ? 5 : bracketMax;
    }

    public boolean any() {
        return bracketMin != null || bracketMax != null || maxDeckPrice != null;
    }
}
