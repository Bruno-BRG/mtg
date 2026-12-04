package com.manaforge.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Settings under the {@code manaforge} prefix. Each has an environment variable in application.yml. */
@ConfigurationProperties(prefix = "manaforge")
public record ManaForgeProperties(Forge forge, Images images, Catalog catalog) {

    public ManaForgeProperties {
        forge = forge == null ? new Forge(null, "b1eebd8c") : forge;
        images = images == null ? new Images(null) : images;
        catalog = catalog == null ? new Catalog(null, false) : catalog;
    }

    /** resDir: Forge's res directory (MANAFORGE_FORGE_RES_DIR). revision: pinned Forge commit. */
    public record Forge(String resDir, String revision) {}

    /** cacheDir: where proxied card images are kept (MANAFORGE_IMAGES_CACHE_DIR). */
    public record Images(String cacheDir) {}

    /** importSqlite: old catalog file to import (MANAFORGE_CATALOG_IMPORT_SQLITE). importOnly: exit after import. */
    public record Catalog(String importSqlite, boolean importOnly) {}
}
