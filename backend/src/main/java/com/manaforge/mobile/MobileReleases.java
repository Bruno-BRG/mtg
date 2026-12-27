package com.manaforge.mobile;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * The newest ManaForge Mobile app, as its release page publishes it. Each release of the mobile repository carries
 * the APK and a manifest.json with its version code, version name, SHA-256 and the oldest version code that may still
 * play; the release notes are its body. The phone checks this, downloads the APK from the release and checks its hash.
 * The release host is read in the background, so a phone's request never waits for it.
 *
 * The server can also carry an app itself (mobile-release/ in this repository): manaforge.apk, its manifest.json and
 * notes.md. Phones get that one from GET /api/mobile/apk unless the release page has a newer one.
 */
@Component
class MobileReleases {

    /** The app as the phone's updater reads it (manifest.app in docs/API.md). */
    record App(int versionCode, String versionName, String apkUrl, String sha256, int minVersionCode, String notes) {}

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();
    private static final Logger LOG = LoggerFactory.getLogger(MobileReleases.class);
    static final String APK_PATH = "/api/mobile/apk";

    private final String latestReleaseUrl;
    private final Path bundledApk;
    private final Optional<App> bundled;
    private final ObjectMapper json;
    private volatile Optional<App> released = Optional.empty();

    MobileReleases(@Value("${manaforge.mobile.latest-release-url}") String latestReleaseUrl,
            @Value("${manaforge.mobile.bundled-dir}") String bundledDir, ObjectMapper json) {
        this.latestReleaseUrl = latestReleaseUrl;
        this.json = json;
        this.bundledApk = Path.of(bundledDir, "manaforge.apk");
        this.bundled = bundledDir.isBlank() ? Optional.empty() : readBundled(Path.of(bundledDir));
    }

    /** The newest app, or empty when neither the server nor the release page has one (or none can be read). */
    Optional<App> latest() {
        return Stream.concat(bundled.stream(), released.stream())
                .reduce((ours, theirs) -> theirs.versionCode() > ours.versionCode() ? theirs : ours);
    }

    /** The APK the server carries, when that is the newest one. */
    Optional<Path> bundledApk() {
        return latest().filter(app -> app.apkUrl().equals(APK_PATH)).map(app -> bundledApk);
    }

    /** An APK that is not the one its manifest describes is left out: no phone would install it. */
    private Optional<App> readBundled(Path dir) {
        if (!Files.isRegularFile(bundledApk)) {
            return Optional.empty();
        }
        try {
            Path notes = dir.resolve("notes.md");
            Optional<App> app = app(json.readTree(dir.resolve("manifest.json").toFile()), "", APK_PATH,
                    Files.exists(notes) ? Files.readString(notes).strip() : "");
            if (app.isPresent() && app.get().sha256().equals(sha256(bundledApk))) {
                return app;
            }
            LOG.error("{} does not match its manifest.json, so phones are not offered it", bundledApk);
        } catch (IOException e) {
            LOG.error("The app in {} cannot be read", dir, e);
        }
        return Optional.empty();
    }

    private static String sha256(Path file) throws IOException {
        try (InputStream in = Files.newInputStream(file)) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            in.transferTo(new DigestOutputStream(OutputStream.nullOutputStream(), digest));
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Reads the release host once at startup, off the request threads, then again every ten minutes. */
    @EventListener(ApplicationReadyEvent.class)
    void refreshAtStartup() {
        Thread.ofVirtual().start(this::refresh);
    }

    @Scheduled(initialDelayString = "PT10M", fixedDelayString = "PT10M")
    void refreshPeriodically() {
        refresh();
    }

    /** Reads the release page. A failed read keeps the last answer; a published release outlives one bad request. */
    synchronized void refresh() {
        try {
            released = read();
        } catch (IOException | RuntimeException e) {
            // Keep the previous snapshot.
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private Optional<App> read() throws IOException, InterruptedException {
        if (latestReleaseUrl == null || latestReleaseUrl.isBlank()) {
            return Optional.empty();
        }
        JsonNode release = json.readTree(get(latestReleaseUrl));
        String apkUrl = null;
        String manifestUrl = null;
        for (JsonNode asset : release.path("assets")) {
            String name = asset.path("name").asText("").toLowerCase(Locale.ROOT);
            String url = asset.path("browser_download_url").asText(null);
            if (name.endsWith(".apk") && apkUrl == null) {
                apkUrl = url;
            } else if (name.equals("manifest.json")) {
                manifestUrl = url;
            }
        }
        if (apkUrl == null || manifestUrl == null) {
            return Optional.empty();
        }
        return app(json.readTree(get(manifestUrl)), release.path("tag_name").asText(""), apkUrl,
                release.path("body").asText(""));
    }

    private static Optional<App> app(JsonNode manifest, String fallbackName, String apkUrl, String notes) {
        String sha256 = manifest.path("sha256").asText("");
        if (!manifest.path("version_code").canConvertToInt() || !sha256.matches("[0-9a-fA-F]{64}")) {
            return Optional.empty();
        }
        return Optional.of(new App(
                manifest.path("version_code").asInt(),
                manifest.path("version_name").asText(fallbackName),
                apkUrl,
                sha256.toLowerCase(Locale.ROOT),
                manifest.path("min_version_code").asInt(0),
                notes));
    }

    private String get(String url) throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(10))
                .header("Accept", "application/vnd.github+json, application/json")
                .header("User-Agent", "ManaForge")
                .GET()
                .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IOException("The release host answered " + response.statusCode() + " for " + url);
        }
        return response.body();
    }
}
