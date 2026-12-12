package com.manaforge.support;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manaforge.config.CatalogStats;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Base for HTTP tests: the full application on H2, with the fake engine beans. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestEngines.class)
public abstract class ApiTest {

    protected static final String PASSWORD = "correct-horse-battery";
    protected static final ObjectMapper JSON = new ObjectMapper();

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected JdbcClient jdbc;

    @Autowired
    protected FakeMatchEngine engine;

    @Autowired
    protected FakeEngineCatalog catalog;

    @Autowired
    protected CatalogStats catalogStats;

    @BeforeEach
    protected void resetFakes() {
        engine.reset();
        catalog.reset();
    }

    protected static MockHttpServletRequestBuilder send(MockHttpServletRequestBuilder request, Object body)
            throws JsonProcessingException {
        return request.with(csrf()).contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body));
    }

    protected static MockHttpServletRequestBuilder csrfPost(String url, Object... vars) {
        return post(url, vars).with(csrf());
    }

    /** Performs the request, checks the status, and returns the JSON body (a null node when there is none). */
    protected JsonNode call(MockHttpServletRequestBuilder request, MockHttpSession session, int expected)
            throws Exception {
        if (session != null) {
            request.session(session);
        }
        String body = mvc.perform(request)
                .andExpect(status().is(expected))
                .andReturn()
                .getResponse()
                .getContentAsString();
        return body.isEmpty() ? JSON.nullNode() : JSON.readTree(body);
    }

    protected MockHttpSession register(String name) throws Exception {
        MvcResult result = mvc.perform(send(post("/api/auth/register"), Map.of(
                        "name", name,
                        "email", uniqueEmail(),
                        "password", PASSWORD,
                        "password_confirmation", PASSWORD)))
                .andExpect(status().isCreated())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    protected static String uniqueEmail() {
        return "user-" + UUID.randomUUID() + "@example.test";
    }

    /** A card name that no other test uses, so it can be imported without colliding. */
    protected static String unique(String prefix) {
        return prefix + " " + UUID.randomUUID().toString().substring(0, 8);
    }

    /** Inserts a catalog printing and returns its Scryfall id. */
    protected String insertCard(String name) {
        return insertCardWithKeywords(name, "", "Test card.");
    }

    /** Inserts a catalog printing with its keyword list and Oracle text, and returns its Scryfall id. */
    protected String insertCardWithKeywords(String name, String keywords, String oracleText) {
        String scryfallId = UUID.randomUUID().toString();
        jdbc.sql("INSERT INTO cards (scryfall_id, name, oracle_text, keywords, type_line, color_identity, colors, rarity, "
                        + "set_code, collector_number, cmc, image_normal, image_art_crop) "
                        + "VALUES (:scryfallId, :name, :oracle, :keywords, 'Instant', 'R', 'R', 'common', 'tst', '1', 1, "
                        + "'', '')")
                .param("scryfallId", scryfallId)
                .param("name", name)
                .param("keywords", keywords)
                .param("oracle", oracleText)
                .update();
        // The controllers cache the catalog's size and newest id for a minute; an insert invalidates them.
        catalogStats.clear();
        return scryfallId;
    }

    /** Imports a deck of one copy of each named card and returns its id. */
    protected long importDeck(MockHttpSession session, String deckName, String... cardNames) throws Exception {
        return importDeckText(session, deckName, String.join("\n",
                Arrays.stream(cardNames).map(card -> "1 " + card).toList()));
    }

    /** Imports a plain-text decklist and returns its id. */
    protected long importDeckText(MockHttpSession session, String deckName, String text) throws Exception {
        JsonNode body = call(
                send(post("/api/decks/import"), Map.of("name", deckName, "format", "commander", "text", text)),
                session,
                201);
        return body.at("/deck/id").asLong();
    }

    protected String createTable(MockHttpSession host, String name) throws Exception {
        return createTable(host, name, 2);
    }

    protected String createTable(MockHttpSession host, String name, int players) throws Exception {
        JsonNode body = call(
                send(post("/api/tables"), Map.of("name", name, "format", "commander", "max_players", players)),
                host,
                201);
        return body.at("/table/code").asText();
    }

    /** Gives a seat its deck: the person in the seat chooses it, and the host chooses a bot seat's deck. */
    protected JsonNode setSeatDeck(MockHttpSession session, String code, int seat, long deck, int expected)
            throws Exception {
        return call(
                send(put("/api/tables/{code}/seats/{seat}/deck", code, seat), Map.of("deck_id", deck)),
                session,
                expected);
    }

    protected JsonNode fillWithBot(MockHttpSession host, String code, int seat, int expected) throws Exception {
        return call(csrfPost("/api/tables/{code}/seats/{seat}/bot", code, seat), host, expected);
    }

    protected JsonNode clearSeat(MockHttpSession session, String code, int seat, int expected) throws Exception {
        return call(delete("/api/tables/{code}/seats/{seat}", code, seat).with(csrf()), session, expected);
    }

    protected JsonNode join(MockHttpSession session, String code, String inviteToken, int expected) throws Exception {
        return call(send(post("/api/tables/{code}/join", code), Map.of("invite_token", inviteToken)), session, expected);
    }

    protected JsonNode invite(MockHttpSession host, String code) throws Exception {
        return call(csrfPost("/api/tables/{code}/invite", code), host, 200);
    }

    protected JsonNode startMatch(MockHttpSession session, String code, int expected) throws Exception {
        return call(csrfPost("/api/tables/{code}/start", code), session, expected);
    }

    protected JsonNode setDeckPublic(MockHttpSession owner, long deckId, boolean isPublic) throws Exception {
        return call(
                send(patch("/api/decks/{id}", deckId), Map.of("is_public", isPublic)),
                owner,
                200);
    }
}
