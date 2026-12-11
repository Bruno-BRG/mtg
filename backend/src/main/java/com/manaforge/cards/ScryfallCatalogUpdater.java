package com.manaforge.cards;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.persistence.Times;
import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.zip.GZIPInputStream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Keeps the catalog in step with Forge: a few minutes after startup and then once a day, reads Scryfall's Oracle bulk
 * file and adds every card whose name the catalog lacks and Forge can play. A deploy that brings new Forge card
 * scripts therefore brings their cards into the catalog. Rows that exist are never changed. It also refreshes the names
 * printings carry instead of the card's own (Secret Lair flavor names), which deck imports accept. Turned off with
 * MANAFORGE_CATALOG_SCRYFALL_UPDATE=false.
 */
@Component
public class ScryfallCatalogUpdater {

    private static final Logger log = LoggerFactory.getLogger(ScryfallCatalogUpdater.class);
    private static final URI BULK_INDEX = URI.create("https://api.scryfall.com/bulk-data/oracle-cards");
    private static final URI FLAVOR_NAMES =
            URI.create("https://api.scryfall.com/cards/search?q=has%3Aflavorname&unique=prints&order=name");
    private static final URI TOKENS =
            URI.create("https://api.scryfall.com/cards/search?q=is%3Atoken&unique=prints&include_extras=true&order=set");
    private static final long PAGE_PAUSE_MILLIS = 110;
    private static final Duration ENGINE_WAIT = Duration.ofMinutes(10);
    private static final int BATCH_SIZE = 500;

    /** Layouts and set types that are not cards a deck can hold. */
    private static final Set<String> SKIP_LAYOUTS =
            Set.of("token", "double_faced_token", "emblem", "art_series", "vanguard", "scheme", "planar");
    private static final Set<String> SKIP_SET_TYPES = Set.of("alchemy", "memorabilia", "token", "minigame");

    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();
    private final JdbcClient jdbc;
    private final NamedParameterJdbcTemplate named;
    private final TransactionTemplate transactions;
    private final EngineCatalog engine;
    private final CardPrintingIndex index;
    private final CardRepository cards;
    private final boolean enabled;

    public ScryfallCatalogUpdater(JdbcClient jdbc, NamedParameterJdbcTemplate named, TransactionTemplate transactions,
            EngineCatalog engine, CardPrintingIndex index, CardRepository cards, ManaForgeProperties properties) {
        this.jdbc = jdbc;
        this.named = named;
        this.transactions = transactions;
        this.engine = engine;
        this.index = index;
        this.cards = cards;
        this.enabled = properties.catalog().scryfallUpdate();
    }

    @Scheduled(initialDelayString = "PT3M", fixedDelayString = "P1D")
    void scheduled() {
        if (!enabled || !awaitEngine()) {
            return;
        }
        // The token pages are small and quick; the Oracle file after them takes minutes.
        try {
            refreshTokens();
        } catch (RuntimeException ex) {
            log.warn("Token printings from Scryfall could not be read; the next try is in a day", ex);
        }
        try {
            update();
        } catch (RuntimeException ex) {
            log.warn("Catalog update from Scryfall failed; the next try is in a day", ex);
        }
        try {
            refreshAliases();
        } catch (RuntimeException ex) {
            log.warn("Flavor names from Scryfall could not be read; the next try is in a day", ex);
        }
    }

    /** Reads every printed token card and stores it, so the table can show a token as its card. */
    public int refreshTokens() {
        List<CardRepository.TokenPrinting> tokens = new ArrayList<>();
        URI page = TOKENS;
        try {
            while (page != null) {
                JsonNode body;
                try (InputStream in = get(page)) {
                    body = json.readTree(in);
                }
                collectTokens(body, tokens);
                page = body.path("has_more").asBoolean(false) && body.hasNonNull("next_page")
                        ? URI.create(body.path("next_page").asText())
                        : null;
                if (page != null) {
                    Thread.sleep(PAGE_PAUSE_MILLIS);
                }
            }
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while reading token printings", ex);
        }
        transactions.executeWithoutResult(status -> cards.replaceTokenPrintings(tokens));
        index.rebuild();
        log.info("Token printings from Scryfall: {}", tokens.size());
        return tokens.size();
    }

    /** Adds a search page's token cards; a two-faced token is pictured by its front face. */
    static void collectTokens(JsonNode page, List<CardRepository.TokenPrinting> tokens) {
        for (JsonNode card : page.path("data")) {
            JsonNode images = card.has("image_uris") ? card.path("image_uris") : card.path("card_faces").path(0)
                    .path("image_uris");
            String id = card.path("id").asText("");
            String set = card.path("set").asText("");
            String number = card.path("collector_number").asText("");
            if (id.isBlank() || set.isBlank() || number.isBlank()) {
                continue;
            }
            tokens.add(new CardRepository.TokenPrinting(id, set.toLowerCase(Locale.ROOT), number,
                    card.path("name").asText(""), images.path("art_crop").asText(""),
                    images.path("normal").asText("")));
        }
    }

    /** Reads every printing that carries a flavor name and stores each as an alias of the card's name. */
    public int refreshAliases() {
        Map<String, String> aliases = new LinkedHashMap<>();
        URI page = FLAVOR_NAMES;
        try {
            while (page != null) {
                JsonNode body;
                try (InputStream in = get(page)) {
                    body = json.readTree(in);
                }
                collectAliases(body, aliases);
                page = body.path("has_more").asBoolean(false) && body.hasNonNull("next_page")
                        ? URI.create(body.path("next_page").asText())
                        : null;
                if (page != null) {
                    Thread.sleep(PAGE_PAUSE_MILLIS);
                }
            }
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while reading flavor names", ex);
        }
        storeAliases(aliases);
        log.info("Card name aliases from Scryfall: {} flavor names", aliases.size());
        return aliases.size();
    }

    /** Replaces the stored aliases with these (alias to the card's own name) in one transaction. */
    public void storeAliases(Map<String, String> aliases) {
        transactions.executeWithoutResult(status -> cards.replaceAliases(aliases));
    }

    /** Adds a search page's flavor names, of the card or of each face, mapped to the card's name or face name. */
    static void collectAliases(JsonNode page, Map<String, String> aliases) {
        for (JsonNode card : page.path("data")) {
            String name = card.path("name").asText("");
            addAlias(aliases, card.path("flavor_name").asText(""), name);
            for (JsonNode face : card.path("card_faces")) {
                addAlias(aliases, face.path("flavor_name").asText(""), face.path("name").asText(name));
            }
        }
    }

    private static void addAlias(Map<String, String> aliases, String alias, String name) {
        if (!alias.isBlank() && !name.isBlank() && !alias.equalsIgnoreCase(name)) {
            aliases.putIfAbsent(alias.strip(), name);
        }
    }

    /** Downloads the Oracle bulk file and adds the cards the catalog lacks. Returns the names it added. */
    public List<String> update() {
        try {
            String download = downloadUri(json.readTree(get(BULK_INDEX)));
            try (InputStream body = gunzipIfNeeded(get(URI.create(download)))) {
                return addMissing(body);
            }
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    /**
     * Reads Oracle cards (a JSON array, or one object a line) and inserts each one the catalog has no card of that
     * name for and Forge can resolve. Returns the names it added.
     */
    public List<String> addMissing(InputStream oracleCards) throws IOException {
        Set<String> haveNames = new HashSet<>();
        for (String name : jdbc.sql("SELECT name FROM cards").query(String.class).list()) {
            haveNames.add(name.toLowerCase(Locale.ROOT));
        }
        Set<String> haveIds = new HashSet<>(jdbc.sql("SELECT scryfall_id FROM cards").query(String.class).list());

        Map<String, JsonNode> candidates = new LinkedHashMap<>();
        try (JsonParser parser = json.getFactory().createParser(oracleCards)) {
            boolean array = parser.nextToken() == JsonToken.START_ARRAY;
            if (array) {
                parser.nextToken();
            }
            while (parser.currentToken() == JsonToken.START_OBJECT) {
                JsonNode card = parser.readValueAsTree();
                String name = card.path("name").asText("");
                String key = name.toLowerCase(Locale.ROOT);
                if (playable(card) && !haveNames.contains(key) && !haveIds.contains(card.path("id").asText())) {
                    candidates.putIfAbsent(key, card);
                }
                parser.nextToken();
            }
        }

        List<JsonNode> addable = forgeKnows(candidates.values());
        LocalDateTime now = Times.utcNow();
        List<SqlParameterSource> rows = new ArrayList<>();
        for (JsonNode card : addable) {
            rows.add(row(card, now));
        }
        for (int from = 0; from < rows.size(); from += BATCH_SIZE) {
            List<SqlParameterSource> batch = rows.subList(from, Math.min(rows.size(), from + BATCH_SIZE));
            transactions.executeWithoutResult(status ->
                    named.batchUpdate(SqliteCatalogImporter.INSERT, batch.toArray(SqlParameterSource[]::new)));
        }
        List<String> names = addable.stream().map(card -> card.path("name").asText()).toList();
        if (!names.isEmpty()) {
            index.rebuild();
        }
        log.info("Catalog update from Scryfall: {} names the catalog lacked, {} added (Forge can play them)",
                candidates.size(), names.size());
        return names;
    }

    /** Scryfall offers the file as gzipped JSON Lines (jsonl_download_uri); older indexes had a JSON array. */
    static String downloadUri(JsonNode bulk) {
        for (String field : List.of("jsonl_download_uri", "download_uri")) {
            String uri = bulk.path(field).asText("");
            if (!uri.isBlank()) {
                return uri;
            }
        }
        throw new IllegalStateException("Scryfall's bulk index names no file to download");
    }

    /** Unwraps gzip by its magic bytes, so a renamed or re-encoded file still reads. */
    static InputStream gunzipIfNeeded(InputStream in) throws IOException {
        BufferedInputStream buffered = new BufferedInputStream(in);
        buffered.mark(2);
        int first = buffered.read();
        int second = buffered.read();
        buffered.reset();
        return first == 0x1f && second == 0x8b ? new GZIPInputStream(buffered) : buffered;
    }

    private static boolean playable(JsonNode card) {
        String name = card.path("name").asText("");
        return !name.isBlank()
                && !name.startsWith("A-")
                && !SKIP_LAYOUTS.contains(card.path("layout").asText(""))
                && !SKIP_SET_TYPES.contains(card.path("set_type").asText(""))
                && !card.path("type_line").asText("").startsWith("Card");
    }

    /** The cards Forge has a script for, by full name or, for a two-faced card, by its front face. */
    private List<JsonNode> forgeKnows(java.util.Collection<JsonNode> cards) {
        if (cards.isEmpty()) {
            return List.of();
        }
        Set<String> unknownFull = Set.copyOf(unresolved(cards.stream().map(c -> c.path("name").asText()).toList()));
        List<String> fronts = cards.stream()
                .map(c -> c.path("name").asText())
                .filter(unknownFull::contains)
                .map(ScryfallCatalogUpdater::frontFace)
                .distinct()
                .toList();
        Set<String> unknownFront = Set.copyOf(unresolved(fronts));
        return cards.stream()
                .filter(c -> {
                    String name = c.path("name").asText();
                    return !unknownFull.contains(name) || !unknownFront.contains(frontFace(name));
                })
                .toList();
    }

    private List<String> unresolved(List<String> names) {
        if (names.isEmpty()) {
            return List.of();
        }
        List<CardRef> refs = names.stream().map(name -> new CardRef(name, null, null, 1)).toList();
        return engine.unresolved(new DeckSpec("catalog update", refs, List.of()));
    }

    private static String frontFace(String name) {
        int split = name.indexOf(" // ");
        return split < 0 ? name : name.substring(0, split);
    }

    /** One catalog row in the shape the SQLite import writes: the front face speaks for a two-faced card. */
    private static SqlParameterSource row(JsonNode card, LocalDateTime now) {
        JsonNode front = card.path("card_faces").path(0);
        JsonNode images = card.has("image_uris") ? card.path("image_uris") : front.path("image_uris");
        boolean twoFaced = !card.has("image_uris") && card.path("card_faces").size() > 1;
        String oracle = card.has("oracle_text")
                ? card.path("oracle_text").asText()
                : joinFaces(card.path("card_faces"));
        return new MapSqlParameterSource()
                .addValue("scryfall_id", card.path("id").asText())
                .addValue("name", card.path("name").asText())
                .addValue("mana_cost", twoFaced ? text(front, "mana_cost") : text(card, "mana_cost"))
                .addValue("cmc", card.path("cmc").asDouble(0))
                .addValue("type_line", firstText(card, front, "type_line"))
                .addValue("oracle_text", oracle)
                .addValue("flavor_text", nullable(card, front, "flavor_text"))
                .addValue("colors", join(card.has("colors") ? card.path("colors") : front.path("colors")))
                .addValue("color_identity", join(card.path("color_identity")))
                .addValue("power", nullable(card, front, "power"))
                .addValue("toughness", nullable(card, front, "toughness"))
                .addValue("loyalty", nullable(card, front, "loyalty"))
                .addValue("rarity", card.path("rarity").asText("common"))
                .addValue("set_code", card.path("set").asText("").toUpperCase(Locale.ROOT))
                .addValue("set_name", card.path("set_name").asText(""))
                .addValue("collector_number", card.path("collector_number").asText(""))
                .addValue("artist", firstText(card, front, "artist"))
                .addValue("keywords", join(card.path("keywords")))
                .addValue("image_art_crop", images.path("art_crop").asText(""))
                .addValue("image_normal", images.path("normal").asText(""))
                .addValue("created_at", now)
                .addValue("updated_at", now);
    }

    private static String text(JsonNode node, String field) {
        return node.path(field).asText("");
    }

    private static String firstText(JsonNode card, JsonNode front, String field) {
        return card.has(field) ? card.path(field).asText("") : front.path(field).asText("");
    }

    private static String nullable(JsonNode card, JsonNode front, String field) {
        JsonNode value = card.has(field) ? card.path(field) : front.path(field);
        return value.isMissingNode() || value.isNull() ? null : value.asText();
    }

    private static String join(JsonNode values) {
        List<String> out = new ArrayList<>();
        values.forEach(value -> out.add(value.asText()));
        return String.join(",", out);
    }

    private static String joinFaces(JsonNode faces) {
        List<String> out = new ArrayList<>();
        faces.forEach(face -> out.add(face.path("oracle_text").asText("")));
        return String.join("\n—\n", out);
    }

    private InputStream get(URI uri) throws IOException {
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofMinutes(5))
                .header("Accept", "application/json")
                .header("User-Agent", "ManaForge/0.1")
                .GET()
                .build();
        try {
            HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
            if (response.statusCode() != 200) {
                response.body().close();
                throw new IllegalStateException("Scryfall answered " + response.statusCode() + " for " + uri);
            }
            return response.body();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted while downloading " + uri, ex);
        }
    }

    /** Forge loads its card database in the background after startup; the update needs it to tell playable cards. */
    private boolean awaitEngine() {
        long deadline = System.nanoTime() + ENGINE_WAIT.toNanos();
        while (!engine.ready()) {
            if (System.nanoTime() > deadline) {
                log.warn("Catalog update skipped: Forge's card database is not loaded after {}", ENGINE_WAIT);
                return false;
            }
            try {
                Thread.sleep(5_000);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return true;
    }
}
