package com.manaforge.tables;

import com.manaforge.engine.api.AiLevel;
import com.manaforge.persistence.Times;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
class TableRepository {

    private static final String COLUMNS = "id, code, host_user_id, name, format, max_players, starting_life, status, "
            + "turn_number, active_seat, current_phase, created_at, updated_at";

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

    List<GameTable> recent(int limit) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM game_tables ORDER BY updated_at DESC, id DESC LIMIT :limit")
                .param("limit", limit)
                .query(TABLE)
                .list();
    }

    boolean codeTaken(String code) {
        return jdbc.sql("SELECT COUNT(*) FROM game_tables WHERE code = :code")
                .param("code", code)
                .query(Long.class)
                .single() > 0;
    }

    long insert(String code, long hostUserId, String name, String format, int maxPlayers, int startingLife) {
        var now = Times.utcNow();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO game_tables (code, host_user_id, name, format, max_players, starting_life, status, "
                        + "turn_number, active_seat, current_phase, created_at, updated_at) "
                        + "VALUES (:code, :hostUserId, :name, :format, :maxPlayers, :startingLife, 'waiting', "
                        + "1, 0, 'main1', :now, :now)")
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

    void updateSettings(long id, String name, String format, int startingLife) {
        jdbc.sql("UPDATE game_tables SET name = :name, format = :format, starting_life = :startingLife, "
                        + "updated_at = :now WHERE id = :id")
                .param("id", id)
                .param("name", name)
                .param("format", format)
                .param("startingLife", startingLife)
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
        jdbc.sql("UPDATE table_seats SET user_id = :userId, bot = FALSE, deck_id = NULL, ai_level = NULL "
                        + "WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("userId", userId)
                .update();
        touch(tableId);
    }

    /** The Forge bot takes a seat at the standard level. Its deck is chosen afterwards. */
    void makeBot(long tableId, int seat) {
        jdbc.sql("UPDATE table_seats SET user_id = NULL, bot = TRUE, deck_id = NULL, ai_level = :aiLevel "
                        + "WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("aiLevel", AiLevel.STANDARD.key())
                .update();
        touch(tableId);
    }

    /** Sets how hard the bot in a seat plays, by the level's API key. */
    void setBotLevel(long tableId, int seat, String aiLevel) {
        jdbc.sql("UPDATE table_seats SET ai_level = :aiLevel WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("aiLevel", aiLevel)
                .update();
        touch(tableId);
    }

    void clearSeat(long tableId, int seat) {
        jdbc.sql("UPDATE table_seats SET user_id = NULL, bot = FALSE, deck_id = NULL, ai_level = NULL "
                        + "WHERE table_id = :tableId AND seat = :seat")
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

    /** Every seat with what it holds. The table's own rows are read in one pass. */
    List<SeatRow> seatRows(long tableId) {
        return jdbc.sql("SELECT s.seat, s.user_id, s.bot, s.deck_id, s.ai_level, d.name AS deck_name, "
                        + "u.name AS user_name "
                        + "FROM table_seats s LEFT JOIN decks d ON d.id = s.deck_id "
                        + "LEFT JOIN users u ON u.id = s.user_id WHERE s.table_id = :tableId ORDER BY s.seat")
                .param("tableId", tableId)
                .query((rs, row) -> new SeatRow(
                        rs.getInt("seat"),
                        rs.getObject("user_id") == null ? null : rs.getLong("user_id"),
                        rs.getBoolean("bot"),
                        rs.getObject("deck_id") == null ? null : rs.getLong("deck_id"),
                        rs.getString("ai_level"),
                        rs.getString("deck_name"),
                        rs.getString("user_name")))
                .list();
    }

    /** One seat as the table's rows hold it: who sits there, if anyone, and the deck. */
    record SeatRow(int seat, Long userId, boolean bot, Long deckId, String aiLevel, String deckName, String userName) {

        Seat view() {
            return new Seat(seat, userId, deckId, deckName, bot ? Seat.BOT_NAME : userName, bot, bot ? aiLevel : null);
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
                updated);
    }
}
