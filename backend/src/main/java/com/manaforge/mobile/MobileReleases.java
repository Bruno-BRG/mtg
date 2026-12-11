package com.manaforge.mobile;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * The newest ManaForge Mobile app, as its release page publishes it. Each release of the mobile repository carries
 * the APK and a manifest.json with its version code, version name, SHA-256 and the oldest version code that may still
 * play; the release notes are its body. The phone checks this, downloads the APK from the release and checks its hash.
 * The answer is kept for a few minutes, so phones do not each reach the release host.
 */
@Component
class MobileReleases {

    /** The app as the phone's updater reads it (manifest.app in docs/API.md). */
    record App(int versionCode, String versionName, String apkUrl, String sha256, int minVersionCode, String notes) {}

    private static final Duration KEEP = Duration.ofMinutes(10);
    private static final Duration KEEP_FAILURE = Duration.ofMinutes(1);

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();
    private final String latestReleaseUrl;
    private final ObjectMapper json;
    private Optional<App> latest = Optional.empty();
    private Instant checkedAt = null;
    private Duration keep = KEEP;

    MobileReleases(@Value("${manaforge.mobile.latest-release-url}") String latestReleaseUrl, ObjectMapper json) {
        this.latestReleaseUrl = latestReleaseUrl;
        this.json = json;
    }

    /** The newest app, or empty when no release with an APK and its manifest is published (or none can be read). */
    synchronized Optional<App> latest() {
        Instant now = Instant.now();
        if (checkedAt != null && checkedAt.plus(keep).isAfter(now)) {
            return latest;
        }
        try {
            latest = read();
            keep = KEEP;
        } catch (IOException | RuntimeException e) {
            latest = Optional.empty();
            keep = KEEP_FAILURE;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            latest = Optional.empty();
            keep = KEEP_FAILURE;
        }
        checkedAt = now;
        return latest;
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
        JsonNode manifest = json.readTree(get(manifestUrl));
        String sha256 = manifest.path("sha256").asText("");
        if (!manifest.path("version_code").canConvertToInt() || !sha256.matches("[0-9a-fA-F]{64}")) {
            return Optional.empty();
        }
        return Optional.of(new App(
                manifest.path("version_code").asInt(),
                manifest.path("version_name").asText(release.path("tag_name").asText("")),
                apkUrl,
                sha256.toLowerCase(Locale.ROOT),
                manifest.path("min_version_code").asInt(0),
                release.path("body").asText("")));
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
