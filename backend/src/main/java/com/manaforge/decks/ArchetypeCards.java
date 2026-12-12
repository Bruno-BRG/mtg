package com.manaforge.decks;

import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.cards.CardView;
import com.manaforge.prices.CardPrices;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The card that stands for each metagame archetype on the Wizard's landing: the most valuable nonland card of the
 * archetype's newest top-8 list. MTGTop8 asks for five seconds between requests, so the cards are read one at a time
 * in the background, most played archetypes first, and kept for the life of the process. A page that asks before they
 * are ready gets what is known and asks again.
 */
@Component
class ArchetypeCards {

    private static final Logger log = LoggerFactory.getLogger(ArchetypeCards.class);
    private static final Duration RETRY_AFTER = Duration.ofMinutes(5);
    /** Caps on what is kept, so a long-lived process does not grow a map for every archetype it ever saw. */
    private static final int KNOWN_LIMIT = 500;
    private static final int FAILED_LIMIT = 1000;

    private final MetagameClient meta;
    private final CardRepository cards;
    private final CardPrices prices;
    private final Map<String, CardView> known = bounded(KNOWN_LIMIT);
    private final Map<String, Instant> failed = bounded(FAILED_LIMIT);
    private final Set<String> queued = ConcurrentHashMap.newKeySet();
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "archetype-cards");
        t.setDaemon(true);
        return t;
    });

    ArchetypeCards(MetagameClient meta, CardRepository cards, CardPrices prices) {
        this.meta = meta;
        this.cards = cards;
        this.prices = prices;
    }

    Optional<CardView> cardOf(String format, long archetypeId) {
        return Optional.ofNullable(known.get(key(format, archetypeId)));
    }

    /**
     * Queues the archetypes that have no card yet, in the order given. Returns true while any of them is still
     * waiting, so the page knows to ask again.
     */
    boolean warm(String format, List<MetagameClient.Archetype> wanted) {
        boolean pending = false;
        for (MetagameClient.Archetype a : wanted) {
            String key = key(format, a.id());
            if (known.containsKey(key)) continue;
            Instant lastFailure = failed.get(key);
            if (lastFailure != null && lastFailure.plus(RETRY_AFTER).isAfter(Instant.now())) continue;
            pending = true;
            if (queued.add(key)) worker.execute(() -> resolve(format, a, key));
        }
        return pending;
    }

    private void resolve(String format, MetagameClient.Archetype a, String key) {
        try {
            List<MetagameClient.DeckList> decks = meta.decks(format, a.id(), a.meta(), 1, true);
            Optional<CardRecord> pick = decks.isEmpty() ? Optional.empty() : pick(nonlands(decks.getFirst()));
            if (pick.isPresent()) known.put(key, CardView.of(pick.get()));
            else failed.put(key, Instant.now());
        } catch (RuntimeException ex) {
            log.warn("No key card for the {} archetype {}: {}", format, a.name(), ex.toString());
            failed.put(key, Instant.now());
        } finally {
            queued.remove(key);
        }
    }

    private List<CardRecord> nonlands(MetagameClient.DeckList deck) {
        List<CardRecord> out = new ArrayList<>();
        for (MetagameClient.DeckLine line : deck.mainboard()) {
            cards.findPlayablePrinting(line.name()).filter(c -> !CardTags.isLand(c)).ifPresent(out::add);
        }
        return out;
    }

    private Optional<CardRecord> pick(List<CardRecord> nonlands) {
        Map<String, Double> usd;
        try {
            usd = prices.usd(nonlands.stream().map(CardRecord::name).distinct().toList());
        } catch (RuntimeException ex) {
            usd = Map.of();
        }
        return headline(nonlands, usd);
    }

    /** The priciest card, which in a metagame list is the one the deck is known for; mana value breaks a tie. */
    static Optional<CardRecord> headline(List<CardRecord> nonlands, Map<String, Double> usd) {
        return nonlands.stream()
                .max(Comparator.comparingDouble((CardRecord c) -> usd.getOrDefault(c.name(), 0.0))
                        .thenComparingDouble(CardRecord::cmc)
                        .thenComparing(CardRecord::name));
    }

    private static String key(String format, long archetypeId) {
        return format + ":" + archetypeId;
    }

    /** A map that keeps at most limit entries, dropping the least recently used one. */
    private static <V> Map<String, V> bounded(int limit) {
        return Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, V> eldest) {
                return size() > limit;
            }
        });
    }
}
