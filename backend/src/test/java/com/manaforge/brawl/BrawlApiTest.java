package com.manaforge.brawl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.support.ApiTest;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class BrawlApiTest extends ApiTest {

    @BeforeEach
    void freshFakes() {
        resetFakes();
    }

    @Test
    void openingPacksAddsTheirCardsToThePool() throws Exception {
        MockHttpSession player = register("Opener");
        catalog.pack.add(new PackCard(unique("Opened Card"), "tst", "1"));
        catalog.pack.add(new PackCard(unique("Other Card"), "tst", "2"));

        JsonNode opened = call(send(csrfPost("/api/brawl/packs"), Map.of("count", 2)), player, 200);
        JsonNode pool = call(get("/api/brawl/pool"), player, 200);

        assertThat(opened.at("/packs")).hasSize(2);
        assertThat(opened.at("/packs/0")).hasSize(2);
        assertThat(pool.get("packs_opened").asLong()).isEqualTo(2);
    }

    @Test
    void aPackCountOutsideOneToTenIsRefused() throws Exception {
        MockHttpSession player = register("Counter");

        call(send(csrfPost("/api/brawl/packs"), Map.of("count", 11)), player, 422);
    }

    @Test
    void aDeckNeedsALegendaryCreatureFromThePool() throws Exception {
        MockHttpSession player = register("NoLead");
        catalog.pack.add(new PackCard(unique("Uncatalogued"), "tst", "1"));
        call(send(csrfPost("/api/brawl/packs"), Map.of("count", 1)), player, 200);

        JsonNode refused = call(send(csrfPost("/api/brawl/decks"), Map.of("name", "Empty")), player, 422);

        assertThat(refused.toString()).contains("legendary creature");
    }

    @Test
    void aPoolBuildsABrawlDeckLedByALegendaryCreature() throws Exception {
        MockHttpSession player = register("Builder");
        String lead = seedPack(50);
        call(send(csrfPost("/api/brawl/packs"), Map.of("count", 1)), player, 200);

        JsonNode pool = call(get("/api/brawl/pool"), player, 200);
        assertThat(pool.get("commanders").toString()).contains(lead);

        JsonNode built = call(
                send(csrfPost("/api/brawl/decks"), Map.of("name", "Built Brawl", "commander", lead)), player, 200);

        assertThat(built.at("/deck/format").asText()).isEqualTo(BrawlService.FORMAT);
        assertThat(built.at("/deck/commander_name").asText()).isEqualTo(lead);
        assertThat(built.get("unresolved").size()).isZero();
    }

    @Test
    void aBotSeatAtABrawlTableSitsDownWithABrawlDeck() throws Exception {
        MockHttpSession host = register("Lobbyist");
        seedPack(50);
        JsonNode table = call(
                send(post("/api/tables"), Map.of("name", "Brawl table", "format", "brawl", "max_players", 2)),
                host,
                201);
        String code = table.at("/table/code").asText();
        assertThat(table.at("/table/starting_life").asInt()).isEqualTo(40);

        JsonNode bot = seat(fillWithBot(host, code, 1, 200), 1);

        assertThat(bot.get("is_bot").asBoolean()).isTrue();
        assertThat(bot.get("deck_name").asText()).startsWith("Brawl bot");
    }

    /**
     * Catalog rows for a green legendary creature, fifty green spells, and a Forest, with the pack of them set as the
     * one the fake engine opens. Returns the commander's name.
     */
    private String seedPack(int spells) {
        String lead = unique("Brawl Lead");
        insertCardRow(lead, "Legendary Creature - Wolf", "G");
        if (jdbc.sql("SELECT COUNT(*) FROM cards WHERE name = 'Forest'").query(Long.class).single() == 0) {
            insertCardRow("Forest", "Basic Land - Forest", "");
        }
        catalog.pack.add(new PackCard(lead, "tst", "1"));
        for (int i = 0; i < spells; i++) {
            String name = unique("Brawl Spell");
            insertCardRow(name, "Creature - Elf", "G");
            catalog.pack.add(new PackCard(name, "tst", "2"));
        }
        return lead;
    }

    private void insertCardRow(String name, String typeLine, String identity) {
        jdbc.sql("INSERT INTO cards (scryfall_id, name, oracle_text, type_line, color_identity, colors, rarity, "
                        + "set_code, collector_number, cmc, image_normal, image_art_crop) "
                        + "VALUES (:scryfallId, :name, 'Test card.', :typeLine, :identity, :identity, 'common', "
                        + "'tst', '1', 1, '', '')")
                .param("scryfallId", UUID.randomUUID().toString())
                .param("name", name)
                .param("typeLine", typeLine)
                .param("identity", identity)
                .update();
    }

    private static JsonNode seat(JsonNode seatsResponse, int index) {
        for (JsonNode row : seatsResponse.get("seats")) {
            if (row.get("seat").asInt() == index) {
                return row;
            }
        }
        throw new AssertionError("Seat " + index + " is not listed.");
    }
}
