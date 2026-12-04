package com.manaforge.cards;

import com.manaforge.persistence.Times;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Copies the old Laravel catalog (storage/app/database.sqlite) into the cards table. Idempotent by scryfall_id:
 * a rerun updates existing printings instead of duplicating them. Numeric ids are regenerated.
 */
@Component
public class SqliteCatalogImporter {

    private static final Logger log = LoggerFactory.getLogger(SqliteCatalogImporter.class);
    private static final int BATCH_SIZE = 500;

    private static final String SOURCE_SELECT = "SELECT scryfall_id, name, mana_cost, cmc, type_line, oracle_text, "
            + "flavor_text, colors, color_identity, power, toughness, loyalty, rarity, set_code, set_name, "
            + "collector_number, artist, keywords, image_art_crop, image_normal, created_at, updated_at "
            + "FROM cards ORDER BY id";

    private static final String INSERT = "INSERT INTO cards (scryfall_id, name, mana_cost, cmc, type_line, "
            + "oracle_text, flavor_text, colors, color_identity, power, toughness, loyalty, rarity, set_code, "
            + "set_name, collector_number, artist, keywords, image_art_crop, image_normal, created_at, updated_at) "
            + "VALUES (:scryfall_id, :name, :mana_cost, :cmc, :type_line, :oracle_text, :flavor_text, :colors, "
            + ":color_identity, :power, :toughness, :loyalty, :rarity, :set_code, :set_name, :collector_number, "
            + ":artist, :keywords, :image_art_crop, :image_normal, :created_at, :updated_at)";

    private static final String UPDATE = "UPDATE cards SET name = :name, mana_cost = :mana_cost, cmc = :cmc, "
            + "type_line = :type_line, oracle_text = :oracle_text, flavor_text = :flavor_text, colors = :colors, "
            + "color_identity = :color_identity, power = :power, toughness = :toughness, loyalty = :loyalty, "
            + "rarity = :rarity, set_code = :set_code, set_name = :set_name, collector_number = :collector_number, "
            + "artist = :artist, keywords = :keywords, image_art_crop = :image_art_crop, "
            + "image_normal = :image_normal, updated_at = :updated_at WHERE scryfall_id = :scryfall_id";

    private final NamedParameterJdbcTemplate named;
    private final JdbcClient jdbc;
    private final TransactionTemplate transactions;

    public SqliteCatalogImporter(NamedParameterJdbcTemplate named, JdbcClient jdbc, TransactionTemplate transactions) {
        this.named = named;
        this.jdbc = jdbc;
        this.transactions = transactions;
    }

    public ImportSummary importFile(Path file) {
        if (!Files.isRegularFile(file)) {
            throw new IllegalArgumentException("Catalog file not found: " + file);
        }
        String url = "jdbc:sqlite:" + file.toAbsolutePath() + "?open_mode=1";
        try (Connection source = DriverManager.getConnection(url)) {
            long sourceRows = countSource(source);
            long before = targetCount();
            log.info("Catalog import from {}: {} source rows, {} printings before", file, sourceRows, before);

            Set<String> known = new HashSet<>(jdbc.sql("SELECT scryfall_id FROM cards").query(String.class).set());
            Counters counters = new Counters();
            try (PreparedStatement statement = source.prepareStatement(SOURCE_SELECT)) {
                statement.setFetchSize(BATCH_SIZE);
                try (ResultSet rows = statement.executeQuery()) {
                    List<SqlParameterSource> batch = new ArrayList<>(BATCH_SIZE);
                    while (rows.next()) {
                        batch.add(row(rows));
                        if (batch.size() == BATCH_SIZE) {
                            flush(batch, known, counters);
                        }
                    }
                    flush(batch, known, counters);
                }
            }

            long after = targetCount();
            log.info("Catalog import finished: {} printings after ({} inserted, {} updated)",
                    after, counters.inserted, counters.updated);
            return new ImportSummary(sourceRows, before, after, counters.inserted, counters.updated);
        } catch (SQLException ex) {
            throw new IllegalStateException("The catalog file could not be read: " + file, ex);
        }
    }

    private void flush(List<SqlParameterSource> batch, Set<String> known, Counters counters) {
        if (batch.isEmpty()) {
            return;
        }
        List<SqlParameterSource> inserts = new ArrayList<>();
        List<SqlParameterSource> updates = new ArrayList<>();
        for (SqlParameterSource row : batch) {
            String scryfallId = (String) row.getValue("scryfall_id");
            if (known.contains(scryfallId)) {
                updates.add(row);
            } else {
                inserts.add(row);
                known.add(scryfallId);
            }
        }
        transactions.executeWithoutResult(status -> {
            if (!inserts.isEmpty()) {
                named.batchUpdate(INSERT, inserts.toArray(SqlParameterSource[]::new));
            }
            if (!updates.isEmpty()) {
                named.batchUpdate(UPDATE, updates.toArray(SqlParameterSource[]::new));
            }
        });
        counters.inserted += inserts.size();
        counters.updated += updates.size();
        batch.clear();
    }

    private static SqlParameterSource row(ResultSet rs) throws SQLException {
        LocalDateTime now = Times.utcNow();
        LocalDateTime createdAt = timestamp(rs.getString("created_at"));
        LocalDateTime updatedAt = timestamp(rs.getString("updated_at"));
        return new MapSqlParameterSource()
                .addValue("scryfall_id", rs.getString("scryfall_id"))
                .addValue("name", text(rs.getString("name")))
                .addValue("mana_cost", text(rs.getString("mana_cost")))
                .addValue("cmc", rs.getDouble("cmc"))
                .addValue("type_line", text(rs.getString("type_line")))
                .addValue("oracle_text", text(rs.getString("oracle_text")))
                .addValue("flavor_text", rs.getString("flavor_text"))
                .addValue("colors", text(rs.getString("colors")))
                .addValue("color_identity", text(rs.getString("color_identity")))
                .addValue("power", rs.getString("power"))
                .addValue("toughness", rs.getString("toughness"))
                .addValue("loyalty", rs.getString("loyalty"))
                .addValue("rarity", text(rs.getString("rarity")))
                .addValue("set_code", text(rs.getString("set_code")))
                .addValue("set_name", text(rs.getString("set_name")))
                .addValue("collector_number", text(rs.getString("collector_number")))
                .addValue("artist", text(rs.getString("artist")))
                .addValue("keywords", text(rs.getString("keywords")))
                .addValue("image_art_crop", text(rs.getString("image_art_crop")))
                .addValue("image_normal", text(rs.getString("image_normal")))
                .addValue("created_at", createdAt == null ? now : createdAt)
                .addValue("updated_at", updatedAt == null ? now : updatedAt);
    }

    private long countSource(Connection source) throws SQLException {
        try (PreparedStatement statement = source.prepareStatement("SELECT COUNT(*) FROM cards");
                ResultSet rows = statement.executeQuery()) {
            rows.next();
            return rows.getLong(1);
        }
    }

    private long targetCount() {
        return jdbc.sql("SELECT COUNT(*) FROM cards").query(Long.class).single();
    }

    private static String text(String value) {
        return value == null ? "" : value;
    }

    /** Laravel stores ISO-8601 with an offset, for example 2026-12-02T21:28:11.484788+00:00. */
    private static LocalDateTime timestamp(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return Times.toUtc(OffsetDateTime.parse(value.strip()).toInstant());
        } catch (java.time.format.DateTimeParseException ex) {
            return LocalDateTime.parse(value.strip().replace(' ', 'T'));
        }
    }

    public record ImportSummary(long sourceRows, long rowsBefore, long rowsAfter, long inserted, long updated) {}

    private static final class Counters {
        long inserted;
        long updated;
    }
}
