package com.manaforge.draft;

import com.manaforge.persistence.Times;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

/** The pods people draft in, their seats, and the tables they play at. */
@Repository
class DraftRepository {

    record DraftRow(long id, String code, long hostUserId, String kind, String setCode, String setName, String status,
            String state) {}

    /** A seat and the name of the person or bot in it; both ids are null while it is open. */
    record SeatRow(int seat, Long userId, String name, boolean bot, Long deckId, String build) {}

    record TableRow(String code, String status, List<String> players) {}

    private static final String COLUMNS = "d.id, d.code, d.host_user_id, d.kind, d.set_code, d.set_name, d.status, d.state";

    private final JdbcClient jdbc;

    DraftRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    long insert(String code, long hostUserId, String kind, String setCode, String setName, int seats) {
        var keys = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO drafts (code, host_user_id, kind, set_code, set_name, status, created_at, updated_at) "
                        + "VALUES (:code, :host, :kind, :setCode, :setName, 'waiting', :now, :now)")
                .param("code", code)
                .param("host", hostUserId)
                .param("kind", kind)
                .param("setCode", setCode)
                .param("setName", setName)
                .param("now", Times.utcNow())
                .update(keys, "id");
        long id = keys.getKey().longValue();
        for (int seat = 0; seat < seats; seat++) {
            jdbc.sql("INSERT INTO draft_seats (draft_id, seat, user_id) VALUES (:id, :seat, :user)")
                    .param("id", id)
                    .param("seat", seat)
                    .param("user", seat == 0 ? hostUserId : null)
                    .update();
        }
        return id;
    }

    Optional<DraftRow> find(String code) {
        return read("SELECT " + COLUMNS + " FROM drafts d WHERE d.code = :key", code).stream().findFirst();
    }

    /** The pod, held against other changes until the transaction ends. */
    Optional<DraftRow> lock(String code) {
        return read("SELECT " + COLUMNS + " FROM drafts d WHERE d.code = :key FOR UPDATE", code).stream().findFirst();
    }

    /** The pods a person sits in, the one used last first. */
    List<DraftRow> ofUser(long userId) {
        return read("SELECT " + COLUMNS + " FROM drafts d JOIN draft_seats s ON s.draft_id = d.id "
                + "WHERE s.user_id = :key ORDER BY d.updated_at DESC, d.id DESC LIMIT 20", userId);
    }

    private List<DraftRow> read(String sql, Object key) {
        return jdbc.sql(sql)
                .param("key", key)
                .query((rs, row) -> new DraftRow(rs.getLong("id"), rs.getString("code"), rs.getLong("host_user_id"),
                        rs.getString("kind"), rs.getString("set_code"), rs.getString("set_name"), rs.getString("status"),
                        rs.getString("state")))
                .list();
    }

    void save(long id, String status, String state) {
        jdbc.sql("UPDATE drafts SET status = :status, state = :state, updated_at = :now WHERE id = :id")
                .param("status", status)
                .param("state", state)
                .param("now", Times.utcNow())
                .param("id", id)
                .update();
    }

    void delete(long id) {
        jdbc.sql("DELETE FROM drafts WHERE id = :id").param("id", id).update();
    }

    List<SeatRow> seats(long draftId) {
        return jdbc.sql("SELECT s.seat, s.user_id, s.bot_name, s.deck_id, s.build, u.name FROM draft_seats s "
                        + "LEFT JOIN users u ON u.id = s.user_id WHERE s.draft_id = :id ORDER BY s.seat")
                .param("id", draftId)
                .query((rs, row) -> {
                    Long user = rs.getObject("user_id", Long.class);
                    String bot = user == null ? rs.getString("bot_name") : null;
                    return new SeatRow(rs.getInt("seat"), user, bot == null ? rs.getString("name") : bot, bot != null,
                            rs.getObject("deck_id", Long.class), rs.getString("build"));
                })
                .list();
    }

    void sit(long draftId, int seat, Long userId, String botName) {
        jdbc.sql("UPDATE draft_seats SET user_id = :user, bot_name = :bot, deck_id = NULL, build = NULL "
                        + "WHERE draft_id = :id AND seat = :seat")
                .param("user", userId)
                .param("bot", botName)
                .param("id", draftId)
                .param("seat", seat)
                .update();
    }

    void setDeck(long draftId, int seat, long deckId, String build) {
        jdbc.sql("UPDATE draft_seats SET deck_id = :deck, build = :build WHERE draft_id = :id AND seat = :seat")
                .param("deck", deckId)
                .param("build", build)
                .param("id", draftId)
                .param("seat", seat)
                .update();
    }

    void addTable(long draftId, long tableId) {
        jdbc.sql("INSERT INTO draft_tables (draft_id, table_id) VALUES (:draft, :table)")
                .param("draft", draftId)
                .param("table", tableId)
                .update();
    }

    /** The open tables of the pod a person has a seat at, the newest first. */
    List<TableRow> tables(long draftId, long userId) {
        return jdbc.sql("SELECT t.id, t.code, t.status FROM draft_tables d JOIN game_tables t ON t.id = d.table_id "
                        + "WHERE d.draft_id = :draft AND t.status <> 'closed' AND EXISTS "
                        + "(SELECT 1 FROM table_seats s WHERE s.table_id = t.id AND s.user_id = :user) ORDER BY t.id DESC")
                .param("draft", draftId)
                .param("user", userId)
                .query((rs, row) -> new TableRow(rs.getString("code"), rs.getString("status"), players(rs.getLong("id"))))
                .list();
    }

    private List<String> players(long tableId) {
        return jdbc.sql("SELECT COALESCE(u.name, s.bot_name, '') AS name FROM table_seats s "
                        + "LEFT JOIN users u ON u.id = s.user_id WHERE s.table_id = :id ORDER BY s.seat")
                .param("id", tableId)
                .query(String.class)
                .list();
    }
}
