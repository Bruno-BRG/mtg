package com.manaforge.decks;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.cards.CardView;
import com.manaforge.web.ApiException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The Deck Wizard. Builds a 100-card Commander deck from EDHREC's data for the commander (inclusion rate and
 * synergy, narrowed by theme, bracket and budget), keeps it inside the commander's colour identity and the
 * bracket's Game Changer limit, fills the role targets (ramp, draw, removal, wipes) and finishes the mana base.
 * When EDHREC cannot be reached it falls back to oracle-text queries on the local catalog.
 */
@RestController
@RequestMapping("/api/decks/wizard")
class DeckWizardController {

    private static final String BASE_FILTER =
            "LOWER(type_line) NOT IN (" + CardRepository.NOT_GAME_TYPES + ") "
                    + "AND LOWER(type_line) NOT LIKE '%token%' "
                    + "AND LOWER(type_line) NOT LIKE '%conspiracy%' "
                    + "AND LOWER(type_line) NOT LIKE '%plane %' "
                    + "AND LOWER(type_line) NOT LIKE '%scheme%' "
                    + "AND LOWER(set_code) NOT IN ('cmb1', 'cmb2', 'mb2', 'unk', 'ugl', 'unh', 'ust', 'und', 'unf') "
                    + "AND image_normal IS NOT NULL AND image_normal <> '' ";

    private static final Map<String, String> BASIC_BY_COLOR = Map.of(
            "W", "Plains",
            "U", "Island",
            "B", "Swamp",
            "R", "Mountain",
            "G", "Forest");

    private static final Set<String> BASIC_NAMES = Set.of(
            "plains", "island", "swamp", "mountain", "forest", "wastes",
            "snow-covered plains", "snow-covered island", "snow-covered swamp", "snow-covered mountain",
            "snow-covered forest");

    private static final String[] BRACKET_SLUGS = {"exhibition", "core", "upgraded", "optimized", "cedh"};

    /** Themes shown when EDHREC has no counts for a commander, so strategy tags are never left empty. */
    private static final List<Theme> FALLBACK_THEMES = List.of(
            new Theme("artifacts", "Artifacts", 0),
            new Theme("tokens", "Tokens", 0),
            new Theme("spellslinger", "Spellslinger", 0),
            new Theme("blink", "Blink", 0),
            new Theme("voltron", "Voltron", 0),
            new Theme("aristocrats", "Aristocrats", 0),
            new Theme("lifegain", "Lifegain", 0),
            new Theme("landfall", "Landfall", 0),
            new Theme("graveyard", "Graveyard", 0),
            new Theme("counters", "+1/+1 Counters", 0),
            new Theme("control", "Control", 0));

    private final JdbcClient jdbc;
    private final CardRepository cards;
    private final EdhrecClient edhrec;
    private final DeckTuner tuner;

    DeckWizardController(JdbcClient jdbc, CardRepository cards, EdhrecClient edhrec, DeckTuner tuner) {
        this.jdbc = jdbc;
        this.cards = cards;
        this.edhrec = edhrec;
        this.tuner = tuner;
    }

    record BuildRequest(
            long commanderId,
            String strategy,
            List<String> themes,
            String pace,
            String winPlan,
            Integer bracket,
            Integer budget,
            Integer manaBase,
            Integer lean,
            String style,
            int landCount,
            int rampTarget,
            int drawTarget,
            int removalTarget,
            int wipeTarget) {}

    record BuiltEntry(
            CardView card,
            int quantity,
            String role,
            String category,
            Double synergy,
            Double inclusion,
            Integer numDecks,
            boolean gameChanger) {}

    record Theme(String slug, String label, int count) {}

    record Combo(String cards, List<String> results, int decks) {}

    record BuildResponse(
            List<BuiltEntry> entries,
            String source,
            Integer numDecks,
            List<Theme> themes,
            List<Combo> combos,
            Map<String, Integer> curve,
            List<String> notes) {}

    record CommanderInfo(
            String slug,
            Integer numDecks,
            Integer rank,
            List<Theme> themes,
            Map<String, Integer> brackets,
            Integer averageLands,
            List<Combo> combos,
            boolean available) {}

    record TrendingCommander(CardView card, int numDecks, int rank) {}

    // ---------------------------------------------------------------- endpoints

    /** EDHREC facts the brief screen shows: themes with deck counts, bracket spread, average lands, top combos. */
    @GetMapping("/commander")
    CommanderInfo commander(@RequestParam("id") long id) {
        CardRecord commander = cards.findById(id).orElseThrow(() -> ApiException.notFound("Commander not found."));
        String slug = EdhrecClient.slug(commander.name());
        Optional<JsonNode> page = edhrec.commander(slug, null, null, null);
        if (page.isEmpty()) {
            return new CommanderInfo(slug, null, null, fallbackThemes(commander), Map.of(), null, List.of(), false);
        }
        JsonNode root = page.get();
        JsonNode card = root.path("container").path("json_dict").path("card");
        Map<String, Integer> brackets = new LinkedHashMap<>();
        root.path("bracket_counts").fields().forEachRemaining(e -> brackets.put(e.getKey(), e.getValue().asInt()));
        Integer lands = root.has("land") ? root.path("land").asInt() : null;
        List<Theme> themes = themes(root);
        if (themes.isEmpty()) {
            themes = fallbackThemes(commander);
        }
        return new CommanderInfo(
                slug,
                card.has("num_decks") ? card.path("num_decks").asInt() : null,
                card.has("rank") ? card.path("rank").asInt() : null,
                themes,
                brackets,
                lands,
                combos(slug, 6),
                true);
    }

    /** The commander's own themes first, then the usual ones, all with a zero deck count when EDHREC has none. */
    private static List<Theme> fallbackThemes(CardRecord commander) {
        List<Theme> out = new ArrayList<>();
        java.util.Set<String> seen = new LinkedHashSet<>();
        for (String id : CardTags.themes(commander)) {
            if (seen.add(id)) {
                out.add(new Theme(id, CardTags.theme(id).label(), 0));
            }
        }
        for (Theme theme : FALLBACK_THEMES) {
            if (seen.add(theme.slug())) {
                out.add(theme);
            }
        }
        return out;
    }

    /** EDHREC's most built commanders this week (trending), month (new) or two years (classic), in the catalog. */
    @GetMapping("/trending")
    List<TrendingCommander> trending(@RequestParam(value = "window", defaultValue = "week") String window) {
        String w = switch (window) {
            case "month", "year" -> window;
            default -> "week";
        };
        List<TrendingCommander> out = new ArrayList<>();
        edhrec.trending(w).ifPresent(root -> {
            int rank = 0;
            for (JsonNode list : root.path("container").path("json_dict").path("cardlists")) {
                for (JsonNode view : list.path("cardviews")) {
                    rank++;
                    if (out.size() >= 40) return;
                    Optional<CardRecord> card = bestPrinting(view.path("name").asText());
                    int r = rank;
                    card.ifPresent(c -> out.add(new TrendingCommander(CardView.of(c), view.path("num_decks").asInt(), r)));
                }
            }
        });
        return out;
    }

    @PostMapping("/build")
    BuildResponse build(@RequestBody BuildRequest req) {
        CardRecord commander = cards.findById(req.commanderId())
                .orElseThrow(() -> ApiException.notFound("Commander not found."));
        Optional<BuildResponse> fromEdhrec = buildFromEdhrec(commander, req);
        return fromEdhrec.orElseGet(() -> buildFromCatalog(commander, req));
    }

    // ---------------------------------------------------------------- EDHREC build

    private static final class Candidate {
        final CardRecord card;
        final String category;
        double synergy;
        double inclusion;
        int numDecks;
        double themeHits;
        String role;
        double score;

        Candidate(CardRecord card, String category) {
            this.card = card;
            this.category = category;
        }
    }

    /** EDHREC's scored card pool for a commander and brief, best first, with the page it came from. */
    private record Ranked(JsonNode root, List<Candidate> cards, String primary, String budgetSlug) {}

    private static List<String> cleanThemes(List<String> raw, String strategy) {
        List<String> themes = new ArrayList<>();
        if (raw != null) {
            for (String t : raw) {
                if (t != null && t.matches("[a-z0-9-]{1,60}") && !themes.contains(t)) themes.add(t);
            }
        }
        if (themes.isEmpty() && strategy != null && strategy.matches("[a-z0-9-]{1,60}")) themes.add(strategy);
        return themes;
    }

    private Optional<Ranked> rank(
            CardRecord commander, List<String> themes, int bracket, int budget, Integer leanPct, String pace,
            String winPlanRaw, String style) {
        String slug = EdhrecClient.slug(commander.name());
        String bracketSlug = BRACKET_SLUGS[bracket - 1];
        String budgetSlug = budget <= 2 ? "budget" : budget >= 5 ? "expensive" : null;
        String primary = themes.isEmpty() ? null : themes.getFirst();
        Optional<JsonNode> base = firstPresent(
                () -> edhrec.commander(slug, bracketSlug, primary, budgetSlug),
                () -> edhrec.commander(slug, null, primary, budgetSlug),
                () -> edhrec.commander(slug, null, primary, null),
                () -> edhrec.commander(slug, bracketSlug, null, null),
                () -> edhrec.commander(slug, null, null, null));
        if (base.isEmpty()) return Optional.empty();
        Set<Character> allowed = parseColors(commander.colorIdentity());
        Map<String, Candidate> pool = new LinkedHashMap<>();
        Map<String, Optional<CardRecord>> resolved = new HashMap<>();
        collect(base.get(), 1.0, pool, resolved, allowed, commander);
        for (int i = 1; i < themes.size() && i < 4; i++) {
            String theme = themes.get(i);
            edhrec.commander(slug, null, theme, null).ifPresent(page -> collect(page, 0.7, pool, resolved, allowed, commander));
        }
        // Forge's own rules: cards banned in Commander (or only legal in another format, such as the A- Alchemy
        // printings) never reach a proposal the deck page would then fail to save.
        List<CardRecord> candidates = new ArrayList<>();
        for (Candidate candidate : pool.values()) {
            candidates.add(candidate.card);
        }
        Set<String> legalNames = new HashSet<>();
        for (CardRecord legal : tuner.legalCards("commander", candidates)) {
            legalNames.add(legal.name());
        }
        pool.values().removeIf(candidate -> !legalNames.contains(candidate.card.name()));
        if (pool.size() < 40) return Optional.empty();

        double lean = leanPct == null ? 0.5 : Math.clamp(leanPct, 0, 100) / 100.0;
        int maxCmc = "Aggro".equalsIgnoreCase(pace) ? 4 : "Control".equalsIgnoreCase(pace) ? 7 : 6;
        String winPlan = winPlanRaw == null ? "Combat" : winPlanRaw;
        String s = style == null ? "" : style.toLowerCase(Locale.ROOT);
        for (Candidate c : pool.values()) {
            c.role = roleOf(c.card);
            double syn = Math.max(-0.2, c.synergy);
            c.score = (1 - lean) * c.inclusion + lean * (syn * 1.6 + c.inclusion * 0.3) + c.themeHits * 0.08;
            double cmc = c.card.cmc();
            if (!isLand(c.card) && cmc > maxCmc) c.score -= 0.25 * (cmc - maxCmc);
            String oracle = lower(c.card.oracleText());
            String type = lower(c.card.typeLine());
            if ("Combat".equalsIgnoreCase(winPlan) && type.contains("creature")) c.score += 0.04;
            if ("Control".equalsIgnoreCase(winPlan) && (type.contains("instant") || oracle.contains("counter target"))) {
                c.score += 0.05;
            }
            if ("Combo".equalsIgnoreCase(winPlan) && (oracle.contains("untap") || oracle.contains("search your library"))) {
                c.score += 0.05;
            }
            c.score += styleBonus(s, type, oracle, c.card);
        }
        List<Candidate> ranked = new ArrayList<>(pool.values());
        ranked.sort(Comparator.comparingDouble((Candidate c) -> c.score).reversed());
        return Optional.of(new Ranked(base.get(), ranked, primary, budgetSlug));
    }

    /** Small nudges for the extra playstyle switches the Wizard offers. Comma-separated keys. */
    private static double styleBonus(String style, String type, String oracle, CardRecord card) {
        if (style.isEmpty()) return 0;
        double b = 0;
        if (style.contains("creature-heavy") && type.contains("creature")) b += 0.05;
        if (style.contains("spell-heavy") && (type.contains("instant") || type.contains("sorcery"))) b += 0.05;
        if (style.contains("protection") && (oracle.contains("hexproof") || oracle.contains("indestructible")
                || oracle.contains("protection from") || oracle.contains("phase out"))) b += 0.06;
        if (style.contains("tutors") && oracle.contains("search your library for a") && !oracle.contains("land")) b += 0.06;
        if (style.contains("stax") && (oracle.contains("can't") || oracle.contains("costs {1} more"))) b += 0.05;
        if (style.contains("politics") && (oracle.contains("each opponent") || oracle.contains("goad")
                || oracle.contains("vote") || oracle.contains("each player"))) b += 0.05;
        if (style.contains("graveyard-hate") && oracle.contains("graveyard") && oracle.contains("exile")) b += 0.05;
        if (style.contains("big-spells") && card.cmc() >= 6) b += 0.05;
        if (style.contains("low-curve") && card.cmc() <= 2) b += 0.04;
        if (style.contains("instant-speed") && (type.contains("instant") || oracle.contains("flash"))) b += 0.05;
        if (style.contains("recursion") && oracle.contains("return") && oracle.contains("from your graveyard")) b += 0.05;
        if (style.contains("evasion") && (oracle.contains("flying") || oracle.contains("can't be blocked")
                || oracle.contains("trample") || oracle.contains("menace"))) b += 0.04;
        if (style.contains("no-infinites") && oracle.contains("untap")) b -= 0.03;
        return b;
    }

    private Optional<BuildResponse> buildFromEdhrec(CardRecord commander, BuildRequest req) {
        String slug = EdhrecClient.slug(commander.name());
        int bracket = req.bracket() == null ? 3 : Math.clamp(req.bracket(), 1, 5);
        int budget = req.budget() == null ? 3 : Math.clamp(req.budget(), 1, 5);
        List<String> themes = cleanThemes(req.themes(), req.strategy());
        Optional<Ranked> rankedOpt = rank(commander, themes, bracket, budget, req.lean(), req.pace(), req.winPlan(), req.style());
        if (rankedOpt.isEmpty()) return Optional.empty();
        JsonNode root = rankedOpt.get().root();
        String primary = rankedOpt.get().primary();
        String budgetSlug = rankedOpt.get().budgetSlug();
        List<Candidate> ranked = rankedOpt.get().cards();
        Set<Character> allowed = parseColors(commander.colorIdentity());
        int maxCmc = "Aggro".equalsIgnoreCase(req.pace()) ? 4 : "Control".equalsIgnoreCase(req.pace()) ? 7 : 6;
        int gcCap = bracket <= 2 ? 0 : bracket == 3 ? 3 : 99;
        int landTarget = Math.clamp(req.landCount() > 0 ? req.landCount() : 36, 28, 45);
        int nonlandTarget = 99 - landTarget;


        List<BuiltEntry> result = new ArrayList<>();
        Set<String> used = new HashSet<>();
        int[] gameChangers = {0};

        Map<String, Integer> targets = new LinkedHashMap<>();
        targets.put("Ramp", Math.clamp(req.rampTarget(), 0, 20));
        targets.put("Card Draw", Math.clamp(req.drawTarget(), 0, 20));
        targets.put("Removal", Math.clamp(req.removalTarget(), 0, 18));
        targets.put("Board Wipes", Math.clamp(req.wipeTarget(), 0, 8));

        DeckProfile plan = DeckProfile.seed(commander, "commander");
        for (Map.Entry<String, Integer> t : targets.entrySet()) {
            int added = 0;
            for (Candidate c : ranked) {
                if (added >= t.getValue() || result.size() >= nonlandTarget) break;
                if (!t.getKey().equals(c.role) || isLand(c.card)) continue;
                if (pick(c, bracket, gcCap, gameChangers, used, result)) added++;
            }
            // Top up a short role from the catalog, so the slider means something even for thin pages.
            if (added < t.getValue()) {
                added += topUpRole(t.getKey(), t.getValue() - added, allowed, used, maxCmc, plan, result);
            }
        }
        for (Candidate c : ranked) {
            if (result.size() >= nonlandTarget) break;
            if (isLand(c.card)) continue;
            pick(c, bracket, gcCap, gameChangers, used, result);
        }
        int shortBy = nonlandTarget - result.size();
        if (shortBy > 0) {
            fillFromCatalog("LOWER(type_line) NOT LIKE '%land%' AND cmc <= " + maxCmc, shortBy, allowed, used,
                    "Synergy", plan, result);
        }

        // Mana base: EDHREC's nonbasic lands by score, as many as the mana base setting allows.
        int manaBase = req.manaBase() == null ? 3 : Math.clamp(req.manaBase(), 1, 4);
        int colors = Math.max(1, allowed.size());
        int nonbasicCap = switch (manaBase) {
            case 1 -> colors == 1 ? 2 : 4;
            case 2 -> colors == 1 ? 5 : 9;
            case 3 -> colors == 1 ? 8 : 15;
            default -> colors == 1 ? 12 : 24;
        };
        nonbasicCap = Math.min(nonbasicCap, landTarget - 2 * Math.min(colors, 3));
        int nonbasics = 0;
        for (Candidate c : ranked) {
            if (nonbasics >= nonbasicCap) break;
            if (!isLand(c.card) || BASIC_NAMES.contains(lower(c.card.name()))) continue;
            if (manaBase <= 2 && DeckPower.isGameChanger(c.card.name())) continue;
            if (pick(c, bracket, gcCap, gameChangers, used, result)) nonbasics++;
        }
        addBasics(allowed, root, result);

        List<String> notes = new ArrayList<>();
        notes.add("Built from EDHREC data for " + commander.name()
                + (primary != null ? " · " + primary.replace('-', ' ') : "")
                + " · bracket " + bracket + (budgetSlug != null ? " · " + budgetSlug : ""));
        if (gcCap < 99) notes.add(gameChangers[0] + " of " + gcCap + " Game Changers used.");

        JsonNode card = root.path("container").path("json_dict").path("card");
        return Optional.of(new BuildResponse(
                result,
                "edhrec",
                card.has("num_decks") ? card.path("num_decks").asInt() : null,
                themes(root),
                combos(slug, 8),
                curveOf(result),
                notes));
    }

    private boolean pick(
            Candidate c, int bracket, int gcCap, int[] gameChangers, Set<String> used, List<BuiltEntry> out) {
        String key = lower(c.card.name());
        if (used.contains(key)) return false;
        boolean gc = DeckPower.isGameChanger(c.card.name());
        if (gc && gameChangers[0] >= gcCap) return false;
        if (bracket <= 3 && DeckPower.isHighBracketOnly(c.card.name(), c.card.oracleText())) return false;
        used.add(key);
        if (gc) gameChangers[0]++;
        String role = isLand(c.card) ? "Lands" : c.role;
        out.add(new BuiltEntry(CardView.of(c.card), 1, role, c.category, c.synergy, c.inclusion, c.numDecks, gc));
        return true;
    }

    private void collect(
            JsonNode root,
            double weight,
            Map<String, Candidate> pool,
            Map<String, Optional<CardRecord>> resolved,
            Set<Character> allowed,
            CardRecord commander) {
        String commanderKey = lower(commander.name());
        // Resolve the page's names in one go; one catalog query a name made the Wizard take minutes.
        Map<String, String> unresolved = new LinkedHashMap<>();
        for (JsonNode list : root.path("container").path("json_dict").path("cardlists")) {
            for (JsonNode view : list.path("cardviews")) {
                String name = view.path("name").asText("");
                if (!name.isEmpty() && !resolved.containsKey(lower(name))) unresolved.putIfAbsent(lower(name), name);
            }
        }
        if (!unresolved.isEmpty()) {
            Map<String, CardRecord> found = cards.findPlayablePrintings(unresolved.values());
            unresolved.forEach((key, name) -> resolved.put(key, Optional.ofNullable(found.get(name))));
        }
        for (JsonNode list : root.path("container").path("json_dict").path("cardlists")) {
            String header = list.path("header").asText("");
            for (JsonNode view : list.path("cardviews")) {
                String name = view.path("name").asText("");
                if (name.isEmpty()) continue;
                String key = lower(name);
                if (key.equals(commanderKey)) continue;
                Candidate existing = pool.get(key);
                double synergy = view.path("synergy").asDouble(0) * weight;
                int numDecks = view.path("num_decks").asInt(0);
                int potential = view.path("potential_decks").asInt(0);
                double inclusion = potential > 0 ? (double) numDecks / potential * weight : 0;
                if (existing != null) {
                    existing.themeHits += weight;
                    existing.synergy = Math.max(existing.synergy, synergy);
                    existing.inclusion = Math.max(existing.inclusion, inclusion);
                    continue;
                }
                Optional<CardRecord> card = resolved.computeIfAbsent(key, k -> bestPrinting(name));
                if (card.isEmpty() || !fitsIdentity(card.get().colorIdentity(), allowed)) continue;
                Candidate c = new Candidate(card.get(), header);
                c.synergy = synergy;
                c.inclusion = inclusion;
                c.numDecks = numDecks;
                pool.put(key, c);
            }
        }
    }

    private void addBasics(Set<Character> allowed, JsonNode root, List<BuiltEntry> out) {
        int basicsNeeded = Math.max(0, 99 - out.stream().mapToInt(BuiltEntry::quantity).sum());
        if (basicsNeeded == 0) return;
        List<String> basicNames = allowed.isEmpty()
                ? List.of("Wastes")
                : allowed.stream().sorted().map(c -> BASIC_BY_COLOR.get(String.valueOf(c))).toList();
        // Split by the colour weight of the deck's mana symbols, so a splash gets fewer basics.
        Map<String, Integer> pips = new HashMap<>();
        for (BuiltEntry e : out) {
            String cost = e.card().manaCost() == null ? "" : e.card().manaCost().toUpperCase(Locale.ROOT);
            for (char ch : cost.toCharArray()) {
                String basic = BASIC_BY_COLOR.get(String.valueOf(ch));
                if (basic != null) pips.merge(basic, 1, Integer::sum);
            }
        }
        int totalPips = basicNames.stream().mapToInt(n -> pips.getOrDefault(n, 1)).sum();
        int left = basicsNeeded;
        for (int i = 0; i < basicNames.size(); i++) {
            String basicName = basicNames.get(i);
            int qty = i == basicNames.size() - 1
                    ? left
                    : Math.max(1, (int) Math.round(basicsNeeded * (double) pips.getOrDefault(basicName, 1) / totalPips));
            qty = Math.min(qty, left);
            left -= qty;
            if (qty <= 0) continue;
            int q = qty;
            bestPrinting(basicName).ifPresent(basic ->
                    out.add(new BuiltEntry(CardView.of(basic), q, "Lands", "Basic lands", null, null, null, false)));
        }
    }

    private List<Theme> themes(JsonNode root) {
        List<Theme> out = new ArrayList<>();
        for (JsonNode t : root.path("panels").path("taglinks")) {
            out.add(new Theme(t.path("slug").asText(), t.path("value").asText(), t.path("count").asInt()));
        }
        return out;
    }

    private List<Combo> combos(String slug, int max) {
        List<Combo> out = new ArrayList<>();
        edhrec.combos(slug).ifPresent(root -> {
            for (JsonNode list : root.path("container").path("json_dict").path("cardlists")) {
                if (out.size() >= max) break;
                JsonNode combo = list.path("combo");
                String header = list.path("header").asText("");
                int cut = header.lastIndexOf(" (");
                List<String> results = new ArrayList<>();
                for (JsonNode r : combo.path("results")) {
                    if (results.size() < 3) results.add(r.asText());
                }
                out.add(new Combo(cut > 0 ? header.substring(0, cut) : header, results, combo.path("count").asInt()));
            }
        });
        return out;
    }

    private static Map<String, Integer> curveOf(List<BuiltEntry> entries) {
        Map<String, Integer> curve = new LinkedHashMap<>();
        for (String k : List.of("0", "1", "2", "3", "4", "5", "6", "7+")) curve.put(k, 0);
        for (BuiltEntry e : entries) {
            if (lower(e.card().typeLine()).contains("land")) continue;
            int mv = (int) Math.round(e.card().cmc());
            curve.merge(mv >= 7 ? "7+" : String.valueOf(Math.max(0, mv)), e.quantity(), Integer::sum);
        }
        return curve;
    }

    /**
     * Functional role, the way deck builders sort a list. Read from {@link CardTags#roles}, so the Wizard counts the
     * same cards as removal or draw as the deck profile does. Counterspells answer threats, so they fill Removal; ramp
     * above four mana is too slow to count as ramp.
     */
    static String roleOf(CardRecord card) {
        if (CardTags.isLand(card)) return "Lands";
        Set<String> roles = CardTags.roles(card);
        if (roles.contains("wipe")) return "Board Wipes";
        if (roles.contains("removal") || roles.contains("counter")) return "Removal";
        if (roles.contains("ramp") && card.cmc() <= 4) return "Ramp";
        if (roles.contains("draw")) return "Card Draw";
        return "Synergy";
    }

    // ---------------------------------------------------------------- tune an existing deck

    record TuneCard(long cardId, int quantity) {}

    record TuneRequest(
            long commanderId,
            List<TuneCard> cards,
            List<String> themes,
            Integer bracket,
            Integer budget,
            Integer lean,
            String pace,
            String winPlan,
            String style,
            Integer lands,
            Integer ramp,
            Integer draw,
            Integer removal,
            Integer wipes) {}

    record TuneAdd(CardView card, int quantity, String role, String reason, Double synergy, Double inclusion, boolean gameChanger) {}

    record TuneRemove(long cardId, String name, int quantity, String role, String reason) {}

    record TuneResponse(
            List<TuneAdd> adds,
            List<TuneRemove> removes,
            Map<String, Integer> current,
            Map<String, Double> scores,
            int gameChangers,
            String source) {}

    private static final class Held {
        final CardRecord card;
        int quantity;
        final String role;
        final double score;
        final boolean basic;

        Held(CardRecord card, int quantity, String role, double score) {
            this.card = card;
            this.quantity = quantity;
            this.role = role;
            this.score = score;
            this.basic = BASIC_NAMES.contains(lower(card.name()));
        }
    }

    /**
     * Proposes swaps that move a deck toward the slider targets, keeping the card count. Cards come in best-first
     * from EDHREC's pool for the commander; the ones that go out are the weakest of the role being cut, or, to make
     * room, the weakest cards outside the roles. The browser applies the proposal through the deck card endpoints.
     */
    @PostMapping("/tune")
    TuneResponse tune(@RequestBody TuneRequest req) {
        CardRecord commander = cards.findById(req.commanderId())
                .orElseThrow(() -> ApiException.notFound("Commander not found."));
        int bracket = req.bracket() == null ? 3 : Math.clamp(req.bracket(), 1, 5);
        int budget = req.budget() == null ? 3 : Math.clamp(req.budget(), 1, 5);
        List<String> themes = cleanThemes(req.themes(), null);
        Optional<Ranked> rankedOpt = rank(commander, themes, bracket, budget, req.lean(), req.pace(), req.winPlan(), req.style());
        List<Candidate> pool = rankedOpt.map(Ranked::cards).orElse(List.of());
        Map<String, Candidate> byName = new HashMap<>();
        for (Candidate c : pool) byName.put(lower(c.card.name()), c);
        Set<Character> allowed = parseColors(commander.colorIdentity());

        Map<String, Held> deck = new LinkedHashMap<>();
        if (req.cards() != null) {
            for (TuneCard tc : req.cards()) {
                if (tc.quantity() <= 0) continue;
                cards.findById(tc.cardId()).ifPresent(card -> {
                    String key = lower(card.name());
                    Candidate c = byName.get(key);
                    Held existing = deck.get(key);
                    if (existing != null) {
                        existing.quantity += tc.quantity();
                    } else {
                        // Cards EDHREC does not list for the commander rank below every listed card.
                        deck.put(key, new Held(card, tc.quantity(), roleOf(card), c == null ? -0.5 : c.score));
                    }
                });
            }
        }

        Map<String, TuneAdd> adds = new LinkedHashMap<>();
        Map<String, TuneRemove> removes = new LinkedHashMap<>();
        Set<String> addedKeys = new HashSet<>();
        Set<String> removedKeys = new HashSet<>();
        int[] gcCount = {(int) deck.values().stream().filter(h -> DeckPower.isGameChanger(h.card.name())).count()};
        int gcCap = bracket <= 2 ? 0 : bracket == 3 ? 3 : 99;

        java.util.function.BiFunction<java.util.function.Predicate<Held>, String, Boolean> removeWeakest =
                (pred, reason) -> {
                    Held worst = null;
                    for (Held h : deck.values()) {
                        if (h.quantity <= 0 || addedKeys.contains(lower(h.card.name())) || !pred.test(h)) continue;
                        if (worst == null || h.score < worst.score || (h.basic && !worst.basic)) worst = h;
                    }
                    if (worst == null) return false;
                    worst.quantity--;
                    String key = lower(worst.card.name());
                    removedKeys.add(key);
                    TuneRemove prev = removes.get(key);
                    removes.put(key, new TuneRemove(worst.card.id(), worst.card.name(),
                            prev == null ? 1 : prev.quantity() + 1, worst.role, prev == null ? reason : prev.reason()));
                    if (DeckPower.isGameChanger(worst.card.name())) gcCount[0]--;
                    return true;
                };

        java.util.function.BiFunction<java.util.function.Predicate<Candidate>, String, Boolean> addBest =
                (pred, reason) -> {
                    for (Candidate c : pool) {
                        String key = lower(c.card.name());
                        Held held = deck.get(key);
                        if ((held != null && held.quantity > 0) || addedKeys.contains(key) || removedKeys.contains(key)) continue;
                        if (!pred.test(c)) continue;
                        boolean gc = DeckPower.isGameChanger(c.card.name());
                        if (gc && gcCount[0] >= gcCap) continue;
                        if (bracket <= 3 && DeckPower.isHighBracketOnly(c.card.name(), c.card.oracleText())) continue;
                        if (gc) gcCount[0]++;
                        addedKeys.add(key);
                        adds.put(key, new TuneAdd(CardView.of(c.card), 1, isLand(c.card) ? "Lands" : c.role, reason,
                                c.synergy, c.inclusion, gc));
                        return true;
                    }
                    return false;
                };

        // 1. Bracket: drop what the bracket does not allow, or bring in Game Changers when it opens up.
        while (gcCount[0] > gcCap
                && removeWeakest.apply(h -> DeckPower.isGameChanger(h.card.name()), "Over the bracket's Game Changer limit")) {}
        if (bracket <= 3) {
            while (removeWeakest.apply(h -> DeckPower.isHighBracketOnly(h.card.name(), h.card.oracleText()),
                    "Mass land denial and extra turns are above bracket " + bracket)) {}
        } else {
            int want = bracket == 5 ? 8 : 4;
            for (int i = 0; i < want; i++) {
                if (!addBest.apply(c -> DeckPower.isGameChanger(c.card.name()) && c.score > 0.1,
                        "Game Changer the bracket now allows")) break;
            }
        }

        // 2. Roles. The role targets share the non-land slots, so a request larger than the room left is capped in order.
        Map<String, Integer> requested = new LinkedHashMap<>();
        if (req.ramp() != null) requested.put("Ramp", req.ramp());
        if (req.draw() != null) requested.put("Card Draw", req.draw());
        if (req.removal() != null) requested.put("Removal", req.removal());
        if (req.wipes() != null) requested.put("Board Wipes", req.wipes());
        int landsWanted = req.lands() != null ? Math.clamp(req.lands(), 20, 60) : landCount(deck, adds);
        int room = Math.max(0, deck.values().stream().mapToInt(h -> h.quantity).sum() - landsWanted);
        Map<String, Integer> targets = new LinkedHashMap<>();
        for (Map.Entry<String, Integer> r : requested.entrySet()) {
            int capped = Math.min(Math.clamp(r.getValue(), 0, 30), room);
            targets.put(r.getKey(), capped);
            room -= capped;
        }
        for (Map.Entry<String, Integer> t : targets.entrySet()) {
            String role = t.getKey();
            int have = roleCount(deck, adds, role);
            int delta = t.getValue() - have;
            for (int i = 0; i < delta; i++) {
                if (!addBest.apply(c -> role.equals(c.role) && !isLand(c.card), "More " + role.toLowerCase(Locale.ROOT))) {
                    List<BuiltEntry> extra = new ArrayList<>();
                    Set<String> used = new HashSet<>(deck.keySet());
                    used.addAll(addedKeys);
                    used.addAll(removedKeys);
                    if (topUpRole(role, 1, allowed, used, 6, DeckProfile.seed(commander, "commander"), extra) == 0) break;
                    BuiltEntry e = extra.getFirst();
                    addedKeys.add(lower(e.card().name()));
                    adds.put(lower(e.card().name()), new TuneAdd(e.card(), 1, role, "More " + role.toLowerCase(Locale.ROOT),
                            null, null, false));
                }
            }
            for (int i = 0; i < -delta; i++) {
                if (!removeWeakest.apply(h -> role.equals(h.role), "Fewer " + role.toLowerCase(Locale.ROOT))) break;
            }
        }

        // 3. Lands: nonbasics from the pool first, then basics; cut basics before nonbasics.
        if (req.lands() != null) {
            int have = landCount(deck, adds);
            int delta = Math.clamp(req.lands(), 20, 60) - have;
            for (int i = 0; i < delta; i++) {
                boolean ok = i % 2 == 0 && addBest.apply(c -> isLand(c.card) && !BASIC_NAMES.contains(lower(c.card.name()))
                        && c.score > 0.15, "More lands");
                if (!ok) addBasic(allowed, deck, adds, addedKeys);
            }
            for (int i = 0; i < -delta; i++) {
                if (!removeWeakest.apply(h -> h.basic, "Fewer lands")
                        && !removeWeakest.apply(h -> "Lands".equals(h.role), "Fewer lands")) break;
            }
        }

        // 4. Keep the count: every card in needs one out, and the other way round.
        int net = adds.values().stream().mapToInt(TuneAdd::quantity).sum()
                - removes.values().stream().mapToInt(TuneRemove::quantity).sum();
        Set<String> touched = new HashSet<>(targets.keySet());
        for (int i = 0; i < net; i++) {
            if (!removeWeakest.apply(h -> "Synergy".equals(h.role) && !h.basic, "Makes room")
                    && !removeWeakest.apply(h -> !"Lands".equals(h.role) && !touched.contains(h.role), "Makes room")
                    && !removeWeakest.apply(h -> !"Lands".equals(h.role), "Makes room")) break;
        }
        for (int i = 0; i < -net; i++) {
            if (!addBest.apply(c -> !isLand(c.card) && !touched.contains(c.role), "Best remaining card for the deck")) break;
        }

        Map<String, Integer> current = new LinkedHashMap<>();
        for (String r : List.of("Ramp", "Card Draw", "Removal", "Board Wipes", "Synergy")) {
            current.put(r, roleCount(deck, Map.of(), r));
        }
        current.put("Lands", landCount(deck, Map.of()));
        Map<String, Double> scores = new LinkedHashMap<>();
        double synergySum = 0;
        int listed = 0;
        for (Held h : deck.values()) {
            Candidate c = byName.get(lower(h.card.name()));
            if (c != null && !h.basic) {
                synergySum += Math.max(0, c.synergy);
                listed++;
            }
        }
        scores.put("synergy", listed == 0 ? 0 : synergySum / listed);
        scores.put("edhrec_share", deck.isEmpty() ? 0 : (double) listed / deck.size());
        return new TuneResponse(new ArrayList<>(adds.values()), new ArrayList<>(removes.values()), current, scores,
                (int) deck.values().stream().filter(h -> h.quantity > 0 && DeckPower.isGameChanger(h.card.name())).count(),
                rankedOpt.isPresent() ? "edhrec" : "catalog");
    }

    private static int roleCount(Map<String, Held> deck, Map<String, TuneAdd> adds, String role) {
        int n = 0;
        for (Held h : deck.values()) if (role.equals(h.role)) n += h.quantity;
        for (TuneAdd a : adds.values()) if (role.equals(a.role())) n += a.quantity();
        return n;
    }

    private static int landCount(Map<String, Held> deck, Map<String, TuneAdd> adds) {
        return roleCount(deck, adds, "Lands");
    }

    private void addBasic(Set<Character> allowed, Map<String, Held> deck, Map<String, TuneAdd> adds, Set<String> addedKeys) {
        List<String> names = allowed.isEmpty()
                ? List.of("Wastes")
                : allowed.stream().sorted().map(c -> BASIC_BY_COLOR.get(String.valueOf(c))).toList();
        // The colour with the fewest basics so far.
        String pick = names.getFirst();
        int fewest = Integer.MAX_VALUE;
        for (String n : names) {
            Held h = deck.get(lower(n));
            TuneAdd a = adds.get(lower(n));
            int have = (h == null ? 0 : h.quantity) + (a == null ? 0 : a.quantity());
            if (have < fewest) {
                fewest = have;
                pick = n;
            }
        }
        String key = lower(pick);
        TuneAdd prev = adds.get(key);
        if (prev != null) {
            adds.put(key, new TuneAdd(prev.card(), prev.quantity() + 1, "Lands", "More lands", null, null, false));
            return;
        }
        String chosen = pick;
        bestPrinting(chosen).ifPresent(b -> {
            addedKeys.add(key);
            adds.put(key, new TuneAdd(CardView.of(b), 1, "Lands", "More lands", null, null, false));
        });
    }

    // ---------------------------------------------------------------- catalog fallback

    private BuildResponse buildFromCatalog(CardRecord commander, BuildRequest req) {
        Set<Character> allowed = parseColors(commander.colorIdentity());
        int landTarget = Math.clamp(req.landCount() > 0 ? req.landCount() : 36, 28, 45);
        int nonlandTarget = 99 - landTarget;
        int maxCmc = "Aggro".equalsIgnoreCase(req.pace()) ? 4 : "Control".equalsIgnoreCase(req.pace()) ? 6 : 5;

        Set<String> used = new HashSet<>();
        used.add(lower(commander.name()));
        List<BuiltEntry> result = new ArrayList<>();
        // With no EDHREC data, the commander's own themes and tribe decide which catalog cards fit best.
        DeckProfile plan = DeckProfile.seed(commander, "commander");

        topUpRole("Ramp", Math.clamp(req.rampTarget(), 0, 20), allowed, used, maxCmc, plan, result);
        topUpRole("Card Draw", Math.clamp(req.drawTarget(), 0, 20), allowed, used, maxCmc, plan, result);
        topUpRole("Removal", Math.clamp(req.removalTarget(), 0, 18), allowed, used, maxCmc, plan, result);
        topUpRole("Board Wipes", Math.clamp(req.wipeTarget(), 0, 8), allowed, used, maxCmc, plan, result);

        int synergyNeed = Math.max(0, nonlandTarget - result.size());
        if (synergyNeed > 0) {
            fillFromCatalog("LOWER(type_line) NOT LIKE '%land%' AND cmc <= " + maxCmc + " AND ("
                    + strategyPredicate(req.strategy()) + ")", synergyNeed, allowed, used, "Synergy", plan, result);
        }
        int remaining = Math.max(0, nonlandTarget - result.size());
        if (remaining > 0) {
            fillFromCatalog("LOWER(type_line) NOT LIKE '%land%' AND cmc <= " + maxCmc, remaining, allowed, used,
                    "Synergy", plan, result);
        }
        fillFromCatalog("LOWER(type_line) LIKE '%land%' AND LOWER(type_line) NOT LIKE '%basic%'",
                Math.min(14, (int) Math.floor(landTarget * 0.4)), allowed, used, "Lands", null, result);
        addBasics(allowed, null, result);

        return new BuildResponse(result, "catalog", null, List.of(), List.of(), curveOf(result),
                List.of("EDHREC could not be reached, so this list comes from the local catalog by card text."));
    }

    /**
     * Adds catalog cards for one role. The SQL casts a wide net; {@link #serves} keeps only the cards that do the job
     * (graveyard exile is not removal, a punisher draw is not card draw), and the deck's plan picks among them.
     */
    private int topUpRole(String role, int need, Set<Character> allowed, Set<String> used, int maxCmc, DeckProfile plan,
            List<BuiltEntry> out) {
        if (need <= 0) return 0;
        String predicate = switch (role) {
            case "Ramp" -> "LOWER(type_line) NOT LIKE '%land%' AND cmc <= 4 AND (LOWER(oracle_text) LIKE '%add %' "
                    + "OR LOWER(oracle_text) LIKE '%search your library for%' OR LOWER(oracle_text) LIKE '%treasure%' "
                    + "OR LOWER(oracle_text) LIKE '%additional land%')";
            case "Card Draw" -> "LOWER(type_line) NOT LIKE '%land%' AND cmc <= " + Math.max(4, maxCmc - 1)
                    + " AND (LOWER(oracle_text) LIKE '%draw%' OR LOWER(oracle_text) LIKE '%investigate%' "
                    + "OR LOWER(oracle_text) LIKE '%exile the top%')";
            case "Removal" -> "LOWER(type_line) NOT LIKE '%land%' AND cmc <= 4 AND (LOWER(oracle_text) LIKE '%target%' "
                    + "OR LOWER(oracle_text) LIKE '%sacrifices%')";
            default -> "LOWER(type_line) NOT LIKE '%land%' AND (LOWER(oracle_text) LIKE '%all %' "
                    + "OR LOWER(oracle_text) LIKE '%each %')";
        };
        return fillFromCatalog(predicate, need, allowed, used, role, plan, out);
    }

    /** Whether a card does the job of a Wizard role. */
    static boolean serves(CardRecord card, String role) {
        if (role.equals("Lands")) return CardTags.isLand(card);
        if (role.equals("Synergy")) return !CardTags.isLand(card);
        if (CardTags.isLand(card)) return false;
        Set<String> roles = CardTags.roles(card);
        return switch (role) {
            case "Ramp" -> roles.contains("ramp") && card.cmc() <= 4;
            case "Card Draw" -> roles.contains("draw");
            case "Removal" -> roles.contains("removal") || roles.contains("counter");
            case "Board Wipes" -> roles.contains("wipe");
            default -> true;
        };
    }

    private int fillFromCatalog(String predicate, int max, Set<Character> allowed, Set<String> used, String role,
            DeckProfile plan, List<BuiltEntry> out) {
        if (max <= 0) return 0;
        String sql = "SELECT " + CardRepository.prefixedColumns("c", "")
                + " FROM cards c WHERE " + CardRepository.firstPrinting("c") + " AND " + BASE_FILTER + " AND " + predicate
                + " ORDER BY CASE WHEN LOWER(rarity) IN ('rare', 'mythic') THEN 0 ELSE 1 END, id DESC LIMIT 1500";
        List<CardRecord> pool = new ArrayList<>(jdbc.sql(sql).query((rs, row) -> CardRepository.read(rs, "")).list());
        pool = new ArrayList<>(tuner.legalCards("commander", pool));
        if (plan != null) {
            // Best fit for the commander's plan first; the SQL order (rares, then newest) breaks ties.
            Map<CardRecord, Integer> fit = new HashMap<>();
            pool.sort(Comparator.comparingInt((CardRecord c) -> -fit.computeIfAbsent(c, plan::synergy)));
        }
        int added = 0;
        for (CardRecord c : pool) {
            if (added >= max) break;
            if (!serves(c, role)) continue;
            if (!fitsIdentity(c.colorIdentity(), allowed)) continue;
            if (DeckPower.isGameChanger(c.name()) || DeckPower.isHighBracketOnly(c.name(), c.oracleText())) continue;
            if (!used.add(lower(c.name()))) continue;
            out.add(new BuiltEntry(CardView.of(c), 1, role, "Catalog", null, null, null, false));
            added++;
        }
        return added;
    }

    // ---------------------------------------------------------------- helpers

    private Optional<CardRecord> bestPrinting(String name) {
        return cards.findPlayablePrinting(name);
    }

    @SafeVarargs
    private static Optional<JsonNode> firstPresent(java.util.function.Supplier<Optional<JsonNode>>... tries) {
        for (var t : tries) {
            Optional<JsonNode> page = t.get();
            if (page.isPresent()) return page;
        }
        return Optional.empty();
    }

    private static boolean isLand(CardRecord card) {
        return CardTags.isLand(card);
    }

    private static String lower(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT);
    }

    private static Set<Character> parseColors(String raw) {
        Set<Character> set = new HashSet<>();
        if (raw == null) return set;
        for (char ch : raw.toUpperCase(Locale.ROOT).toCharArray()) {
            if ("WUBRG".indexOf(ch) >= 0) set.add(ch);
        }
        return set;
    }

    private static boolean fitsIdentity(String cardIdentity, Set<Character> allowed) {
        if (cardIdentity == null || cardIdentity.isBlank()) return true;
        for (char ch : cardIdentity.toUpperCase(Locale.ROOT).toCharArray()) {
            if ("WUBRG".indexOf(ch) >= 0 && !allowed.contains(ch)) return false;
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
            case "voltron", "equipment", "auras" -> "LOWER(type_line) LIKE '%equipment%' OR LOWER(type_line) LIKE '%aura%'";
            case "aristocrats", "sacrifice" -> "LOWER(oracle_text) LIKE '%sacrifice%' OR LOWER(oracle_text) LIKE '%dies%'";
            case "lifegain" -> "LOWER(oracle_text) LIKE '%gain%' AND LOWER(oracle_text) LIKE '%life%'";
            case "ramp", "landfall", "lands" -> "LOWER(oracle_text) LIKE '%add {%' OR LOWER(oracle_text) LIKE '%land%'";
            case "graveyard", "reanimator", "self-mill" -> "LOWER(oracle_text) LIKE '%graveyard%'";
            case "aggro", "combat" -> "LOWER(type_line) LIKE '%creature%' AND (LOWER(oracle_text) LIKE '%haste%' OR LOWER(oracle_text) LIKE '%attack%')";
            case "control" -> "LOWER(oracle_text) LIKE '%counter%' OR LOWER(oracle_text) LIKE '%destroy%'";
            case "counters", "plus-1-plus-1-counters" -> "LOWER(oracle_text) LIKE '%+1/+1 counter%'";
            default -> "LOWER(oracle_text) LIKE '%draw%' OR LOWER(type_line) LIKE '%creature%'";
        };
    }
}
