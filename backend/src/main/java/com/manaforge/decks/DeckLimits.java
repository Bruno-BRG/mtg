package com.manaforge.decks;

/** The bracket range and the value cap a deck must meet. maxPrice is whole US dollars, or null for no cap. */
public record DeckLimits(int minBracket, int maxBracket, Integer maxPrice) {}
