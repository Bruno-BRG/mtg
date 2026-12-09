package com.manaforge.cards;

import com.manaforge.web.ApiException;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import java.util.concurrent.TimeUnit;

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
        String query = q.strip().toLowerCase(java.util.Locale.ROOT);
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
            @RequestParam(name = "size", defaultValue = "normal") String size) {
        byte[] bytes = images.image(scryfallId, size);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())
                .body(bytes);
    }

    record SearchResponse(List<CardView> data, Meta meta) {}

    record PrintingsResponse(List<CardView> data) {}

    record Meta(int page, int perPage, long total) {}
}
