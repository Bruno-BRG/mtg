package com.manaforge.tables;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.support.ApiTest;
import com.manaforge.support.FakeMatchEngine;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class TableApiTest extends ApiTest {

    @Test
    void newTablesListWithTheirSeatsAndHostName() throws Exception {
        MockHttpSession host = register("Host");
        String code = createTable(host, "Friday game");

        JsonNode table = findTable(call(get("/api/tables"), host, 200), code);

        assertThat(table.get("name").asText()).isEqualTo("Friday game");
        assertThat(table.get("starting_life").asInt()).isEqualTo(40);
        assertThat(table.get("seats")).hasSize(2);
        assertThat(table.get("host_name").asText()).isEqualTo("Host");
    }

    @Test
    void hostSetsBothSeatsAndSeesTheSeatDecks() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Seats");

        JsonNode seats = setDecks(host, code, deck, deck, 200);

        assertThat(seats.at("/seats/0/deck_id").asLong()).isEqualTo(deck);
        assertThat(seats.at("/seats/1/is_bot").asBoolean()).isTrue();
    }

    @Test
    void seatsMayUseOwnDecksOrPublicOnesButNotPrivateDecksOfOthers() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession other = register("Other");
        String card = unique("Plains");
        insertCard(card);
        long mine = importDeck(host, "Mine", card);
        long theirs = importDeck(other, "Theirs", card);
        String code = createTable(host, "Ownership");

        setDeckPublic(other, theirs, false);
        setDecks(host, code, theirs, mine, 403);
        setDeckPublic(other, theirs, true);
        setDecks(host, code, theirs, mine, 200);
        setDeckPublic(other, theirs, false);
        setDecks(host, code, mine, theirs, 403);
    }

    @Test
    void startRefusesUnresolvedCardsBeforeTheEngineRuns() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Mystery");
        insertCard(card);
        long deck = importDeck(host, "Odd deck", card);
        String code = createTable(host, "Odd");
        setDecks(host, code, deck, deck, 200);
        catalog.missing.add(card);

        JsonNode body = startMatch(host, code, 422);

        assertThat(body.at("/unresolved/0").asText()).isEqualTo(card);
        assertThat(engine.started).isEmpty();
    }

    @Test
    void startRefusesADeckThatBreaksItsOwnFormat() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Plains");
        insertCard(card);
        long deck = importDeck(host, "Thin", card);
        String code = createTable(host, "Thin");
        setDecks(host, code, deck, deck, 200);
        catalog.deckProblems.add("should have at least 99 cards");

        JsonNode body = startMatch(host, code, 422);

        assertThat(body.at("/message").asText()).contains("should have at least 99 cards");
        assertThat(engine.started).isEmpty();
    }

    @Test
    void hostStartsTheMatchAndOnlyTheHostCanSeeIt() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Start");
        setDecks(host, code, deck, deck, 200);

        JsonNode started = startMatch(host, code, 201);

        String matchId = started.at("/match/match_id").asText();
        assertThat(matchId).startsWith("m_");
        assertThat(engine.started).hasSize(1);
        assertThat(engine.started.get(0).decks().get(0).mainboard()).hasSize(1);
        assertThat(call(get("/api/tables/{code}", code), host, 200).get("match_status").asText()).isEqualTo("waiting");
        assertThat(call(get("/api/tables/{code}/match", code), host, 200).at("/match/match_id").asText())
                .isEqualTo(matchId);
        call(get("/api/tables/{code}/match", code), guest, 403);
        startMatch(guest, code, 403);
    }

    @Test
    void secondStartWhileAMatchIsOpenIsAConflict() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Island");
        insertCard(card);
        long deck = importDeck(host, "Blue", card);
        String code = createTable(host, "Twice");
        setDecks(host, code, deck, deck, 200);
        startMatch(host, code, 201);

        startMatch(host, code, 409);

        assertThat(engine.started).hasSize(1);
    }

    @Test
    void staleChoiceIsAConflict() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Swamp");
        insertCard(card);
        long deck = importDeck(host, "Black", card);
        String code = createTable(host, "Stale");
        setDecks(host, code, deck, deck, 200);
        startMatch(host, code, 201);
        engine.submitFailure = new StaleChoice();

        call(
                send(post("/api/tables/{code}/match/choices", code),
                        Map.of("revision", 1, "prompt_id", 1, "option_id", 0)),
                host,
                409);
    }

    @Test
    void streamSendsTheViewAndEndsWhenTheMatchFinishes() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Mountain");
        insertCard(card);
        long deck = importDeck(host, "Red", card);
        String code = createTable(host, "Stream");
        setDecks(host, code, deck, deck, 200);
        String matchId = startMatch(host, code, 201).at("/match/match_id").asText();
        engine.changeOnWait = Optional.of(FakeMatchEngine.sample(matchId, 2, "finished", true));

        MvcResult async = mvc.perform(get("/api/tables/{code}/match/stream", code).session(host))
                .andExpect(request().asyncStarted())
                .andReturn();
        async.getAsyncResult(5_000L);
        String body = async.getResponse().getContentAsString();

        assertThat(body).contains("event:match").contains("\"finished\":true");
    }

    private static JsonNode findTable(JsonNode envelope, String code) {
        for (JsonNode table : envelope.get("tables")) {
            if (table.get("code").asText().equals(code)) {
                return table;
            }
        }
        throw new AssertionError("Table " + code + " is not listed.");
    }
}
