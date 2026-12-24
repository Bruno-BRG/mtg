package com.manaforge.tables;

import com.manaforge.auth.AuthPrincipal;
import com.manaforge.decks.DeckRecord;
import com.manaforge.decks.DeckRepository;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.engine.tutorial.Tutorial;
import com.manaforge.tables.TableRepository.SeatRow;
import com.manaforge.tables.TableRequests.CreateTableRequest;
import com.manaforge.tables.TableRequests.UpdateTableRequest;
import com.manaforge.tables.TableViews.LastMatch;
import com.manaforge.tables.TableViews.SeatsResponse;
import com.manaforge.tables.TableViews.TableDetail;
import com.manaforge.tables.TableViews.TableSummary;
import com.manaforge.tables.TableViews.TunedSeat;
import com.manaforge.decks.DeckTuner.TunePlan;
import com.manaforge.web.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lobby tables: settings, seats, invites and the deck in each seat. Match play lives in MatchService. */
@Service
public class TableService {

    private static final List<String> CODE_PREFIXES =
            List.of("MANA", "AETH", "SOLR", "BOLT", "LOTU", "URZA", "JACE", "NISS");
    private static final String DEFAULT_FORMAT = "constructed";
    private static final int DEFAULT_PLAYERS = 2;
    private static final int MIN_PLAYERS = 2;
    private static final int MAX_PLAYERS = 4;
    private static final int MAX_NAME = 80;
    private static final int LIST_LIMIT = 20;
    private static final int CODE_ATTEMPTS = 100;
    private static final int DEFAULT_LIFE = 20;
    private static final int COMMANDER_LIFE = 40;
    private static final int INVITE_BYTES = 24;
    /** Each watcher may hold an event stream open, so one shared link cannot fill the server with them. */
    private static final int MAX_WATCHERS = 20;
    private static final String UNNAMED_HOST = "Player";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final TableRepository tables;
    private final DeckRepository decks;
    private final MatchJournal journal;
    private final TableDecks tableDecks;

    private final TableEvents events;

    public TableService(
            TableRepository tables,
            DeckRepository decks,
            MatchJournal journal,
            TableDecks tableDecks,
            TableEvents events) {
        this.events = events;
        this.tables = tables;
        this.decks = decks;
        this.journal = journal;
        this.tableDecks = tableDecks;
    }

    /** The lobby list: every table's seats and host name are read in one query each, not one per table. */
    public List<TableSummary> list() {
        List<GameTable> recent = tables.recent(LIST_LIMIT);
        Map<Long, List<SeatRow>> seatsByTable =
                tables.seatRowsFor(recent.stream().map(GameTable::id).toList());
        Map<Long, String> hostNames = tables.userNames(recent.stream()
                .map(GameTable::hostUserId)
                .filter(Objects::nonNull)
                .distinct()
                .toList());
        return recent.stream()
                .map(table -> new TableSummary(
                        table,
                        seatsByTable.getOrDefault(table.id(), List.of()).stream().map(SeatRow::view).toList(),
                        hostName(table, hostNames)))
                .toList();
    }

    @Transactional
    public GameTable create(AuthPrincipal principal, CreateTableRequest in) {
        String format = in.format() == null || in.format().isBlank() ? DEFAULT_FORMAT : playable(in.format().strip());
        int startingLife = in.startingLife() != null ? in.startingLife() : defaultLife(format);
        int players = in.maxPlayers() == null ? DEFAULT_PLAYERS : in.maxPlayers();
        if (players < MIN_PLAYERS || players > MAX_PLAYERS) {
            throw ApiException.invalid("max_players", "A table has two to four seats.");
        }
        DeckRules rules = DeckRules.of(in.bracketMin(), in.bracketMax(), in.maxDeckPrice());
        Integer clockSeconds = in.clockSeconds() != null && in.clockSeconds() > 0 ? in.clockSeconds() : null;
        long id = tables.insert(freeCode(), principal.id(), in.name().strip(), format, players, startingLife, rules,
                clockSeconds);
        tables.insertSeats(id, principal.id(), players);
        tables.setInviteToken(id, newInviteToken());
        GameTable created = tables.findById(id).orElseThrow();
        events.changed(created.code());
        return created;
    }

    /**
     * A new table for the tutorial: the person against the easy bot. It stays out of the lobby list, and the ones the
     * person left open close, so starting over never leaves two.
     */
    @Transactional
    public GameTable createTutorial(AuthPrincipal principal) {
        tables.openTutorials(principal.id()).forEach(old -> close(principal, old.code()));
        long id = tables.insert(freeCode(), principal.id(), Tutorial.TABLE_NAME, Tutorial.FORMAT, MIN_PLAYERS,
                Tutorial.STARTING_LIFE, DeckRules.of(null, null, null), null);
        tables.insertSeats(id, principal.id(), MIN_PLAYERS);
        tables.makeBot(id, 1, "easy", Tutorial.BOT_NAME, null);
        tables.setInviteToken(id, newInviteToken());
        return tables.findById(id).orElseThrow();
    }

    /** A new table named after the deck, with the person and it in the first seat and a bot in the other. */
    @Transactional
    public GameTable createQuick(AuthPrincipal principal, DeckRecord deck) {
        String name = deck.name().length() > MAX_NAME ? deck.name().substring(0, MAX_NAME) : deck.name();
        GameTable table = create(principal,
                new CreateTableRequest(name, deck.format(), null, MIN_PLAYERS, null, null, null, null));
        tables.setSeatDeck(table.id(), 0, deck.id());
        fillWithBot(principal, table.code(), 1, null);
        return tables.findById(table.id()).orElseThrow();
    }

    /** Who sits at a table made by a draft: a person, or a bot with this name, and the deck they drafted. */
    public record DraftedSeat(Long userId, String botName, long deckId) {}

    /** A new table for people and bots who drafted together, with everybody seated and their decks chosen. */
    @Transactional
    public GameTable createDrafted(AuthPrincipal principal, String name, String format, int life,
            List<DraftedSeat> seats, String level) {
        String botLevel = level == null ? DEFAULT_BOT_LEVEL : botLevel(level);
        String title = name.length() > MAX_NAME ? name.substring(0, MAX_NAME) : name;
        long id = tables.insert(freeCode(), principal.id(), title, format, seats.size(), life,
                DeckRules.of(null, null, null), null);
        tables.insertSeats(id, principal.id(), seats.size());
        for (int seat = 0; seat < seats.size(); seat++) {
            DraftedSeat player = seats.get(seat);
            if (player.userId() == null) {
                tables.makeBot(id, seat, botLevel, player.botName(), BotPersonas.pick(Set.of()).sleeve());
            } else if (seat > 0) {
                tables.occupy(id, seat, player.userId());
            }
            tables.setSeatDeck(id, seat, player.deckId());
        }
        tables.setInviteToken(id, newInviteToken());
        GameTable created = tables.findById(id).orElseThrow();
        events.changed(created.code());
        return created;
    }

    /** A bot's name that is not among those taken. */
    public static String botName(Collection<String> taken) {
        return BotPersonas.pick(taken).name();
    }

    /** The table with its seats. Only the host is sent the invite link. */
    public TableDetail detail(AuthPrincipal principal, String code) {
        GameTable table = byCode(code);
        String invite = isHost(table, principal) ? tables.inviteToken(table.id()) : null;
        boolean watching = tables.seatOfUser(table.id(), principal.id()).isEmpty()
                && tables.watches(table.id(), principal.id());
        return new TableDetail(table, table.hostUserId(), seats(table), openMatchStatus(code), lastMatch(code),
                watching, tables.watcherNames(table.id()), invite);
    }

    @Transactional
    public GameTable update(AuthPrincipal principal, String code, UpdateTableRequest in) {
        GameTable table = hostedTable(principal, code);
        tables.updateSettings(
                table.id(),
                in.name() == null ? table.name() : text("name", in.name()),
                in.format() == null ? table.format() : playable(text("format", in.format())),
                in.startingLife() == null ? table.startingLife() : in.startingLife(),
                DeckRules.of(
                        in.bracketMin() == null ? table.bracketMin() : in.bracketMin(),
                        in.bracketMax() == null ? table.bracketMax() : in.bracketMax(),
                        in.maxDeckPrice() == null ? table.maxDeckPrice() : in.maxDeckPrice()),
                in.clockSeconds() == null ? table.clockSeconds()
                        : in.clockSeconds() == 0 ? null : in.clockSeconds());
        events.changed(code);
        return tables.findById(table.id()).orElseThrow();
    }

    /** A friend takes the first open seat with the table's invite token. */
    @Transactional
    public TableDetail join(AuthPrincipal principal, String code, String inviteToken) {
        GameTable table = byCode(code);
        tables.lock(table.id());
        requireOpen(tables.findById(table.id()).orElseThrow());
        if (tables.seatOfUser(table.id(), principal.id()).isPresent()) {
            throw ApiException.conflict("You already have a seat at this table.");
        }
        requireNoOpenMatch(code, "Seats cannot change while a match is running.");
        requireInvite(table, inviteToken);
        int seat = tables.firstOpenSeat(table.id())
                .orElseThrow(() -> ApiException.conflict("This table is full."));
        tables.occupy(table.id(), seat, principal.id());
        tables.removeWatcher(table.id(), principal.id());
        events.changed(code);
        return detail(principal, code);
    }

    /**
     * A friend with the table's link watches its matches without a seat, at any moment, a match under way included.
     * They see only what every player already knows. Asking again changes nothing.
     */
    @Transactional
    public TableDetail watch(AuthPrincipal principal, String code, String inviteToken) {
        GameTable table = byCode(code);
        tables.lock(table.id());
        requireOpen(tables.findById(table.id()).orElseThrow());
        requireInvite(table, inviteToken);
        if (tables.seatOfUser(table.id(), principal.id()).isPresent()) {
            throw ApiException.conflict("You already have a seat at this table.");
        }
        if (!tables.watches(table.id(), principal.id())) {
            if (tables.watcherNames(table.id()).size() >= MAX_WATCHERS) {
                throw ApiException.conflict("This table has no room for more people watching.");
            }
            tables.addWatcher(table.id(), principal.id());
            events.changed(code);
        }
        return detail(principal, code);
    }

    /** Whether the person may follow the table's matches without a seat. */
    boolean mayWatch(AuthPrincipal principal, GameTable table) {
        return tables.watches(table.id(), principal.id());
    }

    private void requireInvite(GameTable table, String inviteToken) {
        String token = tables.inviteToken(table.id());
        if (token == null || !MessageDigest.isEqual(
                token.getBytes(StandardCharsets.UTF_8), inviteToken.getBytes(StandardCharsets.UTF_8))) {
            throw ApiException.forbidden("That invite link is not valid.");
        }
    }

    /**
     * The host closes the table. It leaves the lobby list and takes no more players or changes. Its matches stay in
     * the journal. A match that is still running must end first, unless every seat besides the host's is a bot: then
     * the host may close at any time, and that match is abandoned.
     */
    @Transactional
    public void close(AuthPrincipal principal, String code) {
        GameTable table = byCode(code);
        if (!isHost(table, principal)) {
            throw ApiException.forbidden("Only the host can close this table.");
        }
        tables.lock(table.id());
        journal.findOpenByTable(code).ifPresent(match -> {
            if (hasPersonBesideHost(table)) {
                throw ApiException.conflict("Finish the match on this table before you close it.");
            }
            journal.setStatus(match.matchId(), "abandoned");
        });
        tables.close(table.id());
        events.changed(code);
    }

    /** A seat that a person other than the host holds. Only a table without one may be closed in the middle of a match. */
    private boolean hasPersonBesideHost(GameTable table) {
        return seats(table).stream()
                .anyMatch(seat -> seat.userId() != null && !Objects.equals(seat.userId(), table.hostUserId()));
    }

    /** The host makes a new invite link. The link it replaces stops working, for those who watch through it too. */
    @Transactional
    public TableDetail rotateInvite(AuthPrincipal principal, String code) {
        GameTable table = hostedTable(principal, code);
        tables.setInviteToken(table.id(), newInviteToken());
        tables.clearWatchers(table.id());
        events.changed(code);
        return detail(principal, code);
    }

    /** The person in a seat chooses its deck. The host chooses the deck of a bot seat. */
    @Transactional
    public SeatsResponse setSeatDeck(AuthPrincipal principal, String code, int seat, long deckId) {
        GameTable table = byCode(code);
        tables.lock(table.id());
        requireOpen(table);
        requireNoOpenMatch(code, "Decks cannot change while a match is running.");
        SeatRow row = seatRow(table, seat);
        boolean occupant = row.userId() != null && row.userId() == principal.id();
        boolean hostOfBot = row.bot() && isHost(table, principal);
        if (!occupant && !hostOfBot) {
            throw ApiException.forbidden("Only the player in this seat, or the host for a bot, can choose its deck.");
        }
        DeckRecord deck = decks.find(deckId)
                .orElseThrow(() -> ApiException.invalid("deck_id", "That deck does not exist."));
        if (deck.userId() != principal.id() && !deck.isPublic()) {
            throw ApiException.forbidden("A seat must use your own deck or a public one.");
        }
        requireTableFormat(table, deck);
        tableDecks.requireEligible(table, deck);
        tables.setSeatDeck(table.id(), seat, deck.id());
        events.changed(code);
        return seatsResponse(table);
    }

    /** The swaps that would make a deck fit this table. Anyone at the table may ask, for a deck they may seat. */
    public TunePlan tunePlan(AuthPrincipal principal, String code, long deckId) {
        GameTable table = byCode(code);
        return tableDecks.plan(table, usableDeck(principal, deckId));
    }

    /**
     * Makes the swaps on a copy of the deck named name and seats it. A person's copy is theirs; the host tuning a bot's
     * deck makes a public copy the bots own.
     */
    @Transactional
    public TunedSeat tuneSeat(AuthPrincipal principal, String code, int seat, long deckId, String name) {
        GameTable table = byCode(code);
        tables.lock(table.id());
        requireOpen(table);
        requireNoOpenMatch(code, "Decks cannot change while a match is running.");
        SeatRow row = seatRow(table, seat);
        boolean occupant = row.userId() != null && row.userId() == principal.id();
        boolean hostOfBot = row.bot() && isHost(table, principal);
        if (!occupant && !hostOfBot) {
            throw ApiException.forbidden("Only the player in this seat, or the host for a bot, can choose its deck.");
        }
        DeckRecord source = usableDeck(principal, deckId);
        requireTableFormat(table, source);
        DeckRecord tuned = occupant
                ? tableDecks.tunedCopy(table, source, principal.id(), name, false)
                : tableDecks.tunedCopy(table, source, botOwnerId(), name, true);
        tables.setSeatDeck(table.id(), seat, tuned.id());
        events.changed(code);
        SeatsResponse after = seatsResponse(table);
        return new TunedSeat(tuned.id(), tuned.name(), after.table(), after.seats());
    }

    private long botOwnerId() {
        return tableDecks.botOwnerId();
    }

    /** A seat takes only decks of the table's own format, so a Commander deck never sits at a Standard table. */
    private static void requireTableFormat(GameTable table, DeckRecord deck) {
        if (!table.format().equals(deck.format())) {
            throw ApiException.invalid(
                    "deck_id", deck.name() + " is a " + deck.format() + " deck; this table plays " + table.format() + ".");
        }
    }

    /** The deck, when the person may sit down with it: their own, or a public one. */
    DeckRecord usableDeck(AuthPrincipal principal, long deckId) {
        DeckRecord deck = decks.find(deckId)
                .orElseThrow(() -> ApiException.invalid("deck_id", "That deck does not exist."));
        if (deck.userId() != principal.id() && !deck.isPublic()) {
            throw ApiException.forbidden("A seat must use your own deck or a public one.");
        }
        return deck;
    }

    /**
     * The host gives an open seat to a bot, at level (medium when none is given). The bot takes a name and sleeve of its
     * own, and a starter deck of the table's format that fits its limits (tuned by force when none does). For a seat the bot already holds, a level changes how it plays and keeps its deck.
     */
    @Transactional
    public SeatsResponse fillWithBot(AuthPrincipal principal, String code, int seat, String level) {
        String chosen = level == null ? null : botLevel(level);
        GameTable table = hostedTable(principal, code);
        tables.lock(table.id());
        requireNoOpenMatch(code, "Seats cannot change while a match is running.");
        SeatRow row = seatRow(table, seat);
        if (row.userId() != null) {
            throw ApiException.conflict("A person holds this seat. Remove them first.");
        }
        if (!row.bot()) {
            Set<String> taken = tables.seatRows(table.id()).stream()
                    .filter(SeatRow::bot)
                    .map(SeatRow::botDisplayName)
                    .collect(Collectors.toSet());
            BotPersonas.Persona persona = BotPersonas.pick(taken);
            tables.makeBot(table.id(), seat, chosen == null ? DEFAULT_BOT_LEVEL : chosen, persona.name(), persona.sleeve());
            Set<Long> seated = tables.seatRows(table.id()).stream()
                    .map(SeatRow::deckId)
                    .filter(java.util.Objects::nonNull)
                    .collect(Collectors.toSet());
            tableDecks.botDeck(table, seated).ifPresent(deck -> tables.setSeatDeck(table.id(), seat, deck));
        } else if (chosen != null && !chosen.equals(row.botLevel())) {
            tables.setBotLevel(table.id(), seat, chosen);
        }
        events.changed(code);
        return seatsResponse(table);
    }

    /** The levels a bot seat plays at, weakest first, as the API names them. */
    public static final List<String> BOT_LEVELS = List.of("easy", "medium", "hard", "expert");

    public static final String DEFAULT_BOT_LEVEL = "medium";

    private static String botLevel(String requested) {
        String level = requested.trim().toLowerCase(Locale.ROOT);
        if (!BOT_LEVELS.contains(level)) {
            throw ApiException.invalid("level", "The bot level must be easy, medium, hard or expert.");
        }
        return level;
    }

    /** Empties a seat. The host empties any seat but the first; a person may leave their own seat. */
    @Transactional
    public SeatsResponse clearSeat(AuthPrincipal principal, String code, int seat) {
        GameTable table = byCode(code);
        tables.lock(table.id());
        requireOpen(table);
        requireNoOpenMatch(code, "Seats cannot change while a match is running.");
        SeatRow row = seatRow(table, seat);
        boolean occupant = row.userId() != null && row.userId() == principal.id();
        if (!occupant && !isHost(table, principal)) {
            throw ApiException.forbidden("Only the host can empty this seat.");
        }
        if (seat == 0) {
            throw ApiException.conflict("The host keeps the first seat.");
        }
        tables.clearSeat(table.id(), seat);
        events.changed(code);
        return seatsResponse(table);
    }

    /** The table with this code, provided the caller is its host. */
    public GameTable hostedTable(AuthPrincipal principal, String code) {
        GameTable table = byCode(code);
        if (!isHost(table, principal)) {
            throw ApiException.forbidden("Only the host can do that.");
        }
        requireOpen(table);
        return table;
    }

    /** The table with this code. */
    public GameTable table(String code) {
        return byCode(code);
    }

    /** Refuses a seat change while a match is open on the table: the seats of a running match stay as they started. */
    void requireNoOpenMatch(String code, String message) {
        if (journal.findOpenByTable(code).isPresent()) {
            throw ApiException.conflict(message);
        }
    }

    List<Seat> seats(GameTable table) {
        return tables.seatRows(table.id()).stream().map(SeatRow::view).toList();
    }

    private SeatsResponse seatsResponse(GameTable table) {
        GameTable updated = tables.findById(table.id()).orElseThrow();
        return new SeatsResponse(updated, seats(updated));
    }

    private SeatRow seatRow(GameTable table, int seat) {
        return tables.seatRows(table.id()).stream()
                .filter(row -> row.seat() == seat)
                .findFirst()
                .orElseThrow(() -> ApiException.notFound("This table has no such seat."));
    }

    /** A closed table takes no more changes. Its history stays readable. */
    private static void requireOpen(GameTable table) {
        if ("closed".equals(table.status())) {
            throw ApiException.conflict("This table is closed.");
        }
    }

    private static boolean isHost(GameTable table, AuthPrincipal principal) {
        return table.hostUserId() != null && table.hostUserId() == principal.id();
    }

    private GameTable byCode(String code) {
        return tables.findByCode(code).orElseThrow(() -> ApiException.notFound("Table not found."));
    }

    private String openMatchStatus(String code) {
        return journal.findOpenByTable(code).map(MatchRecord::status).orElse(null);
    }

    /** How the newest match ended. Null while a match is open, or when no match has ended yet. */
    private LastMatch lastMatch(String code) {
        return journal.findLatestByTable(code)
                .filter(match -> "finished".equals(match.status()) || "error".equals(match.status()))
                .map(match -> new LastMatch(match.status(), match.winnerSeat(), winnerName(match)))
                .orElse(null);
    }

    /** The winner's name as it was when that match started, so a later seat change does not rename it. */
    private static String winnerName(MatchRecord match) {
        return match.winnerSeat() == null ? null : match.seats().get(match.winnerSeat()).name();
    }

    private static String hostName(GameTable table, Map<Long, String> names) {
        return table.hostUserId() == null ? UNNAMED_HOST : names.getOrDefault(table.hostUserId(), UNNAMED_HOST);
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

    /** The tutorial has its own way in: a table with its format but other seats would start without decks. */
    private static String playable(String format) {
        if (Tutorial.FORMAT.equalsIgnoreCase(format)) {
            throw ApiException.invalid("format", "Choose a format ManaForge plays.");
        }
        return format;
    }

    private static String newInviteToken() {
        byte[] bytes = new byte[INVITE_BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Brawl is played with Commander's life total: the engine picks the game type from the commander zone. */
    private static int defaultLife(String format) {
        boolean commanderLife = "commander".equalsIgnoreCase(format) || "brawl".equalsIgnoreCase(format);
        return commanderLife ? COMMANDER_LIFE : DEFAULT_LIFE;
    }

    private static String text(String field, String value) {
        if (value.isBlank()) {
            throw ApiException.invalid(field, "This field cannot be empty.");
        }
        return value.strip();
    }
}
