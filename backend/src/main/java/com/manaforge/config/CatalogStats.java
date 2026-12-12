package com.manaforge.config;

import com.manaforge.cards.CardRepository;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Component;

/**
 * The catalog's size and newest id, kept for a minute. Both are read by the health check and by the phone's manifest
 * and catalog pages; a full COUNT on the largest table is too expensive to repeat on every poll.
 */
@Component
public class CatalogStats {

    private static final Duration CACHE = Duration.ofSeconds(60);

    private record Snapshot(long count, long maxId, Instant readAt) {}

    private final CardRepository cards;
    private volatile Snapshot snapshot;

    public CatalogStats(CardRepository cards) {
        this.cards = cards;
    }

    public long count() {
        return current().count();
    }

    public long maxId() {
        return current().maxId();
    }

    /** For tests and for a catalog import, which changes both numbers. */
    public void clear() {
        snapshot = null;
    }

    private Snapshot current() {
        Snapshot seen = snapshot;
        Instant now = Instant.now();
        if (fresh(seen, now)) {
            return seen;
        }
        synchronized (this) {
            seen = snapshot;
            now = Instant.now();
            if (fresh(seen, now)) {
                return seen;
            }
            Snapshot read = new Snapshot(cards.count(), cards.maxId(), now);
            snapshot = read;
            return read;
        }
    }

    private static boolean fresh(Snapshot snapshot, Instant now) {
        return snapshot != null && snapshot.readAt().plus(CACHE).isAfter(now);
    }
}
