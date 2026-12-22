package com.manaforge.cards;

import com.manaforge.persistence.Times;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Cards as printed in another language. The language is Scryfall's code ("pt"); English is the catalog itself. */
@Repository
public class CardTranslations {

    /** The languages the pages are written in besides English. */
    public static final Set<String> LANGUAGES = Set.of("pt");

    private static final int BATCH_SIZE = 500;
    private static final String COLUMNS = "name, printed_name, type_line, oracle_text";
    /**
     * The printing in the language that shows catalog printing c: the same set and number, or else one of the same card
     * by the same artist, so the picture a player chose stays the one they see.
     */
    private static final String SHOWN = "COALESCE("
            + "(SELECT p.scryfall_id FROM card_translated_printings p WHERE p.lang = :lang"
            + " AND p.set_code = c.set_code AND p.collector_number = c.collector_number),"
            + " (SELECT p.scryfall_id FROM card_translated_printings p WHERE p.lang = :lang"
            + " AND p.lower_name = LOWER(c.name) AND p.artist = c.artist AND c.artist <> ''"
            + " ORDER BY p.set_code, p.collector_number LIMIT 1))";

    private final JdbcClient jdbc;
    private final NamedParameterJdbcTemplate named;

    public CardTranslations(JdbcClient jdbc, NamedParameterJdbcTemplate named) {
        this.jdbc = jdbc;
        this.named = named;
    }

    /** A card, or one face of a two-faced card, by its English name. */
    public record Translation(String name, String printedName, String typeLine, String oracleText) {}

    /** The printing of a set and collector number in the language, with the card's English name and its artist. */
    public record Printing(String setCode, String collectorNumber, String scryfallId, String name, String artist) {}

    /** A catalog printing and the printing in the language that shows it. id is the catalog's, for paging. */
    public record PrintingPair(long id, String scryfallId, String translatedId) {}

    /** Replaces everything stored for the language, in the caller's transaction. */
    void replace(String lang, Collected collected) {
        jdbc.sql("DELETE FROM card_translations WHERE lang = :lang").param("lang", lang).update();
        jdbc.sql("DELETE FROM card_translated_printings WHERE lang = :lang").param("lang", lang).update();
        jdbc.sql("DELETE FROM card_translation_sources WHERE lang = :lang").param("lang", lang).update();
        jdbc.sql("INSERT INTO card_translation_sources (lang, listed, updated_at) VALUES (:lang, :listed, :now)")
                .param("lang", lang).param("listed", collected.listed).param("now", Times.utcNow()).update();
        insert("INSERT INTO card_translations (lang, lower_name, name, printed_name, search_name, type_line, oracle_text)"
                + " VALUES (:lang, :lowerName, :name, :printedName, :searchName, :typeLine, :oracleText)",
                collected.cards.values().stream().map(card -> new MapSqlParameterSource("lang", lang)
                        .addValue("lowerName", card.name().toLowerCase(Locale.ROOT))
                        .addValue("name", card.name())
                        .addValue("printedName", card.printedName())
                        .addValue("searchName", CardRepository.aliasKey(card.printedName()))
                        .addValue("typeLine", card.typeLine())
                        .addValue("oracleText", card.oracleText())).toList());
        insert("INSERT INTO card_translated_printings (lang, set_code, collector_number, scryfall_id,"
                + " lower_name, artist)"
                + " VALUES (:lang, :setCode, :number, :scryfallId, :lowerName, :artist)",
                collected.printings.values().stream().map(printing -> new MapSqlParameterSource("lang", lang)
                        .addValue("setCode", printing.setCode())
                        .addValue("number", printing.collectorNumber())
                        .addValue("scryfallId", printing.scryfallId())
                        .addValue("lowerName", printing.name().toLowerCase(Locale.ROOT))
                        .addValue("artist", printing.artist())).toList());
    }

    private void insert(String sql, List<MapSqlParameterSource> rows) {
        for (int from = 0; from < rows.size(); from += BATCH_SIZE) {
            named.batchUpdate(sql, rows.subList(from, Math.min(rows.size(), from + BATCH_SIZE))
                    .toArray(SqlParameterSource[]::new));
        }
    }

    /** How many printings Scryfall listed when the language was last read, 0 before that. It names the version kept. */
    public long listed(String lang) {
        return jdbc.sql("SELECT listed FROM card_translation_sources WHERE lang = :lang")
                .param("lang", lang).query(Long.class).optional().orElse(0L);
    }

    /** Every English name with its printed name and type line, for the texts and lists that name a card. */
    public Map<String, List<String>> names(String lang) {
        Map<String, List<String>> names = new LinkedHashMap<>();
        jdbc.sql("SELECT name, printed_name, type_line FROM card_translations WHERE lang = :lang ORDER BY lower_name")
                .param("lang", lang)
                .query((rs, row) -> Map.entry(rs.getString("name"),
                        List.of(rs.getString("printed_name"), Objects.toString(rs.getString("type_line"), ""))))
                .list()
                .forEach(entry -> names.put(entry.getKey(), entry.getValue()));
        return names;
    }

    /** The cards of these English names that were printed in the language. */
    public List<Translation> find(String lang, Collection<String> names) {
        List<String> keys = names.stream().map(name -> name.strip().toLowerCase(Locale.ROOT)).distinct().toList();
        if (keys.isEmpty()) {
            return List.of();
        }
        return jdbc.sql("SELECT " + COLUMNS + " FROM card_translations WHERE lang = :lang AND lower_name IN (:keys)")
                .param("lang", lang).param("keys", keys)
                .query((rs, row) -> read(rs)).list();
    }

    /** One page of the language's cards after an English name in lower case, as the phone copies them. */
    public List<Translation> after(String lang, String lowerName, int limit) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM card_translations WHERE lang = :lang AND lower_name > :after"
                        + " ORDER BY lower_name LIMIT :limit")
                .param("lang", lang).param("after", lowerName).param("limit", limit)
                .query((rs, row) -> read(rs)).list();
    }

    /** One page of the catalog's printings that the language has too, after a catalog id. */
    public List<PrintingPair> printingsAfter(String lang, long afterId, int limit) {
        return jdbc.sql("SELECT * FROM (SELECT c.id, c.scryfall_id, " + SHOWN + " AS translated_id FROM cards c"
                        + " WHERE c.id > :after) shown WHERE translated_id IS NOT NULL ORDER BY id LIMIT :limit")
                .param("lang", lang).param("after", afterId).param("limit", limit)
                .query((rs, row) -> new PrintingPair(rs.getLong("id"), rs.getString("scryfall_id"),
                        rs.getString("translated_id")))
                .list();
    }

    /** The printing in the language that shows a catalog printing. */
    public Optional<String> printingOf(String lang, String scryfallId) {
        return jdbc.sql("SELECT " + SHOWN + " FROM cards c WHERE c.scryfall_id = :id")
                .param("lang", lang).param("id", scryfallId)
                .query((rs, row) -> Optional.ofNullable(rs.getString(1))).optional().flatMap(shown -> shown);
    }

    /** Whether the printing is one of another language, whose image may be fetched. */
    boolean isTranslated(String scryfallId) {
        return jdbc.sql("SELECT COUNT(*) FROM card_translated_printings WHERE scryfall_id = :id")
                .param("id", scryfallId).query(Long.class).single() > 0;
    }

    private static Translation read(ResultSet rs) throws SQLException {
        return new Translation(rs.getString("name"), rs.getString("printed_name"), rs.getString("type_line"),
                rs.getString("oracle_text"));
    }

    /** Collects what Scryfall lists for a language, newest printing first: the first text seen of a card is kept. */
    static final class Collected {
        final Map<String, Translation> cards = new LinkedHashMap<>();
        final Map<String, Printing> printings = new LinkedHashMap<>();
        long listed;

        void card(Translation card) {
            if (!card.name().isBlank() && !card.printedName().isBlank()) {
                cards.putIfAbsent(card.name().toLowerCase(Locale.ROOT), card);
            }
        }

        void printing(Printing printing) {
            printings.putIfAbsent(printing.setCode() + "/" + printing.collectorNumber(), printing);
        }
    }
}
