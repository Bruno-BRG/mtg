package com.manaforge.decks;

import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.cards.CardView;
import com.manaforge.web.ApiException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Assembles a 100-card Commander deck from the local card catalog by querying oracle_text,
 * type_line, cmc, and color_identity directly in SQL (excluding playtest/art/token cards).
 */
@RestController
@RequestMapping("/api/decks/wizard")
class DeckWizardController {

    private static final String BASE_FILTER =
            "LOWER(type_line) NOT IN (" + CardRepository.NOT_GAME_TYPES + ") "
                    + "AND LOWER(type_line) NOT LIKE '%token%' "
                    + "AND LOWER(type_line) NOT LIKE '%conspiracy%' "
                    + "AND LOWER(type_line) NOT LIKE '%plane%' "
                    + "AND LOWER(type_line) NOT LIKE '%scheme%' "
                    + "AND LOWER(set_code) NOT IN ('cmb1', 'cmb2', 'mb2', 'unk', 'ugl', 'unh', 'ust', 'und', 'unf') "
                    + "AND image_normal IS NOT NULL AND image_normal <> '' ";

    private static final Map<String, String> BASIC_BY_COLOR = Map.of(
            "W", "Plains",
            "U", "Island",
            "B", "Swamp",
            "R", "Mountain",
            "G", "Forest");

    private final JdbcClient jdbc;
    private final CardRepository cards;

    DeckWizardController(JdbcClient jdbc, CardRepository cards) {
        this.jdbc = jdbc;
        this.cards = cards;
    }

    record BuildRequest(
            long commanderId,
            String strategy,
            String pace,
            int landCount,
            int rampTarget,
            int drawTarget,
            int removalTarget,
            int wipeTarget) {}

    record BuiltEntry(CardView card, int quantity, String role) {}

    record BuildResponse(List<BuiltEntry> entries) {}

    @PostMapping("/build")
    BuildResponse build(@RequestBody BuildRequest req) {
        CardRecord commander = cards.findById(req.commanderId())
                .orElseThrow(() -> ApiException.notFound("Commander not found."));

        Set<Character> allowedColors = parseColors(commander.colorIdentity());
        int landTarget = Math.clamp(req.landCount() > 0 ? req.landCount() : 36, 28, 45);
        int nonlandTarget = 99 - landTarget;
        int maxCmc = "Aggro".equalsIgnoreCase(req.pace()) ? 4 : "Control".equalsIgnoreCase(req.pace()) ? 6 : 5;

        Set<String> usedNames = new HashSet<>();
        usedNames.add(commander.name().toLowerCase(Locale.ROOT));
        List<BuiltEntry> result = new ArrayList<>();

        // 1. Ramp
        take(
                queryCards(
                        "LOWER(type_line) NOT LIKE '%land%' AND cmc <= 4 "
                                + "AND (LOWER(oracle_text) LIKE '%add {%' OR LOWER(oracle_text) LIKE '%search your library for a basic land%')",
                        160),
                allowedColors,
                usedNames,
                Math.clamp(req.rampTarget(), 0, 20),
                "Ramp",
                result);

        // 2. Card Draw
        take(
                queryCards(
                        "LOWER(type_line) NOT LIKE '%land%' AND cmc <= 5 "
                                + "AND (LOWER(oracle_text) LIKE '%draw a card%' OR LOWER(oracle_text) LIKE '%draw two cards%' OR LOWER(oracle_text) LIKE '%draw three cards%')",
                        160),
                allowedColors,
                usedNames,
                Math.clamp(req.drawTarget(), 0, 20),
                "Card Draw",
                result);

        // 3. Removal
        take(
                queryCards(
                        "LOWER(type_line) NOT LIKE '%land%' AND cmc <= 4 "
                                + "AND (LOWER(oracle_text) LIKE '%destroy target%' OR LOWER(oracle_text) LIKE '%exile target%' OR LOWER(oracle_text) LIKE '%counter target%')",
                        160),
                allowedColors,
                usedNames,
                Math.clamp(req.removalTarget(), 0, 18),
                "Removal",
                result);

        // 4. Board Wipes
        take(
                queryCards(
                        "LOWER(type_line) NOT LIKE '%land%' "
                                + "AND (LOWER(oracle_text) LIKE '%destroy all%' OR LOWER(oracle_text) LIKE '%exile all%' OR LOWER(oracle_text) LIKE '%return all%')",
                        120),
                allowedColors,
                usedNames,
                Math.clamp(req.wipeTarget(), 0, 8),
                "Board Wipes",
                result);

        // 5. Strategy Synergy
        int synergyNeed = Math.max(0, nonlandTarget - result.size());
        if (synergyNeed > 0) {
            String stratSql = strategyPredicate(req.strategy());
            take(
                    queryCards("LOWER(type_line) NOT LIKE '%land%' AND cmc <= " + maxCmc + " AND (" + stratSql + ")", 280),
                    allowedColors,
                    usedNames,
                    synergyNeed,
                    "Synergy",
                    result);
        }

        // 6. Fill any remaining nonland slots with playable in-color cards so lands never overflow
        int remainingNonland = Math.max(0, nonlandTarget - result.size());
        if (remainingNonland > 0) {
            take(
                    queryCards("LOWER(type_line) NOT LIKE '%land%' AND cmc <= " + maxCmc, 320),
                    allowedColors,
                    usedNames,
                    remainingNonland,
                    "Synergy",
                    result);
        }

        // 7. Nonbasic lands (up to ~40% of landTarget)
        int nonbasicCap = Math.min(14, (int) Math.floor(landTarget * 0.4));
        int landsBefore = result.size();
        take(
                queryCards("LOWER(type_line) LIKE '%land%' AND LOWER(type_line) NOT LIKE '%basic%'", 160),
                allowedColors,
                usedNames,
                nonbasicCap,
                "Lands",
                result);
        int nonbasicsAdded = result.size() - landsBefore;

        // 8. Fill remaining land slots with matching Basic Lands
        int basicsNeeded = Math.max(0, 99 - result.size());
        if (basicsNeeded > 0) {
            List<String> basicNames = allowedColors.isEmpty()
                    ? List.of("Wastes")
                    : allowedColors.stream().map(c -> BASIC_BY_COLOR.get(String.valueOf(c))).toList();
            int perBasic = basicsNeeded / basicNames.size();
            int extra = basicsNeeded % basicNames.size();
            for (String basicName : basicNames) {
                int qty = perBasic + (extra > 0 ? 1 : 0);
                if (extra > 0) extra--;
                if (qty <= 0) continue;
                cards.findByNameOrFrontFace(basicName.toLowerCase(Locale.ROOT))
                        .ifPresent(basic -> result.add(new BuiltEntry(CardView.of(basic), qty, "Lands")));
            }
        }

        return new BuildResponse(result);
    }

    private List<CardRecord> queryCards(String predicate, int limit) {
        String sql = "SELECT " + CardRepository.prefixedColumns("c", "")
                + " FROM cards c WHERE " + BASE_FILTER + " AND " + predicate
                + " ORDER BY CASE WHEN LOWER(rarity) IN ('rare', 'mythic') THEN 0 ELSE 1 END, id LIMIT :limit";
        return jdbc.sql(sql)
                .param("limit", limit)
                .query((rs, row) -> CardRepository.read(rs, ""))
                .list();
    }

    private static void take(
            List<CardRecord> pool,
            Set<Character> allowedColors,
            Set<String> usedNames,
            int max,
            String role,
            List<BuiltEntry> out) {
        int added = 0;
        for (CardRecord c : pool) {
            if (added >= max) break;
            if (!fitsIdentity(c.colorIdentity(), allowedColors)) continue;
            String key = c.name().toLowerCase(Locale.ROOT);
            if (!usedNames.add(key)) continue;
            out.add(new BuiltEntry(CardView.of(c), 1, role));
            added++;
        }
    }

    private static Set<Character> parseColors(String raw) {
        Set<Character> set = new HashSet<>();
        if (raw == null) return set;
        for (char ch : raw.toUpperCase(Locale.ROOT).toCharArray()) {
            if (ch == 'W' || ch == 'U' || ch == 'B' || ch == 'R' || ch == 'G') {
                set.add(ch);
            }
        }
        return set;
    }

    private static boolean fitsIdentity(String cardIdentity, Set<Character> allowed) {
        if (cardIdentity == null || cardIdentity.isBlank()) return true;
        for (char ch : cardIdentity.toUpperCase(Locale.ROOT).toCharArray()) {
            if ((ch == 'W' || ch == 'U' || ch == 'B' || ch == 'R' || ch == 'G') && !allowed.contains(ch)) {
                return false;
            }
        }
        return true;
    }

    private static String strategyPredicate(String strategy) {
        if (strategy == null) return "LOWER(type_line) LIKE '%creature%'";
        return switch (strategy.toLowerCase(Locale.ROOT)) {
            case "artifacts" -> "LOWER(type_line) LIKE '%artifact%' OR LOWER(oracle_text) LIKE '%artifact%'";
            case "tokens" -> "LOWER(oracle_text) LIKE '%create%' AND LOWER(oracle_text) LIKE '%token%'";
            case "spellslinger" -> "LOWER(type_line) LIKE '%instant%' OR LOWER(type_line) LIKE '%sorcery%'";
            case "blink" -> "LOWER(oracle_text) LIKE '%exile%' AND LOWER(oracle_text) LIKE '%return%'";
            case "voltron" -> "LOWER(type_line) LIKE '%equipment%' OR LOWER(type_line) LIKE '%aura%'";
            case "aristocrats" -> "LOWER(oracle_text) LIKE '%sacrifice%' OR LOWER(oracle_text) LIKE '%dies%'";
            case "lifegain" -> "LOWER(oracle_text) LIKE '%gain%' AND LOWER(oracle_text) LIKE '%life%'";
            case "ramp" -> "LOWER(oracle_text) LIKE '%add {%' OR LOWER(oracle_text) LIKE '%land%'";
            case "graveyard" -> "LOWER(oracle_text) LIKE '%graveyard%'";
            case "aggro" -> "LOWER(type_line) LIKE '%creature%' AND (LOWER(oracle_text) LIKE '%haste%' OR LOWER(oracle_text) LIKE '%attack%')";
            case "control" -> "LOWER(oracle_text) LIKE '%counter%' OR LOWER(oracle_text) LIKE '%destroy%'";
            default -> "LOWER(oracle_text) LIKE '%draw%' OR LOWER(type_line) LIKE '%creature%'";
        };
    }
}
