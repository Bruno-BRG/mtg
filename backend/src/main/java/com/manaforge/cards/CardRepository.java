package com.manaforge.cards;

import com.manaforge.persistence.Times;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Stream;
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
    private static final String NAME_OR_ALIAS_MATCHES = "(LOWER(name) LIKE :pattern ESCAPE '!'"
            + " OR LOWER(name) LIKE :spacedPattern ESCAPE '!' OR LOWER(name) IN "
            + "(SELECT LOWER(a.name) FROM card_name_aliases a WHERE a.lower_alias LIKE :aliasPattern ESCAPE '!')"
            // The printing itself, for a name that is only one face of the card.
            + " OR name IN (SELECT p.name FROM card_name_aliases a JOIN cards p ON p.scryfall_id = a.scryfall_id"
            + " WHERE a.lower_alias LIKE :aliasPattern ESCAPE '!')"
            + " OR LOWER(name) IN (SELECT tr.lower_name FROM card_translations tr WHERE tr.lang = :lang"
            + " AND tr.search_name LIKE :aliasPattern ESCAPE '!'))";

    /** Names that mean a card besides its own: a printing's flavor name, or its name in another language. */
    private static final String OTHER_NAMES = "(SELECT lower_alias, name FROM card_name_aliases"
            + " UNION ALL SELECT search_name AS lower_alias, name FROM card_translations)";

    /** An ellipsis as Scryfall ("Things..."), Forge ("Things . . .") or a keyboard ("Things…") writes it. */
    private static final Pattern ELLIPSIS = Pattern.compile("\\s*(?:…|\\.\\s?\\.\\s?\\.)");

    /** A card found by a name search, and the name a printing carries when that is what matched, else null. */
    public record Found(CardRecord card, String alias) {}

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

    /** The printings with these Scryfall ids, keyed by them; unknown ids are left out. */
    public Map<String, CardRecord> findByScryfallIds(Collection<String> scryfallIds) {
        Map<String, CardRecord> found = new HashMap<>();
        if (!scryfallIds.isEmpty()) {
            jdbc.sql("SELECT " + SELECT + " FROM cards WHERE scryfall_id IN (:ids)")
                    .param("ids", scryfallIds)
                    .query((rs, row) -> read(rs, ""))
                    .list()
                    .forEach(card -> found.put(card.scryfallId(), card));
        }
        return found;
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

    /** The same type lines as {@link #NOT_GAME_TYPES}, for comparisons in Java. */
    private static final Set<String> GAME_PIECE_TYPES = Set.of("card", "stickers", "emblem", "hero");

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
        Optional<CardRecord> printing = aliasPrintings(List.of(aliasKey(lowerName))).values().stream().findFirst();
        return printing.isPresent() ? printing
                : aliasedName(lowerName).flatMap(name -> findByOwnNameOrFrontFace(name.toLowerCase(Locale.ROOT)));
    }

    /** The printings that carry these names, by alias key. A name whose printing the catalog lacks is left out. */
    private Map<String, CardRecord> aliasPrintings(Collection<String> aliasKeys) {
        Map<String, CardRecord> found = new HashMap<>();
        jdbc.sql("SELECT " + prefixedColumns("c", "c_") + ", a.lower_alias AS alias_key FROM card_name_aliases a "
                        + "JOIN cards c ON c.scryfall_id = a.scryfall_id WHERE a.lower_alias IN (:keys)")
                .param("keys", aliasKeys)
                .query((rs, row) -> Map.entry(rs.getString("alias_key"), read(rs, "c_")))
                .list()
                .forEach(entry -> found.put(entry.getKey(), entry.getValue()));
        return found;
    }

    /**
     * Resolves many names at once, each the way {@link #findByNameOrFrontFace} resolves one: the card's own name, a
     * double-faced card's front face, or a name a printing carries instead. Keys are the lower-case names the caller
     * asks by; a name the catalog cannot resolve is absent from the map. One query reads the names and front faces,
     * and only the names still unresolved pay for the alias fallback, so a whole decklist costs three queries at most.
     */
    public Map<String, CardRecord> findByNamesOrFrontFaces(Collection<String> lowerNames) {
        Map<String, CardRecord> found = new HashMap<>();
        List<String> names = lowerNames.stream().distinct().toList();
        if (names.isEmpty()) {
            return found;
        }
        List<CardRecord> direct = jdbc.sql("SELECT " + SELECT + " FROM cards "
                        + "WHERE LOWER(name) IN (:names) "
                        + "OR (POSITION(' // ' IN name) > 0 AND LOWER(SUBSTRING(name FROM 1 FOR POSITION(' // ' IN name) "
                        + "- 1)) IN (:names))")
                .param("names", names.stream().flatMap(name -> Stream.of(spaced(name), dotted(name))).distinct().toList())
                .query((rs, row) -> read(rs, ""))
                .list();
        List<String> unresolved = new ArrayList<>();
        for (String name : names) {
            Optional<CardRecord> card = best(direct.stream().filter(candidate -> matches(candidate, name)));
            card.ifPresentOrElse(record -> found.put(name, record), () -> unresolved.add(aliasKey(name)));
        }
        if (unresolved.isEmpty()) {
            return found;
        }
        Map<String, CardRecord> printings = aliasPrintings(unresolved);
        Map<String, List<CardRecord>> byAlias = new HashMap<>();
        jdbc.sql("SELECT " + prefixedColumns("c", "c_") + ", a.lower_alias AS alias_key"
                        + " FROM " + OTHER_NAMES + " a JOIN cards c ON LOWER(c.name) = LOWER(a.name) "
                        + "OR (POSITION(' // ' IN c.name) > 0 AND LOWER(SUBSTRING(c.name FROM 1 FOR POSITION(' // ' IN c.name) "
                        + "- 1)) = LOWER(a.name))"
                        + " WHERE a.lower_alias IN (:keys)")
                .param("keys", unresolved)
                .query((rs, row) -> Map.entry(rs.getString("alias_key"), read(rs, "c_")))
                .list()
                .forEach(entry -> byAlias.computeIfAbsent(entry.getKey(), k -> new ArrayList<>()).add(entry.getValue()));
        for (String name : names) {
            if (found.containsKey(name)) {
                continue;
            }
            CardRecord printing = printings.get(aliasKey(name));
            if (printing != null) {
                found.put(name, printing);
                continue;
            }
            List<CardRecord> aliased = byAlias.get(aliasKey(name));
            if (aliased != null) {
                best(aliased.stream()).ifPresent(card -> found.put(name, card));
            }
        }
        return found;
    }

    /** The printing a name means, in the order the one-name lookup prefers: a played card first, then the oldest. */
    private static Optional<CardRecord> best(java.util.stream.Stream<CardRecord> candidates) {
        return candidates.min(Comparator
                .comparingInt((CardRecord card) -> gamePiece(card) ? 1 : 0)
                .thenComparingLong(CardRecord::id));
    }

    private static boolean matches(CardRecord card, String lowerName) {
        String name = dotted(card.name().toLowerCase(Locale.ROOT));
        String wanted = dotted(lowerName);
        return name.equals(wanted) || name.startsWith(wanted + " // ");
    }

    /** A theme card, art card or emblem can share a real card's name; the printing that is played comes first. */
    private static boolean gamePiece(CardRecord card) {
        return GAME_PIECE_TYPES.contains(card.typeLine().toLowerCase(Locale.ROOT));
    }

    private Optional<CardRecord> findByOwnNameOrFrontFace(String lowerName) {
        // A theme card, art card or emblem can share a real card's name; the printing that is played comes first.
        return jdbc.sql("SELECT " + SELECT + " FROM cards WHERE LOWER(name) IN (:names) "
                        + "OR LOWER(name) LIKE :frontFace ESCAPE '!' OR LOWER(name) LIKE :spacedFront ESCAPE '!' "
                        + "ORDER BY CASE WHEN LOWER(type_line) IN (" + NOT_GAME_TYPES + ") THEN 1 ELSE 0 END, id LIMIT 1")
                .param("names", List.of(spaced(lowerName), dotted(lowerName)))
                .param("frontFace", likeEscape(dotted(lowerName)) + " // %")
                .param("spacedFront", likeEscape(spaced(lowerName)) + " // %")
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
        String lowerName = playableKey(name);
        return jdbc.sql("SELECT " + SELECT + " FROM cards "
                        + "WHERE (LOWER(name) = :name OR LOWER(name) LIKE :front ESCAPE '!') "
                        + PLAYABLE_FILTER
                        + PLAYABLE_ORDER + " LIMIT 1")
                .param("name", lowerName)
                .param("front", likeEscape(lowerName) + " // %")
                .query((rs, row) -> read(rs, ""))
                .optional();
    }

    private static final String PLAYABLE_FILTER = "AND LOWER(type_line) NOT IN (" + NOT_GAME_TYPES + ") "
            + "AND LOWER(type_line) NOT LIKE '%token%' ";

    private static final String PLAYABLE_ORDER =
            "ORDER BY CASE WHEN image_normal IS NOT NULL AND image_normal <> '' THEN 0 ELSE 1 END, "
                    + "CASE WHEN LOWER(set_code) IN ('cmb1', 'cmb2', 'mb2', 'unk', 'plst', 'sld') THEN 1 ELSE 0 END, id";

    /** The lookup key of a name: lower case, and the front face of a "A // B" or "A/B" name. */
    private static String playableKey(String name) {
        String lowerName = name.toLowerCase(Locale.ROOT);
        int split = lowerName.indexOf('/');
        return split > 0 ? lowerName.substring(0, split).trim() : lowerName;
    }

    /**
     * {@link #findPlayablePrinting} for many names at once, keyed by the name as given; names found nowhere are left
     * out. LOWER(name) has no index, so one query a name scans the catalog each time: the Wizard resolves hundreds of
     * EDHREC names per request, which took minutes. This reads the catalog a fixed number of times instead.
     */
    public Map<String, CardRecord> findPlayablePrintings(Collection<String> names) {
        Map<String, List<String>> namesByKey = new LinkedHashMap<>();
        for (String name : names) {
            namesByKey.computeIfAbsent(playableKey(name), key -> new ArrayList<>()).add(name);
        }
        Map<String, CardRecord> byKey = new HashMap<>();
        List<String> keys = new ArrayList<>(namesByKey.keySet());
        for (int from = 0; from < keys.size(); from += 500) {
            List<String> chunk = keys.subList(from, Math.min(keys.size(), from + 500));
            jdbc.sql("SELECT " + SELECT + " FROM cards WHERE LOWER(name) IN (:names) " + PLAYABLE_FILTER + PLAYABLE_ORDER)
                    .param("names", chunk)
                    .query((rs, row) -> read(rs, ""))
                    .list()
                    .forEach(card -> byKey.putIfAbsent(card.name().toLowerCase(Locale.ROOT), card));
        }
        // A name given by its front face ("Fable of the Mirror-Breaker") matches the card's full "A // B" name.
        Set<String> missing = new HashSet<>(namesByKey.keySet());
        missing.removeAll(byKey.keySet());
        if (!missing.isEmpty()) {
            Map<String, Long> frontIds = new HashMap<>();
            jdbc.sql("SELECT id, name FROM cards WHERE name LIKE '% // %' " + PLAYABLE_FILTER + PLAYABLE_ORDER)
                    .query((rs, row) -> Map.entry(rs.getString("name"), rs.getLong("id")))
                    .list()
                    .forEach(row -> {
                        String front = row.getKey().toLowerCase(Locale.ROOT);
                        front = front.substring(0, front.indexOf(" // "));
                        if (missing.contains(front)) frontIds.putIfAbsent(front, row.getValue());
                    });
            frontIds.forEach((key, id) -> findById(id).ifPresent(card -> byKey.put(key, card)));
        }
        Map<String, CardRecord> found = new HashMap<>();
        namesByKey.forEach((key, given) -> {
            CardRecord card = byKey.get(key);
            for (String name : given) {
                Optional<CardRecord> resolved = card != null
                        ? Optional.of(card)
                        : aliasedName(name).flatMap(this::findOwnPlayablePrinting);
                resolved.ifPresent(c -> found.put(name, c));
            }
        });
        return found;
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
     * Card search: words match the names (case-insensitive contains) and filters such as "t:dragon" the card itself, as
     * {@link CardQuery} reads them. One row a card (its first printing; {@link #printingsOf} lists the rest). An empty
     * query lists the newest cards first, and filters alone the most reprinted. With a language, the names printed in it
     * count too. A card that only a printing's name matches is that printing, with the name.
     */
    public List<Found> search(String lowerQuery, String lang, int limit, int offset) {
        CardQuery query = CardQuery.parse(lowerQuery);
        String order = !query.name().isEmpty() ? "name, id" : query.conditions().isEmpty() ? "id DESC"
                : "(SELECT COUNT(*) FROM cards p WHERE p.name = cards.name) DESC, name, id";
        List<CardRecord> found = matching("SELECT " + SELECT, query, lang, " ORDER BY " + order + " LIMIT :limit OFFSET :offset")
                .param("limit", limit)
                .param("offset", offset)
                .query((rs, row) -> read(rs, ""))
                .list();
        return query.name().isEmpty() ? found.stream().map(card -> new Found(card, null)).toList()
                : byMatchedPrinting(found, query.name());
    }

    /** The statement that reads the cards a query means, one row a card. */
    private JdbcClient.StatementSpec matching(String select, CardQuery query, String lang, String tail) {
        StringBuilder sql = new StringBuilder(select).append(" FROM cards WHERE ").append(firstPrinting(""));
        Map<String, Object> params = new HashMap<>(query.params());
        if (!query.name().isEmpty()) {
            sql.append(" AND ").append(NAME_OR_ALIAS_MATCHES);
            params.put("pattern", containsPattern(dotted(query.name())));
            params.put("spacedPattern", containsPattern(spaced(query.name())));
            params.put("aliasPattern", containsPattern(aliasKey(query.name())));
            params.put("lang", lang);
        }
        if (!query.conditions().isEmpty()) {
            sql.append(' ').append(PLAYABLE_FILTER);
            query.conditions().forEach(condition -> sql.append(" AND ").append(condition));
        }
        return jdbc.sql(sql.append(tail).toString()).params(params);
    }

    /** Puts the printing whose name matched in place of each card whose own name does not hold the query. */
    private List<Found> byMatchedPrinting(List<CardRecord> cards, String lowerQuery) {
        String query = dotted(lowerQuery);
        Set<String> aliased = new HashSet<>();
        for (CardRecord card : cards) {
            if (!dotted(card.name().toLowerCase(Locale.ROOT)).contains(query)) {
                aliased.add(card.name());
            }
        }
        Map<String, Found> printings = new HashMap<>();
        if (!aliased.isEmpty()) {
            // The shortest name is the closest to what was typed.
            jdbc.sql("SELECT " + prefixedColumns("c", "c_") + ", a.alias AS alias FROM card_name_aliases a "
                            + "JOIN cards c ON c.scryfall_id = a.scryfall_id "
                            + "WHERE a.lower_alias LIKE :aliasPattern ESCAPE '!' AND c.name IN (:names) "
                            + "ORDER BY LENGTH(a.alias), a.alias")
                    .param("aliasPattern", containsPattern(aliasKey(lowerQuery)))
                    .param("names", aliased)
                    .query((rs, row) -> new Found(read(rs, "c_"), rs.getString("alias")))
                    .list()
                    .forEach(match -> printings.putIfAbsent(match.card().name(), match));
        }
        return cards.stream()
                .map(card -> printings.getOrDefault(card.name(), new Found(card, null)))
                .toList();
    }

    public long countMatching(String lowerQuery, String lang) {
        return matching("SELECT COUNT(*)", CardQuery.parse(lowerQuery), lang, "").query(Long.class).single();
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
     * de Yucahú" is Sylvan Library) or its name in another language. Case and accents are ignored.
     */
    public Optional<String> aliasedName(String alias) {
        return jdbc.sql("SELECT name FROM " + OTHER_NAMES + " a WHERE lower_alias = :key ORDER BY name LIMIT 1")
                .param("key", aliasKey(alias))
                .query(String.class)
                .optional();
    }

    /** Every name a printing carries instead of the card's own, for the phone's copy. */
    public List<CardAlias> aliases() {
        return jdbc.sql("SELECT alias, name, scryfall_id FROM card_name_aliases ORDER BY lower_alias")
                .query((rs, row) -> new CardAlias(rs.getString("alias"), rs.getString("name"),
                        rs.getString("scryfall_id")))
                .list();
    }

    /** Replaces every alias with the given ones. The first of two equal keys wins. */
    public void replaceAliases(Collection<CardAlias> aliases) {
        jdbc.sql("DELETE FROM card_name_aliases").update();
        LocalDateTime now = Times.utcNow();
        Set<String> keys = new HashSet<>();
        aliases.forEach(alias -> {
            String key = aliasKey(alias.alias());
            if (keys.add(key)) {
                jdbc.sql("INSERT INTO card_name_aliases (lower_alias, alias, name, scryfall_id, updated_at) "
                                + "VALUES (:key, :alias, :name, :scryfallId, :now)")
                        .param("key", key)
                        .param("alias", alias.alias())
                        .param("name", alias.name())
                        .param("scryfallId", alias.scryfallId())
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

    /** The name with Scryfall's ellipsis: "all good things . . ." is "all good things...". */
    private static String dotted(String lowerName) {
        return ELLIPSIS.matcher(lowerName).replaceAll("...");
    }

    /** The name with Forge's ellipsis: "all good things..." is "all good things . . .". */
    private static String spaced(String lowerName) {
        return ELLIPSIS.matcher(lowerName).replaceAll(" . . .");
    }

    private static String containsPattern(String lowerQuery) {
        return "%" + likeEscape(lowerQuery) + "%";
    }

    private static String likeEscape(String value) {
        return value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }
}
