package com.manaforge.tables;

import com.manaforge.engine.tutorial.Tutorial;
import com.manaforge.persistence.Times;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
class TableRepository {

    private static final String COLUMNS = "id, code, host_user_id, name, format, max_players, starting_life, status, "
            + "turn_number, active_seat, current_phase, created_at, updated_at, bracket_min, bracket_max, max_deck_price, clock_seconds";

    private static final RowMapper<GameTable> TABLE = (rs, row) -> readTable(rs);

    private final JdbcClient jdbc;

    TableRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<GameTable> findByCode(String code) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM game_tables WHERE code = :code")
                .param("code", code)
                .query(TABLE)
                .optional();
    }

    Optional<GameTable> findById(long id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM game_tables WHERE id = :id")
                .param("id", id)
                .query(TABLE)
                .optional();
    }

    /** Open tables, newest first. A closed table leaves the lobby list but keeps its matches. */
    List<GameTable> recent(int limit) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM game_tables WHERE status <> 'closed' AND format <> :tutorial "
                        + "ORDER BY updated_at DESC, id DESC LIMIT :limit")
                .param("limit", limit)
                .param("tutorial", Tutorial.FORMAT)
                .query(TABLE)
                .list();
    }

    /** The tutorial tables a person left open. */
    List<GameTable> openTutorials(long hostUserId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM game_tables WHERE status <> 'closed' AND format = :tutorial "
                        + "AND host_user_id = :host")
                .param("tutorial", Tutorial.FORMAT)
                .param("host", hostUserId)
                .query(TABLE)
                .list();
    }

    /** Open tables whose last activity came before the cutoff (UTC). */
    List<GameTable> idleSince(LocalDateTime cutoff) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM game_tables WHERE status <> 'closed' AND updated_at < :cutoff")
                .param("cutoff", cutoff)
                .query(TABLE)
                .list();
    }

    /** Records activity at the table, so the idle sweep leaves it open. */
    void touchByCode(String code) {
        jdbc.sql("UPDATE game_tables SET updated_at = :now WHERE code = :code")
                .param("code", code)
                .param("now", Times.utcNow())
                .update();
    }

    boolean codeTaken(String code) {
        return jdbc.sql("SELECT COUNT(*) FROM game_tables WHERE code = :code")
                .param("code", code)
                .query(Long.class)
                .single() > 0;
    }

    long insert(String code, long hostUserId, String name, String format, int maxPlayers, int startingLife,
            DeckRules rules, Integer clockSeconds) {
        var now = Times.utcNow();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO game_tables (code, host_user_id, name, format, max_players, starting_life, status, "
                        + "turn_number, active_seat, current_phase, created_at, updated_at, bracket_min, bracket_max, "
                        + "max_deck_price, clock_seconds) VALUES (:code, :hostUserId, :name, :format, :maxPlayers, :startingLife, "
                        + "'waiting', 1, 0, 'main1', :now, :now, :bracketMin, :bracketMax, :maxDeckPrice, :clockSeconds)")
                .param("bracketMin", rules.bracketMin())
                .param("bracketMax", rules.bracketMax())
                .param("maxDeckPrice", rules.maxDeckPrice())
                .param("clockSeconds", clockSeconds)
                .param("code", code)
                .param("hostUserId", hostUserId)
                .param("name", name)
                .param("format", format)
                .param("maxPlayers", maxPlayers)
                .param("startingLife", startingLife)
                .param("now", now)
                .update(keys, "id");
        return keys.getKey().longValue();
    }

    /** Seat 0 is the host's. The other seats start open. */
    void insertSeats(long tableId, long hostUserId, int seats) {
        jdbc.sql("INSERT INTO table_seats (table_id, seat, user_id, bot, deck_id) VALUES (:tableId, 0, :hostUserId, FALSE, NULL)")
                .param("tableId", tableId)
                .param("hostUserId", hostUserId)
                .update();
        for (int seat = 1; seat < seats; seat++) {
            jdbc.sql("INSERT INTO table_seats (table_id, seat, user_id, bot, deck_id) VALUES (:tableId, :seat, NULL, FALSE, NULL)")
                    .param("tableId", tableId)
                    .param("seat", seat)
                    .update();
        }
    }

    void updateSettings(long id, String name, String format, int startingLife, DeckRules rules,
            Integer clockSeconds) {
        jdbc.sql("UPDATE game_tables SET name = :name, format = :format, starting_life = :startingLife, "
                        + "bracket_min = :bracketMin, bracket_max = :bracketMax, max_deck_price = :maxDeckPrice, "
                        + "clock_seconds = :clockSeconds, "
                        + "updated_at = :now WHERE id = :id")
                .param("bracketMin", rules.bracketMin())
                .param("bracketMax", rules.bracketMax())
                .param("maxDeckPrice", rules.maxDeckPrice())
                .param("clockSeconds", clockSeconds)
                .param("id", id)
                .param("name", name)
                .param("format", format)
                .param("startingLife", startingLife)
                .param("now", Times.utcNow())
                .update();
    }

    /** Closes the table. Its seats and matches stay in place, so its history is kept. */
    void close(long tableId) {
        jdbc.sql("UPDATE game_tables SET status = 'closed', updated_at = :now WHERE id = :id")
                .param("id", tableId)
                .param("now", Times.utcNow())
                .update();
    }

    void setInviteToken(long tableId, String token) {
        jdbc.sql("UPDATE game_tables SET invite_token = :token, updated_at = :now WHERE id = :id")
                .param("id", tableId)
                .param("token", token)
                .param("now", Times.utcNow())
                .update();
    }

    /** The invite token, or null when the table has none yet. */
    String inviteToken(long tableId) {
        return jdbc.sql("SELECT invite_token FROM game_tables WHERE id = :id")
                .param("id", tableId)
                .query(String.class)
                .single();
    }

    void setSeatDeck(long tableId, int seat, long deckId) {
        jdbc.sql("UPDATE table_seats SET deck_id = :deckId WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("deckId", deckId)
                .update();
        touch(tableId);
    }

    /** A person takes an open seat. Its deck is chosen afterwards. */
    void occupy(long tableId, int seat, long userId) {
        jdbc.sql("UPDATE table_seats SET user_id = :userId, bot = FALSE, bot_level = NULL, deck_id = NULL, "
                        + "bot_name = NULL, bot_sleeve = NULL "
                        + "WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("userId", userId)
                .update();
        touch(tableId);
    }

    /** The Forge bot takes a seat at the given level. Its deck is chosen afterwards. */
    void makeBot(long tableId, int seat, String level, String name, String sleeve) {
        jdbc.sql("UPDATE table_seats SET user_id = NULL, bot = TRUE, bot_level = :level, deck_id = NULL, "
                        + "bot_name = :name, bot_sleeve = :sleeve WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("level", level)
                .param("name", name)
                .param("sleeve", sleeve)
                .update();
        touch(tableId);
    }

    /** A bot seat plays at another level. Its deck stays. */
    void setBotLevel(long tableId, int seat, String level) {
        jdbc.sql("UPDATE table_seats SET bot_level = :level WHERE table_id = :tableId AND seat = :seat AND bot = TRUE")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("level", level)
                .update();
        touch(tableId);
    }

    void clearSeat(long tableId, int seat) {
        jdbc.sql("UPDATE table_seats SET user_id = NULL, bot = FALSE, bot_level = NULL, deck_id = NULL, "
                        + "bot_name = NULL, bot_sleeve = NULL WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .update();
        touch(tableId);
    }

    /** The lowest seat no person or bot holds, if any. */
    Optional<Integer> firstOpenSeat(long tableId) {
        return jdbc.sql("SELECT seat FROM table_seats WHERE table_id = :tableId AND user_id IS NULL AND bot = FALSE "
                        + "ORDER BY seat")
                .param("tableId", tableId)
                .query(Integer.class)
                .list()
                .stream()
                .findFirst();
    }

    Optional<Integer> seatOfUser(long tableId, long userId) {
        return jdbc.sql("SELECT seat FROM table_seats WHERE table_id = :tableId AND user_id = :userId")
                .param("tableId", tableId)
                .param("userId", userId)
                .query(Integer.class)
                .optional();
    }

    /** The decks a person sat down with, the table used last first, each once. */
    List<Long> lastDecks(long userId, int limit) {
        return jdbc.sql("SELECT s.deck_id FROM table_seats s JOIN game_tables t ON t.id = s.table_id "
                        + "WHERE s.user_id = :userId AND s.deck_id IS NOT NULL "
                        + "GROUP BY s.deck_id ORDER BY MAX(t.updated_at) DESC, MAX(t.id) DESC LIMIT :limit")
                .param("userId", userId)
                .param("limit", limit)
                .query(Long.class)
                .list();
    }

    /** Lets a person watch the table's matches. The caller holds the table's lock and checked they are not in the list. */
    void addWatcher(long tableId, long userId) {
        jdbc.sql("INSERT INTO table_watchers (table_id, user_id) VALUES (:tableId, :userId)")
                .param("tableId", tableId)
                .param("userId", userId)
                .update();
    }

    boolean watches(long tableId, long userId) {
        return jdbc.sql("SELECT COUNT(*) FROM table_watchers WHERE table_id = :tableId AND user_id = :userId")
                .param("tableId", tableId)
                .param("userId", userId)
                .query(Long.class)
                .single() > 0;
    }

    void removeWatcher(long tableId, long userId) {
        jdbc.sql("DELETE FROM table_watchers WHERE table_id = :tableId AND user_id = :userId")
                .param("tableId", tableId)
                .param("userId", userId)
                .update();
    }

    void clearWatchers(long tableId) {
        jdbc.sql("DELETE FROM table_watchers WHERE table_id = :tableId").param("tableId", tableId).update();
    }

    /** The names of the people who may watch the table, in alphabetical order. */
    List<String> watcherNames(long tableId) {
        return jdbc.sql("SELECT u.name FROM table_watchers w JOIN users u ON u.id = w.user_id "
                        + "WHERE w.table_id = :tableId ORDER BY u.name, u.id")
                .param("tableId", tableId)
                .query(String.class)
                .list();
    }

    /** Every seat with what it holds. The table's own rows are read in one pass. */
    List<SeatRow> seatRows(long tableId) {
        return seatRowsFor(List.of(tableId)).getOrDefault(tableId, List.of());
    }

    /** The seats of these tables in one query, keyed by table and in seat order, so a lobby list is not one query per table. */
    Map<Long, List<SeatRow>> seatRowsFor(Collection<Long> tableIds) {
        Map<Long, List<SeatRow>> byTable = new HashMap<>();
        if (tableIds.isEmpty()) {
            return byTable;
        }
        jdbc.sql("SELECT s.table_id, s.seat, s.user_id, s.bot, s.bot_level, s.deck_id, d.name AS deck_name, "
                        + "u.name AS user_name, u.avatar_icon, u.avatar_color, s.bot_name, s.bot_sleeve, d.sleeve_style AS deck_sleeve "
                        + "FROM table_seats s LEFT JOIN decks d ON d.id = s.deck_id "
                        + "LEFT JOIN users u ON u.id = s.user_id WHERE s.table_id IN (:tableIds) "
                        + "ORDER BY s.table_id, s.seat")
                .param("tableIds", List.copyOf(tableIds))
                .query((rs, row) -> {
                    SeatRow seat = new SeatRow(
                            rs.getInt("seat"),
                            rs.getObject("user_id") == null ? null : rs.getLong("user_id"),
                            rs.getBoolean("bot"),
                            rs.getString("bot_level"),
                            rs.getObject("deck_id") == null ? null : rs.getLong("deck_id"),
                            rs.getString("deck_name"),
                            rs.getString("user_name"),
                            rs.getString("avatar_icon"),
                            rs.getString("avatar_color"),
                            rs.getString("bot_name"),
                            rs.getString("bot_sleeve"),
                            rs.getString("deck_sleeve"));
                    byTable.computeIfAbsent(rs.getLong("table_id"), id -> new ArrayList<>()).add(seat);
                    return seat;
                })
                .list();
        return byTable;
    }

    /** One seat as the table's rows hold it: who sits there, if anyone, and the deck. */
    record SeatRow(int seat, Long userId, boolean bot, String botLevel, Long deckId, String deckName, String userName,
            String avatarIcon, String avatarColor, String botName, String botSleeve, String deckSleeve) {

        /** The name the table shows for the bot in this seat: its own, or the plain bot name for a bot seated before names. */
        String botDisplayName() {
            return botName == null ? Seat.BOT_NAME : botName;
        }

        Seat view() {
            return new Seat(seat, userId, deckId, deckName, bot ? botDisplayName() : userName, bot, bot ? botLevel : null,
                    bot && botSleeve != null ? botSleeve : deckSleeve, bot ? null : avatarIcon, bot ? null : avatarColor);
        }
    }

    /** Locks the table row for the rest of the transaction. Two starts or seat changes cannot interleave. */
    void lock(long tableId) {
        jdbc.sql("SELECT id FROM game_tables WHERE id = :id FOR UPDATE")
                .param("id", tableId)
                .query(Long.class)
                .optional();
    }

    Optional<String> userName(long userId) {
        return jdbc.sql("SELECT name FROM users WHERE id = :id")
                .param("id", userId)
                .query(String.class)
                .optional();
    }

    /** The names of these users in one query, for a list that shows more than one host. */
    Map<Long, String> userNames(Collection<Long> userIds) {
        Map<Long, String> names = new HashMap<>();
        if (userIds.isEmpty()) {
            return names;
        }
        jdbc.sql("SELECT id, name FROM users WHERE id IN (:ids)")
                .param("ids", List.copyOf(userIds))
                .query((rs, row) -> names.put(rs.getLong("id"), rs.getString("name")))
                .list();
        return names;
    }

    private void touch(long tableId) {
        jdbc.sql("UPDATE game_tables SET updated_at = :now WHERE id = :tableId")
                .param("tableId", tableId)
                .param("now", Times.utcNow())
                .update();
    }

    static GameTable readTable(ResultSet rs) throws SQLException {
        Instant created = Times.instant(rs, "created_at");
        Instant updated = Times.instant(rs, "updated_at");
        return new GameTable(
                rs.getLong("id"),
                rs.getString("code"),
                rs.getObject("host_user_id") == null ? null : rs.getLong("host_user_id"),
                rs.getString("name"),
                rs.getString("format"),
                rs.getInt("max_players"),
                rs.getInt("starting_life"),
                rs.getString("status"),
                rs.getInt("turn_number"),
                rs.getInt("active_seat"),
                rs.getString("current_phase"),
                created,
                updated,
                (Integer) rs.getObject("bracket_min", Integer.class),
                (Integer) rs.getObject("bracket_max", Integer.class),
                (Integer) rs.getObject("max_deck_price", Integer.class),
                (Integer) rs.getObject("clock_seconds", Integer.class));
    }
}
