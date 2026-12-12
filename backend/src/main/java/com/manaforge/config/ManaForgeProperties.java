package com.manaforge.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Settings under the {@code manaforge} prefix. Each has an environment variable in application.yml. */
@ConfigurationProperties(prefix = "manaforge")
public record ManaForgeProperties(Forge forge, Images images, Catalog catalog, Tables tables) {

    public ManaForgeProperties {
        forge = forge == null ? new Forge(null, "b1eebd8c") : forge;
        images = images == null ? new Images(null, 2048) : images;
        catalog = catalog == null ? new Catalog(null, false, true) : catalog;
        tables = tables == null ? new Tables(null) : tables;
    }

    /** resDir: Forge's res directory (MANAFORGE_FORGE_RES_DIR). revision: pinned Forge commit. */
    public record Forge(String resDir, String revision) {}

    /**
     * cacheDir: where proxied card images are kept (MANAFORGE_IMAGES_CACHE_DIR). cacheMaxMb: the disk cache is trimmed
     * to this many megabytes, oldest files first (MANAFORGE_IMAGES_CACHE_MAX_MB, default 2048).
     */
    public record Images(String cacheDir, long cacheMaxMb) {

        public Images {
            cacheMaxMb = cacheMaxMb <= 0 ? 2048 : cacheMaxMb;
        }
    }

    /**
     * importSqlite: old catalog file to import (MANAFORGE_CATALOG_IMPORT_SQLITE). importOnly: exit after import.
     * scryfallUpdate: add the cards Forge can play that the catalog lacks, from Scryfall, daily
     * (MANAFORGE_CATALOG_SCRYFALL_UPDATE).
     */
    public record Catalog(String importSqlite, boolean importOnly, boolean scryfallUpdate) {}

    /** idleClose: an open table with no activity for this long is closed (MANAFORGE_TABLES_IDLE_CLOSE). */
    public record Tables(Duration idleClose) {

        public Tables {
            idleClose = idleClose == null ? Duration.ofHours(2) : idleClose;
        }
    }
}
