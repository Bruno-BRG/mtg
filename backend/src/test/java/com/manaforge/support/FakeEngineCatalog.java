package com.manaforge.support;

import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Stands in for Forge's card database. Names added to missing have no rules object. */
public class FakeEngineCatalog implements EngineCatalog {

    public final Set<String> missing = new HashSet<>();
    public boolean ready = true;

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
    public void check(DeckSpec first, DeckSpec second) {
        // Deck legality is the engine's concern; the fake accepts every pair.
    }

    public void reset() {
        missing.clear();
        ready = true;
    }
}
