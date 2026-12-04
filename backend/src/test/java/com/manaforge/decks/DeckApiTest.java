package com.manaforge.decks;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class DeckApiTest extends ApiTest {

    @Test
    void importResolvesKnownCardsAndListsTheRest() throws Exception {
        MockHttpSession owner = register("Owner");
        String known = unique("Counterspell");
        String missing = unique("Nonexistent");
        insertCard(known);

        JsonNode imported = call(
                send(post("/api/decks/import"), Map.of(
                        "name", "Blue",
                        "format", "commander",
                        "text", "1 " + known + "\n1 " + missing)),
                owner,
                201);

        assertThat(imported.get("imported").asInt()).isEqualTo(1);
        assertThat(imported.at("/unresolved/0").asText()).isEqualTo(missing);
    }

    @Test
    void onlyTheOwnerMayEditADeck() throws Exception {
        MockHttpSession owner = register("Owner");
        MockHttpSession other = register("Other");
        String card = unique("Shock");
        insertCard(card);
        long deck = importDeck(owner, "Mine", card);

        call(send(patch("/api/decks/{id}", deck), Map.of("name", "Stolen")), other, 403);
        JsonNode renamed = call(send(patch("/api/decks/{id}", deck), Map.of("name", "Renamed")), owner, 200);

        assertThat(renamed.at("/deck/name").asText()).isEqualTo("Renamed");
    }

    @Test
    void publicScopeListsEveryPublicDeckAndNoPrivateOnes() throws Exception {
        MockHttpSession owner = register("Owner");
        MockHttpSession reader = register("Reader");
        String card = unique("Ponder");
        insertCard(card);
        long open = importDeck(owner, "Open", card);
        long closed = importDeck(owner, "Closed", card);
        setDeckPublic(owner, closed, false);

        JsonNode publicDecks = call(get("/api/decks").param("scope", "public"), reader, 200).get("decks");
        assertThat(ids(publicDecks)).contains(open).doesNotContain(closed);

        JsonNode ownDecks = call(get("/api/decks"), reader, 200).get("decks");
        assertThat(ids(ownDecks)).doesNotContain(open, closed);
    }

    @Test
    void unknownScopeIsRejected() throws Exception {
        MockHttpSession owner = register("Owner");

        call(get("/api/decks").param("scope", "friends"), owner, 422);
    }

    @Test
    void detailShowsPowerAndHidesPrivateDecksFromOthers() throws Exception {
        MockHttpSession owner = register("Owner");
        MockHttpSession other = register("Other");
        String card = unique("Ponder");
        insertCard(card);
        long deck = importDeck(owner, "Detail", card);
        setDeckPublic(owner, deck, false);

        call(get("/api/decks/{id}", deck), other, 404);
        JsonNode detail = call(get("/api/decks/{id}", deck), owner, 200);

        assertThat(detail.at("/can_edit").asBoolean()).isTrue();
        assertThat(detail.at("/power/bracket").asInt()).isBetween(1, 5);
    }

    private static List<Long> ids(JsonNode decks) {
        List<Long> ids = new ArrayList<>();
        decks.forEach(summary -> ids.add(summary.at("/deck/id").asLong()));
        return ids;
    }
}
