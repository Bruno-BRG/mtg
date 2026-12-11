package com.manaforge.cards;

import com.manaforge.engine.api.PrintingIndex;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** In-memory lookup from Forge printings to catalog ids. Built once the app is ready, and again after an import. */
@Component
public class CardPrintingIndex implements PrintingIndex {

    private static final Logger log = LoggerFactory.getLogger(CardPrintingIndex.class);

    private final CardRepository cards;
    private volatile Lookup lookup = Lookup.EMPTY;

    public CardPrintingIndex(CardRepository cards) {
        this.cards = cards;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        rebuild();
    }

    public void rebuild() {
        List<CardRepository.PrintingKey> rows = cards.printings();
        Map<String, String> byPrinting = new HashMap<>(rows.size() * 2);
        Map<String, String> byName = new HashMap<>(rows.size() * 2);
        for (CardRepository.PrintingKey row : rows) {
            byPrinting.putIfAbsent(printingKey(row.setCode(), row.collectorNumber()), row.scryfallId());
            byName.putIfAbsent(row.lowerName(), row.scryfallId());
        }
        // Token sets have codes of their own ("tdom"), so their printings never shadow a card's. They stay out of the
        // name lookup: a token's name ("Soldier") says nothing of its colours or stats.
        List<CardRepository.TokenPrinting> tokens = cards.tokenPrintings();
        for (CardRepository.TokenPrinting token : tokens) {
            byPrinting.putIfAbsent(printingKey(token.setCode(), token.collectorNumber()), token.scryfallId());
        }
        lookup = new Lookup(byPrinting, byName);
        log.info("Printing index built with {} printings and {} token printings", rows.size(), tokens.size());
    }

    public int size() {
        return lookup.byPrinting().size();
    }

    @Override
    public Optional<String> scryfallId(String setCode, String collectorNumber) {
        if (setCode == null || collectorNumber == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(lookup.byPrinting().get(printingKey(setCode, collectorNumber)));
    }

    @Override
    public Optional<String> scryfallIdByName(String name) {
        if (name == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(lookup.byName().get(name.strip().toLowerCase(Locale.ROOT)));
    }

    private static String printingKey(String setCode, String collectorNumber) {
        return setCode.strip().toLowerCase(Locale.ROOT) + "|" + collectorNumber.strip().toLowerCase(Locale.ROOT);
    }

    private record Lookup(Map<String, String> byPrinting, Map<String, String> byName) {
        static final Lookup EMPTY = new Lookup(Map.of(), Map.of());
    }
}
