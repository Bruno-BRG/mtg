package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CardApiTest extends ApiTest {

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
}
