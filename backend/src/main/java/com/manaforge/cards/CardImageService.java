package com.manaforge.cards;

import com.manaforge.config.ManaForgeProperties;
import com.manaforge.web.ApiException;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Serves printing images from a disk cache, fetching from Scryfall on the first request. */
@Service
public class CardImageService {

    private static final Pattern SCRYFALL_ID = Pattern.compile("[A-Za-z0-9-]{1,64}");
    private static final String USER_AGENT = "ManaForge/1.0";
    /** A Scryfall 404 is remembered for this long, so a card with no image is not asked for on every request. */
    private static final Duration UNAVAILABLE = Duration.ofMinutes(10);

    private final CardRepository cards;
    private final CardTranslations translations;
    private final Path cacheDir;
    /** Downloads in flight, so concurrent requests for one printing share a single fetch. */
    private final ConcurrentHashMap<String, CompletableFuture<byte[]>> inFlight = new ConcurrentHashMap<>();
    /** Printings Scryfall has no image for, and when that answer may be asked again. */
    private final ConcurrentHashMap<String, Instant> unavailableUntil = new ConcurrentHashMap<>();
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public CardImageService(CardRepository cards, CardTranslations translations, ManaForgeProperties properties) {
        this.cards = cards;
        this.translations = translations;
        this.cacheDir = Path.of(properties.images().cacheDir());
    }

    public byte[] image(String scryfallId, String size) {
        String kind = kind(size);
        if (!SCRYFALL_ID.matcher(scryfallId).matches()) {
            throw ApiException.notFound("No card with that id.");
        }
        Path cached = cacheDir.resolve(scryfallId + "_" + kind + ".jpg");
        byte[] onDisk = readCache(cached);
        if (onDisk != null) {
            return onDisk;
        }

        String key = scryfallId + "_" + kind;
        Instant blockedUntil = unavailableUntil.get(key);
        if (blockedUntil != null) {
            if (blockedUntil.isAfter(Instant.now())) {
                throw ApiException.notFound("The image is not available.");
            }
            unavailableUntil.remove(key, blockedUntil);
        }

        // One download per printing and size: a second request while it runs waits for the first instead of asking
        // Scryfall again.
        CompletableFuture<byte[]> mine = new CompletableFuture<>();
        CompletableFuture<byte[]> running = inFlight.putIfAbsent(key, mine);
        if (running != null) {
            return await(running);
        }
        try {
            onDisk = readCache(cached);
            if (onDisk != null) {
                mine.complete(onDisk);
                return onDisk;
            }
            byte[] bytes = download(scryfallId, kind);
            store(cached, bytes);
            mine.complete(bytes);
            return bytes;
        } catch (SourceNotFound ex) {
            unavailableUntil.put(key, Instant.now().plus(UNAVAILABLE));
            ApiException notFound = ApiException.notFound("The image is not available.");
            mine.completeExceptionally(notFound);
            throw notFound;
        } catch (RuntimeException ex) {
            mine.completeExceptionally(ex);
            throw ex;
        } finally {
            inFlight.remove(key, mine);
        }
    }

    /** A stable ETag for a printing's image: the printing id and the size. */
    public String etag(String scryfallId, String size) {
        if (!SCRYFALL_ID.matcher(scryfallId).matches()) {
            throw ApiException.notFound("No card with that id.");
        }
        return "\"" + scryfallId + "-" + kind(size) + "\"";
    }

    /** The cache keeps every image it fetched: nothing evicts them, so no printing is downloaded twice. */
    private byte[] readCache(Path cached) {
        try {
            if (!Files.isRegularFile(cached)) {
                return null;
            }
            return Files.readAllBytes(cached);
        } catch (IOException ex) {
            throw ApiException.of(HttpStatus.INTERNAL_SERVER_ERROR, "The image cache could not be read.");
        }
    }

    private byte[] download(String scryfallId, String kind) {
        // A card of the catalog, a printed token card, or a printing in another language; any other id is refused, so this is no open proxy.
        String stored = cards.findByScryfallId(scryfallId)
                .map(card -> Objects.toString("normal".equals(kind) ? card.imageNormal() : card.imageArtCrop(), ""))
                .or(() -> cards.findTokenByScryfallId(scryfallId)
                        .map(token -> Objects.toString("normal".equals(kind) ? token.imageNormal() : token.imageArtCrop(), "")))
                .or(() -> translations.isTranslated(scryfallId) ? Optional.of("") : Optional.empty())
                .orElseThrow(() -> ApiException.notFound("No card with that id."));
        // A printing with no stored URL still has Scryfall's file, and its id names that file.
        String url = stored.isBlank() ? cdnUrl(scryfallId, kind) : stored;
        return fetch(url);
    }

    /** Only the image's own URL is sent, with the app's user agent. No cookies, no user data. */
    private byte[] fetch(String url) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(20))
                .header("User-Agent", USER_AGENT)
                .header("Accept", "image/*")
                .GET()
                .build();
        try {
            HttpResponse<byte[]> response = http.send(request, HttpResponse.BodyHandlers.ofByteArray());
            int status = response.statusCode();
            if (status == 404) {
                throw new SourceNotFound();
            }
            if (status / 100 != 2) {
                throw ApiException.of(HttpStatus.BAD_GATEWAY, "The image source answered " + status + ".");
            }
            return response.body();
        } catch (IOException ex) {
            throw ApiException.of(HttpStatus.BAD_GATEWAY, "The image source could not be reached.");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw ApiException.of(HttpStatus.BAD_GATEWAY, "The image request was interrupted.");
        }
    }

    private void store(Path target, byte[] bytes) {
        try {
            Files.createDirectories(cacheDir);
            Path temp = Files.createTempFile(cacheDir, "image-", ".part");
            Files.write(temp, bytes);
            try {
                Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException ex) {
                Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw ApiException.of(HttpStatus.INTERNAL_SERVER_ERROR, "The image could not be cached.");
        }
    }

    private static byte[] await(CompletableFuture<byte[]> running) {
        try {
            return running.join();
        } catch (CompletionException ex) {
            if (ex.getCause() instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new IllegalStateException(ex.getCause());
        }
    }

    /** Scryfall has no image at the requested URL, which is worth remembering for a while. */
    private static final class SourceNotFound extends RuntimeException {}

    /** Scryfall's file for a printing: the first two characters of its id are two folders. */
    static String cdnUrl(String scryfallId, String kind) {
        String id = scryfallId.toLowerCase(Locale.ROOT);
        if (id.length() < 2) {
            throw ApiException.notFound("No card with that id.");
        }
        return "https://cards.scryfall.io/" + kind + "/front/" + id.charAt(0) + "/" + id.charAt(1) + "/" + id + ".jpg";
    }

    private static String kind(String size) {
        return switch (Optional.ofNullable(size).orElse("")) {
            case "normal" -> "normal";
            case "art_crop" -> "art_crop";
            default -> throw ApiException.invalid("size", "size must be normal or art_crop.");
        };
    }
}
