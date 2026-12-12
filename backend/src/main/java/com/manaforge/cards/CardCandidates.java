package com.manaforge.cards;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Finds cards a deck could add. The catalog search matches names only, so deck building asks this instead:
 * a card qualifies when it matches a text hint, a type hint or an exact name, and it stays inside the deck's
 * colour identity and mana value.
 */
@Repository
public class CardCandidates {

    private static final String COLORS = "WUBRG";

    /** Cards that are not playable in a deck: planes, schemes, conspiracies and the like. */
    private static final String NOT_PLAYABLE = " AND LOWER(type_line) NOT LIKE 'plane%'"
            + " AND LOWER(type_line) NOT LIKE 'scheme%'"
            + " AND LOWER(type_line) NOT LIKE 'ongoing%'"
            + " AND LOWER(type_line) NOT LIKE 'conspiracy%'"
            + " AND LOWER(type_line) NOT LIKE 'phenomenon%'"
            + " AND LOWER(type_line) NOT LIKE 'vanguard%'"
            + " AND LOWER(type_line) NOT LIKE 'dungeon%'"
            + " AND LOWER(type_line) NOT LIKE 'attraction%'"
            + " AND LOWER(type_line) NOT IN (" + CardRepository.NOT_GAME_TYPES + ")";

    private static final String SELECT = String.join(", ",
            "id", "scryfall_id", "name", "mana_cost", "cmc", "type_line", "oracle_text", "flavor_text", "colors",
            "color_identity", "power", "toughness", "loyalty", "rarity", "set_code", "set_name", "collector_number",
            "artist", "keywords", "image_art_crop", "image_normal");

    private final JdbcClient jdbc;

    public CardCandidates(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * What to look for. {@code textHints} and {@code typeHints} are LIKE patterns on the lower-cased oracle text and
     * type line, {@code names} are lower-cased exact names. {@code identity} is the deck's colour identity such as
     * {@code "W,U"}; a card may only use those colours. {@code exclude} lists lower-cased names to leave out.
     */
    public record Filter(
            List<String> textHints,
            List<String> typeHints,
            List<String> names,
            String identity,
            Integer maxCmc,
            List<String> exclude,
            boolean excludeLands,
            boolean includeBasics) {}

    /** One printing per name, the oldest first, at most {@code limit} names. */
    public List<CardRecord> find(Filter filter, int limit) {
        List<String> any = new ArrayList<>();
        Map<String, Object> params = new LinkedHashMap<>();
        for (int i = 0; i < filter.textHints().size(); i++) {
            any.add("LOWER(oracle_text) LIKE :text" + i + " ESCAPE '!'");
            params.put("text" + i, filter.textHints().get(i));
        }
        for (int i = 0; i < filter.typeHints().size(); i++) {
            any.add("LOWER(type_line) LIKE :type" + i + " ESCAPE '!'");
            params.put("type" + i, filter.typeHints().get(i));
        }
        if (!filter.names().isEmpty()) {
            any.add("LOWER(name) IN (:names)");
            params.put("names", filter.names());
        }
        if (any.isEmpty()) {
            return List.of();
        }

        StringBuilder sql = new StringBuilder("SELECT ").append(SELECT)
                .append(" FROM cards WHERE ").append(CardRepository.firstPrinting(""))
                .append(" AND (").append(String.join(" OR ", any)).append(")");
        // Colour identity is stored as letters such as "W,U", so a letter outside the deck's identity is a
        // plain NOT LIKE. The letters come from a fixed set, never from the request.
        for (char color : COLORS.toCharArray()) {
            if (!filter.identity().contains(String.valueOf(color))) {
                sql.append(" AND color_identity NOT LIKE '%").append(color).append("%'");
            }
        }
        sql.append(NOT_PLAYABLE);
        if (!filter.includeBasics()) {
            sql.append(" AND LOWER(type_line) NOT LIKE '%basic%'");
        }
        if (filter.excludeLands()) {
            sql.append(" AND LOWER(type_line) NOT LIKE '%land%'");
        }
        if (filter.maxCmc() != null) {
            sql.append(" AND cmc <= :maxCmc");
            params.put("maxCmc", filter.maxCmc());
        }
        if (!filter.exclude().isEmpty()) {
            sql.append(" AND LOWER(name) NOT IN (:exclude)");
            params.put("exclude", filter.exclude());
        }
        // Several printings can share a name, so read past the limit and keep one printing per name.
        sql.append(" ORDER BY name, id LIMIT :rows");
        params.put("rows", Math.min(limit * 6, 2400));

        JdbcClient.StatementSpec statement = jdbc.sql(sql.toString());
        for (Map.Entry<String, Object> param : params.entrySet()) {
            statement = statement.param(param.getKey(), param.getValue());
        }
        List<CardRecord> rows = statement.query((rs, row) -> CardRepository.read(rs, "")).list();

        Map<String, CardRecord> byName = new LinkedHashMap<>();
        for (CardRecord card : rows) {
            if (byName.size() >= limit) {
                break;
            }
            byName.putIfAbsent(card.name().toLowerCase(java.util.Locale.ROOT), card);
        }
        return List.copyOf(byName.values());
    }
    /**
     * Every card, one printing per name, that matches any hint inside the colour identity: the wide net the tuner
     * ranks by synergy itself. Read in catalog order rather than by name, so no part of the alphabet is favoured,
     * and capped at {@code rows} printings.
     */
    public List<CardRecord> broad(Filter filter, int rows) {
        List<String> any = new ArrayList<>();
        Map<String, Object> params = new LinkedHashMap<>();
        for (int i = 0; i < filter.textHints().size(); i++) {
            any.add("LOWER(oracle_text) LIKE :text" + i + " ESCAPE '!'");
            params.put("text" + i, filter.textHints().get(i));
        }
        for (int i = 0; i < filter.typeHints().size(); i++) {
            any.add("LOWER(type_line) LIKE :type" + i + " ESCAPE '!'");
            params.put("type" + i, filter.typeHints().get(i));
        }
        if (any.isEmpty()) {
            return List.of();
        }
        StringBuilder sql = new StringBuilder("SELECT ").append(SELECT)
                .append(" FROM cards WHERE ").append(CardRepository.firstPrinting(""))
                .append(" AND (").append(String.join(" OR ", any)).append(")");
        for (char color : COLORS.toCharArray()) {
            if (!filter.identity().contains(String.valueOf(color))) {
                sql.append(" AND color_identity NOT LIKE '%").append(color).append("%'");
            }
        }
        sql.append(NOT_PLAYABLE).append(" AND LOWER(type_line) NOT LIKE '%basic%'");
        // Silver-border and acorn cards (stickers, tickets, attractions) are not played outside their own sets.
        sql.append(" AND LOWER(set_code) NOT IN ('ugl', 'unh', 'ust', 'und', 'unf', 'sunf', 'unk', 'punk', 'ulst', 'pcel')")
                .append(" AND COALESCE(oracle_text, '') NOT LIKE '%{TK}%' AND LOWER(COALESCE(oracle_text, '')) NOT LIKE '%sticker%'");
        if (filter.excludeLands()) {
            sql.append(" AND LOWER(type_line) NOT LIKE '%land%'");
        }
        if (!filter.exclude().isEmpty()) {
            sql.append(" AND LOWER(name) NOT IN (:exclude)");
            params.put("exclude", filter.exclude());
        }
        sql.append(" ORDER BY id LIMIT :rows");
        params.put("rows", rows);
        JdbcClient.StatementSpec statement = jdbc.sql(sql.toString());
        for (Map.Entry<String, Object> param : params.entrySet()) {
            statement = statement.param(param.getKey(), param.getValue());
        }
        Map<String, CardRecord> byName = new LinkedHashMap<>();
        for (CardRecord card : statement.query((rs, row) -> CardRepository.read(rs, "")).list()) {
            byName.putIfAbsent(card.name().toLowerCase(java.util.Locale.ROOT), card);
        }
        return List.copyOf(byName.values());
    }
}
