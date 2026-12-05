package com.manaforge.decks;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class DeckCandidatesApiTest extends ApiTest {

    @Test
    void candidatesStayInsideTheDecksColourIdentityAndLeaveOutItsOwnCards() throws Exception {
        MockHttpSession host = register("Host");
        String owned = unique("Owned Draw");
        String blue = unique("Blue Draw");
        String red = unique("Red Draw");
        insertCatalogCard(owned, "Draw two cards.", "Sorcery", "U", 2);
        insertCatalogCard(blue, "Draw two cards.", "Sorcery", "U", 3);
        insertCatalogCard(red, "Draw two cards.", "Sorcery", "R", 3);
        long deck = importDeck(host, "Blue draw", owned);
        String identity = call(get("/api/decks/{id}", deck), host, 200).at("/deck/color_identity").asText();

        JsonNode found = call(get("/api/decks/{id}/candidates", deck).param("role", "draw"), host, 200);
        List<String> names = names(found);

        assertThat(names).contains(blue).doesNotContain(owned);
        assertThat(names).doesNotContain(red);
        assertThat(identity).contains("U").doesNotContain("R");
    }

    @Test
    void aThemeFindsTheCardsThatUseItsKeyword() throws Exception {
        MockHttpSession host = register("Themer");
        String maker = unique("Token Maker");
        String plain = unique("Plain Card");
        insertCatalogCard(maker, "Create a 1/1 white Soldier creature token.", "Sorcery", "W", 3);
        insertCatalogCard(plain, "Gain 2 life.", "Instant", "W", 1);
        long deck = importDeck(host, "Soldiers", plain);

        JsonNode found = call(
                get("/api/decks/{id}/candidates", deck).param("role", "theme").param("theme", "token"),
                host,
                200);

        assertThat(names(found)).contains(maker).doesNotContain(plain);
    }

    @Test
    void anUnknownRoleIsRefused() throws Exception {
        MockHttpSession host = register("Refused");
        long deck = importDeck(host, "Plain", unique("Plain Card"));

        mvc.perform(get("/api/decks/{id}/candidates", deck).param("role", "bogus").session(host))
                .andExpect(status().is4xxClientError());
    }

    private static List<String> names(JsonNode envelope) {
        return java.util.stream.StreamSupport.stream(envelope.get("data").spliterator(), false)
                .map(card -> card.get("name").asText())
                .toList();
    }

    private void insertCatalogCard(String name, String oracle, String type, String identity, int cmc) {
        jdbc.sql("INSERT INTO cards (scryfall_id, name, oracle_text, type_line, color_identity, colors, rarity, "
                        + "set_code, collector_number, cmc, image_normal, image_art_crop) "
                        + "VALUES (:scryfallId, :name, :oracle, :type, :identity, :identity, 'common', 'tst', '1', "
                        + ":cmc, '', '')")
                .param("scryfallId", UUID.randomUUID().toString())
                .param("name", name)
                .param("oracle", oracle)
                .param("type", type)
                .param("identity", identity)
                .param("cmc", cmc)
                .update();
    }
}
