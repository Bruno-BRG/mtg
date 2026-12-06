package com.manaforge.prices;

import com.manaforge.persistence.Times;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/**
 * Card prices by name, in US dollars, kept in card_prices and refreshed from the price source after a fortnight. Basic
 * lands cost nothing. A name the source cannot price stays unknown (null); when the source cannot be reached the cache
 * answers alone and the source is not asked again for a few minutes.
 */
@Service
public class CardPrices {

    private static final Logger log = LoggerFactory.getLogger(CardPrices.class);
    static final Duration STALE_AFTER = Duration.ofDays(14);
    private static final Duration RETRY_AFTER = Duration.ofMinutes(5);
    private static final Set<String> BASICS = Set.of(
            "plains", "island", "swamp", "mountain", "forest", "wastes", "snow-covered plains", "snow-covered island",
            "snow-covered swamp", "snow-covered mountain", "snow-covered forest", "snow-covered wastes");

    private final JdbcClient jdbc;
    private final PriceSource source;
    private volatile Instant failedAt;

    public CardPrices(JdbcClient jdbc, PriceSource source) {
        this.jdbc = jdbc;
        this.source = source;
    }

    /** The price of each name, keyed by the lowercased name. A name with no known price maps to null. */
    public Map<String, Double> usd(Collection<String> names) {
        Set<String> wanted = new TreeSet<>();
        Map<String, Double> prices = new HashMap<>();
        for (String name : names) {
            String key = name.toLowerCase(Locale.ROOT).strip();
            if (BASICS.contains(key)) {
                prices.put(key, 0.0);
            } else {
                wanted.add(key);
            }
        }
        if (wanted.isEmpty()) {
            return prices;
        }
        Map<String, Cached> cached = cached(wanted);
        Instant fresh = Instant.now().minus(STALE_AFTER);
        List<String> missing = new ArrayList<>();
        for (String key : wanted) {
            Cached hit = cached.get(key);
            if (hit != null) {
                prices.put(key, hit.usd());
            }
            if (hit == null || hit.fetchedAt().isBefore(fresh)) {
                missing.add(key);
            }
        }
        if (!missing.isEmpty() && mayAsk()) {
            try {
                Map<String, Double> fetched = source.fetch(missing);
                store(missing, fetched);
                for (String key : missing) {
                    prices.put(key, fetched.get(key));
                }
            } catch (RuntimeException ex) {
                failedAt = Instant.now();
                log.warn("Card prices could not be fetched: {}", ex.getMessage());
            }
        }
        for (String key : wanted) {
            prices.putIfAbsent(key, null);
        }
        return prices;
    }

    private boolean mayAsk() {
        Instant failed = failedAt;
        return failed == null || failed.isBefore(Instant.now().minus(RETRY_AFTER));
    }

    private record Cached(Double usd, Instant fetchedAt) {}

    private Map<String, Cached> cached(Set<String> keys) {
        Map<String, Cached> found = new HashMap<>();
        List<String> all = List.copyOf(keys);
        for (int from = 0; from < all.size(); from += 500) {
            List<String> slice = all.subList(from, Math.min(all.size(), from + 500));
            jdbc.sql("SELECT name, usd, fetched_at FROM card_prices WHERE name IN (:names)")
                    .param("names", slice)
                    .query((rs, row) -> {
                        Object usd = rs.getObject("usd");
                        found.put(rs.getString("name"), new Cached(
                                usd == null ? null : ((Number) usd).doubleValue(),
                                Times.instant(rs, "fetched_at")));
                        return null;
                    })
                    .list();
        }
        return found;
    }

    /** Every name asked for is stored, priced or not, so an unknown name is not asked again until it goes stale. */
    private void store(List<String> asked, Map<String, Double> fetched) {
        LocalDateTime now = Times.utcNow();
        for (String key : asked) {
            jdbc.sql("DELETE FROM card_prices WHERE name = :name").param("name", key).update();
            jdbc.sql("INSERT INTO card_prices (name, usd, fetched_at) VALUES (:name, :usd, :now)")
                    .param("name", key)
                    .param("usd", fetched.get(key))
                    .param("now", now)
                    .update();
        }
    }

}
