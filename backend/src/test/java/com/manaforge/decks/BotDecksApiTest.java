package com.manaforge.decks;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.web.MockHttpSession;

class BotDecksApiTest extends ApiTest {

    @Autowired
    private BotDecks botDecks;

    @Test
    void theStarterDecksAreOwnedByTheBotsAndPubliclyListed() throws Exception {
        MockHttpSession reader = register("Reader");
        insertStarterCards();

        botDecks.seed();
        botDecks.seed();

        List<JsonNode> starters = publicDecks(reader).stream()
                .filter(entry -> BotDecks.STARTERS.stream()
                        .anyMatch(starter -> starter.name().equals(entry.at("/deck/name").asText())))
                .toList();
        assertThat(starters).hasSize(BotDecks.STARTERS.size());
        for (BotDecks.Starter starter : BotDecks.STARTERS) {
            JsonNode entry = starters.stream()
                    .filter(row -> row.at("/deck/name").asText().equals(starter.name()))
                    .findFirst()
                    .orElseThrow();
            assertThat(entry.get("owner_name").asText()).isEqualTo("ManaForge Bots");
            assertThat(entry.get("total_cards").asLong())
                    .as(starter.name())
                    .isEqualTo(starter.format().equals("commander") ? 100 : 60);
        }
    }

    @Test
    void aFilledBotSeatTakesAStarterDeckOfTheTablesFormat() throws Exception {
        MockHttpSession host = register("Host");
        insertStarterCards();
        botDecks.seed();
        String code = createTable(host, "Bots", 2);

        JsonNode bot = botSeat(fillWithBot(host, code, 1, 200), 1);

        assertThat(bot.get("is_bot").asBoolean()).isTrue();
        assertThat(starterNames()).contains(bot.get("deck_name").asText());
    }

    @Test
    void theBotSeatsOfOneTableDoNotAllShareTheSameStarterDeck() throws Exception {
        MockHttpSession host = register("Host");
        insertStarterCards();
        botDecks.seed();
        String code = createTable(host, "Three", 3);
        fillWithBot(host, code, 1, 200);
        JsonNode seats = fillWithBot(host, code, 2, 200);

        String first = botSeat(seats, 1).get("deck_name").asText();
        String second = botSeat(seats, 2).get("deck_name").asText();

        assertThat(first).isNotEqualTo(second);
    }

    @Test
    void aBotSeatNeverTakesTheHostsOwnDeck() throws Exception {
        MockHttpSession host = register("Host");
        insertStarterCards();
        botDecks.seed();
        long own = importDeck(host, "My Own Deck", "Forest");
        String code = createTable(host, "Mine", 2);
        setSeatDeck(host, code, 0, own, 200);

        JsonNode bot = botSeat(fillWithBot(host, code, 1, 200), 1);

        assertThat(bot.get("deck_name").asText()).isNotEqualTo("My Own Deck");
        assertThat(starterNames()).contains(bot.get("deck_name").asText());
    }

    @Test
    void everyFormatTheAppOffersSeatsABotWithAStarterDeckOfThatFormat() throws Exception {
        MockHttpSession host = register("Host");
        insertStarterCards();
        botDecks.seed();

        for (String format : List.of("commander", "standard", "pioneer", "modern", "pauper", "casual")) {
            String code = call(send(post("/api/tables"), Map.of("name", format, "format", format)), host, 201)
                    .at("/table/code")
                    .asText();

            JsonNode bot = botSeat(fillWithBot(host, code, 1, 200), 1);

            assertThat(bot.get("is_bot").asBoolean()).as(format).isTrue();
            assertThat(bot.get("deck_name").asText()).as(format).isIn(starterNames(format));
        }
    }

    private List<String> starterNames() {
        return BotDecks.STARTERS.stream().map(BotDecks.Starter::name).toList();
    }

    private static List<String> starterNames(String format) {
        return BotDecks.STARTERS.stream()
                .filter(starter -> starter.format().equals(format))
                .map(BotDecks.Starter::name)
                .toList();
    }

    private List<JsonNode> publicDecks(MockHttpSession reader) throws Exception {
        JsonNode listed = call(get("/api/decks").param("scope", "public"), reader, 200).get("decks");
        return StreamSupport.stream(listed.spliterator(), false).toList();
    }

    private static JsonNode botSeat(JsonNode seatsResponse, int seat) {
        for (JsonNode row : seatsResponse.get("seats")) {
            if (row.get("seat").asInt() == seat) {
                return row;
            }
        }
        throw new AssertionError("Seat " + seat + " is not listed.");
    }

    /** Inserts each card of each starter decklist once, so the catalog holds everything the decks need. */
    private void insertStarterCards() throws Exception {
        for (BotDecks.Starter starter : BotDecks.STARTERS) {
            String text = new ClassPathResource("starter-decks/" + starter.file())
                    .getContentAsString(StandardCharsets.UTF_8);
            for (DeckParser.Line line : DeckParser.parse(text)) {
                Long known = jdbc.sql("SELECT COUNT(*) FROM cards WHERE name = :name")
                        .param("name", line.name())
                        .query(Long.class)
                        .single();
                if (known == 0) {
                    insertCard(line.name());
                }
            }
        }
    }
}
