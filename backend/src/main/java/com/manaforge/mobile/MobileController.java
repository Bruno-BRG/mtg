package com.manaforge.mobile;

import com.manaforge.cards.CardAlias;
import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.cards.CardTranslations;
import com.manaforge.config.CatalogStats;
import com.manaforge.web.ApiException;
import java.net.URI;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * What ManaForge Mobile reads from the server to stay current: the newest app and the card catalog. Both are public:
 * a phone checks them whether or not its player is signed in.
 */
@RestController
@RequestMapping("/api/mobile")
class MobileController {

    private static final int MAX_PAGE = 2000;

    private final MobileReleases releases;
    private final CardRepository cards;
    private final CardTranslations translations;
    private final CatalogStats stats;

    MobileController(MobileReleases releases, CardRepository cards, CardTranslations translations,
            CatalogStats stats) {
        this.releases = releases;
        this.cards = cards;
        this.translations = translations;
        this.stats = stats;
    }

    /** The newest app and where the catalog stands. 404 while no app release is published. */
    @GetMapping("/manifest")
    Manifest manifest() {
        MobileReleases.App app = releases.latest()
                .orElseThrow(() -> ApiException.notFound("No app release is published."));
        return new Manifest(app, new CatalogState(stats.count(), stats.maxId()));
    }

    /**
     * One page of the catalog: the printings with an id above after, oldest first. The phone keeps the last id it has
     * read and asks for what came after it, so each sync downloads only the new printings.
     */
    @GetMapping("/catalog")
    CatalogPage catalog(
            @RequestParam(name = "after", defaultValue = "0") long after,
            @RequestParam(name = "limit", defaultValue = "1000") int limit) {
        List<CatalogCard> page = cards.after(Math.max(0, after), Math.clamp(limit, 1, MAX_PAGE)).stream()
                .map(CatalogCard::of)
                .toList();
        Long next = page.isEmpty() ? null : page.getLast().id();
        return new CatalogPage(page, next, stats.maxId());
    }

    /**
     * One page of the cards as printed in a language: the ones after an English name in lower case. version changes
     * when the language was read anew, and the phone then copies it from the start.
     */
    @GetMapping("/translations")
    TranslationsPage translations(
            @RequestParam(name = "lang", defaultValue = "pt") String lang,
            @RequestParam(name = "after", defaultValue = "") String after,
            @RequestParam(name = "limit", defaultValue = "1000") int limit) {
        List<CardTranslations.Translation> page = translations.after(lang, after, Math.clamp(limit, 1, MAX_PAGE));
        String next = page.isEmpty() ? null : page.getLast().name().toLowerCase(Locale.ROOT);
        return new TranslationsPage(page, next, translations.listed(lang));
    }

    /** One page of the catalog's printings that exist in a language, with the id of the printing in it. */
    @GetMapping("/translated-printings")
    TranslatedPrintingsPage translatedPrintings(
            @RequestParam(name = "lang", defaultValue = "pt") String lang,
            @RequestParam(name = "after", defaultValue = "0") long after,
            @RequestParam(name = "limit", defaultValue = "1000") int limit) {
        List<CardTranslations.PrintingPair> page =
                translations.printingsAfter(lang, Math.max(0, after), Math.clamp(limit, 1, MAX_PAGE));
        Long next = page.isEmpty() ? null : page.getLast().id();
        return new TranslatedPrintingsPage(page, next, translations.listed(lang));
    }

    /** The newest app's APK: the one the server carries, or the way to the one on the release page. */
    @GetMapping("/apk")
    ResponseEntity<Resource> apk() {
        MobileReleases.App app = releases.latest()
                .orElseThrow(() -> ApiException.notFound("No app release is published."));
        Path apk = releases.bundledApk().orElse(null);
        if (apk == null) {
            return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(app.apkUrl())).build();
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/vnd.android.package-archive"))
                .cacheControl(CacheControl.noCache())
                .eTag(app.sha256())
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("manaforge-" + app.versionName() + ".apk").build().toString())
                .body(new FileSystemResource(apk));
    }

    /** Every name a printing carries instead of the card's own ("Pain Box"), so the phone finds cards by them offline. */
    @GetMapping("/aliases")
    AliasesResponse aliases() {
        return new AliasesResponse(cards.aliases());
    }

    record AliasesResponse(List<CardAlias> aliases) {}

    record TranslationsPage(List<CardTranslations.Translation> cards, String nextAfter, long version) {}

    record TranslatedPrintingsPage(List<CardTranslations.PrintingPair> printings, Long nextAfter, long version) {}

    record Manifest(MobileReleases.App app, CatalogState catalog) {}

    record CatalogState(long printings, long latestId) {}

    /** cards of the page; nextAfter is the id to ask after for the next page, null once nothing is left. */
    record CatalogPage(List<CatalogCard> cards, Long nextAfter, long latestId) {}

    /** A printing as the phone stores it. No image addresses: the phone fetches images from Scryfall by id. */
    record CatalogCard(long id, String scryfallId, String name, String manaCost, double cmc, String typeLine,
            String oracleText, String flavorText, String colors, String colorIdentity, String power,
            String toughness, String loyalty, String rarity, String setCode, String setName, String collectorNumber,
            String artist, String keywords) {

        static CatalogCard of(CardRecord card) {
            return new CatalogCard(card.id(), card.scryfallId(), card.name(), card.manaCost(), card.cmc(),
                    card.typeLine(), card.oracleText(), card.flavorText(), card.colors(), card.colorIdentity(),
                    card.power(), card.toughness(), card.loyalty(), card.rarity(), card.setCode(), card.setName(),
                    card.collectorNumber(), card.artist(), card.keywords());
        }
    }
}
