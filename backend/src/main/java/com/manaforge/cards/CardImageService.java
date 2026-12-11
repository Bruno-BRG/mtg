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
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Serves printing images from a disk cache, fetching from Scryfall on the first request. */
@Service
public class CardImageService {

    private static final Pattern SCRYFALL_ID = Pattern.compile("[A-Za-z0-9-]{1,64}");
    private static final String USER_AGENT = "ManaForge/1.0";

    private final CardRepository cards;
    private final Path cacheDir;
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public CardImageService(CardRepository cards, ManaForgeProperties properties) {
        this.cards = cards;
        this.cacheDir = Path.of(properties.images().cacheDir());
    }

    public byte[] image(String scryfallId, String size) {
        String kind = kind(size);
        if (!SCRYFALL_ID.matcher(scryfallId).matches()) {
            throw ApiException.notFound("No card with that id.");
        }
        Path cached = cacheDir.resolve(scryfallId + "_" + kind + ".jpg");
        try {
            if (Files.isRegularFile(cached)) {
                return Files.readAllBytes(cached);
            }
        } catch (IOException ex) {
            throw ApiException.of(HttpStatus.INTERNAL_SERVER_ERROR, "The image cache could not be read.");
        }

        // A card of the catalog, or a printed token card; any other id is refused, so this is no open proxy.
        String stored = cards.findByScryfallId(scryfallId)
                .map(card -> Objects.toString("normal".equals(kind) ? card.imageNormal() : card.imageArtCrop(), ""))
                .or(() -> cards.findTokenByScryfallId(scryfallId)
                        .map(token -> Objects.toString("normal".equals(kind) ? token.imageNormal() : token.imageArtCrop(), "")))
                .orElseThrow(() -> ApiException.notFound("No card with that id."));
        // A printing with no stored URL still has Scryfall's file, and its id names that file.
        String url = stored.isBlank() ? cdnUrl(scryfallId, kind) : stored;
        byte[] bytes = fetch(url);
        store(cached, bytes);
        return bytes;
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
                throw ApiException.notFound("The image is not available.");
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
