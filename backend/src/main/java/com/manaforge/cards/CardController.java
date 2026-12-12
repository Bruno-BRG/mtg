package com.manaforge.cards;

import com.manaforge.web.ApiException;
import java.util.List;
import java.util.Locale;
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

@RestController
@RequestMapping("/api/cards")
class CardController {

    private static final int MAX_PER_PAGE = 60;

    private final CardRepository cards;
    private final CardImageService images;

    CardController(CardRepository cards, CardImageService images) {
        this.cards = cards;
        this.images = images;
    }

    @GetMapping("/search")
    SearchResponse search(
            @RequestParam(name = "q", defaultValue = "") String q,
            @RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "per_page", defaultValue = "24") int perPage) {
        String query = q.strip().toLowerCase(Locale.ROOT);
        int size = Math.clamp(perPage, 1, MAX_PER_PAGE);
        int current = Math.max(page, 1);
        List<CardView> data = cards.search(query, size, (current - 1) * size).stream()
                .map(CardView::of)
                .toList();
        return new SearchResponse(data, new Meta(current, size, cards.countMatching(query)));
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

    @GetMapping("/{scryfallId}/image")
    ResponseEntity<byte[]> image(
            @PathVariable("scryfallId") String scryfallId,
            @RequestParam(name = "size", defaultValue = "normal") String size,
            @RequestHeader(name = "If-None-Match", required = false) String ifNoneMatch) {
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

    record Meta(int page, int perPage, long total) {}
}
