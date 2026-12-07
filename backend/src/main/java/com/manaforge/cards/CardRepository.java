package com.manaforge.cards;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CardRepository {

    private static final String[] COLUMNS = {
        "id", "scryfall_id", "name", "mana_cost", "cmc", "type_line", "oracle_text", "flavor_text", "colors",
        "color_identity", "power", "toughness", "loyalty", "rarity", "set_code", "set_name", "collector_number",
        "artist", "keywords", "image_art_crop", "image_normal"
    };

    private static final String SELECT = String.join(", ", COLUMNS);

    private final JdbcClient jdbc;

    public CardRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Selects the card columns with an alias prefix, for joins such as {@code c.id AS c_id}. */
    public static String prefixedColumns(String tableAlias, String prefix) {
        StringBuilder out = new StringBuilder();
        for (String column : COLUMNS) {
            if (!out.isEmpty()) {
                out.append(", ");
            }
            out.append(tableAlias).append('.').append(column).append(" AS ").append(prefix).append(column);
        }
        return out.toString();
    }

    /** Reads a card whose columns carry the given alias prefix ("" for a plain query). */
    public static CardRecord read(ResultSet rs, String prefix) throws SQLException {
        return new CardRecord(
                rs.getLong(prefix + "id"),
                rs.getString(prefix + "scryfall_id"),
                rs.getString(prefix + "name"),
                rs.getString(prefix + "mana_cost"),
                rs.getDouble(prefix + "cmc"),
                rs.getString(prefix + "type_line"),
                rs.getString(prefix + "oracle_text"),
                rs.getString(prefix + "flavor_text"),
                rs.getString(prefix + "colors"),
                rs.getString(prefix + "color_identity"),
                rs.getString(prefix + "power"),
                rs.getString(prefix + "toughness"),
                rs.getString(prefix + "loyalty"),
                rs.getString(prefix + "rarity"),
                rs.getString(prefix + "set_code"),
                rs.getString(prefix + "set_name"),
                rs.getString(prefix + "collector_number"),
                rs.getString(prefix + "artist"),
                rs.getString(prefix + "keywords"),
                rs.getString(prefix + "image_art_crop"),
                rs.getString(prefix + "image_normal"));
    }

    public Optional<CardRecord> findById(long id) {
        return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE id = :id")
                .param("id", id)
                .query((rs, row) -> read(rs, ""))
                .optional();
    }

    public Optional<CardRecord> findByScryfallId(String scryfallId) {
        return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE scryfall_id = :scryfallId")
                .param("scryfallId", scryfallId)
                .query((rs, row) -> read(rs, ""))
                .optional();
    }

    /**
     * The printing a deck import means by a name: the full name, or the front face of a double-faced card.
     * Oldest printing first, so the choice is stable.
     */
    /** Type lines of catalog entries that are not cards of a deck: theme and art cards, stickers, emblems, heroes. */
    public static final String NOT_GAME_TYPES = "'card', 'stickers', 'emblem', 'hero'";

    public Optional<CardRecord> findByNameOrFrontFace(String lowerName) {
        // A theme card, art card or emblem can share a real card's name; the printing that is played comes first.
        return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE LOWER(name) = :name "
                        + "OR LOWER(name) LIKE :frontFace ESCAPE '!' "
                        + "ORDER BY CASE WHEN LOWER(type_line) IN (" + NOT_GAME_TYPES + ") THEN 1 ELSE 0 END, id LIMIT 1")
                .param("name", lowerName)
                .param("frontFace", likeEscape(lowerName) + " // %")
                .query((rs, row) -> read(rs, ""))
                .optional();
    }

    /**
     * The printing to show for a card name: a played card with an image, newest first, avoiding list reprints. A
     * name with " // " or "/" matches by its front face.
     */
    public Optional<CardRecord> findPlayablePrinting(String name) {
        String lowerName = name.toLowerCase(java.util.Locale.ROOT);
        int split = lowerName.indexOf('/');
        if (split > 0) lowerName = lowerName.substring(0, split).trim();
        return jdbc.sql("SELECT " + SELECT + " FROM cards "
                        + "WHERE (LOWER(name) = :name OR LOWER(name) LIKE :front ESCAPE '!') "
                        + "AND LOWER(type_line) NOT IN (" + NOT_GAME_TYPES + ") "
                        + "AND LOWER(type_line) NOT LIKE '%token%' "
                        + "ORDER BY CASE WHEN image_normal IS NOT NULL AND image_normal <> '' THEN 0 ELSE 1 END, "
                        + "CASE WHEN LOWER(set_code) IN ('cmb1', 'cmb2', 'mb2', 'unk', 'plst', 'sld') THEN 1 ELSE 0 END, "
                        + "id DESC LIMIT 1")
                .param("name", lowerName)
                .param("front", likeEscape(lowerName) + " // %")
                .query((rs, row) -> read(rs, ""))
                .optional();
    }

    /** Name search: case-insensitive contains. An empty query lists the newest printings first. */
    public List<CardRecord> search(String lowerQuery, int limit, int offset) {
        if (lowerQuery.isEmpty()) {
            return jdbc.sql("SELECT " + SELECT + " FROM cards ORDER BY id DESC LIMIT :limit OFFSET :offset")
                    .param("limit", limit)
                    .param("offset", offset)
                    .query((rs, row) -> read(rs, ""))
                    .list();
        }
        return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE LOWER(name) LIKE :pattern ESCAPE '!' "
                        + "ORDER BY name, id LIMIT :limit OFFSET :offset")
                .param("pattern", containsPattern(lowerQuery))
                .param("limit", limit)
                .param("offset", offset)
                .query((rs, row) -> read(rs, ""))
                .list();
    }

    public long countMatching(String lowerQuery) {
        if (lowerQuery.isEmpty()) {
            return count();
        }
        return jdbc.sql("SELECT COUNT(*) FROM cards WHERE LOWER(name) LIKE :pattern ESCAPE '!'")
                .param("pattern", containsPattern(lowerQuery))
                .query(Long.class)
                .single();
    }

    public long count() {
        return jdbc.sql("SELECT COUNT(*) FROM cards").query(Long.class).single();
    }

    /** Every printing as (id, scryfall id, set, collector number, lowercase name), oldest first. */
    public List<PrintingKey> printings() {
        return jdbc.sql("SELECT id, scryfall_id, set_code, collector_number, LOWER(name) AS lower_name "
                        + "FROM cards ORDER BY id")
                .query((rs, row) -> new PrintingKey(
                        rs.getLong("id"),
                        rs.getString("scryfall_id"),
                        rs.getString("set_code"),
                        rs.getString("collector_number"),
                        rs.getString("lower_name")))
                .list();
    }

    public record PrintingKey(long id, String scryfallId, String setCode, String collectorNumber, String lowerName) {}

    private static String containsPattern(String lowerQuery) {
        return "%" + likeEscape(lowerQuery) + "%";
    }

    private static String likeEscape(String value) {
        return value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }
}
