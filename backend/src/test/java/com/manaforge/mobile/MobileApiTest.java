package com.manaforge.mobile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.support.ApiTest;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** The phone's update endpoints, through HTTP and without signing in, against a stand-in for the release host. */
class MobileApiTest extends ApiTest {

    private static final String SHA = "ab".repeat(32);
    private static final HttpServer RELEASES = releaseHost();

    @Autowired
    private MobileReleases releases;

    @DynamicPropertySource
    static void releaseUrl(DynamicPropertyRegistry registry) {
        registry.add("manaforge.mobile.latest-release-url", () -> base() + "/releases/latest");
        registry.add("manaforge.mobile.bundled-dir", () -> "");
    }

    @AfterAll
    static void stopReleaseHost() {
        RELEASES.stop(0);
    }

    /** The release page is read in the background; read it here too, so the assertions do not race the startup read. */
    @BeforeEach
    void refreshReleases() {
        releases.refresh();
    }

    @Test
    void theManifestNamesTheNewestAppAndWhereTheCatalogStands() throws Exception {
        insertCard(unique("Manifest Bolt"));

        JsonNode manifest = call(get("/api/mobile/manifest"), null, 200);

        JsonNode app = manifest.get("app");
        assertThat(app.get("version_code").asInt()).isEqualTo(2);
        assertThat(app.get("version_name").asText()).isEqualTo("0.2.0");
        assertThat(app.get("apk_url").asText()).isEqualTo(base() + "/download/manaforge-0.2.0.apk");
        assertThat(app.get("sha256").asText()).isEqualTo(SHA);
        assertThat(app.get("min_version_code").asInt()).isEqualTo(1);
        assertThat(app.get("notes").asText()).isEqualTo("Faster tables.");
        long count = jdbc.sql("SELECT COUNT(*) FROM cards").query(Long.class).single();
        long newest = jdbc.sql("SELECT MAX(id) FROM cards").query(Long.class).single();
        assertThat(manifest.at("/catalog/printings").asLong()).isEqualTo(count);
        assertThat(manifest.at("/catalog/latest_id").asLong()).isEqualTo(newest);
    }

    @Test
    void theDownloadLeadsToTheReleasePageWhileTheServerCarriesNoApp() throws Exception {
        var response = mvc.perform(get("/api/mobile/apk")).andReturn().getResponse();

        assertThat(response.getStatus()).isEqualTo(302);
        assertThat(response.getHeader("Location")).isEqualTo(base() + "/download/manaforge-0.2.0.apk");
    }

    /** The app in mobile-release/ is offered under the server's own address until the release page has a newer one. */
    @Test
    void theNewerOfTheServersAppAndTheReleasePagesIsOffered(@TempDir Path dir) throws Exception {
        byte[] apk = "the app".getBytes(StandardCharsets.UTF_8);
        String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(apk));
        Files.write(dir.resolve("manaforge.apk"), apk);
        Files.writeString(dir.resolve("notes.md"), "Copies the images.\n");

        MobileReleases newer = carrying(dir, 3, sha);
        assertThat(newer.latest()).contains(
                new MobileReleases.App(3, "0.3.0", "/api/mobile/apk", sha, 0, "Copies the images."));
        assertThat(newer.bundledApk()).contains(dir.resolve("manaforge.apk"));

        MobileReleases older = carrying(dir, 1, sha);
        assertThat(older.latest().orElseThrow().versionCode()).isEqualTo(2);
        assertThat(older.bundledApk()).isEmpty();

        MobileReleases broken = carrying(dir, 3, SHA);
        assertThat(broken.latest().orElseThrow().versionCode()).as("not the APK its manifest names").isEqualTo(2);
    }

    private static MobileReleases carrying(Path dir, int versionCode, String sha) throws IOException {
        Files.writeString(dir.resolve("manifest.json"), "{\"version_code\":" + versionCode
                + ",\"version_name\":\"0.3.0\",\"sha256\":\"" + sha + "\",\"min_version_code\":0}");
        var releases = new MobileReleases(base() + "/releases/latest", dir.toString(), new ObjectMapper());
        releases.refresh();
        return releases;
    }

    @Test
    void theCatalogIsReadPageByPageFromTheLastIdThePhoneHas() throws Exception {
        long before = jdbc.sql("SELECT COALESCE(MAX(id), 0) FROM cards").query(Long.class).single();
        List<String> names = List.of(unique("Page One"), unique("Page Two"), unique("Page Three"));
        names.forEach(this::insertCard);

        List<String> seen = new ArrayList<>();
        Long after = before;
        int pages = 0;
        while (after != null) {
            JsonNode page = call(get("/api/mobile/catalog").param("after", after.toString()).param("limit", "2"),
                    null, 200);
            page.get("cards").forEach(card -> {
                seen.add(card.get("name").asText());
                assertThat(card.has("image_normal")).as("no image addresses").isFalse();
                assertThat(card.get("scryfall_id").asText()).isNotBlank();
            });
            after = page.get("next_after").isNull() ? null : page.get("next_after").asLong();
            pages++;
        }

        assertThat(seen).containsExactlyElementsOf(names);
        assertThat(pages).as("two full pages, then an empty one").isEqualTo(3);
    }

    private static String base() {
        return "http://127.0.0.1:" + RELEASES.getAddress().getPort();
    }

    /** Answers like GitHub's latest-release API: the release, its APK and its manifest.json. */
    private static HttpServer releaseHost() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            ObjectMapper json = new ObjectMapper();
            server.createContext("/releases/latest", exchange -> {
                String release = json.writeValueAsString(java.util.Map.of(
                        "tag_name", "v0.2.0",
                        "body", "Faster tables.",
                        "assets", List.of(
                                java.util.Map.of("name", "manaforge-0.2.0.apk",
                                        "browser_download_url", base() + "/download/manaforge-0.2.0.apk"),
                                java.util.Map.of("name", "manifest.json",
                                        "browser_download_url", base() + "/download/manifest.json"))));
                reply(exchange, release);
            });
            server.createContext("/download/manifest.json", exchange -> reply(exchange,
                    "{\"version_code\":2,\"version_name\":\"0.2.0\",\"sha256\":\"" + SHA.toUpperCase()
                            + "\",\"min_version_code\":1}"));
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void reply(com.sun.net.httpserver.HttpExchange exchange, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(200, bytes.length);
        try (var out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}
