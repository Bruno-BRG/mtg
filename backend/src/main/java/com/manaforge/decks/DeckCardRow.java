package com.manaforge.decks;

import com.manaforge.cards.CardRecord;

/** One line of a deck with its printing attached. */
public record DeckCardRow(
        long id,
        long deckId,
        long cardId,
        int quantity,
        String zone,
        String finish,
        String customArtSeed,
        CardRecord card) {}
