package com.manaforge.support;

import com.manaforge.prices.PriceSource;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Prices for HTTP tests, so no test reaches Scryfall. Every card is $1 unless a test sets its price. */
public class FakePriceSource implements PriceSource {

    private final Map<String, Double> prices = new ConcurrentHashMap<>();

    public void set(String name, double usd) {
        prices.put(name.toLowerCase(Locale.ROOT), usd);
    }

    public void clear() {
        prices.clear();
    }

    @Override
    public Map<String, Double> fetch(List<String> names) {
        Map<String, Double> out = new HashMap<>();
        for (String name : names) {
            String key = name.toLowerCase(Locale.ROOT);
            out.put(key, prices.getOrDefault(key, 1.0));
        }
        return out;
    }
}
