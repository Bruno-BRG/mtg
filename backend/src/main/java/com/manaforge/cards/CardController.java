package com.manaforge.cards;

import com.manaforge.web.ApiException;
import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;

@RestController
@RequestMapping("/api/cards")
class CardController {

    private static final int MAX_PER_PAGE = 60;
    private static final int MAX_TRANSLATIONS = 60;

    private final CardRepository cards;
    private final CardTranslations translations;
    private final CardImageService images;

    CardController(CardRepository cards, CardTranslations translations, CardImageService images) {
        this.cards = cards;
        this.translations = translations;
        this.images = images;
    }

    @GetMapping("/search")
    SearchResponse search(
            @RequestParam(name = "q", defaultValue = "") String q,
            @RequestParam(name = "lang", defaultValue = "") String lang,
            @RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "per_page", defaultValue = "24") int perPage) {
        String query = q.strip().toLowerCase(Locale.ROOT);
        int size = Math.clamp(perPage, 1, MAX_PER_PAGE);
        int current = Math.max(page, 1);
        List<CardView> data = cards.search(query, lang, size, (current - 1) * size).stream()
                .map(found -> CardView.of(found.card(), found.alias()))
                .toList();
        return new SearchResponse(data, new Meta(current, size, cards.countMatching(query, lang)));
    }

    @GetMapping("/{scryfallId}")
    CardView show(@PathVariable("scryfallId") String scryfallId) {
        return cards.findByScryfallId(scryfallId)
                .map(CardView::of)
                .orElseThrow(() -> ApiException.notFound("Card not found."));
    }

    /** Every playable printing of the card: the arts a deck line may switch to. */
    @GetMapping("/{scryfallId}/printings")
    PrintingsResponse printings(@PathVariable("scryfallId") String scryfallId) {
        CardRecord card = cards.findByScryfallId(scryfallId)
                .orElseThrow(() -> ApiException.notFound("Card not found."));
        List<CardView> data = cards.printingsOf(card.name()).stream().map(CardView::of).toList();
        return new PrintingsResponse(data);
    }

    /** Every card's name and type line in a language: {"Opt": ["Optar", "Mágica Instantânea"]}. */
    @GetMapping("/translations/names")
    ResponseEntity<NamesResponse> translatedNames(@RequestParam("lang") String lang, WebRequest request) {
        String version = "\"" + language(lang) + "-" + translations.listed(lang) + "\"";
        // Before the first read of the language there is nothing to keep for a day.
        CacheControl daily = translations.listed(lang) == 0
                ? CacheControl.noCache() : CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic();
        if (request.checkNotModified(version)) {
            return ResponseEntity.status(304).eTag(version).cacheControl(daily).build();
        }
        return ResponseEntity.ok().eTag(version).cacheControl(daily)
                .body(new NamesResponse(translations.names(lang)));
    }

    /** The printed name, type line and rules text of cards in a language; a card never printed in it is left out. */
    @GetMapping("/translations")
    ResponseEntity<TranslationsResponse> translations(
            @RequestParam("lang") String lang, @RequestParam("name") List<String> names) {
        if (names.size() > MAX_TRANSLATIONS) {
            throw ApiException.invalid("name", "Ask for up to " + MAX_TRANSLATIONS + " cards at a time.");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic())
                .body(new TranslationsResponse(translations.find(language(lang), names)));
    }

    private static String language(String lang) {
        if (!CardTranslations.LANGUAGES.contains(lang)) {
            throw ApiException.invalid("lang", "Cards are not kept in that language.");
        }
        return lang;
    }

    /**
     * A printing's image. With a language, the printing in it with the same art, or the printing itself where there is none;
     * size "large" is answered with the address of Scryfall's file, which the server does not keep.
     */
    @GetMapping("/{scryfallId}/image")
    ResponseEntity<byte[]> image(
            @PathVariable("scryfallId") String scryfallId,
            @RequestParam(name = "size", defaultValue = "normal") String size,
            @RequestParam(name = "lang", defaultValue = "") String lang,
            @RequestHeader(name = "If-None-Match", required = false) String ifNoneMatch) {
        if (!lang.isEmpty()) {
            String shown = translations.printingOf(language(lang), scryfallId).orElse(scryfallId);
            CacheControl daily = CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic();
            if (size.equals("large")) {
                return ResponseEntity.status(302).cacheControl(daily)
                        .location(URI.create(CardImageService.cdnUrl(shown, "large"))).build();
            }
            return imageResponse(shown, size, ifNoneMatch, daily);
        }
        // A printing's bytes never change, so this may be cached forever.
        return imageResponse(scryfallId, size, ifNoneMatch,
                CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable());
    }

    /**
     * The image of the printing a card name means, for clients that know the name and not the id. The name-to-printing
     * choice can change as the catalog gains printings, so this answer is cached for a day rather than forever.
     */
    @GetMapping("/image")
    ResponseEntity<byte[]> imageByName(
            @RequestParam(name = "name", defaultValue = "") String name,
            @RequestParam(name = "size", defaultValue = "normal") String size,
            @RequestHeader(name = "If-None-Match", required = false) String ifNoneMatch) {
        if (name.isBlank()) {
            throw ApiException.invalid("name", "name is required.");
        }
        CardRecord card = cards.findByNameOrFrontFace(name.strip().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.notFound("No card with that name."));
        return imageResponse(card.scryfallId(), size, ifNoneMatch,
                CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic());
    }

    private ResponseEntity<byte[]> imageResponse(
            String scryfallId, String size, String ifNoneMatch, CacheControl cacheControl) {
        String etag = images.etag(scryfallId, size);
        if (etagMatches(ifNoneMatch, etag)) {
            return ResponseEntity.status(304).eTag(etag).cacheControl(cacheControl).build();
        }
        byte[] bytes = images.image(scryfallId, size);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .eTag(etag)
                .cacheControl(cacheControl)
                .body(bytes);
    }

    /** An If-None-Match header matches when one of its entries (or a wildcard) is the current ETag. */
    private static boolean etagMatches(String ifNoneMatch, String etag) {
        if (ifNoneMatch == null || ifNoneMatch.isBlank()) {
            return false;
        }
        for (String candidate : ifNoneMatch.split(",")) {
            String value = candidate.strip();
            if (value.equals("*") || value.equals(etag)) {
                return true;
            }
        }
        return false;
    }

    record SearchResponse(List<CardView> data, Meta meta) {}

    record PrintingsResponse(List<CardView> data) {}

    /** English name to printed name and printed type line. */
    record NamesResponse(Map<String, List<String>> names) {}

    record TranslationsResponse(List<CardTranslations.Translation> data) {}

    record Meta(int page, int perPage, long total) {}
}
