package com.manaforge.web;

import com.manaforge.cards.CardRepository;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.engine.api.EngineCatalog;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Liveness, plus whether the engine is ready and how many printings the catalog holds. */
@RestController
class HealthController {

    private final EngineCatalog catalog;
    private final CardRepository cards;
    private final ManaForgeProperties properties;

    HealthController(EngineCatalog catalog, CardRepository cards, ManaForgeProperties properties) {
        this.catalog = catalog;
        this.cards = cards;
        this.properties = properties;
    }

    @GetMapping("/api/health")
    Health health() {
        return new Health(
                "ok",
                catalog.ready() ? "ready" : "loading",
                cards.count(),
                properties.forge().revision());
    }

    public record Health(String status, String engine, long catalogPrintings, String forgeRevision) {}
}
