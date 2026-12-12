package com.manaforge.web;

import com.manaforge.config.CatalogStats;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.engine.api.EngineCatalog;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Liveness, plus whether the engine is ready and how many printings the catalog holds. */
@RestController
class HealthController {

    private final EngineCatalog catalog;
    private final CatalogStats stats;
    private final ManaForgeProperties properties;

    HealthController(EngineCatalog catalog, CatalogStats stats, ManaForgeProperties properties) {
        this.catalog = catalog;
        this.stats = stats;
        this.properties = properties;
    }

    @GetMapping("/api/health")
    Health health() {
        return new Health(
                "ok",
                catalog.ready() ? "ready" : "loading",
                stats.count(),
                properties.forge().revision());
    }

    public record Health(String status, String engine, long catalogPrintings, String forgeRevision) {}
}
