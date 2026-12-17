package com.manaforge.decks;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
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
    void importResolvesAliasesAndFrontFacesInTheSamePass() throws Exception {
        MockHttpSession owner = register("Owner");
        String library = unique("Sylvan Library");
        insertCard(library);
        String alias = unique("La abundancia");
        jdbc.sql("INSERT INTO card_name_aliases (lower_alias, alias, name, updated_at) "
                        + "VALUES (:key, :alias, :name, :now)")
                .param("key", alias.toLowerCase(Locale.ROOT))
                .param("alias", alias)
                .param("name", library)
                .param("now", LocalDateTime.now())
                .update();
        String front = unique("Fire");
        String back = unique("Ice");
        insertCard(front + " // " + back);
        String missing = unique("Nonexistent");

        JsonNode imported = call(
                send(post("/api/decks/import"), Map.of(
                        "name", "Batched",
                        "format", "commander",
                        "text", "1 " + alias + "\n1 " + front + "\n1 " + missing)),
                owner,
                201);

        assertThat(imported.get("imported").asInt()).isEqualTo(2);
        assertThat(imported.at("/unresolved/0").asText()).isEqualTo(missing);
        JsonNode cards = call(get("/api/decks/{id}", imported.at("/deck/id").asLong()), owner, 200).get("cards");
        List<String> names = new ArrayList<>();
        cards.forEach(card -> names.add(card.at("/card/name").asText()));
        assertThat(names).containsExactlyInAnyOrder(library, front + " // " + back);
    }

    @Test
    void thePublicListStopsAtTwoHundredDecks() throws Exception {
        MockHttpSession owner = register("Owner");
        long userId = jdbc.sql("SELECT MAX(id) FROM users").query(Long.class).single();
        for (int i = 0; i < DeckRepository.PUBLIC_DECK_LIMIT + 5; i++) {
            jdbc.sql("INSERT INTO decks (user_id, name, format, description, is_public, created_at, updated_at) "
                            + "VALUES (:userId, :name, 'commander', '', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
                    .param("userId", userId)
                    .param("name", "Public " + UUID.randomUUID())
                    .update();
        }

        JsonNode decks = call(get("/api/decks").param("scope", "public"), owner, 200).get("decks");

        assertThat(decks).hasSize(DeckRepository.PUBLIC_DECK_LIMIT);
    }

    @Test
    void importRefusesAListFormatItDoesNotRead() throws Exception {
        MockHttpSession owner = register("Owner");

        JsonNode refused = call(
                send(post("/api/decks/import"), Map.of(
                        "name", "Blue",
                        "format", "commander",
                        "list_format", "spreadsheet",
                        "text", "1 Counterspell")),
                owner,
                422);

        assertThat(refused.at("/errors/list_format/0").asText()).isNotBlank();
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
        setDeckPublic(owner, open, true);

        JsonNode publicDecks = call(get("/api/decks").param("scope", "public"), reader, 200).get("decks");
        assertThat(ids(publicDecks)).contains(open).doesNotContain(closed);

        JsonNode ownDecks = call(get("/api/decks"), reader, 200).get("decks");
        assertThat(ids(ownDecks)).doesNotContain(open, closed);
    }

    @Test
    void newDecksAreHiddenFromOthersUntilTheOwnerPublishesThem() throws Exception {
        MockHttpSession owner = register("Owner");
        MockHttpSession other = register("Other");
        String card = unique("Ponder");
        insertCard(card);
        long imported = importDeck(owner, "Imported", card);
        long created = call(send(post("/api/decks"), Map.of("name", "Created", "format", "commander")), owner, 201)
                .at("/deck/id").asLong();

        for (long deck : List.of(imported, created)) {
            assertThat(call(get("/api/decks/{id}", deck), owner, 200).at("/deck/is_public").asBoolean()).isFalse();
            call(get("/api/decks/{id}", deck), other, 404);
        }

        setDeckPublic(owner, imported, true);
        call(get("/api/decks/{id}", imported), other, 200);
    }

    @Test
    void deckSleeveAndPlaymatMustBeStylesTheAppDraws() throws Exception {
        MockHttpSession owner = register("Owner");
        String card = unique("Plains");
        insertCard(card);
        long deck = importDeck(owner, "Styled", card);

        JsonNode refused = call(send(patch("/api/decks/{id}", deck), Map.of("sleeve_style", "rainbow-cat")), owner, 422);
        assertThat(refused.at("/errors/sleeve_style").isArray()).isTrue();
        call(send(patch("/api/decks/{id}", deck), Map.of("playmat_style", "")), owner, 422);

        JsonNode saved = call(
                send(patch("/api/decks/{id}", deck), Map.of("sleeve_style", "obsidian-dragon", "playmat_style", "molten-forge")),
                owner,
                200);
        assertThat(saved.at("/deck/sleeve_style").asText()).isEqualTo("obsidian-dragon");
        assertThat(saved.at("/deck/playmat_style").asText()).isEqualTo("molten-forge");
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

    @Test
    void aCardOverTheFormatsCopyLimitIsRefusedAndNotSaved() throws Exception {
        MockHttpSession owner = register("Owner");
        String card = unique("Sol Ring");
        String scryfallId = insertCard(card);
        long deck = importDeck(owner, "Ring", card);
        catalog.cardProblems.add(card + ": 2 copies, the Commander limit is 1.");

        JsonNode refused = call(
                send(post("/api/decks/{id}/cards", deck), Map.of("scryfall_id", scryfallId, "quantity", 1)),
                owner,
                422);

        assertThat(refused.at("/errors/cards/0").asText()).isEqualTo(card + ": 2 copies, the Commander limit is 1.");
        JsonNode detail = call(get("/api/decks/{id}", deck), owner, 200);
        assertThat(detail.at("/cards/0/quantity").asInt()).isEqualTo(1);
    }

    @Test
    void aFormatChangeIsRefusedWhenTheCardsBreakTheNewFormat() throws Exception {
        MockHttpSession owner = register("Owner");
        String card = unique("Ponder");
        insertCard(card);
        long deck = importDeck(owner, "Pool", card);
        catalog.cardProblems.add(card + " is not legal in Standard.");

        JsonNode refused = call(send(patch("/api/decks/{id}", deck), Map.of("format", "standard")), owner, 422);

        assertThat(refused.at("/errors/cards/0").asText()).isEqualTo(card + " is not legal in Standard.");
        assertThat(call(get("/api/decks/{id}", deck), owner, 200).at("/deck/format").asText()).isEqualTo("commander");
    }

    @Test
    void anUnknownFormatIsRefused() throws Exception {
        MockHttpSession owner = register("Owner");

        call(send(post("/api/decks"), Map.of("name", "Odd", "format", "legacy")), owner, 422);
    }

    @Test
    void theDetailSaysWhetherTheDeckFollowsItsFormat() throws Exception {
        MockHttpSession owner = register("Owner");
        String card = unique("Counterspell");
        insertCard(card);
        long deck = importDeck(owner, "Rules", card);
        catalog.deckProblems.add("This deck should have at least 99 cards.");

        JsonNode detail = call(get("/api/decks/{id}", deck), owner, 200);

        assertThat(detail.at("/legality/legal").asBoolean()).isFalse();
        assertThat(detail.at("/legality/problems/0").asText()).isEqualTo("This deck should have at least 99 cards.");
    }

    @Test
    void aDeckInAFormatItDoesNotKnowIsReportedAsNotChecked() throws Exception {
        MockHttpSession owner = register("Owner");
        String card = unique("Counterspell");
        insertCard(card);
        long deck = importDeck(owner, "Legacy", card);
        jdbc.sql("UPDATE decks SET format = 'constructed' WHERE id = :id").param("id", deck).update();

        JsonNode detail = call(get("/api/decks/{id}", deck), owner, 200);

        assertThat(detail.at("/legality/legal").asBoolean()).isFalse();
        assertThat(detail.at("/legality/problems/0").asText()).contains("'constructed'");
    }

    @Test
    void printingsListEveryPrintingOfACardAndTheDeckLineCanSwitchArt() throws Exception {
        MockHttpSession owner = register("Owner");
        String card = unique("Lightning Bolt");
        String first = insertCard(card);
        String second = insertCard(card);
        long deck = importDeck(owner, "Bolts", card);

        JsonNode printings = call(get("/api/cards/{scryfallId}/printings", first), owner, 200).get("data");
        assertThat(printings).hasSize(2);

        JsonNode detail = call(get("/api/decks/{id}", deck), owner, 200);
        long line = detail.at("/cards/0/id").asLong();
        assertThat(detail.at("/cards/0/card/scryfall_id").asText()).isEqualTo(first);

        JsonNode swapped = call(
                send(patch("/api/decks/{id}/cards/{deckCardId}", deck, line), Map.of("scryfall_id", second)),
                owner,
                200);
        assertThat(swapped.at("/card/card/scryfall_id").asText()).isEqualTo(second);
        assertThat(swapped.at("/card/card/name").asText()).isEqualTo(card);
        assertThat(swapped.at("/card/quantity").asInt()).isEqualTo(1);
    }

    @Test
    void aDeckLineCannotSwitchToADifferentCard() throws Exception {
        MockHttpSession owner = register("Owner");
        String card = unique("Shock");
        insertCard(card);
        String other = insertCard(unique("Bolt"));
        long deck = importDeck(owner, "Shocks", card);
        long line = call(get("/api/decks/{id}", deck), owner, 200).at("/cards/0/id").asLong();

        JsonNode refused = call(
                send(patch("/api/decks/{id}/cards/{deckCardId}", deck, line), Map.of("scryfall_id", other)),
                owner,
                422);
        assertThat(refused.at("/errors/scryfall_id/0").asText()).isNotBlank();
    }

    @Test
    void copyingAPublicDeckCreatesAPrivateCopyOwnedByTheCaller() throws Exception {
        MockHttpSession owner = register("Owner");
        MockHttpSession reader = register("Reader");
        String commander = unique("Atraxa");
        String card = unique("Sol Ring");
        insertCard(commander);
        insertCard(card);
        long source = call(send(post("/api/decks/import"), Map.of(
                        "name", "Shared Deck",
                        "format", "commander",
                        "text", "1 " + commander + "\n2 " + card)),
                owner,
                201).at("/deck/id").asLong();
        long line = call(get("/api/decks/{id}", source), owner, 200).at("/cards/0/id").asLong();
        call(send(patch("/api/decks/{id}/cards/{deckCardId}", source, line),
                Map.of("finish", "foil", "zone", "commander")), owner, 200);
        call(send(patch("/api/decks/{id}", source),
                Map.of("description", "A shared list", "is_public", true, "sleeve_style", "obsidian-dragon")),
                owner, 200);

        JsonNode copied = call(csrfPost("/api/decks/{id}/copy", source), reader, 201);
        long copyId = copied.at("/deck/id").asLong();

        assertThat(copyId).isNotEqualTo(source);
        assertThat(copied.at("/deck/name").asText()).isEqualTo("Shared Deck (copy)");
        assertThat(copied.at("/deck/format").asText()).isEqualTo("commander");
        assertThat(copied.at("/deck/description").asText()).isEqualTo("A shared list");
        assertThat(copied.at("/deck/sleeve_style").asText()).isEqualTo("obsidian-dragon");
        assertThat(copied.at("/deck/is_public").asBoolean()).isFalse();
        JsonNode detail = call(get("/api/decks/{id}", copyId), reader, 200);
        assertThat(detail.at("/can_edit").asBoolean()).isTrue();
        assertThat(detail.at("/owner_name").asText()).isEqualTo("Reader");
        List<String> names = new ArrayList<>();
        detail.get("cards").forEach(item -> names.add(item.at("/card/name").asText()));
        assertThat(names).containsExactlyInAnyOrder(commander, card);
        JsonNode copiedLines = detail.get("cards");
        int total = 0;
        for (JsonNode copiedLine : copiedLines) {
            total += copiedLine.get("quantity").asInt();
            if (copiedLine.at("/card/name").asText().equals(commander)) {
                assertThat(copiedLine.get("zone").asText()).isEqualTo("commander");
                assertThat(copiedLine.get("finish").asText()).isEqualTo("foil");
            }
        }
        assertThat(total).isEqualTo(3);
        call(get("/api/decks/{id}", copyId), owner, 404);
        call(csrfPost("/api/decks/{id}/copy", source), null, 401);
    }

    @Test
    void aPrivateDeckCannotBeCopiedBySomeoneElseButItsOwnerCanCopyIt() throws Exception {
        MockHttpSession owner = register("Owner");
        MockHttpSession other = register("Other");
        String card = unique("Ponder");
        insertCard(card);
        long source = importDeck(owner, "Private List", card);

        call(csrfPost("/api/decks/{id}/copy", source), other, 404);
        JsonNode copy = call(csrfPost("/api/decks/{id}/copy", source), owner, 201);
        assertThat(copy.at("/deck/name").asText()).isEqualTo("Private List (copy)");
        assertThat(copy.at("/deck/is_public").asBoolean()).isFalse();
    }

    private static List<Long> ids(JsonNode decks) {
        List<Long> ids = new ArrayList<>();
        decks.forEach(summary -> ids.add(summary.at("/deck/id").asLong()));
        return ids;
    }
}
