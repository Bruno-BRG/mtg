package com.manaforge.prices;

import com.manaforge.persistence.Times;
import jakarta.annotation.PreDestroy;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Types;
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
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.BatchPreparedStatementSetter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Card prices by name, in US dollars, kept in card_prices and refreshed from the price source after a fortnight. Basic
 * lands cost nothing. A name the source cannot price stays unknown (null).
 *
 * <p>The request path only reads the cache: a name that is missing or stale answers with the stored price (or null) and
 * is queued for one background refresh. A single thread serves the queue, so the price source is never asked twice for
 * the same name at once; after a failure the source is left alone for a few minutes.
 */
@Service
public class CardPrices {

    private static final Logger log = LoggerFactory.getLogger(CardPrices.class);
    static final Duration STALE_AFTER = Duration.ofDays(14);
    private static final Duration RETRY_AFTER = Duration.ofMinutes(5);
    /** How many names one statement binds, so a large plan stays under the database's parameter limit. */
    private static final int CHUNK = 500;
    private static final Set<String> BASICS = Set.of(
            "plains", "island", "swamp", "mountain", "forest", "wastes", "snow-covered plains", "snow-covered island",
            "snow-covered swamp", "snow-covered mountain", "snow-covered forest", "snow-covered wastes");

    private final JdbcClient jdbc;
    private final JdbcTemplate batch;
    private final TransactionTemplate transactions;
    private final PriceSource source;
    private final boolean refreshAsync;
    private final Executor refresher;
    /** Names a queued refresh holds, so a second request does not fetch them again. */
    private final Set<String> inFlight = ConcurrentHashMap.newKeySet();
    private volatile Instant failedAt;

    public CardPrices(
            JdbcClient jdbc,
            JdbcTemplate batch,
            TransactionTemplate transactions,
            PriceSource source,
            @Value("${manaforge.prices.refresh-async:true}") boolean refreshAsync) {
        this.jdbc = jdbc;
        this.batch = batch;
        this.transactions = transactions;
        this.source = source;
        this.refreshAsync = refreshAsync;
        if (refreshAsync) {
            this.refresher = singleThread();
        } else {
            this.refresher = Runnable::run;
        }
    }

    /** The price of each name, keyed by the lowercased name. A name with no cached price maps to null. */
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
        if (!missing.isEmpty()) {
            if (refreshAsync) {
                queue(missing);
            } else {
                prices.putAll(refresh(missing));
            }
        }
        for (String key : wanted) {
            prices.putIfAbsent(key, null);
        }
        return prices;
    }

    /** Waits for the queued refreshes. Tests use it to see their effect; the application never waits on prices. */
    void awaitRefresh() {
        if (refresher instanceof ExecutorService service) {
            try {
                service.submit(() -> {}).get();
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
            } catch (ExecutionException ex) {
                throw new IllegalStateException("The price refresh failed.", ex);
            }
        }
    }

    private static Executor singleThread() {
        return Executors.newSingleThreadExecutor(runnable -> {
            Thread thread = new Thread(runnable, "card-prices");
            thread.setDaemon(true);
            return thread;
        });
    }

    @PreDestroy
    void close() {
        if (refresher instanceof ExecutorService service) {
            service.shutdownNow();
        }
    }

    private boolean mayAsk() {
        Instant failed = failedAt;
        return failed == null || failed.isBefore(Instant.now().minus(RETRY_AFTER));
    }

    private record Cached(Double usd, Instant fetchedAt) {}

    private Map<String, Cached> cached(Set<String> keys) {
        Map<String, Cached> found = new HashMap<>();
        List<String> all = List.copyOf(keys);
        for (int from = 0; from < all.size(); from += CHUNK) {
            List<String> slice = all.subList(from, Math.min(all.size(), from + CHUNK));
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

    /** Hands the names to the one refresh thread, keeping out names a queued refresh already holds. */
    private void queue(List<String> names) {
        if (!mayAsk()) {
            return;
        }
        List<String> asking = names.stream().filter(inFlight::add).toList();
        if (asking.isEmpty()) {
            return;
        }
        refresher.execute(() -> {
            try {
                refresh(asking);
            } finally {
                inFlight.removeAll(asking);
            }
        });
    }

    /** Asks the source and stores every name asked for, priced or not, so an unknown name waits for a fortnight too. */
    private Map<String, Double> refresh(List<String> names) {
        if (!mayAsk()) {
            return Map.of();
        }
        try {
            Map<String, Double> fetched = source.fetch(names);
            store(names, fetched);
            return fetched;
        } catch (RuntimeException ex) {
            failedAt = Instant.now();
            log.warn("Card prices could not be fetched: {}", ex.getMessage());
            return Map.of();
        }
    }

    /**
     * Replaces the cached rows of every name in one transaction: one DELETE over the names, then one batched INSERT.
     * All names are stored, priced or not, so an unknown name is not asked again until it goes stale.
     */
    private void store(List<String> asked, Map<String, Double> fetched) {
        LocalDateTime now = Times.utcNow();
        transactions.executeWithoutResult(status -> {
            for (int from = 0; from < asked.size(); from += CHUNK) {
                List<String> slice = asked.subList(from, Math.min(asked.size(), from + CHUNK));
                jdbc.sql("DELETE FROM card_prices WHERE name IN (:names)")
                        .param("names", slice)
                        .update();
                batch.batchUpdate("INSERT INTO card_prices (name, usd, fetched_at) VALUES (?, ?, ?)",
                        new BatchPreparedStatementSetter() {
                            @Override
                            public void setValues(PreparedStatement ps, int index) throws SQLException {
                                String name = slice.get(index);
                                ps.setString(1, name);
                                Double usd = fetched.get(name);
                                if (usd == null) {
                                    ps.setNull(2, Types.DOUBLE);
                                } else {
                                    ps.setDouble(2, usd);
                                }
                                ps.setObject(3, now);
                            }

                            @Override
                            public int getBatchSize() {
                                return slice.size();
                            }
                        });
            }
        });
    }
}
