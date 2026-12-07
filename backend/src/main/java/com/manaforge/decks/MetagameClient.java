package com.manaforge.decks;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/**
 * Reads the constructed metagame from MTGTop8: the archetypes of a format with their share, the recent top-8 decks
 * of an archetype, and a deck's list. MTGTop8's robots.txt allows these pages and asks for five seconds between
 * requests, so requests are spaced and every page is cached for a day.
 */
@Component
class MetagameClient {

    private static final String BASE = "https://www.mtgtop8.com/";
    private static final Duration TTL = Duration.ofHours(24);
    private static final long SPACING_MS = 5_000;

    static final Map<String, String> FORMAT_CODES = Map.of(
            "standard", "ST",
            "pioneer", "PI",
            "modern", "MO",
            "pauper", "PAU",
            "legacy", "LE",
            "vintage", "VI");

    record Archetype(long id, long meta, String name, String category, int share) {}

    record DeckLine(int quantity, String name) {}

    record DeckList(long id, List<DeckLine> mainboard, List<DeckLine> sideboard) {}

    private record Cached(Optional<String> body, Instant at) {}

    private final Map<String, Cached> cache = new ConcurrentHashMap<>();
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(8))
            .build();
    private long lastRequest = 0;
    /** Requests a person is waiting on right now. Background reads give way to them. */
    private final AtomicInteger interactive = new AtomicInteger();

    private static final Pattern CATEGORY = Pattern.compile("class=meta_arch[^>]*>\\s*(AGGRO|CONTROL|COMBO)");
    private static final Pattern ARCHETYPE =
            Pattern.compile("archetype\\?a=(\\d+)&meta=(\\d+)&f=([A-Za-z]+)>([^<]+)</a>");
    private static final Pattern SHARE = Pattern.compile("class=S14>(\\d+) %");
    private static final Pattern DECK = Pattern.compile("event\\?e=\\d+&d=(\\d+)&f=");

    List<Archetype> archetypes(String format) {
        String code = FORMAT_CODES.get(format);
        if (code == null) return List.of();
        Optional<String> page = get("format?f=" + code);
        if (page.isEmpty()) return List.of();
        String html = page.get();
        List<int[]> categoryAt = new ArrayList<>();
        List<String> categoryName = new ArrayList<>();
        Matcher cm = CATEGORY.matcher(html);
        while (cm.find()) {
            categoryAt.add(new int[] {cm.start()});
            categoryName.add(cm.group(1).charAt(0) + cm.group(1).substring(1).toLowerCase(Locale.ROOT));
        }
        List<Archetype> out = new ArrayList<>();
        Set<Long> seen = new LinkedHashSet<>();
        Matcher am = ARCHETYPE.matcher(html);
        while (am.find()) {
            if (!am.group(3).equalsIgnoreCase(code)) continue;
            long id = Long.parseLong(am.group(1));
            if (!seen.add(id)) continue;
            String category = "Other";
            for (int i = 0; i < categoryAt.size(); i++) {
                if (categoryAt.get(i)[0] < am.start()) category = categoryName.get(i);
            }
            Matcher sm = SHARE.matcher(html);
            int share = 0;
            if (sm.find(am.end()) && sm.start() - am.end() < 400) share = Integer.parseInt(sm.group(1));
            out.add(new Archetype(id, Long.parseLong(am.group(2)), unescape(am.group(4).trim()), category, share));
        }
        return out;
    }

    /** The newest top decks of an archetype, at most max. */
    List<DeckList> decks(String format, long archetype, long meta, int max) {
        return decks(format, archetype, meta, max, false);
    }

    /** As decks, but a background read waits while a person is waiting on a page, so it never delays a build. */
    List<DeckList> decks(String format, long archetype, long meta, int max, boolean background) {
        String code = FORMAT_CODES.get(format);
        if (code == null) return List.of();
        Optional<String> page = get("archetype?a=" + archetype + "&meta=" + meta + "&f=" + code, background);
        if (page.isEmpty()) return List.of();
        Set<Long> ids = new LinkedHashSet<>();
        Matcher m = DECK.matcher(page.get());
        while (m.find() && ids.size() < max) ids.add(Long.parseLong(m.group(1)));
        List<DeckList> out = new ArrayList<>();
        for (long id : ids) {
            get("mtgo?d=" + id, background).map(text -> parse(id, text)).filter(d -> !d.mainboard().isEmpty()).ifPresent(out::add);
        }
        return out;
    }

    static DeckList parse(long id, String text) {
        List<DeckLine> main = new ArrayList<>();
        List<DeckLine> side = new ArrayList<>();
        List<DeckLine> target = main;
        for (String raw : text.split("\\R")) {
            String line = raw.trim();
            if (line.isEmpty()) continue;
            if (line.equalsIgnoreCase("sideboard")) {
                target = side;
                continue;
            }
            int space = line.indexOf(' ');
            if (space <= 0) continue;
            try {
                int qty = Integer.parseInt(line.substring(0, space));
                target.add(new DeckLine(qty, unescape(line.substring(space + 1).trim())));
            } catch (NumberFormatException ignored) {
                // Not a card line.
            }
        }
        return new DeckList(id, main, side);
    }

    private static String unescape(String s) {
        return s.replace("&amp;", "&").replace("&#039;", "'").replace("&quot;", "\"");
    }

    private Optional<String> get(String path) {
        return get(path, false);
    }

    private Optional<String> get(String path, boolean background) {
        Cached hit = cache.get(path);
        if (hit != null && hit.at().plus(TTL).isAfter(Instant.now())) return hit.body();
        Optional<String> body = fetch(path, background);
        if (cache.size() > 2_000) cache.clear();
        // A failure is cached briefly only, so a network blip does not stick for a day.
        cache.put(path, new Cached(body, body.isPresent() ? Instant.now() : Instant.now().minus(TTL).plusSeconds(60)));
        return body;
    }

    private Optional<String> fetch(String path, boolean background) {
        if (!background) interactive.incrementAndGet();
        try {
            while (background && interactive.get() > 0) {
                Thread.sleep(500);
            }
            synchronized (this) {
                long wait = lastRequest + SPACING_MS - System.currentTimeMillis();
                if (wait > 0) Thread.sleep(wait);
                lastRequest = System.currentTimeMillis();
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } finally {
            if (!background) interactive.decrementAndGet();
        }
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE + path))
                .timeout(Duration.ofSeconds(15))
                .header("User-Agent", "ManaForge/1.0")
                .GET()
                .build();
        try {
            HttpResponse<byte[]> response = http.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() / 100 != 2) return Optional.empty();
            return Optional.of(new String(response.body(), StandardCharsets.ISO_8859_1));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (Exception ex) {
            return Optional.empty();
        }
    }
}
