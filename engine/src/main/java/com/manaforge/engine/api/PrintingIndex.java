package com.manaforge.engine.api;

import java.util.Optional;

/** Maps a Forge printing to a Scryfall id in the catalog, so the UI can load the right image. */
public interface PrintingIndex {

    /** Exact printing by set code and collector number (case-insensitive set). */
    Optional<String> scryfallId(String setCode, String collectorNumber);

    /** Oldest catalog printing with this name, used when the exact printing is unknown. */
    Optional<String> scryfallIdByName(String name);
}
