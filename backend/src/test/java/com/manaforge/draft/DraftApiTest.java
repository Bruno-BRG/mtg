package com.manaforge.draft;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.cards.CardPrintingIndex;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.support.ApiTest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpSession;

class DraftApiTest extends ApiTest {

    private static final int PACK = 14;

    @Autowired
    private CardPrintingIndex printings;

    @BeforeEach
    void packs() {
        resetFakes();
        String set = "d" + UUID.randomUUID().toString().substring(0, 6);
        for (int i = 0; i < PACK; i++) {
            String name = unique("Drafted " + i);
            insertCard(name);
            jdbc.sql("UPDATE cards SET set_code = :set, collector_number = :number WHERE name = :name")
                    .param("set", set).param("number", String.valueOf(i)).param("name", name).update();
            catalog.pack.add(new PackCard(name, set.toUpperCase(), String.valueOf(i)));
        }
        if (jdbc.sql("SELECT COUNT(*) FROM cards WHERE name = 'Forest'").query(Long.class).single() == 0) {
            insertCard("Forest");
        }
        printings.rebuild();
    }

    @Test
    void aPersonDraftsAgainstBotsBuildsADeckAndPlaysOne() throws Exception {
        MockHttpSession player = register("Drafter");
        assertThat(call(get("/api/drafts/sets"), player, 200).at("/sets/0/name").asText()).isEqualTo("Test Set");
        String code = create(player, "draft", 4);

        JsonNode draft = call(csrfPost("/api/drafts/{code}/start", code), player, 200).get("draft");
        assertThat(draft.get("status").asText()).isEqualTo("drafting");
        assertThat(draft.get("seconds_left").isNull()).isTrue();
        assertThat(draft.get("pack")).hasSize(PACK);
        assertThat(draft.at("/pack/3/scryfall_id").asText()).isNotEmpty();
        assertThat(draft.at("/players/1/bot").asBoolean()).isTrue();

        for (int taken = 0; taken < PACK * 3; taken++) {
            draft = pick(player, code, 0, taken, 200).get("draft");
        }
        assertThat(draft.get("status").asText()).isEqualTo("building");
        assertThat(draft.get("pool")).hasSize(PACK * 3);

        JsonNode build = call(get("/api/drafts/{code}/build", code), player, 200).get("build");
        assertThat(build.get("main")).hasSize(23);
        assertThat(build.at("/lands/Forest").asInt()).isEqualTo(17);
        draft = call(send(put("/api/drafts/{code}/deck", code), build), player, 200).get("draft");
        long deck = draft.at("/deck/id").asLong();
        assertThat(draft.at("/deck/name").asText()).isEqualTo("Test Set draft");
        assertThat(call(get("/api/decks/{id}", deck), player, 200).at("/deck/format").asText()).isEqualTo("limited");

        String table = call(send(post("/api/drafts/{code}/tables", code), Map.of("seats", List.of(1, 3))), player, 201)
                .get("code").asText();
        JsonNode seats = call(get("/api/tables/{code}", table), player, 200).get("seats");
        assertThat(seats).hasSize(3);
        assertThat(seats.at("/0/deck_id").asLong()).isEqualTo(deck);
        assertThat(seats.at("/1/is_bot").asBoolean()).isTrue();
        assertThat(seats.at("/1/deck_name").asText()).startsWith("Test Set draft · ");
        startMatch(player, table, 201);
        assertThat(call(get("/api/drafts/{code}", code), player, 200).at("/draft/tables/0/code").asText())
                .isEqualTo(table);
    }

    @Test
    void savingAgainChangesTheSameDeck() throws Exception {
        MockHttpSession player = register("Sealer");
        String code = create(player, "sealed", 2);
        JsonNode draft = call(csrfPost("/api/drafts/{code}/start", code), player, 200).get("draft");
        assertThat(draft.get("status").asText()).isEqualTo("building");
        assertThat(draft.get("pool")).hasSize(PACK * 6);

        long first = saveDeck(player, code, 22, 18, 200).at("/draft/deck/id").asLong();
        JsonNode second = saveDeck(player, code, 24, 16, 200);

        assertThat(second.at("/draft/deck/id").asLong()).isEqualTo(first);
        assertThat(second.at("/draft/deck/main")).hasSize(24);
        saveDeck(player, code, 22, 17, 422);
        call(send(put("/api/drafts/{code}/deck", code),
                Map.of("main", List.of(1, 1), "lands", Map.of("Forest", 40))), player, 422);
        call(send(put("/api/drafts/{code}/deck", code),
                Map.of("main", List.of(1), "lands", Map.of("Black Lotus", 40))), player, 422);
    }

    @Test
    void friendsJoinByTheCodeAndSeeOnlyTheirOwnCards() throws Exception {
        MockHttpSession host = register("Pod host");
        MockHttpSession guest = register("Pod guest");
        MockHttpSession late = register("Too late");
        String code = create(host, "draft", 3);

        assertThat(call(get("/api/drafts/{code}", code), guest, 200).at("/draft/seat").isNull()).isTrue();
        assertThat(call(csrfPost("/api/drafts/{code}/join", code), guest, 200).at("/draft/seat").asInt()).isEqualTo(1);
        call(csrfPost("/api/drafts/{code}/start", code), guest, 403);
        call(csrfPost("/api/drafts/{code}/start", code), host, 200);
        call(csrfPost("/api/drafts/{code}/join", code), late, 409);
        call(get("/api/drafts/{code}", code), late, 403);

        pick(host, code, 5, 0, 200);
        // The same request again takes no second card, and a card outside the pack is refused.
        pick(host, code, 5, 0, 409);
        pick(guest, code, 50, 0, 422);

        JsonNode seen = call(get("/api/drafts/{code}", code), guest, 200).get("draft");
        assertThat(seen.get("pool")).isEmpty();
        assertThat(seen.at("/players/0/cards").asInt()).isEqualTo(1);
        assertThat(seen.at("/players/0").has("pool")).isFalse();
        assertThat(seen.get("seconds_left").asLong()).isBetween(0L, 75L);
    }

    @Test
    void someoneWhoHoldsUpTheOthersGetsACard() throws Exception {
        MockHttpSession host = register("Quick");
        MockHttpSession guest = register("Slow");
        String code = create(host, "draft", 2);
        call(csrfPost("/api/drafts/{code}/join", code), guest, 200);
        call(csrfPost("/api/drafts/{code}/start", code), host, 200);
        pick(host, code, 0, 0, 200);
        String state = jdbc.sql("SELECT state FROM drafts WHERE code = :code").param("code", code)
                .query(String.class).single();
        jdbc.sql("UPDATE drafts SET state = :state WHERE code = :code").param("code", code)
                .param("state", state.replaceAll("\"since\":\\d+", "\"since\":1000")).update();

        JsonNode seen = call(get("/api/drafts/{code}", code), host, 200).get("draft");

        assertThat(seen.at("/players/1/cards").asInt()).isEqualTo(1);
        assertThat(seen.get("pack")).hasSize(PACK - 1);
    }

    @Test
    void aBotDraftsOnForWhoeverLeavesAndAPodWithoutPeopleIsGone() throws Exception {
        MockHttpSession host = register("Stays");
        MockHttpSession guest = register("Leaves");
        String code = create(host, "draft", 2);
        call(csrfPost("/api/drafts/{code}/join", code), guest, 200);
        call(csrfPost("/api/drafts/{code}/start", code), host, 200);

        call(csrfPost("/api/drafts/{code}/leave", code), guest, 204);

        assertThat(call(get("/api/drafts/{code}", code), host, 200).at("/draft/players/1/bot").asBoolean()).isTrue();
        assertThat(call(get("/api/drafts"), host, 200).at("/drafts/0/code").asText()).isEqualTo(code);
        call(csrfPost("/api/drafts/{code}/leave", code), host, 204);
        call(get("/api/drafts/{code}", code), host, 404);
    }

    @Test
    void friendsPlayEachOtherOnceBothHaveADeck() throws Exception {
        MockHttpSession host = register("First seat");
        MockHttpSession guest = register("Second seat");
        String code = create(host, "sealed", 2);
        call(csrfPost("/api/drafts/{code}/join", code), guest, 200);
        call(csrfPost("/api/drafts/{code}/start", code), host, 200);
        saveDeck(host, code, 23, 17, 200);
        call(send(post("/api/drafts/{code}/tables", code), Map.of("seats", List.of(1))), host, 409);
        saveDeck(guest, code, 23, 17, 200);

        String table = call(send(post("/api/drafts/{code}/tables", code), Map.of("seats", List.of(1))), host, 201)
                .get("code").asText();

        assertThat(call(get("/api/drafts/{code}", code), guest, 200).at("/draft/tables/0/code").asText())
                .isEqualTo(table);
        assertThat(call(get("/api/tables/{code}", table), guest, 200).at("/seats/1/deck_id").isNull()).isFalse();
    }

    @Test
    void onlyKnownKindsSetsAndSizesOpen() throws Exception {
        MockHttpSession player = register("Refused");

        for (var body : List.of(Map.of("kind", "cube", "set", "TST"), Map.of("kind", "draft", "set", "NOPE"),
                Map.of("kind", "draft", "set", "TST", "seats", 9))) {
            call(send(post("/api/drafts"), body), player, 422);
        }
        call(get("/api/drafts"), null, 401);
    }

    private String create(MockHttpSession host, String kind, int seats) throws Exception {
        JsonNode draft = call(send(post("/api/drafts"), Map.of("kind", kind, "set", "TST", "seats", seats)), host, 201)
                .get("draft");
        assertThat(draft.get("status").asText()).isEqualTo("waiting");
        return draft.get("code").asText();
    }

    private JsonNode pick(MockHttpSession player, String code, int card, int taken, int expected) throws Exception {
        return call(send(post("/api/drafts/{code}/picks", code), Map.of("card", card, "taken", taken)), player, expected);
    }

    private JsonNode saveDeck(MockHttpSession player, String code, int cards, int forests, int expected)
            throws Exception {
        return call(send(put("/api/drafts/{code}/deck", code), Map.of(
                "main", IntStream.range(0, cards).boxed().toList(), "lands", Map.of("Forest", forests))),
                player, expected);
    }
}
