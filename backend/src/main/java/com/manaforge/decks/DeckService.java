package com.manaforge.decks;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.cosmetics.CosmeticStyles;
import com.manaforge.decks.DeckRepository.Cosmetics;
import com.manaforge.decks.DeckRequests.AddCardRequest;
import com.manaforge.decks.DeckRequests.CreateDeckRequest;
import com.manaforge.decks.DeckRequests.ImportDeckRequest;
import com.manaforge.decks.DeckRequests.UpdateCardRequest;
import com.manaforge.decks.DeckRequests.UpdateDeckRequest;
import com.manaforge.decks.DeckViews.Detail;
import com.manaforge.decks.DeckViews.DeckCardView;
import com.manaforge.decks.DeckViews.DeckCover;
import com.manaforge.decks.DeckViews.ImportResult;
import com.manaforge.decks.DeckViews.Summary;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.prices.CardPrices;
import com.manaforge.web.ApiException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeckService {

    private static final List<String> COLOR_ORDER = List.of("W", "U", "B", "R", "G");
    private static final String DEFAULT_OWNER = "Planeswalker";
    /** How many decks' legality results are kept; a deck is re-checked once its cards or format change. */
    private static final int LEGALITY_CACHE_SIZE = 2000;

    private final DeckRepository decks;
    private final CardRepository cards;
    private final EngineCatalog catalog;
    private final CardPrices prices;

    /**
     * Format checks are Forge work, serialized by the engine lock, so the same unchanged deck must not be checked again
     * on every list load. The key is the deck, its update stamp and its format; the least recently used entry leaves
     * past the cap. Null results (the card database still loading) are never kept.
     */
    private final Map<String, DeckViews.Legality> legalityByDeck = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, DeckViews.Legality> eldest) {
            return size() > LEGALITY_CACHE_SIZE;
        }
    };

    public DeckService(DeckRepository decks, CardRepository cards, EngineCatalog catalog, CardPrices prices) {
        this.decks = decks;
        this.cards = cards;
        this.catalog = catalog;
        this.prices = prices;
    }

    /** The caller's own decks, or every public deck when scope is "public". */
    public List<Summary> list(AuthPrincipal principal, String scope) {
        if (scope == null) {
            return summaries(decks.forUser(principal.id()));
        }
        if (!"public".equals(scope)) {
            throw ApiException.invalid("scope", "Scope must be public, or left out.");
        }
        return summaries(decks.publicDecks());
    }

    /** One deck as the lists show it. */
    public Summary summary(DeckRecord deck) {
        return summaries(List.of(deck)).getFirst();
    }

    /** Whether the deck follows its format's rules. False while the card database loads for a format with rules. */
    public boolean legal(DeckRecord deck) {
        DeckViews.Legality legality = legality(deck, decks.cardRows(deck.id()));
        return legality != null && legality.legal();
    }

    private List<Summary> summaries(List<DeckRecord> found) {
        Map<Long, List<DeckCardRow>> rows = decks.cardRowsFor(found.stream().map(DeckRecord::id).toList());
        Map<Long, String> owners = decks.ownerNames(found.stream().map(DeckRecord::userId).toList());
        Set<String> names = new HashSet<>();
        rows.values().forEach(list -> names.addAll(DeckValue.names(list)));
        Map<String, Double> priced = prices.usd(names);
        return found.stream()
                .map(deck -> summary(deck, rows.getOrDefault(deck.id(), List.of()), owners, priced))
                .toList();
    }

    public Detail show(AuthPrincipal principal, long id) {
        DeckRecord deck = decks.find(id).orElseThrow(() -> ApiException.notFound("Deck not found."));
        boolean canEdit = deck.userId() == principal.id();
        if (!deck.isPublic() && !canEdit) {
            throw ApiException.notFound("Deck not found.");
        }
        List<DeckCardRow> rows = decks.cardRows(id);
        return new Detail(
                deck,
                rows.stream().map(DeckCardView::of).toList(),
                DeckPower.estimate(entries(rows)),
                ownerName(decks.ownerNames(List.of(deck.userId())), deck.userId()),
                canEdit,
                legality(deck, rows),
                DeckValue.of(rows, prices),
                cover(rows));
    }

    /** The deck read as a player reads one: plan, themes, roles, mana, speed and what to look at. */
    public DeckProfile profile(AuthPrincipal principal, long id) {
        DeckRecord deck = decks.find(id).orElseThrow(() -> ApiException.notFound("Deck not found."));
        if (!deck.isPublic() && deck.userId() != principal.id()) {
            throw ApiException.notFound("Deck not found.");
        }
        return DeckProfile.of(entries(decks.cardRows(id)), deck.format());
    }

    @Transactional
    public DeckRecord create(AuthPrincipal principal, CreateDeckRequest in) {
        Cosmetics cosmetics = decks.defaultCosmetics(principal.id());
        long id = decks.insert(
                principal.id(),
                in.name().strip(),
                validFormat(in.format()),
                in.description() == null ? "" : in.description(),
                cosmetics.sleeve(),
                cosmetics.playmat(),
                false);
        return decks.find(id).orElseThrow();
    }

    /**
     * A private copy of a deck the caller can see (their own or a public one), under their account. It keeps every
     * card line with its zone, finish and chosen art, and the source's format, description and look.
     */
    @Transactional
    public DeckRecord copy(AuthPrincipal principal, long sourceId) {
        DeckRecord source = decks.find(sourceId).orElseThrow(() -> ApiException.notFound("Deck not found."));
        if (!source.isPublic() && source.userId() != principal.id()) {
            throw ApiException.notFound("Deck not found.");
        }
        long id = decks.insert(
                principal.id(),
                copyName(source.name()),
                source.format(),
                source.description(),
                source.sleeveStyle(),
                source.playmatStyle(),
                false);
        decks.copyCards(sourceId, id);
        decks.updateIdentity(id, source.colorIdentity(), source.commanderName());
        return decks.find(id).orElseThrow();
    }

    private static String copyName(String name) {
        String suffix = " (copy)";
        String base = name.length() + suffix.length() <= 100
                ? name
                : name.substring(0, 100 - suffix.length()).stripTrailing();
        return base + suffix;
    }

    /**
     * A copy of a deck with the tuner's swaps made: each swap takes one copy of its out card from the mainboard and puts
     * one copy of its in card there. The copy belongs to owner, keeps the source's format and look, and is public when
     * asked (a bot's tuned deck is, so its table can read it).
     */
    @Transactional
    public DeckRecord copyWithSwaps(long ownerId, long sourceId, String name, List<DeckTuner.Swap> swaps, boolean isPublic) {
        DeckRecord source = decks.find(sourceId).orElseThrow(() -> ApiException.notFound("Deck not found."));
        long id = decks.insert(ownerId, name.strip(), source.format(), "Tuned from " + source.name() + ".",
                source.sleeveStyle(), source.playmatStyle(), isPublic);
        Map<String, Integer> out = new HashMap<>();
        for (DeckTuner.Swap swap : swaps) {
            out.merge(swap.out(), 1, Integer::sum);
        }
        for (DeckCardRow row : decks.cardRows(sourceId)) {
            int quantity = row.quantity();
            if (row.zone().equals("mainboard") && out.getOrDefault(row.card().name(), 0) > 0) {
                int take = Math.min(quantity, out.get(row.card().name()));
                quantity -= take;
                out.merge(row.card().name(), -take, Integer::sum);
            }
            if (quantity > 0) {
                decks.insertCard(id, row.cardId(), quantity, row.zone(), row.finish());
            }
        }
        for (DeckTuner.Swap swap : swaps) {
            CardRecord card = cards.findByNameOrFrontFace(lower(swap.in()))
                    .orElseThrow(() -> new IllegalStateException("The tuner chose a card the catalog lacks: " + swap.in()));
            Optional<DeckCardRow> same = decks.findCardInZone(id, card.id(), "mainboard");
            if (same.isPresent()) {
                decks.setCardQuantity(same.get().id(), same.get().quantity() + 1, same.get().finish());
            } else {
                decks.insertCard(id, card.id(), 1, "mainboard", "standard");
            }
        }
        decks.updateIdentity(id, source.colorIdentity(), source.commanderName());
        return decks.find(id).orElseThrow();
    }

    /** A line of a deck whose printing is already known. */
    public record DeckEntry(CardRecord card, int quantity, String zone) {}

    /**
     * Saves a drafted or sealed deck with the printings its packs held, in place of the deck deckId when that is still
     * the owner's.
     */
    @Transactional
    public long saveLimited(long ownerId, Long deckId, String name, List<DeckEntry> entries) {
        DeckRecord old = deckId == null ? null
                : decks.find(deckId).filter(deck -> deck.userId() == ownerId).orElse(null);
        long id;
        if (old == null) {
            Cosmetics cosmetics = decks.defaultCosmetics(ownerId);
            id = decks.insert(ownerId, name, "limited", "", cosmetics.sleeve(), cosmetics.playmat(), false);
        } else {
            id = old.id();
            decks.cardRows(id).forEach(row -> decks.deleteCard(row.id()));
            decks.updateFields(new DeckRecord(id, ownerId, name, "limited", old.description(), old.commanderName(),
                    old.colorIdentity(), old.sleeveStyle(), old.playmatStyle(), old.isPublic(), old.createdAt(),
                    old.updatedAt()));
        }
        Set<String> colors = new HashSet<>();
        for (DeckEntry entry : entries) {
            decks.insertCard(id, entry.card().id(), entry.quantity(), entry.zone(), "standard");
            if ("mainboard".equals(entry.zone())) {
                colors.addAll(colorsOf(entry.card()));
            }
        }
        decks.updateIdentity(id, orderColors(colors), null);
        return id;
    }

    /** A deck's name, or null when it no longer exists. */
    public String name(long id) {
        return decks.find(id).map(DeckRecord::name).orElse(null);
    }

    /** Resolves each line by name (or a double-faced card's front face). Unknown names are returned, not dropped silently. */
    @Transactional
    public ImportResult importDeck(AuthPrincipal principal, ImportDeckRequest in) {
        String format = validFormat(in.format());
        String listFormat = in.listFormat() == null ? "text" : in.listFormat().strip().toLowerCase(Locale.ROOT);
        if (!DeckParser.LIST_FORMATS.contains(listFormat)) {
            throw ApiException.invalid("list_format", "Choose a list format ManaForge reads.");
        }
        List<DeckParser.Line> lines = DeckParser.parse(in.text(), listFormat);
        if (lines.isEmpty()) {
            throw ApiException.invalid("text", "No cards found. Check that the list matches the chosen list format.");
        }
        Map<String, CardRecord> resolved =
                cards.findByNamesOrFrontFaces(lines.stream().map(line -> lower(line.name())).toList());

        Cosmetics cosmetics = decks.defaultCosmetics(principal.id());
        long deckId = decks.insert(
                principal.id(),
                in.name().strip(),
                format,
                "",
                cosmetics.sleeve(),
                cosmetics.playmat(),
                false);

        Set<String> unresolved = new LinkedHashSet<>();
        Set<String> colors = new HashSet<>();
        String commander = null;
        int imported = 0;
        for (DeckParser.Line line : lines) {
            CardRecord card = resolved.get(lower(line.name()));
            if (card == null) {
                unresolved.add(line.name());
                continue;
            }
            colors.addAll(colorsOf(card));
            if (line.zone().equals("commander") && commander == null) {
                commander = card.name();
            }
            decks.insertCard(deckId, card.id(), line.quantity(), line.zone(), line.finish());
            imported += line.quantity();
        }
        decks.updateIdentity(deckId, orderColors(colors), commander);
        enforceCardRules(deckId, format);
        return new ImportResult(decks.find(deckId).orElseThrow(), imported, List.copyOf(unresolved));
    }

    @Transactional
    public DeckRecord update(AuthPrincipal principal, long id, UpdateDeckRequest in) {
        DeckRecord deck = owned(principal, id);
        String format = in.format() == null ? null : validFormat(in.format());
        DeckRecord next = new DeckRecord(
                deck.id(),
                deck.userId(),
                in.name() == null ? deck.name() : text("name", in.name()),
                format == null ? deck.format() : format,
                in.description() == null ? deck.description() : in.description(),
                deck.commanderName(),
                deck.colorIdentity(),
                in.sleeveStyle() == null ? deck.sleeveStyle() : CosmeticStyles.sleeve("sleeve_style", in.sleeveStyle()),
                in.playmatStyle() == null ? deck.playmatStyle() : CosmeticStyles.playmat("playmat_style", in.playmatStyle()),
                in.isPublic() == null ? deck.isPublic() : in.isPublic(),
                deck.createdAt(),
                deck.updatedAt());
        decks.updateFields(next);
        if (format != null && !format.equals(deck.format())) {
            enforceCardRules(id, format);
        }
        return decks.find(id).orElseThrow();
    }

    @Transactional
    public void delete(AuthPrincipal principal, long id) {
        owned(principal, id);
        decks.delete(id);
    }

    @Transactional
    public DeckCardView addCard(AuthPrincipal principal, long deckId, AddCardRequest in) {
        DeckRecord deck = owned(principal, deckId);
        CardRecord card = cards.findByScryfallId(in.scryfallId())
                .orElseThrow(() -> ApiException.notFound("No card with that id."));
        int quantity = in.quantity() == null ? 1 : in.quantity();
        String zone = in.zone() == null ? "mainboard" : in.zone();
        String finish = in.finish() == null ? "standard" : in.finish();

        long rowId;
        Optional<DeckCardRow> existing = decks.findCardInZone(deckId, card.id(), zone);
        if (existing.isPresent()) {
            DeckCardRow row = existing.get();
            decks.setCardQuantity(row.id(), Math.clamp((long) row.quantity() + quantity, 1, 99), finish);
            rowId = row.id();
        } else {
            rowId = decks.insertCard(deckId, card.id(), quantity, zone, finish);
        }
        enforceCardRules(deckId, deck.format());
        syncIdentity(deckId);
        return DeckCardView.of(decks.findCard(rowId).orElseThrow());
    }

    @Transactional
    public DeckCardView updateCard(AuthPrincipal principal, long deckId, long deckCardId, UpdateCardRequest in) {
        DeckRecord deck = owned(principal, deckId);
        DeckCardRow row = cardInDeck(deckId, deckCardId);
        long cardId = row.cardId();
        if (in.scryfallId() != null && !in.scryfallId().isBlank()) {
            CardRecord printing = cards.findByScryfallId(in.scryfallId())
                    .orElseThrow(() -> ApiException.notFound("No card with that id."));
            if (!sameCard(row.card(), printing)) {
                throw ApiException.invalid(
                        "scryfall_id", "Choose another printing of " + row.card().name() + ".");
            }
            cardId = printing.id();
        }
        decks.updateCard(
                row.id(),
                cardId,
                in.quantity() == null ? row.quantity() : in.quantity(),
                in.zone() == null ? row.zone() : in.zone(),
                in.finish() == null ? row.finish() : in.finish(),
                in.customArtSeed() == null ? row.customArtSeed() : in.customArtSeed());
        enforceCardRules(deckId, deck.format());
        syncIdentity(deckId);
        return DeckCardView.of(decks.findCard(row.id()).orElseThrow());
    }

    @Transactional
    public void deleteCard(AuthPrincipal principal, long deckId, long deckCardId) {
        owned(principal, deckId);
        DeckCardRow row = cardInDeck(deckId, deckCardId);
        decks.deleteCard(row.id());
        syncIdentity(deckId);
    }

    /** The stored form of a format the client sent. Unknown names are refused. */
    private static String validFormat(String value) {
        String format = DeckFormats.normalize(value);
        if (!DeckFormats.known(format)) {
            throw ApiException.invalid("format", "Choose a deck format ManaForge offers.");
        }
        return format;
    }

    /**
     * A write may not leave a card over its format's copy limit or outside the format's card pool. Deck size
     * is not checked here, because a deck is built over many writes; the match start checks it.
     */
    private void enforceCardRules(long deckId, String format) {
        if (!DeckFormats.known(format)) {
            throw ApiException.invalid("format", "Change this deck's format before editing its cards.");
        }
        FormatReport report = catalog.formatReport(format, DeckFormats.lines(decks.cardRows(deckId)));
        if (!report.cardProblems().isEmpty()) {
            throw ApiException.unprocessable(
                    "This change breaks the " + report.format() + " card rules.",
                    Map.of("cards", report.cardProblems()));
        }
    }

    /**
     * The deck's standing in its own format. Null while the card database loads for a format with rules. A format
     * ManaForge does not know is reported as a problem rather than left unchecked.
     */
    private DeckViews.Legality legality(DeckRecord deck, List<DeckCardRow> rows) {
        if (!DeckFormats.known(deck.format())) {
            return new DeckViews.Legality(false, List.of("This deck's format '" + deck.format()
                    + "' is not one ManaForge checks. Choose Commander, Standard, Pioneer, Modern, Pauper or Casual."));
        }
        if (!catalog.ready() && !DeckFormats.CASUAL.equals(deck.format())) {
            return null;
        }
        String key = deck.id() + "|" + deck.updatedAt() + "|" + deck.format();
        synchronized (legalityByDeck) {
            DeckViews.Legality cached = legalityByDeck.get(key);
            if (cached != null) {
                return cached;
            }
        }
        DeckViews.Legality checked = DeckViews.Legality.of(catalog.formatReport(deck.format(), DeckFormats.lines(rows)));
        synchronized (legalityByDeck) {
            legalityByDeck.put(key, checked);
        }
        return checked;
    }

    private DeckRecord owned(AuthPrincipal principal, long deckId) {
        DeckRecord deck = decks.find(deckId).orElseThrow(() -> ApiException.notFound("Deck not found."));
        if (deck.userId() != principal.id()) {
            throw ApiException.forbidden("Only the owner can change this deck.");
        }
        return deck;
    }

    private DeckCardRow cardInDeck(long deckId, long deckCardId) {
        return decks.findCard(deckCardId)
                .filter(row -> row.deckId() == deckId)
                .orElseThrow(() -> ApiException.notFound("Card not found in this deck."));
    }

    /** Keeps the deck's colours and commander in step with its cards. */
    private void syncIdentity(long deckId) {
        Set<String> colors = new HashSet<>();
        String commander = null;
        for (DeckCardRow row : decks.cardRows(deckId)) {
            colors.addAll(colorsOf(row.card()));
            if (commander == null && row.zone().equals("commander")) {
                commander = row.card().name();
            }
        }
        decks.updateIdentity(deckId, orderColors(colors), commander);
    }

    private Summary summary(DeckRecord deck, List<DeckCardRow> rows, Map<Long, String> owners, Map<String, Double> priced) {
        long total = rows.stream().mapToLong(DeckCardRow::quantity).sum();
        return new Summary(
                deck,
                ownerName(owners, deck.userId()),
                total,
                DeckPower.estimate(entries(rows)),
                cover(rows),
                legality(deck, rows),
                DeckValue.of(rows, priced));
    }

    /**
     * The card a deck is pictured by: its commander; else a legendary creature; else its rarest card, ties going
     * to the higher mana value. The mainboard is used when it has cards, so a sideboard card is not the face.
     */
    static DeckCover cover(List<DeckCardRow> rows) {
        DeckCardRow commander = rows.stream()
                .filter(row -> row.zone().equals("commander"))
                .findFirst()
                .orElse(null);
        DeckCardRow pick = commander;
        if (pick == null) {
            List<DeckCardRow> main = rows.stream()
                    .filter(row -> row.zone().equals("mainboard"))
                    .toList();
            for (DeckCardRow row : main.isEmpty() ? rows : main) {
                if (pick == null || rank(row.card()) > rank(pick.card())) {
                    pick = row;
                }
            }
        }
        if (pick == null) {
            return null;
        }
        return new DeckCover(pick.card().scryfallId(), pick.card().name(), commander != null);
    }

    private static int rank(CardRecord card) {
        int legend = CardTags.isCreature(card) && CardTags.type(card).contains("legendary") ? 1 : 0;
        int rarity = switch (card.rarity() == null ? "" : card.rarity()) {
            case "mythic" -> 4;
            case "rare" -> 3;
            case "uncommon" -> 2;
            default -> 1;
        };
        int spell = CardTags.isLand(card) ? 0 : 1;
        return legend * 1000 + rarity * 100 + spell * 20 + Math.min((int) card.cmc(), 19);
    }

    static List<DeckPower.Entry> entries(List<DeckCardRow> rows) {
        return rows.stream()
                .map(row -> new DeckPower.Entry(row.card(), row.quantity(), row.zone()))
                .toList();
    }

    private static String ownerName(Map<Long, String> owners, long userId) {
        return owners.getOrDefault(userId, DEFAULT_OWNER);
    }

    private static Set<String> colorsOf(CardRecord card) {
        Set<String> colors = new HashSet<>();
        for (String color : card.colorIdentity().split(",")) {
            if (!color.isEmpty()) {
                colors.add(color);
            }
        }
        return colors;
    }

    private static String orderColors(Set<String> colors) {
        return COLOR_ORDER.stream().filter(colors::contains).reduce((a, b) -> a + "," + b).orElse("");
    }

    /**
     * Whether two printings are the same card for a deck line: the same name, or printings of its front face for a
     * double-faced card. The effect is the same either way; only the art the player picked changes.
     */
    private static boolean sameCard(CardRecord current, CardRecord printing) {
        String name = current.name().toLowerCase(Locale.ROOT);
        String other = printing.name().toLowerCase(Locale.ROOT);
        if (name.equals(other)) {
            return true;
        }
        String front = name;
        int split = front.indexOf('/');
        if (split > 0) front = front.substring(0, split).trim();
        return front.equals(other) || other.startsWith(front + " // ");
    }

    private static String lower(String name) {
        return name.strip().toLowerCase(Locale.ROOT);
    }

    private static String text(String field, String value) {
        if (value.isBlank()) {
            throw ApiException.invalid(field, "This field cannot be empty.");
        }
        return value.strip();
    }
}
