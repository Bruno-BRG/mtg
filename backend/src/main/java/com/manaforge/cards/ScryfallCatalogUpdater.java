package com.manaforge.cards;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.engine.api.EngineCatalog;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.ScriptedCard;
import com.manaforge.engine.api.EngineTypes.ScriptedPrinting;
import com.manaforge.persistence.Times;
import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;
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
 * scripts therefore brings their cards into the catalog. Rows that exist are never changed. A second pass reads
 * Scryfall's file of every printing and adds each card Forge has a script for that the catalog still lacks: by the
 * printing Forge lists (set and collector number), else by a name Scryfall spells differently, else from Forge's own
 * script with no picture of its own (Arena's rebalanced "A-" cards, which no public source lists any more). It also
 * refreshes the names printings carry instead of the card's own (Secret Lair flavor names and printed names such as
 * the Walking Dead cards'), which search and deck imports accept, and the cards as printed in the languages the pages
 * are written in. Turned off with
 * MANAFORGE_CATALOG_SCRYFALL_UPDATE=false.
 */
@Component
public class ScryfallCatalogUpdater {

    private static final Logger log = LoggerFactory.getLogger(ScryfallCatalogUpdater.class);
    private static final URI BULK_INDEX = URI.create("https://api.scryfall.com/bulk-data/oracle-cards");
    private static final URI PRINTINGS_INDEX = URI.create("https://api.scryfall.com/bulk-data/default-cards");
    private static final URI FLAVOR_NAMES =
            URI.create("https://api.scryfall.com/cards/search?q=has%3Aflavorname&unique=prints&order=name");
    private static final URI TOKENS =
            URI.create("https://api.scryfall.com/cards/search?q=is%3Atoken&unique=prints&include_extras=true&order=set");
    /** Scryfall allows two searches a second, and shuts out who asks faster for half a minute. */
    private static final long PAGE_PAUSE_MILLIS = 550;
    private static final long TOO_MANY_PAUSE_MILLIS = 35_000;
    private static final int TOO_MANY_RETRIES = 3;
    private static final Duration ENGINE_WAIT = Duration.ofMinutes(10);
    private static final int BATCH_SIZE = 500;

    /** Layouts and set types that are not cards a deck can hold. */
    private static final Set<String> SKIP_LAYOUTS =
            Set.of("token", "double_faced_token", "emblem", "art_series", "vanguard", "scheme", "planar");
    private static final Set<String> SKIP_SET_TYPES = Set.of("memorabilia", "token", "minigame");
    /** Card types of game pieces that are not cards of a deck: Vanguard avatars, planes, schemes, dungeons. */
    private static final Set<String> NOT_DECK_TYPES =
            Set.of("vanguard", "plane", "phenomenon", "scheme", "dungeon", "token", "emblem");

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
    private final CardTranslations translations;
    private final boolean enabled;

    public ScryfallCatalogUpdater(JdbcClient jdbc, NamedParameterJdbcTemplate named, TransactionTemplate transactions,
            EngineCatalog engine, CardPrintingIndex index, CardRepository cards, CardTranslations translations,
            ManaForgeProperties properties) {
        this.jdbc = jdbc;
        this.named = named;
        this.transactions = transactions;
        this.engine = engine;
        this.index = index;
        this.cards = cards;
        this.translations = translations;
        this.enabled = properties.catalog().scryfallUpdate();
    }

    @Scheduled(initialDelayString = "PT3M", fixedDelayString = "P1D")
    void scheduled() {
        if (!enabled || !awaitEngine()) {
            return;
        }
        // The token and translation pages are small; the Oracle file after them takes minutes and more memory.
        try {
            refreshTokens();
        } catch (RuntimeException ex) {
            log.warn("Token printings from Scryfall could not be read; the next try is in a day", ex);
        }
        for (String lang : CardTranslations.LANGUAGES) {
            try {
                refreshTranslations(lang);
            } catch (RuntimeException ex) {
                log.warn("Cards printed in \"{}\" could not be read; the next try is in a day", lang, ex);
            }
        }
        try {
            update();
        } catch (RuntimeException ex) {
            log.warn("Catalog update from Scryfall failed; the next try is in a day", ex);
        }
        Map<String, CardAlias> printedNames = Map.of();
        try {
            printedNames = addScripted().printedNames();
        } catch (RuntimeException ex) {
            log.warn("Forge's scripted cards could not be added to the catalog; the next try is in a day", ex);
        }
        try {
            refreshAliases(printedNames);
        } catch (RuntimeException ex) {
            log.warn("Flavor names from Scryfall could not be read; the next try is in a day", ex);
        }
    }

    /** Reads every printed token card and stores it, so the table can show a token as its card. */
    public int refreshTokens() {
        List<CardRepository.TokenPrinting> tokens = new ArrayList<>();
        forEachPage(TOKENS, page -> {
            collectTokens(page, tokens);
            return true;
        });
        transactions.executeWithoutResult(status -> cards.replaceTokenPrintings(tokens));
        index.rebuild();
        log.info("Token printings from Scryfall: {}", tokens.size());
        return tokens.size();
    }

    /** Reads a search's pages in order until the reader answers false or none is left. */
    private void forEachPage(URI first, Predicate<JsonNode> reader) {
        URI page = first;
        try {
            while (page != null) {
                JsonNode body;
                try (InputStream in = get(page)) {
                    body = json.readTree(in);
                }
                page = reader.test(body) && body.path("has_more").asBoolean(false) && body.hasNonNull("next_page")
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
            throw new IllegalStateException("Interrupted while reading " + first, ex);
        }
    }

    /**
     * Reads every card printed in a language, newest first, and replaces what is stored for it. The search is hundreds
     * of pages, so it stops at the first one while Scryfall lists as many printings as the last time.
     */
    public int refreshTranslations(String lang) {
        CardTranslations.Collected collected = new CardTranslations.Collected();
        URI search = URI.create("https://api.scryfall.com/cards/search?q=lang%3A" + lang
                + "&unique=prints&order=released&dir=desc");
        forEachPage(search, page -> {
            long listed = page.path("total_cards").asLong();
            if (collected.listed == 0 && listed == translations.listed(lang)) {
                return false;
            }
            collected.listed = listed;
            collectTranslations(page, collected);
            return true;
        });
        if (collected.listed == 0) {
            return 0;
        }
        transactions.executeWithoutResult(status -> translations.replace(lang, collected));
        log.info("Cards printed in \"{}\" from Scryfall: {} names, {} printings", lang, collected.cards.size(),
                collected.printings.size());
        return collected.cards.size();
    }

    /** Adds a search page's printed names and texts, of the card and of each face, and its printings with an image. */
    static void collectTranslations(JsonNode page, CardTranslations.Collected collected) {
        for (JsonNode listed : page.path("data")) {
            JsonNode card = oneCard(listed);
            JsonNode faces = card.path("card_faces");
            if (faces.isEmpty()) {
                collected.card(translation(card));
            } else {
                List<CardTranslations.Translation> printed = new ArrayList<>();
                faces.forEach(face -> printed.add(translation(face)));
                printed.forEach(collected::card);
                if (printed.stream().noneMatch(face -> face.printedName().isBlank())) {
                    collected.card(new CardTranslations.Translation(card.path("name").asText(""),
                            joined(printed, CardTranslations.Translation::printedName, " // "),
                            joined(printed, CardTranslations.Translation::typeLine, " // "),
                            joined(printed, CardTranslations.Translation::oracleText, "\n—\n")));
                }
            }
            // "placeholder" is an image Scryfall draws until it has a scan, and "missing" is none.
            String image = card.path("image_status").asText("");
            if (image.equals("lowres") || image.equals("highres_scan")) {
                collected.printing(new CardTranslations.Printing(card.path("set").asText("").toUpperCase(Locale.ROOT),
                        card.path("collector_number").asText(""), card.path("id").asText(""),
                        card.path("name").asText(""), card.path("artist").asText("")));
            }
        }
    }

    private static CardTranslations.Translation translation(JsonNode card) {
        return new CardTranslations.Translation(text(card, "name"), text(card, "printed_name").strip(),
                text(card, "printed_type_line"), text(card, "printed_text"));
    }

    private static String joined(List<CardTranslations.Translation> faces,
            Function<CardTranslations.Translation, String> part, String separator) {
        return faces.stream().map(part).collect(Collectors.joining(separator));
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

    /**
     * Reads every printing that carries a flavor name and stores each as an alias of the card's name, together with
     * the printed names given (see {@link #addScripted}). A flavor name wins over a printed name that is the same.
     */
    public int refreshAliases(Map<String, CardAlias> printedNames) {
        Map<String, CardAlias> aliases = new LinkedHashMap<>();
        forEachPage(FLAVOR_NAMES, page -> {
            collectAliases(page, aliases);
            return true;
        });
        int flavorNames = aliases.size();
        printedNames.forEach(aliases::putIfAbsent);
        storeAliases(aliases.values());
        log.info("Card name aliases from Scryfall: {} flavor names, {} in all with printed names", flavorNames,
                aliases.size());
        return aliases.size();
    }

    /** Replaces the stored aliases with these in one transaction. */
    public void storeAliases(Collection<CardAlias> aliases) {
        transactions.executeWithoutResult(status -> cards.replaceAliases(aliases));
    }

    /** Adds a search page's flavor names, of the card or of each face, mapped to the card's name or face name. */
    static void collectAliases(JsonNode page, Map<String, CardAlias> aliases) {
        for (JsonNode listed : page.path("data")) {
            JsonNode card = oneCard(listed);
            String name = card.path("name").asText("");
            String id = card.path("id").asText(null);
            addAlias(aliases, card.path("flavor_name").asText(""), name, id);
            for (JsonNode face : card.path("card_faces")) {
                addAlias(aliases, face.path("flavor_name").asText(""), face.path("name").asText(name), id);
            }
        }
    }

    private static void addAlias(Map<String, CardAlias> aliases, String alias, String name, String scryfallId) {
        if (!alias.isBlank() && !name.isBlank() && !alias.equalsIgnoreCase(name)) {
            aliases.putIfAbsent(alias.strip(), new CardAlias(alias.strip(), name, scryfallId));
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
        Set<String> haveIds = new HashSet<>(jdbc.sql("SELECT scryfall_id FROM cards").query(String.class).list());

        List<JsonNode> addable = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        List<JsonNode> pending = new ArrayList<>();
        int candidates = 0;
        try (JsonParser parser = json.getFactory().createParser(oracleCards)) {
            boolean array = parser.nextToken() == JsonToken.START_ARRAY;
            if (array) {
                parser.nextToken();
            }
            while (parser.currentToken() == JsonToken.START_OBJECT) {
                JsonNode card = oneCard(parser.readValueAsTree());
                String key = card.path("name").asText("").toLowerCase(Locale.ROOT);
                if (playable(card) && !haveIds.contains(card.path("id").asText()) && seen.add(key)) {
                    pending.add(card);
                    if (pending.size() >= BATCH_SIZE) {
                        candidates += addBatch(pending, addable);
                        pending.clear();
                    }
                }
                parser.nextToken();
            }
        }
        candidates += addBatch(pending, addable);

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
                candidates, names.size());
        return names;
    }

    /** Adds the batch's cards the catalog lacks and Forge can play; returns how many names it lacked. */
    private int addBatch(List<JsonNode> batch, List<JsonNode> addable) {
        List<JsonNode> absent = absentFromCatalog(batch);
        addable.addAll(forgeKnows(absent));
        return absent.size();
    }

    /**
     * The cards of a batch whose name the catalog still lacks, checked with one IN query a batch so the table's
     * names are never all loaded at once.
     */
    private List<JsonNode> absentFromCatalog(List<JsonNode> cards) {
        if (cards.isEmpty()) {
            return List.of();
        }
        Set<String> have = namesTheCatalogHas(cards.stream()
                .map(card -> card.path("name").asText("").toLowerCase(Locale.ROOT))
                .toList());
        return cards.stream()
                .filter(card -> !have.contains(card.path("name").asText("").toLowerCase(Locale.ROOT)))
                .toList();
    }

    /** The keys the catalog already has as a card's own name, read in batches of incoming names. */
    private Set<String> namesTheCatalogHas(Collection<String> lowerKeys) {
        Set<String> have = new HashSet<>();
        List<String> keys = lowerKeys.stream().distinct().toList();
        for (int from = 0; from < keys.size(); from += BATCH_SIZE) {
            List<String> batch = keys.subList(from, Math.min(keys.size(), from + BATCH_SIZE));
            have.addAll(jdbc.sql("SELECT LOWER(name) FROM cards WHERE LOWER(name) IN (:names)")
                    .param("names", batch)
                    .query(String.class)
                    .list());
        }
        return have;
    }

    /**
     * The keys the catalog resolves as a card's own name or as the front face of a two-faced card, read in batches of
     * incoming names. The result also carries the front face of each name found, as the old name set did.
     */
    private Set<String> resolvableNamesTheCatalogHas(Collection<String> keys) {
        Set<String> have = new HashSet<>();
        List<String> distinct = keys.stream().distinct().toList();
        for (int from = 0; from < distinct.size(); from += BATCH_SIZE) {
            List<String> batch = distinct.subList(from, Math.min(distinct.size(), from + BATCH_SIZE));
            for (String name : jdbc.sql("SELECT LOWER(name) FROM cards WHERE LOWER(name) IN (:keys) "
                            + "OR (POSITION(' // ' IN name) > 0 AND LOWER(SUBSTRING(name FROM 1 FOR POSITION(' // ' IN name) "
                            + "- 1)) IN (:keys))")
                    .param("keys", batch)
                    .query(String.class)
                    .list()) {
                have.add(name);
                have.add(frontFace(name).toLowerCase(Locale.ROOT));
            }
        }
        return have;
    }

    /**
     * What the printings pass did: the scripted card names it added, how many printings of cards the catalog had it
     * added, and the printed names it read, by the name.
     */
    public record ScriptedPass(List<String> added, int printings, Map<String, CardAlias> printedNames) {}

    /** Downloads the file of every printing and runs {@link #addScripted(InputStream)} over it. */
    public ScriptedPass addScripted() {
        try {
            String download = downloadUri(json.readTree(get(PRINTINGS_INDEX)));
            try (InputStream body = gunzipIfNeeded(get(URI.create(download)))) {
                return addScripted(body);
            }
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    /**
     * Adds every card Forge has a script for that the catalog lacks by name. Reads Scryfall printings (a JSON array,
     * or one object a line) and takes the first that matches, in this order: a printing Forge lists for the card (set
     * and collector number), then a printing whose name or printed name is the card's name spelled loosely (case,
     * accents and punctuation aside). The card's name, cost, types and text come from Forge's script, the set,
     * artist and pictures from the printing. A card no printing matches still gets a row, from the script alone,
     * under an id made from its name; an Arena "A-" card borrows its original card's art. Also collects the English
     * printed names that differ from the card's name, such as "Rick, Steadfast Leader" on a Greymond printing.
     *
     * <p>Every other printing of a card the catalog already has is added too, as Scryfall lists it, so a deck can
     * pick between all of a card's arts and an import by set and collector number finds its printing. Search shows
     * one row a card; the first row of a name stays the printing a name means.
     */
    public ScriptedPass addScripted(InputStream printings) throws IOException {
        Set<String> takenIds = new HashSet<>(jdbc.sql("SELECT scryfall_id FROM cards").query(String.class).list());

        Map<String, ScriptedCard> absent = new LinkedHashMap<>();
        List<ScriptedCard> scripted = engine.scriptedCards();
        for (int from = 0; from < scripted.size(); from += BATCH_SIZE) {
            List<ScriptedCard> batch = scripted.subList(from, Math.min(scripted.size(), from + BATCH_SIZE));
            Set<String> have = resolvableNamesTheCatalogHas(batch.stream()
                    .flatMap(card -> java.util.stream.Stream.of(
                            card.name().toLowerCase(Locale.ROOT), frontFace(card.name()).toLowerCase(Locale.ROOT)))
                    .toList());
            for (ScriptedCard card : batch) {
                String key = card.name().toLowerCase(Locale.ROOT);
                if (deckCard(card.typeLine()) && !have.contains(key) && !have.contains(frontFace(key))) {
                    absent.putIfAbsent(key, card);
                }
            }
        }
        Map<String, ScriptedCard> byPrinting = new HashMap<>();
        Map<String, ScriptedCard> byLooseName = new HashMap<>();
        for (ScriptedCard card : absent.values()) {
            for (ScriptedPrinting printing : card.printings()) {
                if (realSet(printing)) {
                    byPrinting.putIfAbsent(printingKey(printing.scryfallSetCode(), printing.collectorNumber()), card);
                }
            }
            byLooseName.putIfAbsent(looseName(card.name()), card);
        }

        Map<String, CardAlias> printedNames = new LinkedHashMap<>();
        Map<String, JsonNode> exact = new HashMap<>();
        Map<String, JsonNode> loose = new HashMap<>();
        LocalDateTime now = Times.utcNow();
        List<SqlParameterSource> pending = new ArrayList<>();
        int printingsAdded = 0;
        try (JsonParser parser = json.getFactory().createParser(printings)) {
            boolean array = parser.nextToken() == JsonToken.START_ARRAY;
            if (array) {
                parser.nextToken();
            }
            List<JsonNode> batch = new ArrayList<>();
            while (parser.currentToken() == JsonToken.START_OBJECT) {
                batch.add(oneCard(parser.readValueAsTree()));
                parser.nextToken();
                if (batch.size() >= BATCH_SIZE) {
                    printingsAdded += addPrintings(batch, takenIds, printedNames, exact, loose, byPrinting,
                            byLooseName, pending, now);
                    batch.clear();
                }
            }
            printingsAdded += addPrintings(batch, takenIds, printedNames, exact, loose, byPrinting, byLooseName,
                    pending, now);
        }
        insert(pending);

        List<SqlParameterSource> rows = new ArrayList<>();
        List<String> added = new ArrayList<>();
        int scriptOnly = 0;
        for (ScriptedCard card : absent.values()) {
            JsonNode printing = exact.containsKey(card.name()) ? exact.get(card.name()) : loose.get(card.name());
            if (printing != null && !takenIds.add(printing.path("id").asText())) {
                printing = null; // Another absent card already took this printing.
            }
            SqlParameterSource row = printing != null ? scriptedRow(card, printing, now) : scriptOnlyRow(card, now);
            String id = (String) row.getValue("scryfall_id");
            if (printing == null && !takenIds.add(id)) {
                continue;
            }
            rows.add(row);
            added.add(card.name());
            if (printing == null) {
                scriptOnly++;
            }
        }
        for (int from = 0; from < rows.size(); from += BATCH_SIZE) {
            insert(rows.subList(from, Math.min(rows.size(), from + BATCH_SIZE)));
        }
        if (!added.isEmpty() || printingsAdded > 0) {
            index.rebuild();
        }
        log.info("Catalog update from Forge's scripts: {} scripted cards the catalog lacked, {} by a Scryfall printing, "
                        + "{} from the script alone; {} more printings of cards it had; {} printed names read",
                absent.size(), rows.size() - scriptOnly, scriptOnly, printingsAdded, printedNames.size());
        return new ScriptedPass(List.copyOf(added), printingsAdded, printedNames);
    }

    /**
     * Reads a batch of Scryfall printings: collects the names they carry and keeps each printing of a card the
     * catalog already has. Whether a printing's card is in the catalog is one IN query a batch, so the whole name
     * table is never loaded. Returns how many printings it queued.
     */
    private int addPrintings(List<JsonNode> batch, Set<String> takenIds, Map<String, CardAlias> printedNames,
            Map<String, JsonNode> exact, Map<String, JsonNode> loose, Map<String, ScriptedCard> byPrinting,
            Map<String, ScriptedCard> byLooseName, List<SqlParameterSource> pending, LocalDateTime now) {
        if (batch.isEmpty()) {
            return 0;
        }
        Set<String> have = resolvableNamesTheCatalogHas(batch.stream()
                .flatMap(printing -> java.util.stream.Stream.of(
                        printing.path("name").asText("").toLowerCase(Locale.ROOT),
                        frontFace(printing.path("name").asText("")).toLowerCase(Locale.ROOT)))
                .toList());
        int added = 0;
        for (JsonNode printing : batch) {
            collectPrintedNames(printing, printedNames);
            // An art card or token can carry a scripted card's name; its picture is not that card.
            if (!playable(printing) || takenIds.contains(printing.path("id").asText())) {
                continue;
            }
            ScriptedCard listed = byPrinting.get(printingKey(printing.path("set").asText(""),
                    printing.path("collector_number").asText("")));
            boolean claimed = listed != null;
            if (listed != null) {
                exact.putIfAbsent(listed.name(), printing);
            }
            for (String name : namesOf(printing)) {
                ScriptedCard spelled = byLooseName.get(looseName(name));
                if (spelled != null) {
                    loose.putIfAbsent(spelled.name(), printing);
                    claimed = true;
                }
            }
            String name = printing.path("name").asText("").toLowerCase(Locale.ROOT);
            if (!claimed && (have.contains(name) || have.contains(frontFace(name)))) {
                takenIds.add(printing.path("id").asText());
                pending.add(row(printing, now));
                added++;
                if (pending.size() >= BATCH_SIZE) {
                    insert(pending);
                    pending.clear();
                }
            }
        }
        return added;
    }

    private void insert(List<SqlParameterSource> rows) {
        if (!rows.isEmpty()) {
            transactions.executeWithoutResult(status ->
                    named.batchUpdate(SqliteCatalogImporter.INSERT, rows.toArray(SqlParameterSource[]::new)));
        }
    }

    /** The rarity and artist of a printing in no known set, without Forge's placeholder set and number. */
    private static ScriptedPrinting withoutSet(ScriptedPrinting printing) {
        return new ScriptedPrinting("", "", "", "", printing.rarity(), printing.artist());
    }

    /** A printing in a set Forge knows; Forge files a card no set lists under "???". */
    private static boolean realSet(ScriptedPrinting printing) {
        return !printing.scryfallSetCode().isBlank() && !printing.collectorNumber().isBlank()
                && !"???".equals(printing.setCode()) && !"???".equals(printing.scryfallSetCode());
    }

    /** False for game pieces that are not cards of a deck, such as Vanguard avatars, planes and schemes. */
    static boolean deckCard(String typeLine) {
        String types = typeLine.toLowerCase(Locale.ROOT).split("—", 2)[0];
        for (String word : types.trim().split("\\s+")) {
            if (NOT_DECK_TYPES.contains(word)) {
                return false;
            }
        }
        return true;
    }

    /** An English printing's printed name, of the card or of a face, when it is not the card's own name. */
    static void collectPrintedNames(JsonNode printing, Map<String, CardAlias> printedNames) {
        if (!"en".equals(printing.path("lang").asText("en"))) {
            return;
        }
        String name = printing.path("name").asText("");
        String id = printing.path("id").asText(null);
        addAlias(printedNames, printing.path("printed_name").asText(""), name, id);
        for (JsonNode face : printing.path("card_faces")) {
            addAlias(printedNames, face.path("printed_name").asText(""), face.path("name").asText(name), id);
        }
    }

    private static List<String> namesOf(JsonNode printing) {
        List<String> names = new ArrayList<>();
        for (String field : List.of("name", "printed_name", "flavor_name")) {
            String value = printing.path(field).asText("");
            if (!value.isBlank()) {
                names.add(value);
                names.add(frontFace(value));
            }
        }
        for (JsonNode face : printing.path("card_faces")) {
            for (String field : List.of("name", "printed_name", "flavor_name")) {
                String value = face.path(field).asText("");
                if (!value.isBlank()) {
                    names.add(value);
                }
            }
        }
        return names;
    }

    private static String printingKey(String set, String collectorNumber) {
        return set.toLowerCase(Locale.ROOT) + "|" + collectorNumber.toLowerCase(Locale.ROOT);
    }

    /** A name without case, accents, spaces or punctuation: "Ratonhnhaké꞉ton" and "Ratonhnhaké:ton" agree. */
    static String looseName(String name) {
        String plain = Normalizer.normalize(name, Normalizer.Form.NFKD).replaceAll("\\p{M}", "");
        return plain.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    /** A catalog row for a scripted card: the rules from Forge's script, the printing and pictures from Scryfall. */
    private static SqlParameterSource scriptedRow(ScriptedCard card, JsonNode printing, LocalDateTime now) {
        MapSqlParameterSource row = withRules((MapSqlParameterSource) row(printing, now), card);
        // A two-faced card keeps Scryfall's "Front // Back" name, as the rest of the catalog does.
        String printed = printing.path("name").asText("");
        if (frontFace(printed).equalsIgnoreCase(card.name())) {
            row.addValue("name", printed);
        }
        return row;
    }

    /**
     * A catalog row from Forge's script alone, under an id made from the card's name (UUID v3, where real Scryfall
     * printings are UUID v4), so it is the same each day. No picture exists on Scryfall for these ids; the phone's
     * image downloader recognizes the v3 ids and leaves them out.
     */
    private SqlParameterSource scriptOnlyRow(ScriptedCard card, LocalDateTime now) {
        ScriptedPrinting printing = card.printings().stream()
                .filter(ScryfallCatalogUpdater::realSet)
                .findFirst()
                .orElseGet(() -> card.printings().isEmpty()
                        ? new ScriptedPrinting("", "", "", "", "", "")
                        : withoutSet(card.printings().get(0)));
        String art = "";
        if (card.name().startsWith("A-")) {
            art = cards.findPlayablePrinting(card.name().substring(2))
                    .map(CardRecord::imageArtCrop)
                    .orElse("");
        }
        MapSqlParameterSource row = new MapSqlParameterSource()
                .addValue("scryfall_id", UUID.nameUUIDFromBytes(("forge:" + card.name()).getBytes(StandardCharsets.UTF_8))
                        .toString())
                .addValue("flavor_text", null)
                .addValue("rarity", rarity(printing.rarity()))
                .addValue("set_code", (printing.scryfallSetCode().isBlank() ? printing.setCode() : printing.scryfallSetCode())
                        .toUpperCase(Locale.ROOT))
                .addValue("set_name", printing.setName())
                .addValue("collector_number", printing.collectorNumber())
                .addValue("artist", printing.artist())
                .addValue("keywords", "")
                .addValue("image_art_crop", Objects.toString(art, ""))
                .addValue("image_normal", "")
                .addValue("created_at", now)
                .addValue("updated_at", now);
        return withRules(row, card);
    }

    private static MapSqlParameterSource withRules(MapSqlParameterSource row, ScriptedCard card) {
        return row.addValue("name", card.name())
                .addValue("mana_cost", Objects.toString(card.manaCost(), ""))
                .addValue("cmc", card.cmc())
                .addValue("type_line", card.typeLine())
                .addValue("oracle_text", card.oracleText())
                .addValue("colors", Objects.toString(card.colors(), ""))
                .addValue("color_identity", Objects.toString(card.colorIdentity(), ""))
                .addValue("power", card.power())
                .addValue("toughness", card.toughness())
                .addValue("loyalty", card.loyalty());
    }

    /** Forge's rarity letter in Scryfall's words. */
    private static String rarity(String letter) {
        return switch (letter.toUpperCase(Locale.ROOT)) {
            case "U" -> "uncommon";
            case "R" -> "rare";
            case "M" -> "mythic";
            case "S" -> "special";
            default -> "common";
        };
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

    /**
     * A reversible printing (a Secret Lair or Commander card with art on both sides) is one card printed twice, and
     * Scryfall names it "Name // Name". It becomes its front face, so it is a printing of the card Forge knows by that
     * name instead of a card of its own. Every other card is returned as it is.
     */
    static JsonNode oneCard(JsonNode card) {
        JsonNode front = card.path("card_faces").path(0);
        if (!"reversible_card".equals(card.path("layout").asText()) || !front.isObject()) {
            return card;
        }
        ObjectNode one = card.deepCopy();
        front.properties().forEach(field -> {
            if (!one.has(field.getKey()) || "name".equals(field.getKey())) {
                one.set(field.getKey(), field.getValue());
            }
        });
        one.remove("card_faces");
        one.put("layout", "normal");
        return one;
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
            for (int retry = 0; response.statusCode() == 429 && retry < TOO_MANY_RETRIES; retry++) {
                response.body().close();
                Thread.sleep(TOO_MANY_PAUSE_MILLIS);
                response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
            }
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
