package com.manaforge.persistence;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.MatchJournal;
import java.util.List;
import java.util.Optional;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** Write-ahead journal for matches. Decks are stored as JSON so a restart can replay the same game. */
@Repository
public class JdbcMatchJournal implements MatchJournal {

    private static final String COLUMNS = "match_id, table_code, seed, decks_json, status, created_at, forge_revision";
    private static final String OPEN = "('running', 'waiting')";

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final TypeReference<List<DeckSpec>> DECKS = new TypeReference<>() {};

    private static final RowMapper<MatchRecord> MATCH = (rs, row) -> new MatchRecord(
            rs.getString("match_id"),
            rs.getString("table_code"),
            rs.getLong("seed"),
            decks(rs.getString("decks_json")),
            rs.getString("status"),
            Times.instant(rs, "created_at"),
            rs.getString("forge_revision"));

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
            jdbc.sql("INSERT INTO matches (match_id, table_code, seed, decks_json, status, created_at, forge_revision) "
                            + "VALUES (:matchId, :tableCode, :seed, :decksJson, :status, :createdAt, :forgeRevision)")
                    .param("matchId", record.matchId())
                    .param("tableCode", record.tableCode())
                    .param("seed", record.seed())
                    .param("decksJson", encodeDecks(record.decks()))
                    .param("status", record.status())
                    .param("createdAt", Times.toUtc(record.createdAt()))
                    .param("forgeRevision", record.forgeRevision())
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

    @Override
    public Optional<MatchRecord> findOpenByTable(String tableCode) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM matches WHERE table_code = :tableCode AND status IN " + OPEN
                        + " ORDER BY created_at DESC LIMIT 1")
                .param("tableCode", tableCode)
                .query(MATCH)
                .optional();
    }

    /** Commits before it returns, so the engine advances only after the choice is stored. */
    @Override
    @Transactional
    public void append(String matchId, JournalEntry entry) {
        jdbc.sql("INSERT INTO match_choices (match_id, seq, prompt_id, option_id, option_key) "
                        + "VALUES (:matchId, :seq, :promptId, :optionId, :optionKey)")
                .param("matchId", matchId)
                .param("seq", entry.seq())
                .param("promptId", entry.promptId())
                .param("optionId", entry.optionId())
                .param("optionKey", entry.optionKey())
                .update();
    }

    @Override
    public List<JournalEntry> entries(String matchId) {
        return jdbc.sql("SELECT seq, prompt_id, option_id, option_key FROM match_choices "
                        + "WHERE match_id = :matchId ORDER BY seq")
                .param("matchId", matchId)
                .query((rs, row) -> new JournalEntry(
                        rs.getInt("seq"),
                        rs.getLong("prompt_id"),
                        rs.getInt("option_id"),
                        rs.getString("option_key")))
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

    private static String encodeDecks(List<DeckSpec> decks) {
        try {
            return JSON.writeValueAsString(decks);
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new IllegalStateException("Decks could not be stored with the match.", ex);
        }
    }

    private static List<DeckSpec> decks(String json) {
        try {
            return JSON.readValue(json, DECKS);
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new IllegalStateException("Stored decks are unreadable.", ex);
        }
    }
}
