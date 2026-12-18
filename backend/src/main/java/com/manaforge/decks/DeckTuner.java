package com.manaforge.decks;

import com.manaforge.cards.CardCandidates;
import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.prices.CardPrices;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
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
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Service;

/**
 * Whether a deck fits a table's limits, and the swaps that make it fit. A swap takes one card out and puts one card in,
 * within the deck's colour identity, never one the deck already holds (basic lands aside). The commander never leaves.
 *
 * <p>Swaps follow the deck's plan. The deck is read first ({@link DeckProfile}: its themes, its tribe, the roles its cards
 * fill), and the cards that may come in are the staples in tuning-pool.txt, every card of the starter decks, and the
 * catalog's cards that match the deck's themes and tribe, ranked by how well they serve that plan. A card that goes out
 * is replaced by one that does its job (removal for removal, ramp for ramp) and serves the same themes, close to its mana
 * value. Cards that carry the plan are the last to go.
 *
 * <p>The plan works one swap at a time and checks the deck again after each: first it brings a bracket down by taking
 * out what raises it (combo pieces, game changers, land denial, extra turns, fast mana, tutors); then it brings the value
 * under the cap by trading dear cards for cheap ones; then it lifts a bracket that is too low with game changers, fast
 * mana or tutors that the budget allows. A plan is the same for the same deck and prices, so the plan shown is the plan
 * applied.
 */
@Service
public class DeckTuner {

    static final int MAX_SWAPS = 60;
    /** A replacement bought to save money costs at most this much. */
    private static final double CHEAP = 3.0;
    /** How many catalog cards, ranked by synergy, join the pool for one deck. */
    private static final int SHORTLIST = 220;
    /** How many printings the wide catalog search reads at most. */
    private static final int CATALOG_ROWS = 40_000;
    /** How many names the legality caches keep; past it they are dropped and rebuilt, so a long run stays bounded. */
    private static final int CACHE_LIMIT = 100_000;
    private static final List<String> COLOR_ORDER = List.of("W", "U", "B", "R", "G");
    private static final Map<String, String> BASICS = Map.of(
            "W", "Plains", "U", "Island", "B", "Swamp", "R", "Mountain", "G", "Forest");
    /** The roles a deck cannot do without: a card that fills one is replaced by a card that fills it too. */
    private static final Set<String> KEY_ROLES = Set.of("ramp", "draw", "removal", "wipe", "counter", "protection",
            "tutor", "recursion");
    private static final Set<String> FORMATS = Set.of("commander", "standard", "pioneer", "modern", "pauper");

    /** How a deck stands against the limits. problems is empty when it fits. */
    public record Fit(int bracket, String bracketLabel, DeckValue value, List<String> problems) {

        public boolean eligible() {
            return problems.isEmpty();
        }
    }

    /**
     * One card out and one card in, with why, the prices behind it and the printings to draw them by. fit says how the
     * new card serves the deck ("On plan: Tokens", "Same role: Spot removal"); synergy is its fit with the deck's plan,
     * 0–100.
     */
    public record Swap(String out, String in, String reason, Double outPrice, Double inPrice, String outScryfallId,
            String inScryfallId, String fit, int synergy) {}

    /**
     * The deck as it stands, the swaps, and the deck after them. reached is false when the swaps do not make it fit.
     * archetype and themes are the plan the swaps keep to.
     */
    public record TunePlan(Fit before, Fit after, List<Swap> swaps, boolean reached, String archetype,
            List<String> themes) {}

    private final CardRepository cards;
    private final CardCandidates search;
    private final CardPrices prices;
    private final EngineCatalog catalog;
    private volatile List<CardRecord> pool;
    private final Map<String, Boolean> playable = new ConcurrentHashMap<>();
    private final Map<String, Boolean> legal = new ConcurrentHashMap<>();

    public DeckTuner(CardRepository cards, CardCandidates search, CardPrices prices, EngineCatalog catalog) {
        this.cards = cards;
        this.search = search;
        this.prices = prices;
        this.catalog = catalog;
    }

    public Fit fit(List<DeckCardRow> rows, DeckLimits limits) {
        return fit(Slot.of(rows), limits, prices.usd(DeckValue.names(rows)));
    }

    /** The swaps that bring this deck within the limits, as far as the pool allows. */
    public TunePlan plan(List<DeckCardRow> rows, String colorIdentity, String format, DeckLimits limits) {
        List<Slot> deck = Slot.of(rows);
        Set<String> identity = colors(colorIdentity);
        boolean singleton = "commander".equalsIgnoreCase(format);
        DeckProfile profile = DeckProfile.of(entries(deck), format);
        Fit before = fit(deck, limits, prices.usd(DeckValue.names(rows)));
        List<String> themes = profile.themes().stream().map(DeckProfile.ThemeScore::label).toList();
        if (before.eligible()) {
            return new TunePlan(before, before, List.of(), true, profile.archetype(), themes);
        }

        Tuning t = new Tuning(deck, identity, singleton, profile, limits);
        t.candidates = candidates(deck, identity, format, profile);
        t.candidates.forEach(card -> t.synergy.put(card.name(), profile.synergy(card)));
        deck.forEach(slot -> t.synergy.put(slot.card.name(), profile.synergy(slot.card)));
        Set<String> priceNames = new HashSet<>(DeckValue.names(rows));
        t.candidates.forEach(card -> priceNames.add(card.name()));
        basics(identity).forEach(card -> priceNames.add(card.name()));
        t.priced.putAll(prices.usd(priceNames));

        List<Swap> swaps = new ArrayList<>();
        Set<String> skipped = new HashSet<>();
        Fit now = before;
        while (!now.eligible() && swaps.size() < MAX_SWAPS) {
            Optional<Swap> next;
            if (now.bracket() > limits.maxBracket()) {
                next = lowerBracket(t);
            } else if (limits.maxPrice() != null && now.value().usd() > limits.maxPrice()) {
                next = lowerPrice(t, skipped);
            } else if (now.bracket() < limits.minBracket()) {
                next = raiseBracket(t, now.value().usd());
            } else {
                next = Optional.empty();
            }
            if (next.isEmpty()) {
                break;
            }
            swaps.add(next.get());
            now = fit(deck, limits, t.priced);
        }
        return new TunePlan(before, now, List.copyOf(swaps), now.eligible(), profile.archetype(), themes);
    }

    /** What one plan works with: the deck as it changes, the cards that may come in, their prices and synergy. */
    private static final class Tuning {
        final List<Slot> deck;
        final Set<String> identity;
        final boolean singleton;
        final DeckProfile profile;
        final DeckLimits limits;
        final Map<String, Double> priced = new HashMap<>();
        final Map<String, Integer> synergy = new HashMap<>();
        List<CardRecord> candidates = List.of();

        Tuning(List<Slot> deck, Set<String> identity, boolean singleton, DeckProfile profile, DeckLimits limits) {
            this.deck = deck;
            this.identity = identity;
            this.singleton = singleton;
            this.profile = profile;
            this.limits = limits;
        }

        int synergy(CardRecord card) {
            return synergy.computeIfAbsent(card.name(), name -> profile.synergy(card));
        }

        double price(CardRecord card) {
            return DeckTuner.price(priced, card);
        }

        boolean priced(CardRecord card) {
            return priced.get(card.name().toLowerCase(Locale.ROOT)) != null;
        }

        Set<String> held() {
            Set<String> held = new HashSet<>();
            deck.forEach(slot -> held.add(slot.card.name().toLowerCase(Locale.ROOT)));
            return held;
        }

        /** Roles the deck is now short of, against the usual counts. */
        Set<String> lowRoles() {
            Set<String> low = new HashSet<>();
            Map<String, Integer> counts = new HashMap<>();
            for (Slot slot : deck) {
                for (String role : CardTags.roles(slot.card)) {
                    counts.merge(role, slot.quantity, Integer::sum);
                }
            }
            for (DeckProfile.RoleStat stat : profile.roles()) {
                if (counts.getOrDefault(stat.id(), 0) < stat.min()) {
                    low.add(stat.id());
                }
            }
            return low;
        }
    }

    // ---- The three directions -------------------------------------------------------------------------------------

    private Optional<Swap> lowerBracket(Tuning t) {
        Set<String> names = new LinkedHashSet<>();
        t.deck.forEach(slot -> names.add(slot.card.name()));
        Set<String> combo = DeckPower.comboPieces(names);
        Slot victim = null;
        String why = null;
        int bestRank = Integer.MAX_VALUE;
        for (Slot slot : t.deck) {
            if (slot.commander()) {
                continue;
            }
            List<String> flags = DeckPower.flags(slot.card);
            int rank;
            String reason;
            if (combo.contains(slot.card.name())) {
                rank = 0;
                reason = "Combo piece";
            } else if (!flags.isEmpty()) {
                rank = 1 + List.of("Game changer", "Mass land denial", "Extra turn", "Fast mana", "Tutor")
                        .indexOf(flags.get(0));
                reason = flags.get(0);
            } else {
                continue;
            }
            // Among equals, the card that does least for the plan goes first, then the dearest: it saves the most.
            boolean better = victim == null || rank < bestRank;
            if (!better && rank == bestRank) {
                int bySynergy = Integer.compare(t.synergy(slot.card), t.synergy(victim.card));
                better = bySynergy < 0 || (bySynergy == 0 && t.price(slot.card) > t.price(victim.card));
            }
            if (better) {
                bestRank = rank;
                victim = slot;
                why = reason;
            }
        }
        if (victim == null) {
            return Optional.empty();
        }
        // Under a price cap the stand-in is cheap too, or the next swaps would only take it out again.
        CardRecord in = replacement(t, victim.card, t.limits.maxPrice() == null ? Double.MAX_VALUE : CHEAP);
        return Optional.of(swap(t, victim, in, why + " · above bracket " + t.limits.maxBracket()));
    }

    private Optional<Swap> lowerPrice(Tuning t, Set<String> skipped) {
        // The dearest cards go first, but a card that carries the plan counts as cheaper than it is, so the deck keeps
        // its engine and gives up its generic expensive staples before it.
        List<Slot> dearest = t.deck.stream()
                .filter(slot -> !slot.commander() && !skipped.contains(slot.card.name()))
                .filter(slot -> t.price(slot.card) > CHEAP)
                .sorted(Comparator.comparingDouble((Slot slot) -> -t.price(slot.card) / (1 + t.synergy(slot.card) / 40.0))
                        .thenComparing(slot -> slot.card.name()))
                .toList();
        for (Slot victim : dearest) {
            boolean power = !DeckPower.flags(victim.card).isEmpty();
            if (power && t.limits.minBracket() > 1) {
                // Taking out what holds the bracket up could drop the deck below the table's lowest bracket.
                skipped.add(victim.card.name());
                continue;
            }
            CardRecord in = replacement(t, victim.card, CHEAP);
            double save = t.price(victim.card) - t.price(in);
            if (save <= 0) {
                skipped.add(victim.card.name());
                continue;
            }
            return Optional.of(swap(t, victim, in, String.format(Locale.ROOT, "$%.2f · over the $%d cap",
                    t.price(victim.card), t.limits.maxPrice())));
        }
        return Optional.empty();
    }

    private Optional<Swap> raiseBracket(Tuning t, double value) {
        Set<String> held = t.held();
        // The card to give up: a spell with no bracket weight that does least for the plan and fills no key role.
        Slot victim = t.deck.stream()
                .filter(slot -> !slot.commander() && !CardTags.isLand(slot.card) && DeckPower.flags(slot.card).isEmpty())
                .min(Comparator.comparingInt((Slot slot) -> keyRole(slot.card) ? 1 : 0)
                        .thenComparingInt(slot -> t.synergy(slot.card))
                        .thenComparingDouble(slot -> -slot.card.cmc())
                        .thenComparing(slot -> slot.card.name()))
                .orElse(null);
        if (victim == null) {
            return Optional.empty();
        }
        double budget = t.limits.maxPrice() == null ? Double.MAX_VALUE
                : t.limits.maxPrice() - value + t.price(victim.card);
        Comparator<CardRecord> strongestFirst = Comparator
                .comparingInt((CardRecord card) -> powerRank(DeckPower.flags(card)))
                .thenComparingInt(card -> -t.synergy(card))
                .thenComparingDouble(t::price)
                .thenComparing(CardRecord::name);
        CardRecord in = t.candidates.stream()
                .filter(card -> !CardTags.isLand(card))
                .filter(card -> !t.singleton || !held.contains(card.name().toLowerCase(Locale.ROOT)))
                .filter(card -> powerRank(DeckPower.flags(card)) < Integer.MAX_VALUE)
                .filter(t::priced)
                .filter(card -> t.price(card) <= budget)
                .min(strongestFirst)
                .orElse(null);
        if (in == null) {
            return Optional.empty();
        }
        return Optional.of(swap(t, victim, in, "Adds power · bracket " + t.limits.minBracket() + " or higher"));
    }

    /** Game changers and fast mana lift a bracket most; land denial and extra turns are never added. */
    private static int powerRank(List<String> flags) {
        if (flags.contains("Mass land denial") || flags.contains("Extra turn")) {
            return Integer.MAX_VALUE;
        }
        if (flags.contains("Game changer")) {
            return 0;
        }
        if (flags.contains("Fast mana")) {
            return 1;
        }
        if (flags.contains("Tutor")) {
            return 2;
        }
        return Integer.MAX_VALUE;
    }

    private static boolean keyRole(CardRecord card) {
        return CardTags.roles(card).stream().anyMatch(KEY_ROLES::contains);
    }

    // ---- Replacements ---------------------------------------------------------------------------------------------

    /**
     * The card to put in for victim, at most maxPrice and with no bracket weight. A spell is replaced by the spell that
     * scores best: one that does the victim's job, serves the deck's themes and tribe, fills a role the deck is short
     * of, is a creature if the victim was, and costs about as much mana. A land is replaced by a cheap land that makes
     * the deck's colours, or a basic.
     */
    private CardRecord replacement(Tuning t, CardRecord victim, double maxPrice) {
        Set<String> held = t.held();
        if (CardTags.isLand(victim)) {
            return landReplacement(t, held, maxPrice).orElseGet(() -> leastBasic(t.deck, t.identity));
        }
        Set<String> victimRoles = CardTags.roles(victim);
        boolean victimKey = victimRoles.stream().anyMatch(KEY_ROLES::contains);
        boolean creature = CardTags.isCreature(victim);
        Set<String> low = t.lowRoles();
        Comparator<CardRecord> best = Comparator
                .comparingDouble((CardRecord card) -> -score(t, card, victim, victimRoles, victimKey, creature, low))
                .thenComparingDouble(t::price)
                .thenComparing(CardRecord::name);
        return t.candidates.stream()
                .filter(card -> !CardTags.isLand(card))
                .filter(card -> !t.singleton || !held.contains(card.name().toLowerCase(Locale.ROOT)))
                .filter(card -> DeckPower.flags(card).isEmpty())
                .filter(t::priced)
                .filter(card -> t.price(card) <= maxPrice)
                .min(best)
                .orElseGet(() -> leastBasic(t.deck, t.identity));
    }

    private static double score(Tuning t, CardRecord card, CardRecord victim, Set<String> victimRoles,
            boolean victimKey, boolean creature, Set<String> low) {
        Set<String> roles = CardTags.roles(card);
        double score = t.synergy(card) * 0.8;
        boolean sameKeyRole = roles.stream().anyMatch(role -> KEY_ROLES.contains(role) && victimRoles.contains(role));
        boolean sameRole = roles.stream().anyMatch(victimRoles::contains);
        if (sameKeyRole) {
            score += 70;
        } else if (sameRole) {
            score += 25;
        } else if (victimKey) {
            // The deck loses a job it needed: only a much better fit for the plan makes up for it.
            score -= 15;
        }
        if (roles.stream().anyMatch(low::contains)) {
            score += 20;
        }
        if (CardTags.isCreature(card) == creature) {
            score += 10;
        }
        score -= 6 * Math.abs(card.cmc() - victim.cmc());
        // Cheaper to cast than the card it replaces is no loss; much dearer is.
        if (card.cmc() > victim.cmc() + 2) {
            score -= 10;
        }
        return score;
    }

    /** A land of the pool that makes the deck's colours, untapped first, cheap enough and not already held. */
    private Optional<CardRecord> landReplacement(Tuning t, Set<String> held, double maxPrice) {
        if (t.identity.size() < 2) {
            return Optional.empty();
        }
        return t.candidates.stream()
                .filter(CardTags::isLand)
                .filter(card -> !held.contains(card.name().toLowerCase(Locale.ROOT)))
                .filter(card -> DeckPower.flags(card).isEmpty())
                .filter(t::priced)
                .filter(card -> t.price(card) <= maxPrice)
                .filter(card -> producesFor(card, t.identity) >= 2)
                .min(Comparator.comparingInt((CardRecord card) -> -producesFor(card, t.identity) * 10
                                + (CardTags.text(card).contains("enters tapped")
                                        || CardTags.text(card).contains("enters the battlefield tapped") ? 8 : 0))
                        .thenComparingDouble(t::price)
                        .thenComparing(CardRecord::name));
    }

    private static int producesFor(CardRecord land, Set<String> identity) {
        Set<String> made = new HashSet<>(CardTags.produces(land));
        made.retainAll(identity);
        return made.size();
    }

    /** The basic land of the deck's colours it holds fewest of; Wastes for a colourless deck. */
    private CardRecord leastBasic(List<Slot> deck, Set<String> identity) {
        List<CardRecord> basics = basics(identity);
        return basics.stream()
                .min(Comparator.comparingInt((CardRecord basic) -> deck.stream()
                                .filter(slot -> slot.card.name().equals(basic.name()))
                                .mapToInt(slot -> slot.quantity)
                                .sum())
                        .thenComparing(CardRecord::name))
                .orElseThrow(() -> new IllegalStateException("The catalog has no basic lands."));
    }

    private List<CardRecord> basics(Set<String> identity) {
        List<String> names = COLOR_ORDER.stream().filter(identity::contains).map(BASICS::get).toList();
        if (names.isEmpty()) {
            names = List.of("Wastes");
        }
        return names.stream()
                .map(name -> cards.findByNameOrFrontFace(name.toLowerCase(Locale.ROOT)))
                .flatMap(Optional::stream)
                .toList();
    }

    private static Swap swap(Tuning t, Slot victim, CardRecord in, String reason) {
        CardRecord out = victim.card;
        String fit = fitLine(t, out, in);
        victim.quantity--;
        if (victim.quantity == 0) {
            t.deck.remove(victim);
        }
        Slot same = t.deck.stream()
                .filter(slot -> slot.card.name().equals(in.name()) && slot.zone.equals("mainboard"))
                .findFirst()
                .orElse(null);
        if (same == null) {
            t.deck.add(new Slot(in, 1, "mainboard"));
        } else {
            same.quantity++;
        }
        return new Swap(out.name(), in.name(), reason, t.priced.get(out.name().toLowerCase(Locale.ROOT)),
                t.priced.get(in.name().toLowerCase(Locale.ROOT)), out.scryfallId(), in.scryfallId(), fit,
                t.synergy(in));
    }

    /** How the incoming card serves the deck, in a few words. */
    private static String fitLine(Tuning t, CardRecord out, CardRecord in) {
        if (CardTags.isLand(in)) {
            if (in.typeLine().toLowerCase(Locale.ROOT).contains("basic")) {
                return "Basic land";
            }
            List<String> made = COLOR_ORDER.stream().filter(CardTags.produces(in)::contains)
                    .filter(t.identity::contains).toList();
            return "Land · makes " + String.join("/", made);
        }
        List<String> served = t.profile.servedThemes(in);
        Set<String> shared = new LinkedHashSet<>(CardTags.roles(in));
        shared.retainAll(CardTags.roles(out));
        List<String> parts = new ArrayList<>();
        if (!served.isEmpty()) {
            parts.add("On plan: " + String.join(", ", served.subList(0, Math.min(2, served.size()))));
        }
        shared.stream().filter(KEY_ROLES::contains).findFirst()
                .or(() -> shared.stream().findFirst())
                .ifPresent(role -> parts.add("Same role: " + DeckProfile.roleLabel(role)));
        if (parts.isEmpty()) {
            Set<String> roles = CardTags.roles(in);
            if (!roles.isEmpty()) {
                parts.add(DeckProfile.roleLabel(roles.iterator().next()));
            } else if (CardTags.isCreature(in) && CardTags.isCreature(out)) {
                parts.add("Creature for creature");
            } else {
                parts.add("Closest mana value");
            }
        }
        return String.join(" · ", parts);
    }

    // ---- The pool -------------------------------------------------------------------------------------------------

    /**
     * The cards that may come in: the curated pool, and the catalog's best fits for this deck's plan. The catalog is
     * searched by the phrases of the deck's main themes and by its tribe, ranked by synergy, and only the shortlist is
     * checked against Forge and the format's banned list.
     */
    private List<CardRecord> candidates(List<Slot> deck, Set<String> identity, String format, DeckProfile profile) {
        Map<String, CardRecord> found = new LinkedHashMap<>();
        pool().stream()
                .filter(card -> identity.containsAll(colors(card.colorIdentity())))
                .forEach(card -> found.putIfAbsent(card.name(), card));

        List<String> textHints = new ArrayList<>();
        List<String> typeHints = new ArrayList<>();
        profile.themes().stream().limit(3).forEach(theme -> {
            CardTags.Theme known = CardTags.theme(theme.id());
            known.phrases().forEach(phrase -> textHints.add(like(phrase)));
            known.types().forEach(type -> typeHints.add(like(type)));
        });
        if (profile.tribe() != null) {
            String tribe = profile.tribe().type().toLowerCase(Locale.ROOT);
            typeHints.add(like(tribe));
            textHints.add(like(tribe));
        }
        if (!textHints.isEmpty() || !typeHints.isEmpty()) {
            List<String> exclude = deck.stream().map(slot -> slot.card.name().toLowerCase(Locale.ROOT)).toList();
            String letters = String.join(",", identity);
            List<CardRecord> wide = search.broad(new CardCandidates.Filter(textHints, typeHints, List.of(), letters,
                    null, exclude, true, false), CATALOG_ROWS);
            List<CardRecord> ranked = wide.stream()
                    .filter(card -> !found.containsKey(card.name()))
                    .filter(card -> identity.containsAll(colors(card.colorIdentity())))
                    .filter(card -> !card.name().contains(" // ") || !CardTags.isLand(card))
                    .map(card -> Map.entry(card, profile.synergy(card)))
                    .filter(entry -> entry.getValue() >= 20)
                    .sorted(Comparator.comparingInt((Map.Entry<CardRecord, Integer> e) -> -e.getValue())
                            .thenComparing(e -> e.getKey().name()))
                    .limit(SHORTLIST)
                    .map(Map.Entry::getKey)
                    .toList();
            ranked.forEach(card -> found.putIfAbsent(card.name(), card));
        }
        return legalIn(format, forgeCanPlay(List.copyOf(found.values())));
    }

    private static String like(String phrase) {
        return "%" + phrase.toLowerCase(Locale.ROOT).replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
    }

    /** The cards of the list the format allows, for the Wizard. */
    List<CardRecord> legalCards(String format, List<CardRecord> list) {
        return legalIn(format, list);
    }

    /** The cards the format allows, by Forge's own banned and legal lists. Every card counts while Forge loads. */
    private List<CardRecord> legalIn(String format, List<CardRecord> list) {
        String key = format == null ? "" : format.toLowerCase(Locale.ROOT);
        if (!FORMATS.contains(key) || !catalog.ready()) {
            return list;
        }
        List<CardRecord> unknown = list.stream().filter(card -> !legal.containsKey(key + "|" + card.name())).toList();
        Map<String, Boolean> asked = new HashMap<>();
        if (!unknown.isEmpty()) {
            try {
                List<CardRef> refs = unknown.stream()
                        .map(card -> new CardRef(card.name(), card.setCode(), card.collectorNumber(), 1))
                        .toList();
                FormatReport report = catalog.formatReport(key, new DeckLines(refs, List.of(), List.of()));
                Set<String> banned = new HashSet<>();
                for (String problem : report.problems()) {
                    int at = problem.indexOf(" is not legal in ");
                    if (at > 0) {
                        banned.add(problem.substring(0, at));
                    } else if (problem.startsWith("Forge does not know ") && problem.endsWith(".")) {
                        banned.add(problem.substring("Forge does not know ".length(), problem.length() - 1));
                    }
                }
                unknown.forEach(card -> asked.put(key + "|" + card.name(), !banned.contains(card.name())));
            } catch (RuntimeException ex) {
                return list;
            }
            remember(legal, asked);
        }
        return list.stream().filter(card -> {
            Boolean now = asked.get(key + "|" + card.name());
            return now != null ? now : legal.getOrDefault(key + "|" + card.name(), true);
        }).toList();
    }

    private List<CardRecord> pool() {
        List<CardRecord> loaded = pool;
        if (loaded == null) {
            synchronized (this) {
                if (pool == null) {
                    pool = loadPool();
                }
                loaded = pool;
            }
        }
        return loaded;
    }

    private List<CardRecord> loadPool() {
        Set<String> names = new LinkedHashSet<>(lines(new ClassPathResource("tuning-pool.txt")));
        try {
            var resolver = new PathMatchingResourcePatternResolver();
            for (var resource : resolver.getResources("classpath:starter-decks/*.txt")) {
                for (String line : lines(resource)) {
                    int space = line.indexOf(' ');
                    if (space > 0 && Character.isDigit(line.charAt(0))) {
                        names.add(line.substring(space + 1).strip());
                    }
                }
            }
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
        List<CardRecord> found = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String name : names) {
            cards.findByNameOrFrontFace(name.toLowerCase(Locale.ROOT))
                    .filter(card -> seen.add(card.name()))
                    .filter(card -> !BASICS.containsValue(card.name()) && !card.name().equals("Wastes"))
                    .ifPresent(found::add);
        }
        return List.copyOf(found);
    }

    private static List<String> lines(Resource resource) {
        try {
            return new String(resource.getInputStream().readAllBytes(), StandardCharsets.UTF_8).lines()
                    .map(String::strip)
                    .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .toList();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    /**
     * The cards Forge knows, asked in one batch for the cards not seen before. Until the card database is loaded every
     * card counts as known.
     */
    private List<CardRecord> forgeCanPlay(List<CardRecord> list) {
        if (!catalog.ready()) {
            return list;
        }
        List<CardRecord> unknown = list.stream().filter(card -> !playable.containsKey(card.name())).toList();
        Map<String, Boolean> asked = new HashMap<>();
        if (!unknown.isEmpty()) {
            Set<String> missing = new HashSet<>(catalog.unresolved(new DeckSpec("pool", unknown.stream()
                    .map(card -> new CardRef(card.name(), card.setCode(), card.collectorNumber(), 1))
                    .toList(), List.of())));
            unknown.forEach(card -> asked.put(card.name(), !missing.contains(card.name())));
            remember(playable, asked);
        }
        return list.stream().filter(card -> {
            Boolean now = asked.get(card.name());
            return now != null ? now : playable.getOrDefault(card.name(), true);
        }).toList();
    }

    /** Keeps a batch of results, dropping the cache first when it would outgrow its bound. */
    private static void remember(Map<String, Boolean> cache, Map<String, Boolean> answered) {
        if (cache.size() + answered.size() > CACHE_LIMIT) {
            cache.clear();
        }
        cache.putAll(answered);
    }

    // ---- Measuring ------------------------------------------------------------------------------------------------

    private static List<DeckPower.Entry> entries(List<Slot> deck) {
        return deck.stream().map(slot -> new DeckPower.Entry(slot.card, slot.quantity, slot.zone)).toList();
    }

    private static Fit fit(List<Slot> deck, DeckLimits limits, Map<String, Double> priced) {
        DeckPower power = DeckPower.estimate(entries(deck));
        double usd = 0;
        int unpriced = 0;
        for (Slot slot : deck) {
            Double price = priced.get(slot.card.name().toLowerCase(Locale.ROOT));
            if (price == null) {
                unpriced += slot.quantity;
            } else {
                usd += price * slot.quantity;
            }
        }
        DeckValue value = new DeckValue(Math.round(usd * 100) / 100.0, unpriced);
        List<String> problems = new ArrayList<>();
        if (power.bracket() > limits.maxBracket()) {
            problems.add("Bracket " + power.bracket() + " is above this table's highest, " + limits.maxBracket() + ".");
        }
        if (power.bracket() < limits.minBracket()) {
            problems.add("Bracket " + power.bracket() + " is below this table's lowest, " + limits.minBracket() + ".");
        }
        if (limits.maxPrice() != null && value.usd() > limits.maxPrice()) {
            problems.add(String.format(Locale.ROOT, "Worth $%.2f, above this table's $%d cap.", value.usd(),
                    limits.maxPrice()));
        }
        return new Fit(power.bracket(), power.label(), value, List.copyOf(problems));
    }

    private static double price(Map<String, Double> priced, CardRecord card) {
        if (card == null) {
            return 0;
        }
        Double price = priced.get(card.name().toLowerCase(Locale.ROOT));
        return price == null ? 0 : price;
    }

    static Set<String> colors(String identity) {
        Set<String> colors = new HashSet<>();
        if (identity != null) {
            for (String color : identity.split(",")) {
                if (!color.isBlank()) {
                    colors.add(color.strip());
                }
            }
        }
        return colors;
    }

    /** A mutable deck line while a plan is worked out. */
    private static final class Slot {
        final CardRecord card;
        int quantity;
        final String zone;

        Slot(CardRecord card, int quantity, String zone) {
            this.card = card;
            this.quantity = quantity;
            this.zone = zone;
        }

        boolean commander() {
            return zone.equals("commander");
        }

        static List<Slot> of(List<DeckCardRow> rows) {
            List<Slot> slots = new ArrayList<>();
            for (DeckCardRow row : rows) {
                if (row.zone().equals("mainboard") || row.zone().equals("commander")) {
                    slots.add(new Slot(row.card(), row.quantity(), row.zone()));
                }
            }
            return slots;
        }
    }
}
