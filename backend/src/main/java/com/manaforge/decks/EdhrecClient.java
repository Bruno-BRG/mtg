package com.manaforge.decks;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Reads EDHREC's public JSON pages (json.edhrec.com) for commander card lists, themes, combos and trending
 * commanders. Pages are cached in memory for six hours. Only the page path is sent, with the app's user agent.
 */
@Component
class EdhrecClient {

    private static final String BASE = "https://json.edhrec.com/pages/";
    private static final Duration TTL = Duration.ofHours(6);
    private static final int MAX_CACHED = 500;

    private record Cached(Optional<JsonNode> page, Instant at) {}

    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<String, Cached> cache = new ConcurrentHashMap<>();
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    /** EDHREC's slug for a card name: front face, no accents or punctuation, words joined by hyphens. */
    static String slug(String name) {
        String front = name.split(" // ")[0];
        String plain = Normalizer.normalize(front, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return plain.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s-]", "")
                .trim()
                .replaceAll("[\\s-]+", "-");
    }

    /** A commander page, optionally narrowed by bracket, theme and budget path segments (each may be null). */
    Optional<JsonNode> commander(String slug, String bracket, String theme, String budget) {
        StringBuilder path = new StringBuilder("commanders/").append(slug);
        if (bracket != null) path.append('/').append(bracket);
        if (theme != null) path.append('/').append(theme);
        if (budget != null) path.append('/').append(budget);
        return page(path.toString());
    }

    Optional<JsonNode> combos(String slug) {
        return page("combos/" + slug);
    }

    /** window: week, month or year. */
    Optional<JsonNode> trending(String window) {
        return page("commanders/" + window);
    }

    private Optional<JsonNode> page(String path) {
        if (!path.matches("[a-z0-9/-]+")) return Optional.empty();
        Cached hit = cache.get(path);
        if (hit != null && hit.at().plus(TTL).isAfter(Instant.now())) {
            return hit.page();
        }
        Optional<JsonNode> page = fetch(path);
        if (cache.size() > MAX_CACHED) cache.clear();
        cache.put(path, new Cached(page, Instant.now()));
        return page;
    }

    private Optional<JsonNode> fetch(String path) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE + path + ".json"))
                .timeout(Duration.ofSeconds(12))
                .header("User-Agent", "ManaForge/1.0")
                .header("Accept", "application/json")
                .GET()
                .build();
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) return Optional.empty();
            JsonNode node = mapper.readTree(response.body());
            // A missing page answers 200 with a redirect stub and no card lists.
            if (node.path("container").path("json_dict").path("cardlists").isMissingNode()) return Optional.empty();
            return Optional.of(node);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (Exception ex) {
            return Optional.empty();
        }
    }
}
