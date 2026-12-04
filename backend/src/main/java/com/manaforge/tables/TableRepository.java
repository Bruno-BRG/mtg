package com.manaforge.tables;

import com.manaforge.persistence.Times;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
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

    void insertSeats(long tableId) {
        for (int seat = 0; seat < 2; seat++) {
            jdbc.sql("INSERT INTO table_seats (table_id, seat, deck_id) VALUES (:tableId, :seat, NULL)")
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

    void setSeatDeck(long tableId, int seat, long deckId) {
        jdbc.sql("UPDATE table_seats SET deck_id = :deckId WHERE table_id = :tableId AND seat = :seat")
                .param("tableId", tableId)
                .param("seat", seat)
                .param("deckId", deckId)
                .update();
        jdbc.sql("UPDATE game_tables SET updated_at = :now WHERE id = :tableId")
                .param("tableId", tableId)
                .param("now", Times.utcNow())
                .update();
    }

    /** Each seat with its deck id (null when the seat has no deck yet). */
    List<SeatDeck> seatDecks(long tableId) {
        return jdbc.sql("SELECT seat, deck_id FROM table_seats WHERE table_id = :tableId ORDER BY seat")
                .param("tableId", tableId)
                .query((rs, row) -> new SeatDeck(
                        rs.getInt("seat"),
                        rs.getObject("deck_id") == null ? null : rs.getLong("deck_id")))
                .list();
    }

    record SeatDeck(int seat, Long deckId) {}

    List<Seat> seats(GameTable table, String hostName) {
        record Row(int seat, Long deckId, String deckName) {}
        List<Row> rows = jdbc.sql("SELECT s.seat, s.deck_id, d.name AS deck_name FROM table_seats s "
                        + "LEFT JOIN decks d ON d.id = s.deck_id WHERE s.table_id = :tableId ORDER BY s.seat")
                .param("tableId", table.id())
                .query((rs, row) -> new Row(
                        rs.getInt("seat"),
                        rs.getObject("deck_id") == null ? null : rs.getLong("deck_id"),
                        rs.getString("deck_name")))
                .list();
        return rows.stream()
                .map(row -> row.seat() == 0
                        ? new Seat(0, row.deckId(), row.deckName(), hostName, false)
                        : new Seat(row.seat(), row.deckId(), row.deckName(), "Forge bot", true))
                .toList();
    }

    /** Locks the table row for the rest of the transaction. Two starts on one table cannot both pass the check. */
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
