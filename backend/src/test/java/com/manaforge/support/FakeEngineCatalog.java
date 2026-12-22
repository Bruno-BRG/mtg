package com.manaforge.support;

import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineTypes.BoosterSet;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.engine.api.EngineTypes.ScriptedCard;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Stands in for Forge's card database. Names added to missing have no rules object. Problems added to
 * cardProblems or deckProblems are reported for every non-casual format. Format rules themselves
 * are tested against the real Forge data in the engine module.
 */
public class FakeEngineCatalog implements EngineCatalog {

    public final Set<String> missing = new HashSet<>();
    public final List<String> cardProblems = new ArrayList<>();
    public final List<String> deckProblems = new ArrayList<>();
    public boolean ready = true;
    /** The cards every booster pack opens to. Empty leaves the packs empty. */
    public final List<PackCard> pack = new ArrayList<>();
    /** The cards Forge has a script for. Empty means none beyond what tests add. */
    public final List<ScriptedCard> scripted = new ArrayList<>();

    @Override
    public boolean ready() {
        return ready;
    }

    @Override
    public List<String> unresolved(DeckSpec deck) {
        return deck.mainboard().stream()
                .map(CardRef::name)
                .filter(missing::contains)
                .distinct()
                .toList();
    }

    @Override
    public void check(List<DeckSpec> decks) {
        // Deck size and seats are the engine's concern; the fake accepts every set of decks.
    }

    @Override
    public FormatReport formatReport(String format, DeckLines deck) {
        if (!"casual".equals(format) && !ready) {
            throw new EngineUnavailable("The card database is still loading.");
        }
        if ("casual".equals(format)) {
            return new FormatReport(format, List.of(), List.of());
        }
        return new FormatReport(format, List.copyOf(cardProblems), List.copyOf(deckProblems));
    }

    @Override
    public List<PackCard> openPack() {
        if (!ready) {
            throw new EngineUnavailable("The card database is still loading.");
        }
        return List.copyOf(pack);
    }

    @Override
    public List<BoosterSet> boosterSets() {
        return List.of(new BoosterSet("TST", "Test Set", "2026-01-01"));
    }

    @Override
    public List<PackCard> openPack(String setCode) {
        return openPack();
    }

    /** A bot takes the first card, so a test knows what is left of a pack. */
    @Override
    public int draftPick(List<PackCard> pack, List<PackCard> pool) {
        return 0;
    }

    /** The first cards of the pool, up to 23, and Forests for the rest. */
    @Override
    public DeckLines limitedDeck(List<PackCard> pool) {
        var main = new ArrayList<CardRef>();
        pool.stream().limit(23).forEach(card ->
                main.add(new CardRef(card.name(), card.setCode(), card.collectorNumber(), 1)));
        main.add(new CardRef("Forest", null, null, 40 - main.size()));
        return new DeckLines(main, List.of(), List.of());
    }

    @Override
    public List<ScriptedCard> scriptedCards() {
        if (!ready) {
            throw new EngineUnavailable("The card database is still loading.");
        }
        return List.copyOf(scripted);
    }

    public void reset() {
        pack.clear();
        scripted.clear();
        missing.clear();
        cardProblems.clear();
        deckProblems.clear();
        ready = true;
    }
}
