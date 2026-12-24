package com.manaforge.tables;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.decks.BotDecks;
import com.manaforge.engine.api.EngineTypes.BotLevel;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.support.ApiTest;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.TestPropertySource;

/** "Play now": the deck it picks, and the match it starts. In a database of its own, as it adds bot decks. */
@TestPropertySource(properties = "spring.datasource.url=jdbc:h2:mem:quickplay;MODE=PostgreSQL;"
        + "DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1")
class QuickPlayApiTest extends ApiTest {

    @Autowired
    private BotDecks botDecks;

    /** One starter of each format used here, so a bot and a person without a deck have something to play. */
    @BeforeEach
    void seedStarters() throws Exception {
        for (String file : List.of("casual-mono-red-burn.txt", "commander-krenko-goblins.txt")) {
            for (String line : new ClassPathResource("starter-decks/" + file)
                    .getContentAsString(StandardCharsets.UTF_8).lines().toList()) {
                if (line.isEmpty() || !Character.isDigit(line.charAt(0))) {
                    continue;
                }
                String name = line.substring(line.indexOf(' ') + 1).strip();
                if (jdbc.sql("SELECT COUNT(*) FROM cards WHERE name = :name").param("name", name)
                        .query(Long.class).single() == 0) {
                    insertCard(name);
                }
            }
        }
        botDecks.seed();
    }

    @Test
    void someoneWithoutADeckGetsAReadyOneAndAMatchAgainstABot() throws Exception {
        MockHttpSession newcomer = register("Newcomer");
        JsonNode named = call(get("/api/play"), newcomer, 200).at("/deck");
        assertThat(named.at("/deck/format").asText()).isEqualTo("casual");
        assertThat(named.at("/owner_name").asText()).isEqualTo("ManaForge Bots");

        String code = call(csrfPost("/api/play"), newcomer, 201).at("/table/code").asText();

        JsonNode detail = call(get("/api/tables/{code}", code), newcomer, 200);
        assertThat(detail.at("/seats/0/deck_name").asText()).isEqualTo(named.at("/deck/name").asText());
        assertThat(detail.at("/seats/1/is_bot").asBoolean()).isTrue();
        assertThat(detail.get("match_status").isNull()).isFalse();
        List<SeatSpec> seats = engine.started.getLast().seats();
        assertThat(seats.get(0).name()).isEqualTo("Newcomer");
        assertThat(seats.get(1).botLevel()).isEqualTo(BotLevel.MEDIUM);
    }

    @Test
    void theDeckUsedLastComesBeforeTheOneChangedLast() throws Exception {
        MockHttpSession player = register("Player");
        String card = unique("Bolt");
        insertCard(card);
        long used = importDeck(player, "Used", card);
        long newer = importDeck(player, "Newer", card);
        assertThat(nextDeck(player)).as("nothing played yet: the deck changed last").isEqualTo(newer);

        play(player, used, 201);

        assertThat(nextDeck(player)).isEqualTo(used);
        play(player, newer, 201);
        assertThat(nextDeck(player)).isEqualTo(newer);
        String code = call(csrfPost("/api/play"), player, 201).at("/table/code").asText();
        JsonNode detail = call(get("/api/tables/{code}", code), player, 200);
        assertThat(detail.at("/seats/0/deck_id").asLong()).isEqualTo(newer);
        assertThat(detail.at("/table/starting_life").asInt()).isEqualTo(40);
    }

    @Test
    void aDeckThatCannotStartAMatchIsPassedOver() throws Exception {
        MockHttpSession player = register("Player");
        String card = unique("Bolt");
        insertCard(card);
        long deck = importDeck(player, "Illegal now", card);
        assertThat(nextDeck(player)).isEqualTo(deck);

        // An update gives the deck a new stamp, so its cached legality is not reused.
        catalog.deckProblems.add("Too few cards.");
        call(send(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch("/api/decks/{id}", deck),
                Map.of("name", "Still illegal")), player, 200);

        assertThat(call(get("/api/play"), player, 200).at("/deck/deck/format").asText()).isEqualTo("casual");
    }

    @Test
    void anotherPersonsPrivateDeckIsRefusedAndNoTableStaysOpen() throws Exception {
        MockHttpSession owner = register("Owner");
        MockHttpSession player = register("Player");
        String card = unique("Bolt");
        insertCard(card);
        long hidden = importDeck(owner, "Private", card);
        play(player, hidden, 403);

        long mine = importDeck(player, "Unknown card", card);
        catalog.missing.add(card);
        play(player, mine, 422);
        assertThat(call(get("/api/tables"), player, 200).toString()).doesNotContain("Unknown card");
    }

    @Test
    void waitsForTheCardsAndNeedsAnAccount() throws Exception {
        MockHttpSession player = register("Player");
        catalog.ready = false;
        call(csrfPost("/api/play"), player, 503);
        call(get("/api/play"), player, 200);
        call(get("/api/play"), null, 401);
        call(csrfPost("/api/play"), null, 401);
    }

    private long nextDeck(MockHttpSession player) throws Exception {
        return call(get("/api/play"), player, 200).at("/deck/deck/id").asLong();
    }

    private void play(MockHttpSession player, long deck, int expected) throws Exception {
        call(send(post("/api/play"), Map.of("deck_id", deck)), player, expected);
    }
}
