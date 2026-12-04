package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.decks.DeckCardRow;
import com.manaforge.decks.DeckFormats;
import com.manaforge.decks.DeckRecord;
import com.manaforge.decks.DeckRepository;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.tables.MatchRequests.ChoiceRequest;
import com.manaforge.tables.TableRepository.SeatDeck;
import com.manaforge.web.ApiException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Match lifecycle for a table. The match row is committed under the table lock before the engine runs,
 * so two starts cannot both pass the open-match check, and the engine can read the journal from any thread.
 */
@Service
public class MatchService {

    /** Seat 0 is the browser player; the web layer only ever answers for this seat. */
    public static final int HOST_SEAT = 0;
    private static final int BOT_SEAT = 1;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final TableService tableService;
    private final TableRepository tables;
    private final DeckRepository decks;
    private final MatchJournal journal;
    private final MatchEngine engine;
    private final EngineCatalog catalog;
    private final TransactionTemplate transactions;
    private final ManaForgeProperties properties;

    public MatchService(
            TableService tableService,
            TableRepository tables,
            DeckRepository decks,
            MatchJournal journal,
            MatchEngine engine,
            EngineCatalog catalog,
            TransactionTemplate transactions,
            ManaForgeProperties properties) {
        this.tableService = tableService;
        this.tables = tables;
        this.decks = decks;
        this.journal = journal;
        this.engine = engine;
        this.catalog = catalog;
        this.transactions = transactions;
        this.properties = properties;
    }

    public MatchView start(AuthPrincipal principal, String code) {
        GameTable table = tableService.hostedTable(principal, code);
        if (!catalog.ready()) {
            throw new EngineUnavailable("The card database is still loading.");
        }
        MatchRecord record = transactions.execute(status -> journalNewMatch(table));
        try {
            MatchView view = engine.start(new MatchSpec(record.matchId(), code, record.seed(), record.decks()));
            journal.setStatus(record.matchId(), view.status());
            return view;
        } catch (RuntimeException ex) {
            journal.setStatus(record.matchId(), "error");
            throw ex;
        }
    }

    /** The host's open match, seen from seat 0. Null when no match is open on the table. */
    public MatchView current(AuthPrincipal principal, String code) {
        tableService.hostedTable(principal, code);
        return journal.findOpenByTable(code)
                .map(match -> engine.view(match.matchId(), HOST_SEAT))
                .orElse(null);
    }

    public MatchView choose(AuthPrincipal principal, String code, ChoiceRequest in) {
        tableService.hostedTable(principal, code);
        MatchRecord open = openMatch(code);
        MatchView view = engine.submit(open.matchId(), HOST_SEAT, in.revision(), in.promptId(), in.optionId());
        journal.setStatus(open.matchId(), view.status());
        return view;
    }

    /** The id of the match a stream should follow, or empty when no match is open. */
    public Optional<String> streamMatchId(AuthPrincipal principal, String code) {
        tableService.hostedTable(principal, code);
        return journal.findOpenByTable(code).map(MatchRecord::matchId);
    }

    private MatchRecord openMatch(String code) {
        return journal.findOpenByTable(code)
                .orElseThrow(() -> ApiException.notFound("No match is open on this table."));
    }

    /** Runs under the table lock: rechecks for an open match, reads both decks, and journals the new match. */
    private MatchRecord journalNewMatch(GameTable table) {
        tables.lock(table.id());
        if (journal.findOpenByTable(table.code()).isPresent()) {
            throw ApiException.conflict("A match is already running on this table.");
        }
        List<SeatDeck> seats = tables.seatDecks(table.id());
        Long playerDeckId = deckAt(seats, HOST_SEAT);
        Long botDeckId = deckAt(seats, BOT_SEAT);
        if (playerDeckId == null || botDeckId == null) {
            throw ApiException.invalid("decks", "Both seats need a deck before the match can start.");
        }
        List<DeckSpec> specs = List.of(deckSpec(playerDeckId), deckSpec(botDeckId));
        checkPlayable(specs.get(0), specs.get(1));
        checkFormat(playerDeckId);
        checkFormat(botDeckId);
        MatchRecord record = new MatchRecord(
                "m_" + UUID.randomUUID().toString().replace("-", ""),
                table.code(),
                RANDOM.nextLong(),
                specs,
                "running",
                Instant.now(),
                properties.forge().revision());
        journal.create(record);
        return record;
    }

    private void checkPlayable(DeckSpec first, DeckSpec second) {
        List<String> unresolved = Stream.of(first, second)
                .flatMap(deck -> catalog.unresolved(deck).stream())
                .distinct()
                .toList();
        if (!unresolved.isEmpty()) {
            throw new UnsupportedDeck("Some cards are not in the Forge card database yet.", unresolved);
        }
        catalog.check(first, second);
    }

    /** A deck must follow the official rules of its own format. Casual decks have none to break. */
    private void checkFormat(long deckId) {
        DeckRecord deck = decks.find(deckId)
                .orElseThrow(() -> ApiException.invalid("decks", "A chosen deck no longer exists."));
        if (!DeckFormats.known(deck.format())) {
            throw new UnsupportedDeck(deck.name() + " has a format ManaForge does not know.", List.of());
        }
        FormatReport report = catalog.formatReport(deck.format(), DeckFormats.lines(decks.cardRows(deckId)));
        if (!report.legal()) {
            throw new UnsupportedDeck(
                    deck.name() + " is not legal in " + report.format() + ": " + String.join(" ", report.problems()),
                    List.of());
        }
    }

    private DeckSpec deckSpec(long deckId) {
        DeckRecord deck = decks.find(deckId)
                .orElseThrow(() -> ApiException.invalid("decks", "A chosen deck no longer exists."));
        List<DeckCardRow> rows = decks.cardRows(deckId);
        return new DeckSpec(deck.name(), cardRefs(rows, "mainboard"), cardRefs(rows, "commander"));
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

    private static Long deckAt(List<SeatDeck> seats, int seat) {
        return seats.stream()
                .filter(row -> row.seat() == seat)
                .findFirst()
                .map(SeatDeck::deckId)
                .orElse(null);
    }
}
