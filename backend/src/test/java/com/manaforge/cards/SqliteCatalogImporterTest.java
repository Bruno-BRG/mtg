package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.cards.SqliteCatalogImporter.ImportSummary;
import com.manaforge.support.ApiTest;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;

class SqliteCatalogImporterTest extends ApiTest {

    @Autowired
    private SqliteCatalogImporter importer;

    @Autowired
    private CardRepository cards;

    @Test
    void importsEveryRowAndRerunningUpdatesInsteadOfDuplicating(@TempDir Path dir) throws Exception {
        Path file = dir.resolve("database.sqlite");
        String lightning = UUID.randomUUID().toString();
        String giant = UUID.randomUUID().toString();
        String wrath = UUID.randomUUID().toString();
        String lightningName = unique("Lightning");
        try (Connection sqlite = DriverManager.getConnection("jdbc:sqlite:" + file.toAbsolutePath())) {
            try (Statement statement = sqlite.createStatement()) {
                statement.executeUpdate("CREATE TABLE cards (id INTEGER PRIMARY KEY, scryfall_id TEXT, name TEXT, "
                        + "mana_cost TEXT, cmc REAL, type_line TEXT, oracle_text TEXT, flavor_text TEXT, "
                        + "colors TEXT, color_identity TEXT, power TEXT, toughness TEXT, loyalty TEXT, "
                        + "rarity TEXT, set_code TEXT, set_name TEXT, collector_number TEXT, artist TEXT, "
                        + "keywords TEXT, image_art_crop TEXT, image_normal TEXT, created_at TEXT, updated_at TEXT)");
            }
            insertRow(sqlite, lightning, lightningName, null, "2026-12-02T21:28:11.484788+00:00");
            insertRow(sqlite, giant, unique("Giant Growth"), "A flavor line.", "2026-12-02T21:28:11.484788+00:00");
            insertRow(sqlite, wrath, unique("Wrath"), null, "2026-12-02 21:28:11");
        }

        ImportSummary first = importer.importFile(file);

        assertThat(first.sourceRows()).isEqualTo(3);
        assertThat(first.inserted()).isEqualTo(3);
        assertThat(first.updated()).isZero();
        assertThat(first.rowsAfter() - first.rowsBefore()).isEqualTo(3);
        assertThat(cards.findByScryfallId(lightning).orElseThrow().name()).isEqualTo(lightningName);

        ImportSummary again = importer.importFile(file);

        assertThat(again.inserted()).isZero();
        assertThat(again.updated()).isEqualTo(3);
        assertThat(again.rowsAfter()).isEqualTo(again.rowsBefore());
    }

    private static void insertRow(Connection sqlite, String scryfallId, String name, String flavor, String updatedAt)
            throws SQLException {
        String sql = "INSERT INTO cards (scryfall_id, name, mana_cost, cmc, type_line, oracle_text, flavor_text, "
                + "colors, color_identity, power, toughness, loyalty, rarity, set_code, set_name, collector_number, "
                + "artist, keywords, image_art_crop, image_normal, created_at, updated_at) "
                + "VALUES (?, ?, '{R}', 1.0, 'Instant', 'Deal damage.', ?, 'R', 'R', NULL, NULL, NULL, 'common', "
                + "'tst', 'Test Set', '1', 'Artist', '', '', '', '2026-12-02T21:28:11.484788+00:00', ?)";
        try (PreparedStatement statement = sqlite.prepareStatement(sql)) {
            statement.setString(1, scryfallId);
            statement.setString(2, name);
            statement.setString(3, flavor);
            statement.setString(4, updatedAt);
            statement.executeUpdate();
        }
    }
}
