package com.manaforge.brawl;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.brawl.BrawlRepository.PoolRow;
import com.manaforge.cards.CardRecord;
import com.manaforge.cards.CardRepository;
import com.manaforge.decks.BotDecks;
import com.manaforge.decks.DeckRecord;
import com.manaforge.decks.DeckRepository;
import com.manaforge.decks.DeckRequests.ImportDeckRequest;
import com.manaforge.decks.DeckRequests.UpdateDeckRequest;
import com.manaforge.decks.DeckService;
import com.manaforge.decks.DeckViews.ImportResult;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.web.ApiException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Random;
import org.springframework.stereotype.Service;

/**
 * Brawl mode. A player opens booster packs that Forge prints from Standard sets, keeps every card in a pool, and builds
 * a Brawl deck from it. The bots open their own packs and build their decks the same way.
 */
@Service
public class BrawlService {

    /** The deck and table format name of Brawl. */
    public static final String FORMAT = "brawl";
    /** Packs a player may open in one request. */
    static final int MAX_PACKS = 10;
    /** Brawl decks kept for the bots. Once there are this many, a bot seat takes one of them. */
    static final int BOT_DECKS = 8;
    /** Packs a bot may open before its pool is judged unable to make a deck. */
    private static final int BOT_PACK_LIMIT = 12;
    private static final String DEFAULT_NAME = "Brawl deck";

    /** A card a pack printed: its name and the printing Forge chose. */
    public record CardView(String name, String setCode, String collectorNumber) {}

    /** A pool entry: a card, its printing, how many copies were opened, its colours, and whether it can command. */
    public record PoolEntry(String name, String setCode, int copies, String identity, boolean commander) {}

    /** The pool: packs opened, the cards in it, and the names that can lead a deck. */
    public record PoolView(long packsOpened, List<PoolEntry> cards, List<String> commanders) {}

    /** The packs one request opened, each as the cards it printed. */
    public record OpenedPacks(List<List<CardView>> packs) {}

    private final EngineCatalog engine;
    private final CardRepository catalog;
    private final BrawlRepository brawl;
    private final DeckService deckService;
    private final DeckRepository decks;
    private final BotDecks botDecks;
    private final Random random = new SecureRandom();

    public BrawlService(EngineCatalog engine, CardRepository catalog, BrawlRepository brawl, DeckService deckService,
            DeckRepository decks, BotDecks botDecks) {
        this.engine = engine;
        this.catalog = catalog;
        this.brawl = brawl;
        this.deckService = deckService;
        this.decks = decks;
        this.botDecks = botDecks;
    }

    /** Opens packs for the player, and adds every card they print to the player's pool. */
    public OpenedPacks openPacks(AuthPrincipal principal, Integer count) {
        int packs = count == null ? 1 : count;
        if (packs < 1 || packs > MAX_PACKS) {
            throw ApiException.invalid("count", "Open between 1 and " + MAX_PACKS + " packs at a time.");
        }
        var opened = new ArrayList<List<CardView>>();
        for (int i = 0; i < packs; i++) {
            List<PackCard> pack = engine.openPack();
            brawl.addPack(principal.id(), pack);
            opened.add(pack.stream().map(BrawlService::view).toList());
        }
        return new OpenedPacks(List.copyOf(opened));
    }

    /** The player's pool, with the names that can lead a Brawl deck. */
    public PoolView pool(AuthPrincipal principal) {
        List<PoolRow> rows = brawl.pool(principal.id());
        Map<String, CardRecord> known = known(rows.stream().map(PoolRow::name).toList());
        List<PoolEntry> entries = new ArrayList<>();
        List<String> commanders = new ArrayList<>();
        for (PoolRow row : rows) {
            CardRecord card = known.get(lower(row.name()));
            if (card == null) {
                continue;
            }
            boolean commander = BrawlBuilder.isCommander(card);
            entries.add(new PoolEntry(
                    row.name(), row.setCode(), row.copies(), BrawlBuilder.identityText(card), commander));
            if (commander) {
                commanders.add(row.name());
            }
        }
        return new PoolView(brawl.packCount(principal.id()), entries, commanders);
    }

    /** Builds a Brawl deck from the player's pool and saves it as their own. */
    public ImportResult buildDeck(AuthPrincipal principal, String name, String commander) {
        BrawlBuilder.Built built;
        try {
            built = BrawlBuilder.build(pooled(principal.id()), commander, random);
        } catch (IllegalArgumentException | IllegalStateException refused) {
            throw ApiException.unprocessable(refused.getMessage(), Map.of());
        }
        return deckService.importDeck(principal, new ImportDeckRequest(deckName(name), FORMAT, built.text()));
    }

    /**
     * The deck for a bot seat. The bots open their own packs and build a deck the same way a player does; their decks
     * are kept public, and once there are BOT_DECKS of them a seat takes one of those.
     */
    public long botDeck() {
        AuthPrincipal owner = botDecks.owner();
        List<DeckRecord> owned = decks.forUser(owner.id()).stream()
                .filter(deck -> FORMAT.equals(deck.format()))
                .toList();
        if (owned.size() >= BOT_DECKS) {
            return owned.get(random.nextInt(owned.size())).id();
        }
        var pool = new ArrayList<CardRecord>();
        for (int i = 0; i < BOT_PACK_LIMIT; i++) {
            List<PackCard> pack = engine.openPack();
            Map<String, CardRecord> found = catalog.findByNamesOrFrontFaces(
                    pack.stream().map(card -> lower(card.name())).distinct().toList());
            for (PackCard card : pack) {
                CardRecord known = found.get(lower(card.name()));
                if (known != null) {
                    pool.add(known);
                }
            }
            Optional<BrawlBuilder.Built> built = BrawlBuilder.tryBuild(pool, random);
            if (built.isPresent()) {
                DeckRecord deck = deckService.importDeck(owner, new ImportDeckRequest(
                        "Brawl bot " + (owned.size() + 1), FORMAT, built.get().text())).deck();
                deckService.update(owner, deck.id(), new UpdateDeckRequest(null, null, null, true, null, null));
                return deck.id();
            }
        }
        throw new IllegalStateException("The bots could not build a Brawl deck from " + BOT_PACK_LIMIT + " packs.");
    }

    /** The cards in the player's pool that the catalog knows, one per name. */
    private List<CardRecord> pooled(long userId) {
        List<PoolRow> rows = brawl.pool(userId);
        Map<String, CardRecord> known = known(rows.stream().map(PoolRow::name).toList());
        return rows.stream().map(row -> known.get(lower(row.name()))).filter(Objects::nonNull).toList();
    }

    private Map<String, CardRecord> known(Collection<String> names) {
        return catalog.findByNamesOrFrontFaces(names.stream().map(BrawlService::lower).distinct().toList());
    }

    private static CardView view(PackCard card) {
        return new CardView(card.name(), card.setCode(), card.collectorNumber());
    }

    private static String deckName(String requested) {
        return requested == null || requested.isBlank() ? DEFAULT_NAME : requested.strip();
    }

    private static String lower(String name) {
        return name.toLowerCase(Locale.ROOT);
    }
}
