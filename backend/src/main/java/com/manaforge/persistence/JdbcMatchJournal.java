package com.manaforge.persistence;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.MatchJournal;
import java.sql.Types;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** Write-ahead journal for matches. Seats are stored as JSON so a restart can replay the same game. */
@Repository
public class JdbcMatchJournal implements MatchJournal {

    private static final String COLUMNS =
            "match_id, table_code, seed, seats_json, status, created_at, forge_revision, winner_seat, clock_seconds";
    private static final String OPEN = "('running', 'waiting')";
    /** How many ids one statement binds. */
    private static final int CHUNK = 500;

    /** The experience a match gives the person in a seat. ManaForge Mobile gives the same (AppStore). */
    private static final int XP_WON = 120;
    private static final int XP_DRAWN = 70;
    private static final int XP_LOST = 50;

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final TypeReference<List<SeatSpec>> SEATS = new TypeReference<>() {};
    private static final TypeReference<List<DeckSpec>> LEGACY_DECKS = new TypeReference<>() {};

    private static final RowMapper<MatchRecord> MATCH = (rs, row) -> new MatchRecord(
            rs.getString("match_id"),
            rs.getString("table_code"),
            rs.getLong("seed"),
            seats(rs.getString("seats_json")),
            rs.getString("status"),
            Times.instant(rs, "created_at"),
            rs.getString("forge_revision"),
            rs.getObject("winner_seat", Integer.class),
            rs.getObject("clock_seconds", Integer.class));

    private final JdbcClient jdbc;

    public JdbcMatchJournal(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Idempotent: a record that already exists is left as it is. */
    @Override
    @Transactional
    public void create(MatchRecord record) {
        if (find(record.matchId()).isPresent()) {
            return;
        }
        try {
            jdbc.sql("INSERT INTO matches (match_id, table_code, seed, seats_json, status, created_at, forge_revision, clock_seconds) "
                            + "VALUES (:matchId, :tableCode, :seed, :seatsJson, :status, :createdAt, :forgeRevision, :clockSeconds)")
                    .param("matchId", record.matchId())
                    .param("tableCode", record.tableCode())
                    .param("seed", record.seed())
                    .param("seatsJson", encodeSeats(record.seats()))
                    .param("status", record.status())
                    .param("createdAt", Times.toUtc(record.createdAt()))
                    .param("forgeRevision", record.forgeRevision())
                    .param("clockSeconds", record.clockSeconds())
                    .update();
        } catch (DuplicateKeyException ignored) {
            // A concurrent create won the race; the stored record is the one to keep.
        }
    }

    @Override
    public Optional<MatchRecord> find(String matchId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM matches WHERE match_id = :matchId")
                .param("matchId", matchId)
                .query(MATCH)
                .optional();
    }

    /** The matches with these ids in one query, keyed by id. A history lists many matches, so it does not read them one by one. */
    public Map<String, MatchRecord> findAll(Collection<String> matchIds) {
        Map<String, MatchRecord> found = new HashMap<>();
        List<String> ids = List.copyOf(matchIds);
        for (int from = 0; from < ids.size(); from += CHUNK) {
            List<String> slice = ids.subList(from, Math.min(ids.size(), from + CHUNK));
            jdbc.sql("SELECT " + COLUMNS + " FROM matches WHERE match_id IN (:ids)")
                    .param("ids", slice)
                    .query(MATCH)
                    .list()
                    .forEach(record -> found.put(record.matchId(), record));
        }
        return found;
    }

    @Override
    public Optional<MatchRecord> findOpenByTable(String tableCode) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM matches WHERE table_code = :tableCode AND status IN " + OPEN
                        + " ORDER BY created_at DESC LIMIT 1")
                .param("tableCode", tableCode)
                .query(MATCH)
                .optional();
    }

    @Override
    public Optional<MatchRecord> findLatestByTable(String tableCode) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM matches WHERE table_code = :tableCode "
                        + "ORDER BY created_at DESC LIMIT 1")
                .param("tableCode", tableCode)
                .query(MATCH)
                .optional();
    }

    /** Commits before it returns, so the engine advances only after the choice is stored. */
    @Override
    @Transactional
    public void append(String matchId, JournalEntry entry) {
        jdbc.sql("INSERT INTO match_choices (match_id, seq, seat, prompt_id, option_id, option_key, bank_after_ms) "
                        + "VALUES (:matchId, :seq, :seat, :promptId, :optionId, :optionKey, :bankAfterMs)")
                .param("matchId", matchId)
                .param("seq", entry.seq())
                .param("seat", entry.seat())
                .param("promptId", entry.promptId())
                .param("optionId", entry.optionId())
                .param("optionKey", entry.optionKey())
                .param("bankAfterMs", entry.bankAfterMs())
                .update();
    }

    @Override
    public List<JournalEntry> entries(String matchId) {
        return jdbc.sql("SELECT seq, seat, prompt_id, option_id, option_key, bank_after_ms FROM match_choices "
                        + "WHERE match_id = :matchId ORDER BY seq")
                .param("matchId", matchId)
                .query((rs, row) -> new JournalEntry(
                        rs.getInt("seq"),
                        rs.getInt("seat"),
                        rs.getLong("prompt_id"),
                        rs.getInt("option_id"),
                        rs.getString("option_key"),
                        rs.getObject("bank_after_ms", Long.class)))
                .list();
    }

    @Override
    @Transactional
    public void setStatus(String matchId, String status) {
        jdbc.sql("UPDATE matches SET status = :status WHERE match_id = :matchId")
                .param("status", status)
                .param("matchId", matchId)
                .update();
    }

    @Override
    @Transactional
    public void finish(String matchId, Integer winnerSeat) {
        jdbc.sql("UPDATE matches SET status = 'finished', winner_seat = :winnerSeat WHERE match_id = :matchId")
                .param("winnerSeat", winnerSeat, Types.INTEGER)
                .param("matchId", matchId)
                .update();
        awardXp(matchId, winnerSeat);
    }

    /** Playing a match to its end gives experience, winning more. A second finish of the same match gives none. */
    private void awardXp(String matchId, Integer winnerSeat) {
        jdbc.sql("UPDATE match_seats SET xp = CASE WHEN seat = :winnerSeat THEN :won ELSE :played END "
                        + "WHERE match_id = :matchId AND user_id IS NOT NULL AND xp IS NULL")
                .param("winnerSeat", winnerSeat, Types.INTEGER)
                .param("won", XP_WON)
                .param("played", winnerSeat == null ? XP_DRAWN : XP_LOST)
                .param("matchId", matchId)
                .update();
    }

    private static String encodeSeats(List<SeatSpec> seats) {
        try {
            return JSON.writeValueAsString(seats);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Seats could not be stored with the match.", ex);
        }
    }

    /**
     * Reads the seats of a match. Matches saved before seats existed hold two decks: seat 0 was the person and
     * seat 1 the Forge bot, and they are read that way.
     */
    private static List<SeatSpec> seats(String json) {
        try {
            JsonNode root = JSON.readTree(json);
            if (!root.isEmpty() && root.get(0).has("deck")) {
                return JSON.readValue(json, SEATS);
            }
            List<DeckSpec> decks = JSON.readValue(json, LEGACY_DECKS);
            return List.of(new SeatSpec("You", true, decks.get(0)), new SeatSpec("Forge bot", false, decks.get(1)));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Stored seats are unreadable.", ex);
        }
    }
}
