package com.manaforge.prices;

import java.util.List;
import java.util.Map;

/** Where card prices come from. The application asks Scryfall; tests use a fixed table. */
public interface PriceSource {

    /**
     * The US dollar price of each named card that the source knows, keyed by the lowercased name it was asked for. A card
     * the source knows without a price maps to null; a card it does not know is left out. Throws when the source cannot
     * be reached, so the caller can try again later.
     */
    Map<String, Double> fetch(List<String> names);
}
