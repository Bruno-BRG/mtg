package com.manaforge.decks;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.cards.CardCandidates;
import com.manaforge.cards.CardCandidates.Filter;
import com.manaforge.cards.CardView;
import com.manaforge.web.ApiException;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Cards a deck could add for one role, a strategy theme, or a named list. Every result stays inside the deck's colour
 * identity and leaves out the cards it already runs.
 */
@RestController
@RequestMapping("/api/decks")
class DeckCandidateController {

    private static final Set<String> ROLES = Set.of(
            "ramp", "draw", "removal", "wipes", "counters", "creature", "land", "basic", "upgrade", "theme");
    private static final List<String> BASIC_LANDS = List.of("plains", "island", "swamp", "mountain", "forest");
    private static final int MAX_NAMES = 200;
    private static final int MAX_LIMIT = 240;

    private final DeckRepository decks;
    private final CardCandidates candidates;

    DeckCandidateController(DeckRepository decks, CardCandidates candidates) {
        this.decks = decks;
        this.candidates = candidates;
    }

    @GetMapping("/{id}/candidates")
    CandidatesResponse candidates(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable("id") long id,
            @RequestParam(name = "role") String role,
            @RequestParam(name = "theme", required = false) String theme,
            @RequestParam(name = "names", required = false) String names,
            @RequestParam(name = "max_cmc", required = false) Integer maxCmc,
            @RequestParam(name = "limit", defaultValue = "120") int limit) {
        DeckRecord deck = decks.find(id).orElseThrow(() -> ApiException.notFound("Deck not found."));
        if (!deck.isPublic() && deck.userId() != principal.id()) {
            throw ApiException.notFound("Deck not found.");
        }
        if (!ROLES.contains(role)) {
            throw ApiException.invalid("role", "Unknown role '" + role + "'.");
        }

        String identity = deck.colorIdentity();
        List<String> taken = decks.cardRows(id).stream()
                .map(row -> row.card().name().strip().toLowerCase(Locale.ROOT))
                .distinct()
                .toList();
        int size = Math.clamp(limit, 1, MAX_LIMIT);
        Filter filter = filterFor(role, theme, parseNames(names), identity, maxCmc, taken);

        return new CandidatesResponse(candidates.find(filter, size).stream().map(CardView::of).toList());
    }

    private static Filter filterFor(
            String role, String theme, List<String> names, String identity, Integer maxCmc, List<String> taken) {
        return switch (role) {
            case "ramp" -> new Filter(
                    List.of("%add {%", "%search your library for a basic land%"),
                    List.of(), List.of(), identity, maxCmc, taken, true, false);
            case "draw" -> new Filter(
                    List.of("%draw a card%", "%draw two cards%", "%draw three cards%", "%draw cards%", "%draws a card%"),
                    List.of(), List.of(), identity, maxCmc, taken, true, false);
            case "removal" -> new Filter(
                    List.of("%destroy target%", "%exile target%", "%damage to target creature%"),
                    List.of(), List.of(), identity, maxCmc, taken, true, false);
            case "wipes" -> new Filter(
                    List.of("%destroy all%", "%exile all%"),
                    List.of(), List.of(), identity, maxCmc, taken, true, false);
            case "counters" -> new Filter(
                    List.of("%counter target%"), List.of(), List.of(), identity, maxCmc, taken, true, false);
            case "creature" -> new Filter(
                    List.of(), List.of("%creature%"), List.of(), identity, maxCmc, taken, true, false);
            case "land" -> new Filter(
                    List.of(), List.of("%land%"), List.of(), identity, maxCmc, taken, false, false);
            case "basic" -> new Filter(
                    List.of(), List.of(), BASIC_LANDS, identity, null, List.of(), false, true);
            case "upgrade" -> new Filter(
                    List.of(), List.of(), names, identity, maxCmc, taken, false, false);
            case "theme" -> {
                String keyword = theme == null ? "" : theme.strip().toLowerCase(Locale.ROOT);
                if (keyword.isEmpty() || keyword.length() > 40) {
                    throw ApiException.invalid("theme", "A theme keyword of up to 40 characters is required.");
                }
                String pattern = "%" + escape(keyword) + "%";
                yield new Filter(List.of(pattern), List.of(pattern), List.of(), identity, maxCmc, taken, true, false);
            }
            default -> throw ApiException.invalid("role", "Unknown role '" + role + "'.");
        };
    }

    private static List<String> parseNames(String names) {
        if (names == null || names.isBlank()) {
            return List.of();
        }
        return Arrays.stream(names.split(","))
                .map(name -> name.strip().toLowerCase(Locale.ROOT))
                .filter(name -> !name.isEmpty())
                .distinct()
                .limit(MAX_NAMES)
                .toList();
    }

    /** Escapes the LIKE wildcards in user text, with the same '!' escape the catalog search uses. */
    private static String escape(String value) {
        return value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    record CandidatesResponse(List<CardView> data) {}
}
