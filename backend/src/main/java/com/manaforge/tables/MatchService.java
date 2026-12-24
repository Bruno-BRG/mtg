package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.cards.CardRecord;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.decks.DeckCardRow;
import com.manaforge.decks.DeckFormats;
import com.manaforge.decks.DeckRecord;
import com.manaforge.decks.DeckRepository;
import com.manaforge.decks.DeckService;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.BotLevel;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.engine.tutorial.Tutorial;
import com.manaforge.tables.MatchRequests.ChoiceRequest;
import com.manaforge.tables.TableRepository.SeatRow;
import com.manaforge.web.ApiException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Match lifecycle for a table. The match row is committed under the table lock before the engine runs,
 * so two starts cannot both pass the open-match check, and the engine can read the journal from any thread.
 */
@Service
public class MatchService {

    /** Seat 0 is the host's. A start answers with seat 0's view. */
    public static final int HOST_SEAT = 0;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String UNNAMED_PLAYER = "Player";

    /** The open match and the seat the caller plays in it. */
    public record SeatedMatch(String matchId, int seat) {}

    private final TableService tableService;
    private final TableRepository tables;
    private final DeckRepository decks;
    private final MatchJournal journal;
    private final MatchEngine engine;
    private final EngineCatalog catalog;
    private final TransactionTemplate transactions;
    private final ManaForgeProperties properties;
    private final TableDecks tableDecks;
    private final TableEvents events;
    private final MatchSeatRepository matchSeats;
    private final DeckService deckService;

    public MatchService(
            TableService tableService,
            TableRepository tables,
            DeckRepository decks,
            MatchJournal journal,
            MatchEngine engine,
            EngineCatalog catalog,
            TransactionTemplate transactions,
            ManaForgeProperties properties,
            TableDecks tableDecks,
            TableEvents events,
            MatchSeatRepository matchSeats,
            DeckService deckService) {
        this.deckService = deckService;
        this.matchSeats = matchSeats;
        this.events = events;
        this.tableService = tableService;
        this.tables = tables;
        this.decks = decks;
        this.journal = journal;
        this.engine = engine;
        this.catalog = catalog;
        this.transactions = transactions;
        this.properties = properties;
        this.tableDecks = tableDecks;
    }

    /** Opens the tutorial's table and starts its match. */
    public GameTable startTutorial(AuthPrincipal principal) {
        requireReady();
        GameTable table = tableService.createTutorial(principal);
        start(principal, table.code());
        return table;
    }

    void requireReady() {
        if (!catalog.ready()) {
            throw new EngineUnavailable("The card database is still loading.");
        }
    }

    /** Whether a match could start with this deck. True while the card database loads, when nothing can be checked. */
    boolean canStart(DeckRecord deck) {
        if (!catalog.ready()) {
            return true;
        }
        if (!deckService.legal(deck)) {
            return false;
        }
        DeckSpec spec = deckSpec(deck, decks.cardRows(deck.id()));
        try {
            checkPlayable(List.of(spec, spec));
            return true;
        } catch (UnsupportedDeck ex) {
            return false;
        }
    }

    public MatchView start(AuthPrincipal principal, String code) {
        GameTable table = tableService.hostedTable(principal, code);
        requireReady();
        MatchRecord record = transactions.execute(status -> journalNewMatch(table));
        try {
            MatchView view = engine.start(new MatchSpec(record.matchId(), code, record.seed(), record.seats(),
                    record.clockSeconds()));
            journal.setStatus(record.matchId(), view.status());
            tables.touchByCode(code);
            events.changed(code);
            return view;
        } catch (RuntimeException ex) {
            journal.setStatus(record.matchId(), "error");
            throw ex;
        }
    }

    /**
     * The caller's view of the open match, from the seat they play or as a spectator. Null when no match is open on the
     * table.
     */
    public MatchView current(AuthPrincipal principal, String code) {
        return followedMatch(principal, code)
                .map(match -> engine.view(match.matchId(), match.seat()))
                .orElse(null);
    }

    /**
     * Takes a choice from the caller's own seat. The engine checks that the seat owes the decision. Answers at the
     * engine's next step, so the request does not wait for the bot's whole turn; the rest arrives on the match stream.
     */
    public MatchView choose(AuthPrincipal principal, String code, ChoiceRequest in) {
        SeatedMatch match = seatedMatch(principal, code)
                .orElseThrow(() -> ApiException.notFound("No match is open on this table."));
        MatchView view = engine.submitStep(match.matchId(), match.seat(), in.revision(), in.promptId(), in.optionId());
        // The engine records the end of a match itself, as the bot's turn may finish it after this answer returns. A
        // running view must not overwrite that record, so only a settled status is written here.
        if (!"running".equals(view.status())) {
            journal.setStatus(match.matchId(), view.status());
            events.changed(code);
        }
        tables.touchByCode(code);
        return view;
    }

    /**
     * The matching options of the caller's pending prompt, for a card-name search box. Only the caller's own seat is
     * searched; the engine rejects a stale prompt id.
     */
    public List<OptionView> options(AuthPrincipal principal, String code, long promptId, String query, int limit) {
        SeatedMatch match = seatedMatch(principal, code)
                .orElseThrow(() -> ApiException.notFound("No match is open on this table."));
        return engine.searchOptions(match.matchId(), match.seat(), promptId, query, limit);
    }

    /** Any person seated at the table may give up the open match. The engine removes their seat from the game. */
    public MatchView concede(AuthPrincipal principal, String code) {
        SeatedMatch match = seatedMatch(principal, code)
                .orElseThrow(() -> ApiException.notFound("No match is open on this table."));
        MatchView view = engine.concede(match.matchId(), match.seat());
        journal.setStatus(match.matchId(), view.status());
        events.changed(code);
        tables.touchByCode(code);
        return view;
    }

    /**
     * The open match as the caller may follow it: from their own seat, or as a spectator (MatchEngine.SPECTATOR) when
     * they opened the table's watch link. Empty when no match is open. For reading only: every action goes through
     * seatedMatch.
     */
    public Optional<SeatedMatch> followedMatch(AuthPrincipal principal, String code) {
        GameTable table = tableService.table(code);
        Optional<Integer> seat = tables.seatOfUser(table.id(), principal.id());
        if (seat.isEmpty() && !tableService.mayWatch(principal, table)) {
            throw ApiException.forbidden("Only players seated at this table, and people they let watch, can see its match.");
        }
        return journal.findOpenByTable(code)
                .map(match -> new SeatedMatch(match.matchId(), seat.orElse(MatchEngine.SPECTATOR)));
    }

    /**
     * The open match and the caller's seat in it, or empty when no match is open. Only people seated at the table
     * may act in its match. Seats do not change while a match is open, so the seat found here is the seat they started in.
     */
    public Optional<SeatedMatch> seatedMatch(AuthPrincipal principal, String code) {
        GameTable table = tableService.table(code);
        int seat = tables.seatOfUser(table.id(), principal.id())
                .orElseThrow(() -> ApiException.forbidden("Only players seated at this table can see its match."));
        return journal.findOpenByTable(code).map(match -> new SeatedMatch(match.matchId(), seat));
    }

    /** Runs under the table lock: rechecks for an open match, reads every seat, and journals the new match. */
    private MatchRecord journalNewMatch(GameTable table) {
        tables.lock(table.id());
        if (journal.findOpenByTable(table.code()).isPresent()) {
            throw ApiException.conflict("A match is already running on this table.");
        }
        List<SeatRow> rows = tables.seatRows(table.id());
        if (Tutorial.FORMAT.equals(table.format())) {
            return journal(table, rows, Tutorial.seats(seatName(rows.getFirst(), new HashMap<>())), Tutorial.SEED);
        }
        boolean empty = rows.stream().anyMatch(row -> row.userId() == null && !row.bot());
        boolean noDeck = rows.stream().anyMatch(row -> row.deckId() == null);
        if (empty || noDeck) {
            throw ApiException.invalid("seats", "Every seat needs a player or a bot, and a deck, before the match can start.");
        }
        // Each seat's deck and its card rows are read once and reused for the fit, the spec and the format check.
        Map<Long, DeckRecord> decksById = new HashMap<>();
        Map<Long, List<DeckCardRow>> cardsByDeck = new HashMap<>();
        rows = fitDecks(table, rows, decksById, cardsByDeck);
        var seats = new ArrayList<SeatSpec>();
        var taken = new HashMap<String, Integer>();
        for (SeatRow row : rows) {
            DeckRecord deck = decksById.computeIfAbsent(row.deckId(),
                    id -> decks.find(id).orElseThrow(() -> ApiException.invalid(
                            "decks", "A chosen deck no longer exists.")));
            List<DeckCardRow> cards = cardsByDeck.computeIfAbsent(row.deckId(), decks::cardRows);
            seats.add(new SeatSpec(seatName(row, taken), !row.bot(), deckSpec(deck, cards), botLevel(row)));
        }
        checkPlayable(seats.stream().map(SeatSpec::deck).toList());
        for (SeatRow row : rows) {
            checkFormat(decksById.get(row.deckId()), cardsByDeck.get(row.deckId()));
        }
        return journal(table, rows, List.copyOf(seats), RANDOM.nextLong());
    }

    private MatchRecord journal(GameTable table, List<SeatRow> rows, List<SeatSpec> seats, long seed) {
        MatchRecord record = new MatchRecord(
                "m_" + UUID.randomUUID().toString().replace("-", ""),
                table.code(),
                seed,
                seats,
                "running",
                Instant.now(),
                properties.forge().revision(),
                null,
                table.clockSeconds());
        journal.create(record);
        matchSeats.recordSeats(record.matchId(), rows.stream().map(row -> row.bot() ? null : row.userId()).toList());
        return record;
    }

    /** The engine level of a bot seat; null for a person. */
    private static BotLevel botLevel(SeatRow row) {
        if (!row.bot()) {
            return null;
        }
        String level = row.botLevel() == null ? TableService.DEFAULT_BOT_LEVEL : row.botLevel();
        return BotLevel.valueOf(level.toUpperCase(Locale.ROOT));
    }

    /** A seat's name at the table. Two seats never share a name, so the engine can tell them apart in its views. */
    private static String seatName(SeatRow row, Map<String, Integer> taken) {
        String base = row.bot() ? row.botDisplayName() : row.userName() == null ? UNNAMED_PLAYER : row.userName();
        int count = taken.merge(base, 1, Integer::sum);
        return count == 1 ? base : base + " " + count;
    }

    private void checkPlayable(List<DeckSpec> specs) {
        List<String> unresolved = specs.stream()
                .flatMap(deck -> catalog.unresolved(deck).stream())
                .distinct()
                .toList();
        if (!unresolved.isEmpty()) {
            throw new UnsupportedDeck("Some cards are not in the Forge card database yet.", unresolved);
        }
        catalog.check(specs);
    }

    /**
     * Checks every deck against the table's limits. A bot whose deck no longer fits takes one that does; a person's deck
     * that does not fit stops the start.
     */
    private List<SeatRow> fitDecks(GameTable table, List<SeatRow> rows, Map<Long, DeckRecord> decksById,
            Map<Long, List<DeckCardRow>> cardsByDeck) {
        if (!DeckRules.of(table).any()) {
            return rows;
        }
        boolean changed = false;
        for (SeatRow row : rows) {
            if (row.bot()) {
                long fitting = tableDecks.botDeckFitting(table, row.deckId());
                if (fitting != row.deckId()) {
                    tables.setSeatDeck(table.id(), row.seat(), fitting);
                    changed = true;
                }
            } else {
                DeckRecord deck = decksById.computeIfAbsent(row.deckId(),
                        id -> decks.find(id).orElseThrow(() -> ApiException.invalid(
                                "decks", "A chosen deck no longer exists.")));
                List<DeckCardRow> cards = cardsByDeck.computeIfAbsent(row.deckId(), decks::cardRows);
                tableDecks.requireEligible(table, deck, cards);
            }
        }
        return changed ? tables.seatRows(table.id()) : rows;
    }

    /** A deck must follow the official rules of its own format. Casual decks have none to break. */
    private void checkFormat(DeckRecord deck, List<DeckCardRow> rows) {
        if (!DeckFormats.known(deck.format())) {
            throw new UnsupportedDeck(deck.name() + " has a format ManaForge does not know.", List.of());
        }
        FormatReport report = catalog.formatReport(deck.format(), DeckFormats.lines(rows));
        if (!report.legal()) {
            throw new UnsupportedDeck(
                    deck.name() + " is not legal in " + report.format() + ": " + String.join(" ", report.problems()),
                    List.of());
        }
    }

    private static DeckSpec deckSpec(DeckRecord deck, List<DeckCardRow> rows) {
        return new DeckSpec(deck.name(), cardRefs(rows, "mainboard"), cardRefs(rows, "commander"), companion(rows));
    }

    private static List<CardRef> cardRefs(List<DeckCardRow> rows, String zone) {
        return rows.stream()
                .filter(row -> row.zone().equals(zone))
                .map(row -> new CardRef(
                        row.card().name(),
                        row.card().setCode(),
                        row.card().collectorNumber(),
                        row.quantity()))
                .toList();
    }

    /**
     * The one sideboard card with the companion keyword (CR 702.139). A companion may live outside the sideboard in
     * the saved deck under a "companion" zone, so both are accepted. Forge checks the deck's restriction itself.
     */
    private static CardRef companion(List<DeckCardRow> rows) {
        return rows.stream()
                .filter(row -> row.zone().equals("sideboard") || row.zone().equals("companion"))
                .filter(row -> isCompanion(row.card()))
                .findFirst()
                .map(row -> new CardRef(
                        row.card().name(),
                        row.card().setCode(),
                        row.card().collectorNumber(),
                        1))
                .orElse(null);
    }

    private static boolean isCompanion(CardRecord card) {
        // The keyword list holds "Companion" (and, for a Doctor, "Doctor's companion"), so compare whole tokens.
        String keywords = card.keywords() == null ? "" : card.keywords().toLowerCase(Locale.ROOT);
        for (String keyword : keywords.split("[,\\[\\]\"']")) {
            if (keyword.strip().equals("companion")) {
                return true;
            }
        }
        // Older catalog imports may carry no keyword list, so fall back to the Oracle line that starts with the keyword.
        String oracle = card.oracleText() == null ? "" : card.oracleText().toLowerCase(Locale.ROOT).strip();
        return oracle.startsWith("companion —") || oracle.startsWith("companion -")
                || oracle.contains("\ncompanion —") || oracle.contains("\ncompanion -");
    }
}
