package com.manaforge.engine.api;

import com.manaforge.engine.api.EngineTypes.BoosterSet;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.engine.api.EngineTypes.ScriptedCard;

import java.util.List;

/** Deck checks that need Forge's card database. Safe to call from any thread. */
public interface EngineCatalog {

    /** True once Forge has loaded its card database. Matches cannot start before this. */
    boolean ready();

    /** Card names (deck order, no duplicates) that have no Forge rules object. Empty means every card resolved. */
    List<String> unresolved(DeckSpec deck);

    /**
     * Rules the engine supports: 7 to 250 mainboard cards; commander decks have one or two commanders
     * and constructed decks have none. Every seat's deck must match the others. Throws UnsupportedDeck otherwise.
     */
    void check(List<DeckSpec> decks);

    /**
     * The official rules of a deck format ("commander", "brawl", "standard", "pioneer", "modern", "pauper", "limited"), checked
     * with Forge's own rules objects. "casual" has no rules and is always legal. Cards Forge does not know are
     * left out of the counts and named in deckProblems. Throws EngineUnavailable while the card database loads and
     * IllegalArgumentException for a format name this engine does not know.
     */
    FormatReport formatReport(String format, DeckLines deck);

    /**
     * Opens one booster pack of a random Standard set, as Forge's booster generator prints it, and names each card.
     * Throws EngineUnavailable while the card database loads.
     */
    List<PackCard> openPack();

    /** The sets that can be drafted, newest first. Throws EngineUnavailable while the card database loads. */
    List<BoosterSet> boosterSets();

    /** Opens one booster pack of a set boosterSets names. Throws IllegalArgumentException for any other. */
    List<PackCard> openPack(String setCode);

    /** The place in the pack of the card a bot takes, given the cards it has taken before. */
    int draftPick(List<PackCard> pack, List<PackCard> pool);

    /** The 40-card deck a bot builds from the cards it drafted or opened. The cards it leaves out are the sideboard. */
    DeckLines limitedDeck(List<PackCard> pool);

    /**
     * Every card Forge has a script for, one entry a card, with the printings Forge lists for it. Throws
     * EngineUnavailable while the card database loads.
     */
    List<ScriptedCard> scriptedCards();
}
