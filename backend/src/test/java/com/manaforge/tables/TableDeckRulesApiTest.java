package com.manaforge.tables;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import com.manaforge.support.FakePriceSource;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpSession;

class TableDeckRulesApiTest extends ApiTest {

    @Autowired
    FakePriceSource prices;

    @BeforeEach
    void basics() {
        long mountains = jdbc.sql("SELECT COUNT(*) FROM cards WHERE name = 'Mountain'").query(Long.class).single();
        if (mountains == 0) {
            jdbc.sql("INSERT INTO cards (scryfall_id, name, oracle_text, type_line, color_identity, colors, rarity, "
                            + "set_code, collector_number, cmc, image_normal, image_art_crop) VALUES "
                            + "('basic-mountain', 'Mountain', '', 'Basic Land — Mountain', 'R', '', 'common', 'tst', "
                            + "'2', 0, '', '')")
                    .update();
        }
    }

    @Test
    void aTableKeepsItsDeckLimitsAndTheHostChangesThem() throws Exception {
        MockHttpSession host = register("Host");
        JsonNode created = call(
                send(post("/api/tables"), Map.of("name", "Casual pod", "format", "commander", "bracket_min", 2,
                        "bracket_max", 3, "max_deck_price", 200)),
                host,
                201);
        assertThat(created.at("/table/bracket_min").asInt()).isEqualTo(2);
        assertThat(created.at("/table/bracket_max").asInt()).isEqualTo(3);
        assertThat(created.at("/table/max_deck_price").asInt()).isEqualTo(200);
        String code = created.at("/table/code").asText();

        JsonNode updated = call(send(patch("/api/tables/{code}", code), Map.of("bracket_min", 1, "max_deck_price", 0)),
                host, 200);
        assertThat(updated.at("/table/bracket_min").isNull()).isTrue();
        assertThat(updated.at("/table/bracket_max").asInt()).isEqualTo(3);
        assertThat(updated.at("/table/max_deck_price").isNull()).isTrue();

        call(send(patch("/api/tables/{code}", code), Map.of("bracket_min", 4)), host, 422);
    }

    @Test
    void aSeatTakesOnlyADeckOfTheTablesFormat() throws Exception {
        MockHttpSession host = register("Host");
        String bolt = unique("Format Bolt");
        insertCard(bolt);
        long commanderDeck = importDeck(host, "Commander deck", bolt);
        long casualDeck = call(
                        send(post("/api/decks/import"), Map.of("name", "Casual deck", "format", "casual", "text", "1 " + bolt)),
                        host,
                        201)
                .at("/deck/id")
                .asLong();
        String code = call(send(post("/api/tables"), Map.of("name", "Kitchen table", "format", "casual")), host, 201)
                .at("/table/code")
                .asText();

        JsonNode refused = setSeatDeck(host, code, 0, commanderDeck, 422);
        assertThat(refused.at("/errors/deck_id/0").asText()).contains("commander").contains("casual");
        call(send(post("/api/tables/{code}/seats/{seat}/tune", code, 0), Map.of("deck_id", commanderDeck, "name", "Copy")),
                host,
                422);

        JsonNode seated = setSeatDeck(host, code, 0, casualDeck, 200);
        assertThat(seated.at("/seats/0/deck_id").asLong()).isEqualTo(casualDeck);
    }

    @Test
    void aDeckOverThePriceCapIsRefusedThenTunedIntoANewDeck() throws Exception {
        MockHttpSession host = register("Host");
        String pricey = unique("Golden Bolt");
        String cheap = unique("Copper Bolt");
        insertCard(pricey);
        insertCard(cheap);
        prices.set(pricey, 80.0);
        prices.set(cheap, 0.5);
        long deck = importDeck(host, "Pricey", pricey, cheap);
        JsonNode created = call(
                send(post("/api/tables"), Map.of("name", "Budget", "format", "commander", "max_deck_price", 10)),
                host,
                201);
        String code = created.at("/table/code").asText();

        JsonNode refused = setSeatDeck(host, code, 0, deck, 422);
        assertThat(refused.at("/errors/deck_id/0").asText()).contains("$10");

        JsonNode plan = call(send(post("/api/tables/{code}/tune", code), Map.of("deck_id", deck)), host, 200);
        assertThat(plan.get("reached").asBoolean()).isTrue();
        assertThat(plan.at("/swaps/0/out").asText()).isEqualTo(pricey);
        assertThat(plan.at("/swaps/0/in").asText()).isNotEqualTo(pricey).isNotBlank();
        String replacement = plan.at("/swaps/0/in").asText();
        assertThat(plan.at("/before/problems").size()).isEqualTo(1);
        assertThat(plan.at("/after/problems").size()).isZero();

        JsonNode tuned = call(
                send(post("/api/tables/{code}/seats/{seat}/tune", code, 0), Map.of("deck_id", deck, "name", "Budget Bolts")),
                host,
                201);
        long copy = tuned.get("deck_id").asLong();
        assertThat(copy).isNotEqualTo(deck);
        assertThat(tuned.get("deck_name").asText()).isEqualTo("Budget Bolts");
        assertThat(tuned.at("/seats/0/deck_id").asLong()).isEqualTo(copy);

        JsonNode saved = call(get("/api/decks/{id}", copy), host, 200);
        assertThat(saved.toString()).contains(replacement).doesNotContain(pricey);
        JsonNode original = call(get("/api/decks/{id}", deck), host, 200);
        assertThat(original.toString()).contains(pricey);
    }

    @Test
    void tuningKeepsToTheDecksPlan() throws Exception {
        MockHttpSession host = register("Host");
        String token = "Create a 1/1 red Goblin creature token.";
        List<String> names = new ArrayList<>();
        for (int i = 0; i < 9; i++) {
            names.add(insertCard(unique("Goblin Call"), "Sorcery", token));
        }
        String pricey = insertCard(unique("Golden Shot"), "Instant", "Test card.");
        prices.set(pricey, 80.0);
        // Cheap cards the tuner could bring in: one makes tokens like the rest of the deck, one does nothing for it.
        String onPlan = insertCard(unique("Goblin Rally"), "Instant", "Create two 1/1 red Goblin creature tokens.");
        String offPlan = insertCard(unique("Aaa Plain Shot"), "Instant", "Test card.");
        prices.set(onPlan, 0.5);
        prices.set(offPlan, 0.5);
        names.add(pricey);
        long deck = importDeck(host, "Goblin Calls", names.toArray(String[]::new));

        JsonNode profile = call(get("/api/decks/{id}/profile", deck), host, 200);
        assertThat(profile.at("/themes/0/id").asText()).isEqualTo("tokens");
        assertThat(profile.get("archetype").asText()).isNotBlank();
        assertThat(profile.get("roles").isArray()).isTrue();
        assertThat(profile.at("/mana/curve").isArray()).isTrue();

        String code = call(send(post("/api/tables"), Map.of("name", "Budget", "format", "commander", "max_deck_price",
                20)), host, 201).at("/table/code").asText();
        JsonNode plan = call(send(post("/api/tables/{code}/tune", code), Map.of("deck_id", deck)), host, 200);
        assertThat(plan.get("reached").asBoolean()).isTrue();
        assertThat(plan.at("/themes").toString()).contains("Tokens");
        assertThat(plan.at("/swaps/0/out").asText()).isEqualTo(pricey);
        assertThat(plan.at("/swaps/0/in").asText()).isNotEqualTo(offPlan);
        assertThat(plan.at("/swaps/0/fit").asText()).contains("Tokens");
        assertThat(plan.at("/swaps/0/synergy").asInt()).isPositive();
    }

    private String insertCard(String name, String type, String text) {
        jdbc.sql("INSERT INTO cards (scryfall_id, name, oracle_text, type_line, color_identity, colors, rarity, "
                        + "set_code, collector_number, cmc, image_normal, image_art_crop) "
                        + "VALUES (:id, :name, :text, :type, 'R', 'R', 'common', 'tst', '1', 1, '', '')")
                .param("id", java.util.UUID.randomUUID().toString())
                .param("name", name)
                .param("text", text)
                .param("type", type)
                .update();
        return name;
    }

    @Test
    void aBotTakesANameAndSleeveOfItsOwn() throws Exception {
        MockHttpSession host = register("Host");
        String code = createTable(host, "Bots", 4);
        fillWithBot(host, code, 1, 200);
        fillWithBot(host, code, 2, 200);
        JsonNode seats = fillWithBot(host, code, 3, 200);

        assertThat(seats.at("/seats/1/owner_name").asText()).isIn(BotPersonas.NAMES);
        assertThat(seats.at("/seats/1/owner_name").asText())
                .isNotEqualTo(seats.at("/seats/2/owner_name").asText())
                .isNotEqualTo(seats.at("/seats/3/owner_name").asText());
        assertThat(seats.at("/seats/3/sleeve").asText()).isNotBlank();
    }
}
