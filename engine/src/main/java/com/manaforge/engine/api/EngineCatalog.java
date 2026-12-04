package com.manaforge.engine.api;

import com.manaforge.engine.api.EngineTypes.DeckSpec;

import java.util.List;

/** Deck checks that need Forge's card database. Safe to call from any thread. */
public interface EngineCatalog {

    /** True once Forge has loaded its card database. Matches cannot start before this. */
    boolean ready();

    /** Card names (deck order, no duplicates) that have no Forge rules object. Empty means every card resolved. */
    List<String> unresolved(DeckSpec deck);

    /**
     * Rules the engine supports: 7 to 250 mainboard cards; commander decks have one or two commanders
     * and constructed decks have none. Both seats must match each other. Throws UnsupportedDeck otherwise.
     */
    void check(DeckSpec first, DeckSpec second);
}
