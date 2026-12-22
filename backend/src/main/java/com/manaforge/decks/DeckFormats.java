package com.manaforge.decks;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** The deck formats ManaForge offers. The engine checks each format's official rules by its name. */
public final class DeckFormats {

    public static final String CASUAL = "casual";
    private static final Set<String> NAMES = Set.of("commander", "brawl", "standard", "pioneer", "modern", "pauper", "limited", CASUAL);

    private DeckFormats() {}

    /** The stored form of a format name: stripped and lower-cased. */
    public static String normalize(String format) {
        return format.strip().toLowerCase(Locale.ROOT);
    }

    public static boolean known(String format) {
        return NAMES.contains(format);
    }

    /** The zones that count toward a deck's format. Maybeboard does not count, so it is left out. */
    public static DeckLines lines(List<DeckCardRow> rows) {
        return new DeckLines(refs(rows, "mainboard"), refs(rows, "sideboard"), refs(rows, "commander"));
    }

    private static List<CardRef> refs(List<DeckCardRow> rows, String zone) {
        return rows.stream()
                .filter(row -> row.zone().equals(zone))
                .map(row -> new CardRef(
                        row.card().name(),
                        row.card().setCode(),
                        row.card().collectorNumber(),
                        row.quantity()))
                .toList();
    }
}
