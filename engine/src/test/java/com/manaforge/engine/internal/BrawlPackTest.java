package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.engine.api.EngineTypes.PackCard;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

/** Booster packs for the Brawl mode: Forge prints them from Standard sets, and every card it names is one Forge knows. */
@Timeout(value = 15, unit = TimeUnit.MINUTES)
class BrawlPackTest {

    private final DeckResolver resolver = new DeckResolver(EngineTestKit.runtime());

    @Test
    void aPackNamesEachCardWithItsPrinting() {
        List<PackCard> pack = resolver.openPack();

        assertThat(pack).hasSizeBetween(10, 20);
        assertThat(pack).allSatisfy(card -> {
            assertThat(card.name()).isNotBlank();
            assertThat(card.setCode()).isNotBlank();
            assertThat(card.collectorNumber()).isNotBlank();
        });
    }

    @Test
    void everyCardInAPackIsKnownToForge() {
        List<PackCard> pack = resolver.openPack();
        List<CardRef> refs = pack.stream()
                .map(card -> new CardRef(card.name(), card.setCode(), card.collectorNumber(), 1))
                .toList();

        assertThat(resolver.unresolved(new DeckSpec("pack", refs, List.of()))).isEmpty();
    }

    @Test
    void brawlIsCheckedWithForgesBrawlRules() {
        FormatReport report = resolver.formatReport("brawl", new DeckLines(
                List.of(new CardRef("Forest", "", "", 99)), List.of(), List.of()));

        assertThat(report.format()).isEqualTo("Brawl");
    }
}
