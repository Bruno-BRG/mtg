package com.manaforge.engine.internal;

import static java.util.stream.Collectors.toList;

import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.BoosterSet;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.engine.api.EngineTypes.ScriptedCard;
import com.manaforge.engine.api.EngineTypes.ScriptedPrinting;
import forge.StaticData;
import forge.card.CardDb;
import forge.card.CardEdition;
import forge.card.CardRules;
import forge.card.CardSplitType;
import forge.deck.Deck;
import forge.deck.DeckFormat;
import forge.deck.DeckRule;
import forge.deck.DeckRuleSize;
import forge.deck.DeckSection;
import forge.game.GameFormat;
import forge.item.PaperCard;
import forge.item.generation.BoosterGenerator;
import forge.model.FModel;
import org.springframework.stereotype.Service;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

/** Resolves saved deck lines to Forge printings and applies the rules the engine supports. */
@Service
final class DeckResolver implements EngineCatalog {

    private static final int MIN_MAINBOARD = 7;
    private static final int MAX_MAINBOARD = 250;
    private static final String CASUAL = "casual";

    /** The official rules of one format: Forge's deck rules and the card pool of the matching Forge format, if any. */
    private record Rules(String label, DeckFormat deck, GameFormat cards) {}

    /** The kinds of set people draft; the rest are reprints, products and jokes. */
    private static final Set<CardEdition.Type> DRAFTED = EnumSet.of(
            CardEdition.Type.CORE, CardEdition.Type.EXPANSION, CardEdition.Type.DRAFT);

    /** Their cards change the draft itself, which this one does not play. */
    private static final Set<String> CONSPIRACIES = Set.of("CNS", "CN2");

    private final ForgeRuntime runtime;
    private final LimitedCards limited = new LimitedCards();

    DeckResolver(ForgeRuntime runtime) {
        this.runtime = runtime;
    }

    @Override
    public boolean ready() {
        return runtime.ready();
    }

    @Override
    public List<String> unresolved(DeckSpec deck) {
        requireReady();
        var names = new LinkedHashSet<String>();
        for (CardRef card : lines(deck)) {
            if (card.quantity() > 0 && find(card).isEmpty()) {
                names.add(card.name());
            }
        }
        return List.copyOf(names);
    }

    @Override
    public void check(List<DeckSpec> decks) {
        requireReady();
        var missing = new LinkedHashSet<String>();
        for (DeckSpec deck : decks) {
            missing.addAll(unresolved(deck));
        }
        if (!missing.isEmpty()) {
            throw new UnsupportedDeck("Forge does not know some cards in these decks.", List.copyOf(missing));
        }
        decks.forEach(DeckResolver::checkSize);
        boolean commanders = isCommanderDeck(decks.get(0));
        if (decks.stream().anyMatch(deck -> isCommanderDeck(deck) != commanders)) {
            throw new UnsupportedDeck("Choose Commander decks for every seat, or decks without commanders for every seat.",
                    List.of());
        }
    }

    @Override
    public FormatReport formatReport(String format, DeckLines lines) {
        if (CASUAL.equals(format)) {
            return new FormatReport("Casual", List.of(), List.of());
        }
        requireReady();
        Rules rules = rulesFor(format);
        Deck deck = resolvedDeck(lines);
        List<String> cardProblems = cardProblems(rules, deck);
        var problems = new ArrayList<String>(unknownProblems(lines));
        if (cardProblems.isEmpty()) {
            problems.addAll(deckProblems(rules, deck));
        }
        return new FormatReport(rules.label(), cardProblems, List.copyOf(problems));
    }

    /**
     * A card Forge cannot resolve is left out of the counts, so the size would be wrong by that card. Each one is
     * named here, so the deck shows why its count is short.
     */
    private List<String> unknownProblems(DeckLines lines) {
        var names = new LinkedHashSet<String>();
        for (List<CardRef> zone : List.of(lines.mainboard(), lines.sideboard(), lines.commanders())) {
            for (CardRef line : zone) {
                if (line.quantity() > 0 && find(line).isEmpty()) {
                    names.add(line.name());
                }
            }
        }
        return names.stream().map(name -> "Forge does not know " + name + ".").toList();
    }

    /** Builds the Forge deck for one seat. Every line must already resolve; check runs first. */
    Deck build(DeckSpec spec) {
        var deck = new Deck(spec.name());
        for (CardRef line : spec.mainboard()) {
            if (line.quantity() > 0) {
                deck.getOrCreate(DeckSection.Main).add(resolve(line), line.quantity());
            }
        }
        for (CardRef line : spec.commanders()) {
            if (line.quantity() > 0) {
                deck.getOrCreate(DeckSection.Commander).add(resolve(line), line.quantity());
            }
        }
        // Forge only looks for a companion in the sideboard, and only when the deck has that section. A companion
        // the deck's cards do not allow is ignored there, so Forge's own restriction check stays in charge.
        CardRef companion = spec.companion();
        if (companion != null && companion.quantity() > 0) {
            deck.getOrCreate(DeckSection.Sideboard).add(resolve(companion), companion.quantity());
        }
        return deck;
    }

    /** The printing Forge uses for a deck line: set and collector number first, then the card name. */
    Optional<PaperCard> find(CardRef line) {
        CardDb db = StaticData.instance().getCommonCards();
        if (notBlank(line.setCode()) && notBlank(line.collectorNumber())) {
            PaperCard printing = db.getCard(line.name(), line.setCode(), line.collectorNumber());
            if (printing != null) {
                return Optional.of(printing);
            }
        }
        PaperCard card = db.getCard(line.name());
        if (card == null && line.name().contains(" // ")) {
            card = frontFace(db, line.name());
        }
        return Optional.ofNullable(card);
    }

    /** "Front // Back" resolves to the front face only when the back face is that card's other part. */
    private static PaperCard frontFace(CardDb db, String name) {
        String[] faces = name.split(" // ", -1);
        if (faces.length != 2) {
            return null;
        }
        PaperCard front = db.getCard(faces[0]);
        if (front == null || front.getRules().getOtherPart() == null) {
            return null;
        }
        return faces[1].equalsIgnoreCase(front.getRules().getOtherPart().getName()) ? front : null;
    }

    private PaperCard resolve(CardRef line) {
        return find(line).orElseThrow(() -> new UnsupportedDeck(
                "A card is not in the Forge card database.", List.of(line.name())));
    }

    @Override
    public List<PackCard> openPack() {
        requireReady();
        var cards = new ArrayList<PackCard>();
        EngineLock.runExclusive(() -> cards.addAll(boosterPack()));
        return List.copyOf(cards);
    }

    @Override
    public List<ScriptedCard> scriptedCards() {
        requireReady();
        // With lazy card loading (the phone) the cards not read yet are missing from the database until it is complete.
        StaticData.instance().ensureAllCardsLoaded();
        CardDb db = StaticData.instance().getCommonCards();
        CardEdition.Collection editions = StaticData.instance().getEditions();
        var printingsByName = new LinkedHashMap<String, List<ScriptedPrinting>>();
        for (PaperCard printing : db.getAllCards()) {
            CardEdition edition = editions.get(printing.getEdition());
            printingsByName.computeIfAbsent(printing.getName(), name -> new ArrayList<>()).add(new ScriptedPrinting(
                    printing.getEdition(),
                    edition == null ? "" : edition.getScryfallCode(),
                    edition == null ? "" : edition.getName(),
                    Objects.toString(printing.getCollectorNumber(), ""),
                    Objects.toString(printing.getRarity(), ""),
                    Objects.toString(printing.getArtist(), "")));
        }
        var cards = new ArrayList<ScriptedCard>();
        for (PaperCard unique : db.getUniqueCards()) {
            CardRules rules = unique.getRules();
            cards.add(new ScriptedCard(
                    unique.getName(),
                    ViewProjector.manaCost(rules.getManaCost()),
                    rules.getManaCost() == null ? 0 : rules.getManaCost().getCMC(),
                    rules.getType().toString(),
                    oracleText(rules),
                    ViewProjector.colors(rules.getColor()),
                    ViewProjector.colors(rules.getColorIdentity()),
                    rules.getPower(),
                    rules.getToughness(),
                    rules.getInitialLoyalty(),
                    List.copyOf(printingsByName.getOrDefault(unique.getName(), List.of()))));
        }
        return List.copyOf(cards);
    }

    /** A split card's text already holds both halves; a two-faced card's back face follows a line holding "—". */
    private static String oracleText(CardRules rules) {
        String text = Objects.toString(rules.getOracleText(), "").replace("\\n", "\n").replace("\r\n", "\n");
        if (rules.getOtherPart() == null || rules.getSplitType() == CardSplitType.Split) {
            return text;
        }
        return text + "\n—\n" + Objects.toString(rules.getOtherPart().getOracleText(), "").replace("\\n", "\n");
    }

    @Override
    public List<BoosterSet> boosterSets() {
        requireReady();
        var boosters = FModel.getMagicDb().getBoosters();
        var sets = new ArrayList<BoosterSet>();
        for (CardEdition edition : StaticData.instance().getEditions()) {
            if (DRAFTED.contains(edition.getType()) && !CONSPIRACIES.contains(edition.getCode()) && boosters.get(edition.getCode()) != null) {
                sets.add(new BoosterSet(edition.getCode(), edition.getName(),
                        new SimpleDateFormat("yyyy-MM-dd").format(edition.getDate())));
            }
        }
        sets.sort(Comparator.comparing(BoosterSet::released, Comparator.reverseOrder()).thenComparing(BoosterSet::name));
        return List.copyOf(sets);
    }

    @Override
    public List<PackCard> openPack(String setCode) {
        if (boosterSets().stream().noneMatch(set -> set.code().equals(setCode))) {
            throw new IllegalArgumentException("Choose a set with booster packs.");
        }
        var cards = new ArrayList<PackCard>();
        EngineLock.runExclusive(() -> cards.addAll(boosterPack(setCode)));
        return List.copyOf(cards);
    }

    @Override
    public int draftPick(List<PackCard> pack, List<PackCard> pool) {
        requireReady();
        int[] picked = {0};
        EngineLock.runExclusive(() -> picked[0] = limited.pick(printings(pack), printings(pool)));
        return picked[0];
    }

    @Override
    public DeckLines limitedDeck(List<PackCard> pool) {
        requireReady();
        var decks = new ArrayList<DeckLines>();
        EngineLock.runExclusive(() -> {
            List<PaperCard> all = printings(pool);
            List<PaperCard> chosen = limited.spellsAndLands(all);
            var main = new ArrayList<>(refs(chosen));
            main.addAll(LimitedCards.basics(chosen));
            decks.add(new DeckLines(List.copyOf(main), refs(LimitedCards.rest(all, chosen)), List.of()));
        });
        return decks.get(0);
    }

    private List<PaperCard> printings(List<PackCard> cards) {
        return cards.stream()
                .map(card -> resolve(new CardRef(card.name(), card.setCode(), card.collectorNumber(), 1)))
                .toList();
    }

    /** Deck lines of the printings, one a printing. */
    private static List<CardRef> refs(List<PaperCard> cards) {
        var copies = new LinkedHashMap<PaperCard, Integer>();
        cards.forEach(card -> copies.merge(card, 1, Integer::sum));
        return copies.entrySet().stream()
                .map(entry -> new CardRef(entry.getKey().getName(), entry.getKey().getEdition(),
                        entry.getKey().getCollectorNumber(), entry.getValue()))
                .toList();
    }

    /** One pack of a random Standard set that has a booster template. */
    private static List<PackCard> boosterPack() {
        var boosters = FModel.getMagicDb().getBoosters();
        List<String> sets = FModel.getFormats().getStandard().getAllowedSetCodes().stream()
                .filter(code -> boosters.get(code) != null)
                .collect(toList());
        if (sets.isEmpty()) {
            throw new EngineUnavailable("Forge has no Standard booster to open.");
        }
        return boosterPack(sets.get(ThreadLocalRandom.current().nextInt(sets.size())));
    }

    private static List<PackCard> boosterPack(String set) {
        return BoosterGenerator.getBoosterPack(FModel.getMagicDb().getBoosters().get(set)).stream()
                .map(card -> new PackCard(card.getName(), card.getEdition(), card.getCollectorNumber()))
                .collect(toList());
    }

    private void requireReady() {
        if (!runtime.ready()) {
            throw new EngineUnavailable(runtime.failure().isPresent()
                    ? "The Forge card database is not available."
                    : "The Forge card database is still loading.");
        }
    }

    private static void checkSize(DeckSpec deck) {
        int mainboard = quantity(deck.mainboard());
        if (mainboard < MIN_MAINBOARD || mainboard > MAX_MAINBOARD) {
            throw new UnsupportedDeck("Each deck needs 7 to 250 mainboard cards.", List.of());
        }
        if (quantity(deck.commanders()) > 2) {
            throw new UnsupportedDeck("A Commander deck has one or two commanders.", List.of());
        }
    }

    private static boolean isCommanderDeck(DeckSpec deck) {
        return quantity(deck.commanders()) > 0;
    }

    private static int quantity(List<CardRef> lines) {
        int total = 0;
        for (CardRef line : lines) {
            if (line.quantity() > 0) {
                total += line.quantity();
            }
        }
        return total;
    }

    private static List<CardRef> lines(DeckSpec deck) {
        var lines = new ArrayList<CardRef>(deck.mainboard());
        lines.addAll(deck.commanders());
        if (deck.companion() != null) {
            lines.add(deck.companion());
        }
        return lines;
    }

    /** The deck as Forge sees it. Cards Forge does not know are left out, and check() reports them. */
    private Deck resolvedDeck(DeckLines lines) {
        var deck = new Deck("Format check");
        addResolved(deck, DeckSection.Main, lines.mainboard());
        addResolved(deck, DeckSection.Sideboard, lines.sideboard());
        addResolved(deck, DeckSection.Commander, lines.commanders());
        return deck;
    }

    private void addResolved(Deck deck, DeckSection section, List<CardRef> lines) {
        for (CardRef line : lines) {
            if (line.quantity() > 0) {
                find(line).ifPresent(card -> deck.getOrCreate(section).add(colourless(card), line.quantity()));
            }
        }
    }

    /**
     * Forge gives a basic land the colour of its mana ability, which would put a Forest outside a red commander's
     * colour identity. The rules give basic lands no colour identity, so each one is checked as Wastes, the
     * colourless basic land. Copy limits and the card pool are unchanged: Wastes is a basic land too.
     */
    private PaperCard colourless(PaperCard card) {
        if (!card.getRules().getType().isBasicLand()) {
            return card;
        }
        return Optional.ofNullable(StaticData.instance().getCommonCards().getCard("Wastes")).orElse(card);
    }

    /** Copy limits and the card pool, card by card. Basic lands have no copy limit and are legal in every format. */
    private static List<String> cardProblems(Rules rules, Deck deck) {
        var copies = new LinkedHashMap<String, Integer>();
        var printings = new LinkedHashMap<String, PaperCard>();
        for (Map.Entry<PaperCard, Integer> entry : deck.getAllCardsInASinglePool()) {
            copies.merge(entry.getKey().getName(), entry.getValue(), Integer::sum);
            printings.putIfAbsent(entry.getKey().getName(), entry.getKey());
        }
        var problems = new ArrayList<String>();
        for (Map.Entry<String, Integer> named : copies.entrySet()) {
            PaperCard card = printings.get(named.getKey());
            int limit = rules.deck().getMaxCardCopies(card);
            if (named.getValue() > limit) {
                problems.add(card.getName() + ": " + named.getValue() + " copies, the " + rules.label()
                        + " limit is " + limit + ".");
            }
            boolean basic = card.getRules().getType().isBasicLand();
            if (!basic && (!rules.deck().isLegalCard(card) || rules.cards() != null && !rules.cards().getFilterRules().test(card))) {
                problems.add(card.getName() + " is not legal in " + rules.label() + ".");
            }
        }
        return problems;
    }

    /**
     * Forge's conformance check reports only its first problem, and it checks the commander before the size. So
     * the commander and the size are checked here on their own, and a deck with no commander and too few cards
     * reports both. Once those pass, Forge's full check reports the rest.
     */
    private static List<String> deckProblems(Rules rules, Deck deck) {
        var problems = new ArrayList<String>();
        addDeckProblem(problems, rules.deck().getCommanderConformanceProblem(deck));
        addDeckProblem(problems, sizeProblem(rules.deck(), deck));
        if (problems.isEmpty()) {
            addDeckProblem(problems, rules.deck().getDeckConformanceProblem(deck));
        }
        return List.copyOf(problems);
    }

    private static void addDeckProblem(List<String> problems, String phrase) {
        if (phrase != null) {
            problems.add(sentence(phrase));
        }
    }

    /** Forge words its problems as phrases ("should have at least 99 cards"); the pages show sentences. */
    private static String sentence(String phrase) {
        String text = "This deck " + phrase.strip();
        return text.endsWith(".") || text.contains("\n") ? text : text + ".";
    }

    /**
     * Forge's deck size rule. Two commanders take one card off each limit, and a commander's size rule can lift
     * the maximum; both follow Forge's own conformance check.
     */
    private static String sizeProblem(DeckFormat format, Deck deck) {
        var range = format.getMainRange();
        int min = range.getMinimum();
        int max = range.getMaximum();
        if (format.hasCommander()) {
            for (PaperCard commander : deck.getCommanders()) {
                for (DeckRule rule : DeckRule.parseAll(commander)) {
                    if (rule instanceof DeckRuleSize sizeRule && rule.isActiveFor(DeckSection.Commander)) {
                        if (sizeRule.removesMaxDeckSize()) {
                            max = Integer.MAX_VALUE;
                        } else if (max != Integer.MAX_VALUE) {
                            max += sizeRule.getMaxDelta();
                        }
                    }
                }
            }
            if (format != DeckFormat.Oathbreaker && deck.getCommanders().size() == 2) {
                min--;
                max--;
            }
        }
        int size = deck.getMain().countAll();
        // Commander's size counts the cards beside the commander. The message also gives the total with the commander,
        // because that total is what a player counts when the deck list is checked by hand.
        int commanders = deck.getCommanders().size();
        if (size < min) {
            return format.hasCommander()
                    ? "has " + size + cardsWhere(commanders) + ", and should have at least " + min
                            + withCommanders(min, commanders)
                    : "should have at least " + min + " cards";
        }
        if (size > max) {
            return format.hasCommander()
                    ? "has " + size + cardsWhere(commanders) + ", and should have no more than " + max
                            + withCommanders(max, commanders)
                    : "should have no more than " + max + " cards";
        }
        return null;
    }

    /** " cards besides its commander" once the deck has a commander, else " cards in its main deck". */
    private static String cardsWhere(int commanders) {
        return commanders > 0 ? " cards besides its commander" : " cards in its main deck";
    }

    /** " (100 with the commander)" for a Commander deck that has its commander; empty otherwise. */
    private static String withCommanders(int cardsBesideCommanders, int commanders) {
        if (commanders == 0) {
            return "";
        }
        return " (" + (cardsBesideCommanders + commanders) + " with the commander" + (commanders > 1 ? "s" : "") + ")";
    }

    /** The official rules for a format name. Unknown names are rejected rather than checked as casual. */
    private static Rules rulesFor(String format) {
        var formats = FModel.getFormats();
        return switch (format) {
            case "commander" -> new Rules("Commander", DeckFormat.Commander, cardPool(formats.get("Commander"), "Commander"));
            case "standard" -> new Rules("Standard", DeckFormat.Constructed, cardPool(formats.getStandard(), "Standard"));
            case "pioneer" -> new Rules("Pioneer", DeckFormat.Constructed, cardPool(formats.getPioneer(), "Pioneer"));
            case "modern" -> new Rules("Modern", DeckFormat.Constructed, cardPool(formats.getModern(), "Modern"));
            case "pauper" -> new Rules("Pauper", DeckFormat.Constructed, cardPool(formats.getPauper(), "Pauper"));
            // The pool is what limits a drafted deck, and its draft keeps it.
            case "limited" -> new Rules("Limited", DeckFormat.Limited, null);
            case "brawl" -> new Rules("Brawl", DeckFormat.Brawl, cardPool(formats.get("Brawl"), "Brawl"));
            default -> throw new IllegalArgumentException("Unknown deck format: " + format);
        };
    }

    private static GameFormat cardPool(GameFormat format, String label) {
        return Objects.requireNonNull(format, () -> "Forge has no " + label + " format");
    }

    private static boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }
}
