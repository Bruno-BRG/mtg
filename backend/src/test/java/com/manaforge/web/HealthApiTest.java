package com.manaforge.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import org.junit.jupiter.api.Test;

class HealthApiTest extends ApiTest {

    @Test
    void reportsTheEngineAndCatalogState() throws Exception {
        JsonNode health = call(get("/api/health"), null, 200);

        assertThat(health.get("status").asText()).isEqualTo("ok");
        assertThat(health.get("engine").asText()).isEqualTo("ready");
        assertThat(health.get("forge_revision").asText()).isEqualTo("b1eebd8c");
        assertThat(health.get("catalog_printings").asLong()).isGreaterThanOrEqualTo(0);
    }

    @Test
    void reportsLoadingWhileTheEngineStarts() throws Exception {
        catalog.ready = false;

        JsonNode health = call(get("/api/health"), null, 200);

        assertThat(health.get("engine").asText()).isEqualTo("loading");
    }
}
