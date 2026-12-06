package com.manaforge.decks;

import com.manaforge.prices.CardPrices;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * What a deck is worth in US dollars: the commander and the mainboard, one price per card name. unpriced counts the
 * cards (copies included) with no known price; they add nothing to usd, so the value is a floor while it is above zero.
 */
public record DeckValue(double usd, int unpriced) {

    /** The names whose prices a value of these rows needs. */
    static Set<String> names(Collection<DeckCardRow> rows) {
        return rows.stream()
                .filter(row -> counts(row.zone()))
                .map(row -> row.card().name())
                .collect(Collectors.toSet());
    }

    static DeckValue of(List<DeckCardRow> rows, Map<String, Double> prices) {
        double usd = 0;
        int unpriced = 0;
        for (DeckCardRow row : rows) {
            if (!counts(row.zone())) {
                continue;
            }
            Double price = prices.get(row.card().name().toLowerCase(Locale.ROOT));
            if (price == null) {
                unpriced += row.quantity();
            } else {
                usd += price * row.quantity();
            }
        }
        return new DeckValue(Math.round(usd * 100) / 100.0, unpriced);
    }

    public static DeckValue of(List<DeckCardRow> rows, CardPrices prices) {
        return of(rows, prices.usd(names(rows)));
    }

    private static boolean counts(String zone) {
        return zone.equals("mainboard") || zone.equals("commander");
    }
}
