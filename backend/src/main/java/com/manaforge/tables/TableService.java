package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.decks.DeckRecord;
import com.manaforge.decks.DeckRepository;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.tables.TableRequests.CreateTableRequest;
import com.manaforge.tables.TableRequests.SetDecksRequest;
import com.manaforge.tables.TableRequests.UpdateTableRequest;
import com.manaforge.tables.TableViews.SeatsResponse;
import com.manaforge.tables.TableViews.TableDetail;
import com.manaforge.tables.TableViews.TableSummary;
import com.manaforge.web.ApiException;
import java.security.SecureRandom;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lobby tables: settings, seats and their decks. Match play lives in MatchService. */
@Service
public class TableService {

    private static final List<String> CODE_PREFIXES =
            List.of("MANA", "AETH", "SOLR", "BOLT", "LOTU", "URZA", "JACE", "NISS");
    private static final String DEFAULT_FORMAT = "constructed";
    private static final int MAX_PLAYERS = 2;
    private static final int LIST_LIMIT = 20;
    private static final int CODE_ATTEMPTS = 100;
    private static final int DEFAULT_LIFE = 20;
    private static final int COMMANDER_LIFE = 40;
    private static final String UNNAMED_HOST = "Player";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final TableRepository tables;
    private final DeckRepository decks;
    private final MatchJournal journal;

    public TableService(TableRepository tables, DeckRepository decks, MatchJournal journal) {
        this.tables = tables;
        this.decks = decks;
        this.journal = journal;
    }

    public List<TableSummary> list() {
        return tables.recent(LIST_LIMIT).stream()
                .map(table -> {
                    String host = hostName(table);
                    return new TableSummary(table, tables.seats(table, host), host);
                })
                .toList();
    }

    @Transactional
    public GameTable create(AuthPrincipal principal, CreateTableRequest in) {
        String format = in.format() == null || in.format().isBlank() ? DEFAULT_FORMAT : in.format().strip();
        int startingLife = in.startingLife() != null ? in.startingLife() : defaultLife(format);
        long id = tables.insert(freeCode(), principal.id(), in.name().strip(), format, MAX_PLAYERS, startingLife);
        tables.insertSeats(id);
        return tables.findById(id).orElseThrow();
    }

    public TableDetail detail(String code) {
        GameTable table = byCode(code);
        return new TableDetail(table, table.hostUserId(), tables.seats(table, hostName(table)), openMatchStatus(code));
    }

    @Transactional
    public GameTable update(AuthPrincipal principal, String code, UpdateTableRequest in) {
        GameTable table = hostedTable(principal, code);
        tables.updateSettings(
                table.id(),
                in.name() == null ? table.name() : text("name", in.name()),
                in.format() == null ? table.format() : text("format", in.format()),
                in.startingLife() == null ? table.startingLife() : in.startingLife());
        return tables.findById(table.id()).orElseThrow();
    }

    /** Sets both seats. Runs under the table lock so it cannot interleave with a start. */
    @Transactional
    public SeatsResponse setDecks(AuthPrincipal principal, String code, SetDecksRequest in) {
        GameTable table = hostedTable(principal, code);
        tables.lock(table.id());
        if (journal.findOpenByTable(code).isPresent()) {
            throw ApiException.conflict("A match is running on this table. Decks cannot change until it ends.");
        }
        DeckRecord playerDeck = decks.find(in.playerDeckId())
                .orElseThrow(() -> ApiException.invalid("player_deck_id", "That deck does not exist."));
        if (playerDeck.userId() != principal.id() && !playerDeck.isPublic()) {
            throw ApiException.forbidden("Your seat must use your own deck or a public one.");
        }
        DeckRecord botDeck = decks.find(in.botDeckId())
                .orElseThrow(() -> ApiException.invalid("bot_deck_id", "That deck does not exist."));
        if (botDeck.userId() != principal.id() && !botDeck.isPublic()) {
            throw ApiException.forbidden("The bot's deck must be yours or public.");
        }
        tables.setSeatDeck(table.id(), 0, playerDeck.id());
        tables.setSeatDeck(table.id(), 1, botDeck.id());
        GameTable updated = tables.findById(table.id()).orElseThrow();
        return new SeatsResponse(updated, tables.seats(updated, hostName(updated)));
    }

    /** The table with this code, provided the caller is its host. */
    public GameTable hostedTable(AuthPrincipal principal, String code) {
        GameTable table = byCode(code);
        if (table.hostUserId() == null || table.hostUserId() != principal.id()) {
            throw ApiException.forbidden("Only the host can do that.");
        }
        return table;
    }

    private GameTable byCode(String code) {
        return tables.findByCode(code).orElseThrow(() -> ApiException.notFound("Table not found."));
    }

    private String openMatchStatus(String code) {
        return journal.findOpenByTable(code).map(MatchRecord::status).orElse(null);
    }

    private String hostName(GameTable table) {
        return table.hostUserId() == null ? UNNAMED_HOST : tables.userName(table.hostUserId()).orElse(UNNAMED_HOST);
    }

    private String freeCode() {
        for (int attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
            String code = CODE_PREFIXES.get(RANDOM.nextInt(CODE_PREFIXES.size())) + "-" + (1000 + RANDOM.nextInt(9000));
            if (!tables.codeTaken(code)) {
                return code;
            }
        }
        throw ApiException.conflict("No free table code was found. Try again.");
    }

    private static int defaultLife(String format) {
        return "commander".equalsIgnoreCase(format) ? COMMANDER_LIFE : DEFAULT_LIFE;
    }

    private static String text(String field, String value) {
        if (value.isBlank()) {
            throw ApiException.invalid(field, "This field cannot be empty.");
        }
        return value.strip();
    }
}
