package com.manaforge.prices;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Asks Scryfall's collection endpoint for prices, 75 names a request, a tenth of a second apart as Scryfall asks. The
 * price of a name is the one Scryfall gives its default printing: usd, else usd_foil, else usd_etched.
 */
@Component
public class ScryfallPriceSource implements PriceSource {

    static final int BATCH = 75;
    private static final URI COLLECTION = URI.create("https://api.scryfall.com/cards/collection");
    private static final long PAUSE_MILLIS = 110;

    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @Override
    public Map<String, Double> fetch(List<String> names) {
        Map<String, Double> prices = new HashMap<>();
        for (int from = 0; from < names.size(); from += BATCH) {
            if (from > 0) {
                pause();
            }
            prices.putAll(batch(names.subList(from, Math.min(names.size(), from + BATCH))));
        }
        return prices;
    }

    private Map<String, Double> batch(List<String> names) {
        ObjectNode body = json.createObjectNode();
        ArrayNode identifiers = body.putArray("identifiers");
        for (String name : names) {
            identifiers.addObject().put("name", name);
        }
        try {
            HttpRequest request = HttpRequest.newBuilder(COLLECTION)
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .header("User-Agent", "ManaForge/0.1")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new IllegalStateException("Scryfall answered " + response.statusCode());
            }
            return read(json.readTree(response.body()), names);
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while asking Scryfall for prices", ex);
        }
    }

    /** Maps each card Scryfall found back to the name it was asked for: the full name, or a double-faced card's front face. */
    static Map<String, Double> read(JsonNode root, List<String> asked) {
        Map<String, String> askedByLower = new HashMap<>();
        for (String name : asked) {
            askedByLower.put(name.toLowerCase(Locale.ROOT), name.toLowerCase(Locale.ROOT));
        }
        Map<String, Double> prices = new HashMap<>();
        for (JsonNode card : root.path("data")) {
            Double usd = price(card.path("prices"));
            String full = card.path("name").asText("").toLowerCase(Locale.ROOT);
            String front = full.contains(" // ") ? full.substring(0, full.indexOf(" // ")) : full;
            for (String key : List.of(full, front)) {
                if (askedByLower.containsKey(key)) {
                    prices.put(askedByLower.get(key), usd);
                }
            }
        }
        return prices;
    }

    private static Double price(JsonNode prices) {
        for (String field : List.of("usd", "usd_foil", "usd_etched")) {
            JsonNode value = prices.path(field);
            if (value.isTextual() && !value.asText().isBlank()) {
                try {
                    return Double.parseDouble(value.asText());
                } catch (NumberFormatException ignored) {
                    // Try the next field.
                }
            }
        }
        return null;
    }

    private static void pause() {
        try {
            Thread.sleep(PAUSE_MILLIS);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }
}
