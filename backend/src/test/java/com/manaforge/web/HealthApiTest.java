package com.manaforge.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import org.junit.jupiter.api.Test;

class HealthApiTest extends ApiTest {

    @Test
    void reportsTheEngineAndCatalogState() throws Exception {
        JsonNode health = call(get("/api/health"), null, 200);

        assertThat(health.get("status").asText()).isEqualTo("ok");
        assertThat(health.get("engine").asText()).isEqualTo("ready");
        assertThat(health.get("forge_revision").asText()).isEqualTo("1e586452");
        assertThat(health.get("catalog_printings").asLong()).isGreaterThanOrEqualTo(0);
    }

    @Test
    void reportsLoadingWhileTheEngineStarts() throws Exception {
        catalog.ready = false;

        JsonNode health = call(get("/api/health"), null, 200);

        assertThat(health.get("engine").asText()).isEqualTo("loading");
    }

    @Test
    void hashedAssetsAreCachedForever() throws Exception {
        mvc.perform(get("/assets/app-test123.js"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("max-age=31536000")))
                .andExpect(header().string("Cache-Control", containsString("public")))
                .andExpect(header().string("Cache-Control", containsString("immutable")));
    }

    @Test
    void thePageAndServiceWorkerMustBeRevalidated() throws Exception {
        mvc.perform(get("/index.html"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("no-cache")));
        mvc.perform(get("/sw.js"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("no-cache")));
    }
}
