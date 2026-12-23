package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpSession;

/** A printing's flavor name, such as a Secret Lair's, stands for the card's own name in imports and searches. */
class CardNameAliasApiTest extends ApiTest {

    @Autowired
    private ScryfallCatalogUpdater updater;

    @Test
    void importAcceptsAFlavorNameAsTheCardItNames() throws Exception {
        String library = unique("Sylvan Library");
        insertCard(library);
        String flavor = unique("La abundancia de Yucahú");
        updater.storeAliases(List.of(new CardAlias(flavor, library, null)));
        MockHttpSession owner = register("Owner");

        JsonNode imported = call(
                send(post("/api/decks/import"), Map.of(
                        "name", "Muad'Dib",
                        "format", "casual",
                        "text", "1 " + flavor + "\n1 " + flavor.toUpperCase().replace("Ú", "U"))),
                owner,
                201);

        assertThat(imported.get("unresolved")).isEmpty();
        long deck = imported.at("/deck/id").asLong();
        JsonNode shown = call(get("/api/decks/{id}", deck), owner, 200);
        assertThat(shown.findValuesAsText("name")).contains(library);
    }

    @Test
    void searchFindsACardByItsFlavorName() throws Exception {
        String library = unique("Sylvan Library");
        insertCard(library);
        String flavor = unique("La abundancia de Yucahú");
        updater.storeAliases(List.of(new CardAlias(flavor, library, null)));

        String withoutAccent = flavor.replace("ú", "u").substring("La ".length());
        JsonNode found = call(get("/api/cards/search").param("q", withoutAccent), null, 200);

        assertThat(found.findValuesAsText("name")).containsExactly(library);
    }

    @Test
    void readsFlavorNamesOfCardsAndFacesFromAScryfallSearchPage() throws Exception {
        JsonNode page = JSON.readTree("""
                {"object":"list","has_more":false,"data":[
                  {"id":"lib","name":"Sylvan Library","flavor_name":"La abundancia de Yucahú"},
                  {"id":"cathar","name":"Brutal Cathar // Moonrage Brute","card_faces":[
                    {"name":"Brutal Cathar","flavor_name":"Cathar Front"},{"name":"Moonrage Brute"}]},
                  {"name":"Plain Card"}]}""");
        Map<String, CardAlias> aliases = new LinkedHashMap<>();

        ScryfallCatalogUpdater.collectAliases(page, aliases);

        assertThat(aliases.values()).containsExactly(new CardAlias("La abundancia de Yucahú", "Sylvan Library", "lib"),
                new CardAlias("Cathar Front", "Brutal Cathar", "cathar"));
    }

    @Test
    void aFlavorNameMeansThePrintingThatCarriesIt() throws Exception {
        String forge = unique("Darksteel Forge");
        String first = insertCard(forge);
        String box = insertCard(forge);
        String flavor = unique("Pain Box");
        updater.storeAliases(List.of(new CardAlias(flavor, forge, box)));

        JsonNode byFlavor = call(get("/api/cards/search").param("q", flavor), null, 200).at("/data");
        assertThat(byFlavor).hasSize(1);
        assertThat(byFlavor.at("/0/scryfall_id").asText()).isEqualTo(box);
        assertThat(byFlavor.at("/0/flavor_name").asText()).isEqualTo(flavor);
        assertThat(byFlavor.at("/0/name").asText()).isEqualTo(forge);

        JsonNode byName = call(get("/api/cards/search").param("q", forge), null, 200).at("/data");
        assertThat(byName.at("/0/scryfall_id").asText()).isEqualTo(first);
        assertThat(byName.get(0).has("flavor_name")).isFalse();

        MockHttpSession owner = register("Owner");
        long deck = importDeckText(owner, "Arrakis", "1 " + flavor);
        JsonNode shown = call(get("/api/decks/{id}", deck), owner, 200);
        assertThat(shown.findValuesAsText("scryfall_id")).contains(box).doesNotContain(first);

        JsonNode copied = call(get("/api/mobile/aliases"), null, 200).at("/aliases/0");
        assertThat(copied.at("/alias").asText()).isEqualTo(flavor);
        assertThat(copied.at("/scryfall_id").asText()).isEqualTo(box);
    }

    @Test
    void aFlavorNameOnTheBackFaceFindsTheCard() throws Exception {
        String front = unique("Hidden Guest");
        String back = unique("Revealed Guest");
        String id = insertCard(front + " // " + back);
        String flavor = unique("Dracula");
        updater.storeAliases(List.of(new CardAlias(flavor, back, id)));

        JsonNode found = call(get("/api/cards/search").param("q", flavor), null, 200);

        assertThat(found.at("/data/0/scryfall_id").asText()).isEqualTo(id);
        assertThat(found.at("/meta/total").asLong()).isEqualTo(1);
    }

    @Test
    void anEllipsisMatchesHoweverItIsWritten() throws Exception {
        String spaced = unique("All Good") + " . . .";
        String dotted = unique("Strange Oil") + "...";
        insertCard(spaced);
        insertCard(dotted);
        MockHttpSession owner = register("Owner");
        for (String card : List.of(spaced, dotted)) {
            String stem = card.replaceAll("[ .]+$", "");
            for (String written : List.of(stem + "...", stem + " . . .", stem + "…")) {
                assertThat(call(get("/api/cards/search").param("q", written), null, 200).findValuesAsText("name"))
                        .as(written).containsExactly(card);
                JsonNode imported = call(send(post("/api/decks/import"),
                        Map.of("name", "Dots", "format", "casual", "text", "1 " + written)), owner, 201);
                assertThat(imported.get("unresolved")).as(written).isEmpty();
            }
        }
    }
}
