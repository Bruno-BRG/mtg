package com.manaforge.decks;

import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.cards.CardView;
import com.manaforge.prices.CardPrices;
import com.manaforge.web.ApiException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The Deck Wizard for 60-card formats. A metagame archetype builds from the recent top-8 lists of MTGTop8: the
 * tournament list closest to the archetype's consensus, or the consensus itself (each card at its average copy
 * count). Anything else (casual, a tribe, a deck around one card, colours and a plan) builds from the local catalog,
 * kept to the format's legal cards. Every list is priced from the card price table.
 */
@RestController
@RequestMapping("/api/decks/wizard/constructed")
class ConstructedWizardController {

    private static final Set<String> FORMATS = Set.of("standard", "pioneer", "modern", "pauper", "casual");
    private static final Map<Character, String> BASICS = Map.of(
            'W', "Plains", 'U', "Island", 'B', "Swamp", 'R', "Mountain", 'G', "Forest");
    private static final Set<String> BASIC_NAMES = Set.of(
            "plains", "island", "swamp", "mountain", "forest", "wastes", "snow-covered plains", "snow-covered island",
            "snow-covered swamp", "snow-covered mountain", "snow-covered forest");

    /** The archetypes shown with a card on the landing; the rest are listed by name. */
    private static final int KEY_CARDS = 12;

    private final MetagameClient meta;
    private final ArchetypeCards archetypeCards;
    private final CardRepository cards;
    private final DeckTuner tuner;
    private final CardPrices prices;
    private final JdbcClient jdbc;

    ConstructedWizardController(
            MetagameClient meta,
            ArchetypeCards archetypeCards,
            CardRepository cards,
            DeckTuner tuner,
            CardPrices prices,
            JdbcClient jdbc) {
        this.meta = meta;
        this.archetypeCards = archetypeCards;
        this.cards = cards;
        this.tuner = tuner;
        this.prices = prices;
        this.jdbc = jdbc;
    }

    /** keyCard is null until the archetype's card has been read; pending says some of the top archetypes still wait. */
    record ArchetypeView(long id, long meta, String name, String category, int share, CardView keyCard) {}

    record ArchetypesResponse(String format, List<ArchetypeView> archetypes, boolean available, boolean pending) {}

    record BuildRequest(
            String format,
            Long archetypeId,
            Long meta,
            String archetypeName,
            String mode,
            Boolean sideboard,
            String colors,
            String plan,
            String tribe,
            Long keyCardId,
            Integer lands,
            Integer curve,
            Double budget) {}

    record Entry(CardView card, int quantity, String zone, String role, Double inclusion, Double averageCopies, Double price) {}

    record BuildResponse(
            List<Entry> entries,
            String source,
            String name,
            int decksSampled,
            Double totalPrice,
            Map<String, Integer> curve,
            List<String> notes) {}

    @GetMapping("/archetypes")
    ArchetypesResponse archetypes(@RequestParam("format") String format) {
        String f = format.toLowerCase(Locale.ROOT);
        List<MetagameClient.Archetype> list = meta.archetypes(f).stream()
                .sorted(Comparator.comparingInt(MetagameClient.Archetype::share).reversed()
                        .thenComparing(MetagameClient.Archetype::name))
                .toList();
        boolean pending = archetypeCards.warm(f, list.stream().limit(KEY_CARDS).toList());
        List<ArchetypeView> views = list.stream()
                .map(a -> new ArchetypeView(a.id(), a.meta(), a.name(), a.category(), a.share(),
                        archetypeCards.cardOf(f, a.id()).orElse(null)))
                .toList();
        return new ArchetypesResponse(f, views, !views.isEmpty(), pending);
    }

    @PostMapping("/build")
    BuildResponse build(@RequestBody BuildRequest req) {
        String format = req.format() == null ? "" : req.format().toLowerCase(Locale.ROOT);
        if (!FORMATS.contains(format)) {
            throw ApiException.of(HttpStatus.UNPROCESSABLE_ENTITY, "The Wizard builds Standard, Pioneer, Modern, Pauper and Casual decks.");
        }
        BuildResponse built = req.archetypeId() != null && req.meta() != null
                ? fromMetagame(format, req)
                : fromCatalog(format, req);
        return priced(built, req.budget());
    }

    // ---------------------------------------------------------------- metagame

    private BuildResponse fromMetagame(String format, BuildRequest req) {
        List<MetagameClient.DeckList> decks = meta.decks(format, req.archetypeId(), req.meta(), 4);
        if (decks.isEmpty()) {
            throw ApiException.of(HttpStatus.BAD_GATEWAY, "MTGTop8 could not be reached for this archetype. Try again in a minute.");
        }
        boolean tournament = "tournament".equalsIgnoreCase(req.mode());
        Map<String, Double> mainFreq = frequency(decks, true);
        Map<String, Double> sideFreq = frequency(decks, false);
        Map<String, Integer> main;
        Map<String, Integer> side;
        if (tournament) {
            MetagameClient.DeckList anchor = decks.stream()
                    .max(Comparator.comparingDouble(d -> d.mainboard().stream()
                            .mapToDouble(l -> mainFreq.getOrDefault(key(l.name()), 0.0)).sum()))
                    .orElseThrow();
            main = toMap(anchor.mainboard());
            side = toMap(anchor.sideboard());
        } else {
            main = consensus(decks, true, 60);
            side = consensus(decks, false, 15);
        }
        if (Boolean.FALSE.equals(req.sideboard())) side = Map.of();

        List<Entry> entries = new ArrayList<>();
        List<String> notes = new ArrayList<>();
        Map<String, Double> avgMain = averages(decks, true);
        Map<String, Double> avgSide = averages(decks, false);
        addResolved(format, main, "mainboard", mainFreq, avgMain, entries, notes);
        addResolved(format, side, "sideboard", sideFreq, avgSide, entries, notes);
        String name = req.archetypeName() == null ? "Metagame deck" : req.archetypeName();
        notes.addFirst((tournament ? "The tournament list closest to the consensus of " : "Consensus of ")
                + decks.size() + " recent top-8 " + name + " decks on MTGTop8.");
        return new BuildResponse(entries, "mtgtop8", name, decks.size(), null, curveOf(entries), notes);
    }

    private void addResolved(
            String format,
            Map<String, Integer> lines,
            String zone,
            Map<String, Double> freq,
            Map<String, Double> avg,
            List<Entry> out,
            List<String> notes) {
        List<CardRecord> found = new ArrayList<>();
        Map<String, Integer> qty = new LinkedHashMap<>();
        for (Map.Entry<String, Integer> line : lines.entrySet()) {
            Optional<CardRecord> card = cards.findPlayablePrinting(line.getKey());
            if (card.isEmpty()) {
                notes.add(line.getKey() + " is not in the card catalog yet, so it was left out.");
                continue;
            }
            found.add(card.get());
            qty.put(card.get().name(), line.getValue());
        }
        Set<String> legal = new HashSet<>();
        for (CardRecord c : tuner.legalCards(format, found)) legal.add(c.name());
        for (CardRecord c : found) {
            if (!legal.contains(c.name())) {
                notes.add(c.name() + " is not legal in " + format + " at this Forge version, so it was left out.");
                continue;
            }
            String k = key(c.name());
            out.add(new Entry(CardView.of(c), qty.get(c.name()), zone, roleOf(c), freq.get(k), avg.get(k), null));
        }
    }

    private static Map<String, Double> frequency(List<MetagameClient.DeckList> decks, boolean main) {
        Map<String, Double> out = new HashMap<>();
        for (MetagameClient.DeckList d : decks) {
            Set<String> seen = new HashSet<>();
            for (MetagameClient.DeckLine l : main ? d.mainboard() : d.sideboard()) {
                if (seen.add(key(l.name()))) out.merge(key(l.name()), 1.0 / decks.size(), Double::sum);
            }
        }
        return out;
    }

    private static Map<String, Double> averages(List<MetagameClient.DeckList> decks, boolean main) {
        Map<String, Double> out = new HashMap<>();
        for (MetagameClient.DeckList d : decks) {
            for (MetagameClient.DeckLine l : main ? d.mainboard() : d.sideboard()) {
                out.merge(key(l.name()), (double) l.quantity() / decks.size(), Double::sum);
            }
        }
        return out;
    }

    /** Each card at its average copy count, then nudged one copy at a time to the exact size. */
    private static Map<String, Integer> consensus(List<MetagameClient.DeckList> decks, boolean main, int size) {
        Map<String, Double> avg = new LinkedHashMap<>();
        Map<String, String> display = new HashMap<>();
        for (MetagameClient.DeckList d : decks) {
            for (MetagameClient.DeckLine l : main ? d.mainboard() : d.sideboard()) {
                avg.merge(key(l.name()), (double) l.quantity() / decks.size(), Double::sum);
                display.putIfAbsent(key(l.name()), l.name());
            }
        }
        Map<String, Integer> qty = new LinkedHashMap<>();
        avg.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                .forEach(e -> {
                    int q = (int) Math.round(e.getValue());
                    if (q > 0) qty.put(e.getKey(), Math.min(q, BASIC_NAMES.contains(e.getKey()) ? 30 : 4));
                });
        int total = qty.values().stream().mapToInt(Integer::intValue).sum();
        while (total > size) {
            // Take a copy from the card furthest above its average.
            String worst = qty.keySet().stream()
                    .max(Comparator.comparingDouble(k -> qty.get(k) - avg.get(k)))
                    .orElseThrow();
            if (qty.merge(worst, -1, Integer::sum) <= 0) qty.remove(worst);
            total--;
        }
        while (total < size) {
            String best = avg.keySet().stream()
                    .filter(k -> qty.getOrDefault(k, 0) < (BASIC_NAMES.contains(k) ? 30 : 4))
                    .max(Comparator.comparingDouble(k -> avg.get(k) - qty.getOrDefault(k, 0)))
                    .orElse(null);
            if (best == null) break;
            qty.merge(best, 1, Integer::sum);
            total++;
        }
        Map<String, Integer> out = new LinkedHashMap<>();
        qty.forEach((k, v) -> out.put(display.get(k), v));
        return out;
    }

    private static Map<String, Integer> toMap(List<MetagameClient.DeckLine> lines) {
        Map<String, Integer> out = new LinkedHashMap<>();
        for (MetagameClient.DeckLine l : lines) out.merge(l.name(), l.quantity(), Integer::sum);
        return out;
    }

    // ---------------------------------------------------------------- catalog

    private static final String PLAYABLE =
            "LOWER(type_line) NOT IN (" + CardRepository.NOT_GAME_TYPES + ") AND LOWER(type_line) NOT LIKE '%token%' "
                    + "AND LOWER(type_line) NOT LIKE '%conspiracy%' AND LOWER(type_line) NOT LIKE '%scheme%' "
                    + "AND LOWER(set_code) NOT IN ('cmb1', 'cmb2', 'mb2', 'unk', 'ugl', 'unh', 'ust', 'und', 'unf') "
                    + "AND image_normal IS NOT NULL AND image_normal <> '' ";

    private BuildResponse fromCatalog(String format, BuildRequest req) {
        Set<Character> colors = new HashSet<>();
        for (char ch : (req.colors() == null ? "" : req.colors().toUpperCase(Locale.ROOT)).toCharArray()) {
            if ("WUBRG".indexOf(ch) >= 0) colors.add(ch);
        }
        Optional<CardRecord> key = req.keyCardId() == null ? Optional.empty() : cards.findById(req.keyCardId());
        if (colors.isEmpty() && key.isPresent()) {
            for (char ch : key.get().colorIdentity().toUpperCase(Locale.ROOT).toCharArray()) {
                if ("WUBRG".indexOf(ch) >= 0) colors.add(ch);
            }
        }
        if (colors.isEmpty()) {
            throw ApiException.of(HttpStatus.UNPROCESSABLE_ENTITY, "Pick at least one colour or a card to build around.");
        }
        String plan = req.plan() == null ? "midrange" : req.plan().toLowerCase(Locale.ROOT);
        int lands = req.lands() != null ? Math.clamp(req.lands(), 16, 28)
                : switch (plan) {
                    case "aggro", "burn", "tokens", "tribal" -> 22;
                    case "control", "ramp", "mill" -> 26;
                    default -> 24;
                };
        int spells = 60 - lands;
        int maxCmc = switch (plan) {
            case "aggro", "burn" -> 3;
            case "control", "ramp" -> 7;
            default -> 5;
        };
        if (req.curve() != null) maxCmc = Math.clamp(req.curve(), 2, 8);

        Map<String, Integer> picked = new LinkedHashMap<>();
        Map<String, CardRecord> records = new HashMap<>();
        Map<String, String> roles = new HashMap<>();
        List<String> notes = new ArrayList<>();
        boolean singleton = false;

        key.ifPresent(k -> {
            int copies = k.typeLine().toLowerCase(Locale.ROOT).contains("legendary") ? 3 : 4;
            picked.put(k.name(), copies);
            records.put(k.name(), k);
            roles.put(k.name(), "Key card");
        });
        // The key card's themes and tribe rank the catalog, so the deck is built around it and not beside it.
        DeckProfile keyPlan = key.map(k -> DeckProfile.seed(k, format)).orElse(null);

        // Slots by job: the plan's threats and engines, then interaction and card flow.
        int removal = switch (plan) {
            case "aggro", "tribal", "tokens" -> 6;
            case "control" -> 10;
            case "burn" -> 14;
            default -> 8;
        };
        int draw = plan.equals("control") || plan.equals("mill") ? 6 : plan.equals("aggro") ? 0 : 3;
        int ramp = plan.equals("ramp") ? 8 : 0;

        fill(format, colors, maxCmc, "(" + removalSql() + ")", removal, "Removal", picked, records, roles, singleton, keyPlan);
        fill(format, colors, maxCmc, "(" + drawSql() + ")", draw, "Card draw", picked, records, roles, singleton, keyPlan);
        if (ramp > 0) {
            fill(format, colors, 4, "(LOWER(oracle_text) LIKE '%add {%' OR LOWER(oracle_text) LIKE '%search your library for a basic land%')",
                    ramp, "Ramp", picked, records, roles, singleton, keyPlan);
        }
        String planSql = planSql(plan, req.tribe(), key.orElse(null));
        int left = spells - total(picked);
        fill(format, colors, maxCmc, planSql, left, "Game plan", picked, records, roles, singleton, keyPlan);
        left = spells - total(picked);
        if (left > 0) {
            fill(format, colors, maxCmc, "LOWER(type_line) LIKE '%creature%'", left, "Game plan", picked, records, roles, singleton, keyPlan);
        }

        // Lands: on-colour duals first for two or more colours, then basics by pip weight.
        if (colors.size() >= 2) {
            fillLands(format, colors, Math.min(8, lands / 3), picked, records, roles);
        }
        int basicsNeeded = 60 - total(picked);
        Map<Character, Integer> pips = new HashMap<>();
        for (Map.Entry<String, Integer> e : picked.entrySet()) {
            String cost = records.get(e.getKey()).manaCost() == null ? "" : records.get(e.getKey()).manaCost();
            for (char ch : cost.toUpperCase(Locale.ROOT).toCharArray()) {
                if (colors.contains(ch)) pips.merge(ch, e.getValue(), Integer::sum);
            }
        }
        List<Character> order = colors.stream().sorted().toList();
        int totalPips = order.stream().mapToInt(c -> pips.getOrDefault(c, 1)).sum();
        int remaining = basicsNeeded;
        for (int i = 0; i < order.size() && remaining > 0; i++) {
            char c = order.get(i);
            int q = i == order.size() - 1 ? remaining
                    : Math.max(1, (int) Math.round(basicsNeeded * (double) pips.getOrDefault(c, 1) / totalPips));
            q = Math.min(q, remaining);
            remaining -= q;
            int copies = q;
            cards.findPlayablePrinting(BASICS.get(c)).ifPresent(b -> {
                picked.merge(b.name(), copies, Integer::sum);
                records.put(b.name(), b);
                roles.put(b.name(), "Lands");
            });
        }

        List<Entry> entries = new ArrayList<>();
        picked.forEach((name, q) -> entries.add(new Entry(CardView.of(records.get(name)), q, "mainboard", roles.get(name), null, null, null)));
        notes.add("Built from the card catalog for a " + plan + " plan in " + colorWord(colors)
                + (req.tribe() != null && !req.tribe().isBlank() ? " (" + req.tribe() + ")" : "")
                + ". No metagame data is used, so check the list before a tournament.");
        String name = key.map(k -> shortName(k.name()) + " " + capital(plan)).orElse(colorWord(colors) + " " + capital(plan));
        return new BuildResponse(entries, "catalog", name, 0, null, curveOf(entries), notes);
    }

    private void fill(
            String format, Set<Character> colors, int maxCmc, String predicate, int need, String role,
            Map<String, Integer> picked, Map<String, CardRecord> records, Map<String, String> roles, boolean singleton,
            DeckProfile keyPlan) {
        if (need <= 0) return;
        int got = 0;
        boolean checked = role.equals("Removal") || role.equals("Card draw");
        List<CardRecord> pool = candidates(format, colors, maxCmc, predicate, picked.keySet());
        if (keyPlan != null) {
            // Best fit with the key card first; the colour and rarity order breaks ties.
            Map<CardRecord, Integer> fit = new HashMap<>();
            pool.sort(Comparator.comparingInt((CardRecord c) -> -fit.computeIfAbsent(c, keyPlan::synergy)));
        }
        for (CardRecord c : pool) {
            if (got >= need) break;
            // The SQL only narrows the pool: graveyard exile, punisher draws and the like are not the role.
            if (checked && !has(c, role)) continue;
            int copies = singleton || c.typeLine().toLowerCase(Locale.ROOT).contains("legendary") ? Math.min(2, need - got) : Math.min(4, need - got);
            if (copies <= 0) break;
            picked.put(c.name(), copies);
            records.put(c.name(), c);
            roles.put(c.name(), role);
            got += copies;
        }
    }

    /** Legal nonland cards in the colours that match the predicate, best first, skipping the names given. */
    private List<CardRecord> candidates(String format, Set<Character> colors, int maxCmc, String predicate, Set<String> skip) {
        String sql = "SELECT " + CardRepository.prefixedColumns("c", "") + " FROM cards c WHERE " + CardRepository.firstPrinting("c") + " AND " + PLAYABLE
                + " AND LOWER(type_line) NOT LIKE '%land%' AND cmc <= " + maxCmc + " AND cmc >= 1 AND (" + predicate + ")"
                + commonsOnly(format)
                + " ORDER BY CASE LOWER(rarity) WHEN 'mythic' THEN 0 WHEN 'rare' THEN 1 WHEN 'uncommon' THEN 2 ELSE 3 END, "
                + "id DESC LIMIT 1500";
        List<CardRecord> pool = jdbc.sql(sql).query((rs, row) -> CardRepository.read(rs, "")).list();
        List<CardRecord> inColors = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (CardRecord c : pool) {
            if (!fits(c.colorIdentity(), colors) || !seen.add(c.name()) || skip.contains(c.name())) continue;
            inColors.add(c);
        }
        List<CardRecord> legal = new ArrayList<>(tuner.legalCards(format, inColors.subList(0, Math.min(inColors.size(), 400))));
        // Cards in the deck's colours before colourless filler, rares before commons, cheaper on ties.
        legal.sort(Comparator.comparingInt((CardRecord c) -> c.colorIdentity().isBlank() ? 1 : 0)
                .thenComparingInt(c -> "mythic".equalsIgnoreCase(c.rarity()) || "rare".equalsIgnoreCase(c.rarity()) ? 0 : 1)
                .thenComparingDouble(CardRecord::cmc));
        return legal;
    }

    // ---------------------------------------------------------------- tune a 60-card deck

    record TuneCard(long cardId, int quantity) {}

    record TuneRequest(
            String format,
            List<TuneCard> cards,
            Long archetypeId,
            Long meta,
            Integer lands,
            Integer creatures,
            Integer removal,
            Integer draw,
            Integer curveTop) {}

    record TuneAdd(CardView card, int quantity, String role, String reason, Double averageCopies) {}

    record TuneRemove(long cardId, String name, int quantity, String role, String reason) {}

    record TuneResponse(List<TuneAdd> adds, List<TuneRemove> removes, Map<String, Integer> current, String colors,
            double averageMv, double archetypeMatch) {}

    private static final class Held {
        final CardRecord card;
        int quantity;
        final double score;

        Held(CardRecord card, int quantity, double score) {
            this.card = card;
            this.quantity = quantity;
            this.score = score;
        }
    }

    private static boolean isLandCard(CardRecord c) {
        return CardTags.isLand(c);
    }

    /** Whether the card serves a goal, read through {@link CardTags#roles} like every other deck tool. */
    static boolean has(CardRecord c, String goal) {
        if (goal.equals("Lands")) return isLandCard(c);
        if (isLandCard(c)) return false;
        Set<String> roles = CardTags.roles(c);
        return switch (goal) {
            case "Creatures" -> CardTags.isCreature(c);
            case "Removal" -> roles.contains("removal") || roles.contains("wipe") || roles.contains("counter");
            case "Card draw" -> roles.contains("draw");
            default -> false;
        };
    }

    private static String predicateFor(String goal) {
        return switch (goal) {
            case "Creatures" -> "LOWER(type_line) LIKE '%creature%'";
            case "Removal" -> removalSql();
            case "Card draw" -> drawSql();
            default -> "1=1";
        };
    }

    /**
     * Swaps that move a 60-card deck toward its goals (lands, creatures, removal, card draw, curve top) and,
     * when an archetype is named, toward that archetype's recent top-8 lists. Copies move one at a time, the
     * deck keeps its size, and the browser applies the proposal through the deck card endpoints.
     */
    @PostMapping("/tune")
    TuneResponse tune(@RequestBody TuneRequest req) {
        String format = req.format() == null ? "casual" : req.format().toLowerCase(Locale.ROOT);
        if (!FORMATS.contains(format)) format = "casual";

        // The archetype's average copies per card, when one is named.
        Map<String, Double> archetype = new HashMap<>();
        if (req.archetypeId() != null && req.meta() != null) {
            archetype.putAll(averages(meta.decks(format, req.archetypeId(), req.meta(), 4), true));
        }

        Map<String, Held> deck = new LinkedHashMap<>();
        int size = 0;
        if (req.cards() != null) {
            for (TuneCard tc : req.cards()) {
                if (tc.quantity() <= 0) continue;
                Optional<CardRecord> card = cards.findById(tc.cardId());
                if (card.isEmpty()) continue;
                size += tc.quantity();
                Held h = deck.get(card.get().name());
                if (h != null) h.quantity += tc.quantity();
                else deck.put(card.get().name(), new Held(card.get(), tc.quantity(), archetype.getOrDefault(key(card.get().name()), 0.0)));
            }
        }
        Set<Character> colors = new HashSet<>();
        for (Held h : deck.values()) {
            if (isLandCard(h.card)) continue;
            for (char ch : h.card.colorIdentity().toUpperCase(Locale.ROOT).toCharArray()) {
                if ("WUBRG".indexOf(ch) >= 0) colors.add(ch);
            }
        }

        Map<String, TuneAdd> adds = new LinkedHashMap<>();
        Map<String, TuneRemove> removes = new LinkedHashMap<>();
        Set<String> touched = new HashSet<>();

        // Archetype cards resolved once, best (most copies on average) first.
        List<CardRecord> archetypePool = new ArrayList<>();
        if (!archetype.isEmpty()) {
            List<CardRecord> found = new ArrayList<>();
            archetype.entrySet().stream()
                    .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                    .forEach(e -> cards.findPlayablePrinting(e.getKey()).ifPresent(found::add));
            archetypePool.addAll(tuner.legalCards(format, found));
        }

        java.util.function.BiFunction<java.util.function.Predicate<Held>, String, Boolean> removeOne = (pred, reason) -> {
            Held worst = null;
            for (Held h : deck.values()) {
                if (h.quantity <= 0 || adds.containsKey(h.card.name()) || !pred.test(h)) continue;
                boolean basic = BASIC_NAMES.contains(key(h.card.name()));
                boolean worstBasic = worst != null && BASIC_NAMES.contains(key(worst.card.name()));
                // Lowest archetype score first, then the card with the fewest copies (the least committed), then the dearest.
                if (worst == null || (basic && !worstBasic)
                        || (basic == worstBasic && (h.score < worst.score
                        || (h.score == worst.score && (h.quantity < worst.quantity
                        || (h.quantity == worst.quantity && h.card.cmc() > worst.card.cmc())))))) {
                    worst = h;
                }
            }
            if (worst == null) return false;
            worst.quantity--;
            TuneRemove prev = removes.get(worst.card.name());
            removes.put(worst.card.name(), new TuneRemove(worst.card.id(), worst.card.name(),
                    prev == null ? 1 : prev.quantity() + 1, roleOf(worst.card), prev == null ? reason : prev.reason()));
            return true;
        };

        String fmt = format;
        java.util.function.BiFunction<String, String, Boolean> addOne = (goal, reason) -> {
            int maxCmc = req.curveTop() == null ? 8 : req.curveTop();
            // 1. Top up a card the deck already plays, if the archetype plays more copies of it.
            for (CardRecord c : archetypePool) {
                if (!"Any".equals(goal) && !has(c, goal)) continue;
                if (!isLandCard(c) && c.cmc() > maxCmc) continue;
                if (removes.containsKey(c.name())) continue;
                Held h = deck.get(c.name());
                int have = (h == null ? 0 : h.quantity) + (adds.containsKey(c.name()) ? adds.get(c.name()).quantity() : 0);
                double want = archetype.getOrDefault(key(c.name()), 0.0);
                if (have >= 4 || have >= Math.ceil(want)) continue;
                putAdd(adds, c, reason + " · the archetype plays " + String.format(Locale.ROOT, "%.1f", want), want);
                return true;
            }
            // 2. A new card from the catalog that does the job.
            if ("Lands".equals(goal)) {
                Character fewest = colors.stream().min(Comparator.comparingInt(ch -> {
                    Held b = deck.get(BASICS.get(ch));
                    return b == null ? 0 : b.quantity;
                })).orElse(null);
                if (fewest == null) return false;
                Optional<CardRecord> basic = cards.findPlayablePrinting(BASICS.get(fewest));
                basic.ifPresent(b -> putAdd(adds, b, reason, null));
                return basic.isPresent();
            }
            // Copies of a card just added first, so new cards come in sets.
            for (TuneAdd a : adds.values()) {
                if (a.quantity() < 4 && a.averageCopies() == null && ("Any".equals(goal) || has(cards.findById(a.card().id()).orElseThrow(), goal))
                        && !a.card().typeLine().toLowerCase(Locale.ROOT).contains("land")) {
                    putAdd(adds, cards.findById(a.card().id()).orElseThrow(), reason, null);
                    return true;
                }
            }
            Set<String> skip = new HashSet<>(deck.keySet());
            skip.addAll(adds.keySet());
            skip.addAll(removes.keySet());
            List<CardRecord> pool = candidates(fmt, colors.isEmpty() ? Set.of('W', 'U', 'B', 'R', 'G') : colors,
                    Math.min(maxCmc, 8), predicateFor("Any".equals(goal) ? "Creatures" : goal), skip);
            if (pool.isEmpty()) return false;
            putAdd(adds, pool.getFirst(), reason, null);
            return true;
        };

        // Curve: cards above the curve top go first.
        if (req.curveTop() != null) {
            touched.add("Curve");
            while (removeOne.apply(h -> !isLandCard(h.card) && h.card.cmc() > req.curveTop(), "Above your curve top of " + req.curveTop())) {}
        }

        Map<String, Integer> goals = new LinkedHashMap<>();
        if (req.lands() != null) goals.put("Lands", req.lands());
        if (req.creatures() != null) goals.put("Creatures", req.creatures());
        if (req.removal() != null) goals.put("Removal", req.removal());
        if (req.draw() != null) goals.put("Card draw", req.draw());
        for (Map.Entry<String, Integer> g : goals.entrySet()) {
            String goal = g.getKey();
            touched.add(goal);
            int have = count(deck, adds, goal);
            int delta = g.getValue() - have;
            for (int i = 0; i < delta; i++) {
                if (!addOne.apply(goal, "More " + goal.toLowerCase(Locale.ROOT))) break;
            }
            for (int i = 0; i < -delta; i++) {
                if (!removeOne.apply(h -> has(h.card, goal), "Fewer " + goal.toLowerCase(Locale.ROOT))) break;
            }
        }

        // Keep the size.
        int net = adds.values().stream().mapToInt(TuneAdd::quantity).sum() - removes.values().stream().mapToInt(TuneRemove::quantity).sum();
        for (int i = 0; i < net; i++) {
            boolean ok = removeOne.apply(h -> !isLandCard(h.card) && touched.stream().noneMatch(t -> has(h.card, t)), "Makes room")
                    || removeOne.apply(h -> !isLandCard(h.card) || !touched.contains("Lands"), "Makes room");
            if (!ok) break;
        }
        for (int i = 0; i < -net; i++) {
            if (!addOne.apply("Any", "Fills the slot")) break;
        }

        Map<String, Integer> current = new LinkedHashMap<>();
        for (String g : List.of("Lands", "Creatures", "Removal", "Card draw")) current.put(g, count(deck, Map.of(), g));
        int top = 0;
        double mvSum = 0;
        int nonland = 0;
        for (Held h : deck.values()) {
            if (h.quantity <= 0 || isLandCard(h.card)) continue;
            top = Math.max(top, (int) Math.round(h.card.cmc()));
            mvSum += h.card.cmc() * h.quantity;
            nonland += h.quantity;
        }
        current.put("Curve top", top);
        current.put("Size", size);
        double match = 0;
        if (!archetype.isEmpty() && size > 0) {
            int shared = 0;
            for (Held h : deck.values()) shared += Math.min(h.quantity, (int) Math.round(archetype.getOrDefault(key(h.card.name()), 0.0)));
            match = (double) shared / size;
        }
        StringBuilder cs = new StringBuilder();
        colors.stream().sorted().forEach(cs::append);
        return new TuneResponse(new ArrayList<>(adds.values()), new ArrayList<>(removes.values()), current, cs.toString(),
                nonland == 0 ? 0 : mvSum / nonland, match);
    }

    private static void putAdd(Map<String, TuneAdd> adds, CardRecord c, String reason, Double avg) {
        TuneAdd prev = adds.get(c.name());
        adds.put(c.name(), new TuneAdd(CardView.of(c), prev == null ? 1 : prev.quantity() + 1, roleOf(c),
                prev == null ? reason : prev.reason(), prev == null ? avg : prev.averageCopies()));
    }

    private int count(Map<String, Held> deck, Map<String, TuneAdd> adds, String goal) {
        int n = 0;
        for (Held h : deck.values()) if (has(h.card, goal)) n += h.quantity;
        for (TuneAdd a : adds.values()) {
            if (cards.findById(a.card().id()).map(c -> has(c, goal)).orElse(false)) n += a.quantity();
        }
        return n;
    }

    private void fillLands(String format, Set<Character> colors, int need, Map<String, Integer> picked,
            Map<String, CardRecord> records, Map<String, String> roles) {
        String sql = "SELECT " + CardRepository.prefixedColumns("c", "") + " FROM cards c WHERE " + CardRepository.firstPrinting("c") + " AND " + PLAYABLE
                + " AND LOWER(type_line) LIKE '%land%' AND LOWER(type_line) NOT LIKE '%basic%'" + commonsOnly(format) + " LIMIT 4000";
        List<CardRecord> pool = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (CardRecord c : jdbc.sql(sql).query((rs, row) -> CardRepository.read(rs, "")).list()) {
            if (!seen.add(c.name()) || !fits(c.colorIdentity(), colors)) continue;
            // Lands that make at least two of the deck's colours.
            int makes = 0;
            for (char ch : colors) if (c.oracleText().contains("{" + ch + "}")) makes++;
            if (makes >= 2) pool.add(c);
        }
        List<CardRecord> legal = new ArrayList<>(tuner.legalCards(format, pool));
        legal.sort(Comparator.comparingInt((CardRecord c) -> c.oracleText().toLowerCase(Locale.ROOT).contains("enters tapped")
                || c.oracleText().toLowerCase(Locale.ROOT).contains("enters the battlefield tapped") ? 1 : 0));
        int got = 0;
        for (CardRecord c : legal) {
            if (got >= need) break;
            int copies = Math.min(4, need - got);
            picked.put(c.name(), copies);
            records.put(c.name(), c);
            roles.put(c.name(), "Lands");
            got += copies;
        }
    }

    /** Pauper plays cards printed at common. Forge checks it too, but only once it has loaded. */
    private static String commonsOnly(String format) {
        return "pauper".equals(format)
                ? " AND EXISTS (SELECT 1 FROM cards p WHERE p.name = c.name AND LOWER(p.rarity) = 'common')"
                : "";
    }

    private static String removalSql() {
        return "LOWER(oracle_text) LIKE '%destroy target%' OR LOWER(oracle_text) LIKE '%exile target%' "
                + "OR LOWER(oracle_text) LIKE '%damage to any target%' OR LOWER(oracle_text) LIKE '%damage to target creature%' "
                + "OR LOWER(oracle_text) LIKE '%counter target%' OR LOWER(oracle_text) LIKE '%target creature gets -%' "
                + "OR LOWER(oracle_text) LIKE '%fights%' OR LOWER(oracle_text) LIKE '%damage to target%' "
                + "OR LOWER(oracle_text) LIKE '%sacrifices a creature%' OR LOWER(oracle_text) LIKE '%to its owner''s hand%'";
    }

    /** A wide net in SQL; {@link #has} decides which cards really draw. Surveil filters draws, it draws no card. */
    private static String drawSql() {
        return "LOWER(oracle_text) LIKE '%draw%' OR LOWER(oracle_text) LIKE '%investigate%' "
                + "OR (LOWER(oracle_text) LIKE '%exile the top%' AND LOWER(oracle_text) LIKE '%you may play%')";
    }

    private static String planSql(String plan, String tribe, CardRecord key) {
        if (tribe != null && !tribe.isBlank()) {
            String t = tribe.toLowerCase(Locale.ROOT).replaceAll("[^a-z -]", "");
            return "(LOWER(type_line) LIKE '%" + t + "%' OR LOWER(oracle_text) LIKE '%" + t + "%')";
        }
        if (key != null) {
            // Cards that share the key card's words: its types and the mechanics it names.
            List<String> words = new ArrayList<>();
            for (String w : (key.typeLine() + " " + key.keywords()).toLowerCase(Locale.ROOT).split("[^a-z+/]+")) {
                if (w.length() > 4 && !Set.of("legendary", "creature", "artifact", "enchantment", "instant", "sorcery").contains(w)) {
                    words.add(w);
                }
            }
            String o = key.oracleText().toLowerCase(Locale.ROOT);
            for (String hook : List.of("token", "counter", "sacrifice", "graveyard", "artifact", "enchantment", "life",
                    "instant", "flying", "discard", "draw", "landfall", "attack", "dies", "mill")) {
                if (o.contains(hook)) words.add(hook);
            }
            if (words.isEmpty()) return "LOWER(type_line) LIKE '%creature%'";
            return "(" + String.join(" OR ", words.stream().distinct().limit(8)
                    .map(w -> "LOWER(oracle_text) LIKE '%" + w + "%' OR LOWER(type_line) LIKE '%" + w + "%'").toList()) + ")";
        }
        return switch (plan) {
            case "aggro" -> "LOWER(type_line) LIKE '%creature%' AND (LOWER(oracle_text) LIKE '%haste%' OR LOWER(oracle_text) LIKE '%attack%' OR LOWER(oracle_text) LIKE '%prowess%' OR cmc <= 2)";
            case "burn" -> "(LOWER(oracle_text) LIKE '%damage to any target%' OR LOWER(oracle_text) LIKE '%damage to each opponent%' OR LOWER(oracle_text) LIKE '%damage to target player%')";
            case "control" -> "(LOWER(type_line) LIKE '%instant%' OR LOWER(oracle_text) LIKE '%counter target%' OR LOWER(oracle_text) LIKE '%destroy all%' OR LOWER(type_line) LIKE '%planeswalker%')";
            case "tokens" -> "LOWER(oracle_text) LIKE '%create%token%'";
            case "ramp" -> "(cmc >= 5 AND LOWER(type_line) LIKE '%creature%') OR LOWER(oracle_text) LIKE '%add {%'";
            case "mill" -> "LOWER(oracle_text) LIKE '%mill%'";
            case "lifegain" -> "LOWER(oracle_text) LIKE '%gain%life%'";
            case "artifacts" -> "(LOWER(type_line) LIKE '%artifact%' OR LOWER(oracle_text) LIKE '%artifact%')";
            case "spells" -> "(LOWER(type_line) LIKE '%instant%' OR LOWER(type_line) LIKE '%sorcery%' OR LOWER(oracle_text) LIKE '%prowess%')";
            case "graveyard" -> "LOWER(oracle_text) LIKE '%graveyard%'";
            case "counters" -> "LOWER(oracle_text) LIKE '%+1/+1 counter%'";
            case "sacrifice" -> "(LOWER(oracle_text) LIKE '%sacrifice%' OR LOWER(oracle_text) LIKE '%dies%')";
            case "flyers" -> "LOWER(type_line) LIKE '%creature%' AND LOWER(oracle_text) LIKE '%flying%'";
            case "enchantments" -> "(LOWER(type_line) LIKE '%enchantment%' OR LOWER(oracle_text) LIKE '%enchantment%')";
            default -> "LOWER(type_line) LIKE '%creature%' OR LOWER(type_line) LIKE '%planeswalker%'";
        };
    }

    // ---------------------------------------------------------------- shared

    private BuildResponse priced(BuildResponse b, Double budget) {
        List<String> names = b.entries().stream().map(e -> e.card().name()).distinct().toList();
        Map<String, Double> usd;
        try {
            usd = prices.usd(names);
        } catch (RuntimeException ex) {
            usd = Map.of();
        }
        double total = 0;
        boolean any = false;
        List<Entry> out = new ArrayList<>();
        for (Entry e : b.entries()) {
            Double p = usd.get(e.card().name());
            if (p != null && !BASIC_NAMES.contains(key(e.card().name()))) {
                total += p * e.quantity();
                any = true;
            }
            out.add(new Entry(e.card(), e.quantity(), e.zone(), e.role(), e.inclusion(), e.averageCopies(), p));
        }
        List<String> notes = new ArrayList<>(b.notes());
        if (budget != null && any && total > budget) {
            notes.add(String.format(Locale.ROOT, "About $%.0f, over the $%.0f budget. The priciest cards are marked.", total, budget));
        }
        return new BuildResponse(out, b.source(), b.name(), b.decksSampled(), any ? total : null, b.curve(), notes);
    }

    static String roleOf(CardRecord c) {
        String t = c.typeLine().toLowerCase(Locale.ROOT);
        if (CardTags.isLand(c)) return "Lands";
        if (t.contains("creature")) return "Creatures";
        if (t.contains("planeswalker")) return "Planeswalkers";
        if (t.contains("instant") || t.contains("sorcery")) return "Spells";
        return "Other spells";
    }

    private static Map<String, Integer> curveOf(List<Entry> entries) {
        Map<String, Integer> curve = new LinkedHashMap<>();
        for (String k : List.of("0", "1", "2", "3", "4", "5", "6+")) curve.put(k, 0);
        for (Entry e : entries) {
            if (!"mainboard".equals(e.zone()) || "Lands".equals(e.role())) continue;
            int mv = (int) Math.round(e.card().cmc());
            curve.merge(mv >= 6 ? "6+" : String.valueOf(Math.max(0, mv)), e.quantity(), Integer::sum);
        }
        return curve;
    }

    private static int total(Map<String, Integer> m) {
        return m.values().stream().mapToInt(Integer::intValue).sum();
    }

    private static boolean fits(String identity, Set<Character> colors) {
        if (identity == null) return true;
        for (char ch : identity.toUpperCase(Locale.ROOT).toCharArray()) {
            if ("WUBRG".indexOf(ch) >= 0 && !colors.contains(ch)) return false;
        }
        return true;
    }

    private static String key(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        int split = n.indexOf('/');
        return split > 0 ? n.substring(0, split).trim() : n;
    }

    private static String shortName(String name) {
        return name.split("[,/]")[0].trim();
    }

    private static String capital(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static String colorWord(Set<Character> colors) {
        Map<String, String> names = Map.ofEntries(
                Map.entry("W", "Mono-White"), Map.entry("U", "Mono-Blue"), Map.entry("B", "Mono-Black"),
                Map.entry("R", "Mono-Red"), Map.entry("G", "Mono-Green"), Map.entry("UW", "Azorius"),
                Map.entry("BU", "Dimir"), Map.entry("BR", "Rakdos"), Map.entry("GR", "Gruul"), Map.entry("GW", "Selesnya"),
                Map.entry("BW", "Orzhov"), Map.entry("RU", "Izzet"), Map.entry("BG", "Golgari"), Map.entry("RW", "Boros"),
                Map.entry("GU", "Simic"));
        StringBuilder sb = new StringBuilder();
        colors.stream().sorted().forEach(sb::append);
        return names.getOrDefault(sb.toString(), sb.toString());
    }
}
