package com.manaforge.cards;

import com.manaforge.persistence.Times;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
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

    /** A name search matches the card's own name or a name one of its printings carries instead. */
    private static final String NAME_OR_ALIAS_MATCHES = "(LOWER(name) LIKE :pattern ESCAPE '!' OR LOWER(name) IN "
            + "(SELECT LOWER(a.name) FROM card_name_aliases a WHERE a.lower_alias LIKE :aliasPattern ESCAPE '!'))";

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
     * A condition that keeps a query to the first printing of each name, the one the name means, so a LIMIT counts
     * cards rather than printings. The alias is the query's name for the cards table, or empty when it has none.
     */
    public static String firstPrinting(String alias) {
        String table = alias.isEmpty() ? "cards" : alias;
        return table + ".id = (SELECT MIN(fp.id) FROM cards fp WHERE fp.name = " + table + ".name)";
    }

    /** Type lines of catalog entries that are not cards of a deck: theme and art cards, stickers, emblems, heroes. */
    public static final String NOT_GAME_TYPES = "'card', 'stickers', 'emblem', 'hero'";

    /**
     * The printing a deck import means by a name: the full name, the front face of a double-faced card, or a name a
     * printing carries instead of the card's own (see {@link #aliasedName}). Oldest printing first, so the choice is
     * stable.
     */
    public Optional<CardRecord> findByNameOrFrontFace(String lowerName) {
        Optional<CardRecord> card = findByOwnNameOrFrontFace(lowerName);
        if (card.isPresent()) {
            return card;
        }
        return aliasedName(lowerName).flatMap(name -> findByOwnNameOrFrontFace(name.toLowerCase(Locale.ROOT)));
    }

    private Optional<CardRecord> findByOwnNameOrFrontFace(String lowerName) {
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
     * The printing to show for a card name: a played card with an image, avoiding list reprints, and among those the
     * first the catalog holds, which is Scryfall's own choice for the card, so adding printings changes no deck. A
     * name with " // " or "/" matches by its front face.
     */
    public Optional<CardRecord> findPlayablePrinting(String name) {
        Optional<CardRecord> card = findOwnPlayablePrinting(name);
        if (card.isPresent()) {
            return card;
        }
        return aliasedName(name).flatMap(this::findOwnPlayablePrinting);
    }

    private Optional<CardRecord> findOwnPlayablePrinting(String name) {
        String lowerName = name.toLowerCase(Locale.ROOT);
        int split = lowerName.indexOf('/');
        if (split > 0) lowerName = lowerName.substring(0, split).trim();
        return jdbc.sql("SELECT " + SELECT + " FROM cards "
                        + "WHERE (LOWER(name) = :name OR LOWER(name) LIKE :front ESCAPE '!') "
                        + "AND LOWER(type_line) NOT IN (" + NOT_GAME_TYPES + ") "
                        + "AND LOWER(type_line) NOT LIKE '%token%' "
                        + "ORDER BY CASE WHEN image_normal IS NOT NULL AND image_normal <> '' THEN 0 ELSE 1 END, "
                        + "CASE WHEN LOWER(set_code) IN ('cmb1', 'cmb2', 'mb2', 'unk', 'plst', 'sld') THEN 1 ELSE 0 END, "
                        + "id LIMIT 1")
                .param("name", lowerName)
                .param("front", likeEscape(lowerName) + " // %")
                .query((rs, row) -> read(rs, ""))
                .optional();
    }

    /**
     * Every playable printing of one card name, the oldest first, so a deck can show the arts a player may pick
     * between. A name with " // " or "/" also matches printings of its front face.
     */
    public List<CardRecord> printingsOf(String name) {
        String lowerName = name.toLowerCase(Locale.ROOT);
        int split = lowerName.indexOf('/');
        if (split > 0) lowerName = lowerName.substring(0, split).trim();
        return jdbc.sql("SELECT " + SELECT + " FROM cards "
                        + "WHERE (LOWER(name) = :name OR LOWER(name) LIKE :front ESCAPE '!') "
                        + "AND LOWER(type_line) NOT IN (" + NOT_GAME_TYPES + ") "
                        + "AND LOWER(type_line) NOT LIKE '%token%' "
                        + "ORDER BY CASE WHEN image_normal IS NOT NULL AND image_normal <> '' THEN 0 ELSE 1 END, id")
                .param("name", lowerName)
                .param("front", likeEscape(lowerName) + " // %")
                .query((rs, row) -> read(rs, ""))
                .list();
    }

    /**
     * Name search: case-insensitive contains, one row a card (its first printing; {@link #printingsOf} lists the
     * rest). An empty query lists the newest cards first.
     */
    public List<CardRecord> search(String lowerQuery, int limit, int offset) {
        if (lowerQuery.isEmpty()) {
            return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE " + firstPrinting("")
                            + " ORDER BY id DESC LIMIT :limit OFFSET :offset")
                    .param("limit", limit)
                    .param("offset", offset)
                    .query((rs, row) -> read(rs, ""))
                    .list();
        }
        return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE " + NAME_OR_ALIAS_MATCHES + " AND " + firstPrinting("")
                        + " ORDER BY name, id LIMIT :limit OFFSET :offset")
                .param("pattern", containsPattern(lowerQuery))
                .param("aliasPattern", containsPattern(aliasKey(lowerQuery)))
                .param("limit", limit)
                .param("offset", offset)
                .query((rs, row) -> read(rs, ""))
                .list();
    }

    public long countMatching(String lowerQuery) {
        if (lowerQuery.isEmpty()) {
            return jdbc.sql("SELECT COUNT(DISTINCT name) FROM cards").query(Long.class).single();
        }
        return jdbc.sql("SELECT COUNT(DISTINCT name) FROM cards WHERE " + NAME_OR_ALIAS_MATCHES)
                .param("pattern", containsPattern(lowerQuery))
                .param("aliasPattern", containsPattern(aliasKey(lowerQuery)))
                .query(Long.class)
                .single();
    }

    public long count() {
        return jdbc.sql("SELECT COUNT(*) FROM cards").query(Long.class).single();
    }

    /** The newest printing's id, 0 for an empty catalog. Printings are only ever added, so it grows with them. */
    public long maxId() {
        return jdbc.sql("SELECT COALESCE(MAX(id), 0) FROM cards").query(Long.class).single();
    }

    /** Printings with an id above afterId, oldest first: one page of the catalog as the phone copies it. */
    public List<CardRecord> after(long afterId, int limit) {
        return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE id > :after ORDER BY id LIMIT :limit")
                .param("after", afterId)
                .param("limit", limit)
                .query((rs, row) -> read(rs, ""))
                .list();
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

    /** A printed token card from a token set, with Scryfall's image URLs. */
    public record TokenPrinting(String scryfallId, String setCode, String collectorNumber, String name,
            String imageArtCrop, String imageNormal) {}

    public List<TokenPrinting> tokenPrintings() {
        return jdbc.sql("SELECT scryfall_id, set_code, collector_number, name, image_art_crop, image_normal "
                        + "FROM token_printings")
                .query((rs, row) -> readToken(rs))
                .list();
    }

    public Optional<TokenPrinting> findTokenByScryfallId(String scryfallId) {
        return jdbc.sql("SELECT scryfall_id, set_code, collector_number, name, image_art_crop, image_normal "
                        + "FROM token_printings WHERE scryfall_id = :scryfallId")
                .param("scryfallId", scryfallId)
                .query((rs, row) -> readToken(rs))
                .optional();
    }

    /** Replaces the stored token printings with these, in the caller's transaction. */
    public void replaceTokenPrintings(List<TokenPrinting> tokens) {
        jdbc.sql("DELETE FROM token_printings").update();
        LocalDateTime now = Times.utcNow();
        Set<String> ids = new HashSet<>();
        for (TokenPrinting token : tokens) {
            if (ids.add(token.scryfallId())) {
                jdbc.sql("INSERT INTO token_printings (scryfall_id, set_code, collector_number, name, image_art_crop, "
                                + "image_normal, updated_at) VALUES (:id, :set, :number, :name, :art, :normal, :now)")
                        .param("id", token.scryfallId())
                        .param("set", token.setCode())
                        .param("number", token.collectorNumber())
                        .param("name", token.name())
                        .param("art", token.imageArtCrop())
                        .param("normal", token.imageNormal())
                        .param("now", now)
                        .update();
            }
        }
    }

    private static TokenPrinting readToken(ResultSet rs) throws SQLException {
        return new TokenPrinting(rs.getString("scryfall_id"), rs.getString("set_code"),
                rs.getString("collector_number"), rs.getString("name"), rs.getString("image_art_crop"),
                rs.getString("image_normal"));
    }

    /**
     * The card's own name for a name some printing carries instead, such as a Secret Lair flavor name ("La abundancia
     * de Yucahú" is Sylvan Library). Case and accents are ignored.
     */
    public Optional<String> aliasedName(String alias) {
        return jdbc.sql("SELECT name FROM card_name_aliases WHERE lower_alias = :key")
                .param("key", aliasKey(alias))
                .query(String.class)
                .optional();
    }

    /** Replaces every alias with the given ones (alias to the card's own name). The first of two equal keys wins. */
    public void replaceAliases(Map<String, String> aliases) {
        jdbc.sql("DELETE FROM card_name_aliases").update();
        LocalDateTime now = Times.utcNow();
        Set<String> keys = new HashSet<>();
        aliases.forEach((alias, name) -> {
            String key = aliasKey(alias);
            if (keys.add(key)) {
                jdbc.sql("INSERT INTO card_name_aliases (lower_alias, alias, name, updated_at) "
                                + "VALUES (:key, :alias, :name, :now)")
                        .param("key", key)
                        .param("alias", alias)
                        .param("name", name)
                        .param("now", now)
                        .update();
            }
        });
    }

    /** Lower case without accents, so "Yucahu" finds "Yucahú". */
    static String aliasKey(String value) {
        String decomposed = Normalizer.normalize(value.strip().toLowerCase(Locale.ROOT), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "");
    }

    private static String containsPattern(String lowerQuery) {
        return "%" + likeEscape(lowerQuery) + "%";
    }

    private static String likeEscape(String value) {
        return value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }
}
