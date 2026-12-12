package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.support.ApiTest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

class CardApiTest extends ApiTest {

    @Autowired
    private ManaForgeProperties properties;

    @Test
    void showReturnsTheCardWithItsRulesText() throws Exception {
        String name = unique("Shock");
        String scryfallId = insertCard(name);

        JsonNode card = call(get("/api/cards/{id}", scryfallId), null, 200);

        assertThat(card.get("name").asText()).isEqualTo(name);
        assertThat(card.get("type_line").asText()).isEqualTo("Instant");
        assertThat(card.get("oracle_text").asText()).isEqualTo("Test card.");
        assertThat(card.has("mana_cost")).isTrue();
        assertThat(card.has("colors")).isTrue();
    }

    @Test
    void unknownCardIsNotFound() throws Exception {
        call(get("/api/cards/{id}", UUID.randomUUID().toString()), null, 404);
    }

    @Test
    void imageByNameServesTheCachedPrintingAndHonoursItsEtag() throws Exception {
        String name = unique("Etched Bolt");
        String scryfallId = insertCard(name);
        byte[] image = {1, 2, 3, 4};
        Path cached = Path.of(properties.images().cacheDir()).resolve(scryfallId + "_normal.jpg");
        Files.createDirectories(cached.getParent());
        Files.write(cached, image);

        MvcResult first = mvc.perform(get("/api/cards/image")
                        .param("name", name.toUpperCase(Locale.ROOT))
                        .param("size", "normal"))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(first.getResponse().getContentAsByteArray()).containsExactly(image);
        assertThat(first.getResponse().getContentType()).isEqualTo("image/jpeg");
        String etag = first.getResponse().getHeader("ETag");
        assertThat(etag).isNotBlank();
        // The name-to-printing mapping can change, so this route must not be cached as immutable.
        assertThat(first.getResponse().getHeader("Cache-Control"))
                .contains("max-age=86400")
                .doesNotContain("immutable");

        MvcResult second = mvc.perform(get("/api/cards/image")
                        .param("name", name)
                        .param("size", "normal")
                        .header("If-None-Match", etag))
                .andExpect(status().isNotModified())
                .andReturn();
        assertThat(second.getResponse().getContentAsByteArray()).isEmpty();
        assertThat(second.getResponse().getHeader("ETag")).isEqualTo(etag);
    }

    @Test
    void imageByUnknownNameIsNotFound() throws Exception {
        call(get("/api/cards/image").param("name", unique("No Such Card")), null, 404);
    }

    @Test
    void imageByNameStillRequiresASizeTheAppOffers() throws Exception {
        String name = unique("Sized Bolt");
        insertCard(name);

        call(get("/api/cards/image").param("name", name).param("size", "huge"), null, 422);
    }
}
