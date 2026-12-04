package com.manaforge.cosmetics;

import com.manaforge.web.ApiException;
import java.util.Set;

/**
 * The sleeve and playmat ids the app draws (resources/js/lib/cosmetics.ts). A profile or deck stores only one of these,
 * so a style the table cannot show is never saved. Keep the lists in step with the app.
 */
public final class CosmeticStyles {

    private static final Set<String> SLEEVES = Set.of(
            "mana-halo", "obsidian-dragon", "arcane-gold", "nebula-aurora",
            "kintsugi-onyx", "emerald-runes", "prismatic-diamond", "crimson-velvet");
    private static final Set<String> PLAYMATS = Set.of(
            "obsidian-aether", "astral-nebula", "emerald-sanctum", "molten-forge", "azorius-marble", "velvet-void");

    private CosmeticStyles() {}

    /** The sleeve id, as stored. Refuses an id the app does not draw. */
    public static String sleeve(String field, String id) {
        return checked(SLEEVES, field, id);
    }

    /** The playmat id, as stored. Refuses an id the app does not draw. */
    public static String playmat(String field, String id) {
        return checked(PLAYMATS, field, id);
    }

    private static String checked(Set<String> known, String field, String id) {
        if (id == null || !known.contains(id)) {
            throw ApiException.invalid(field, "Choose a style the app offers.");
        }
        return id;
    }
}
