package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.util.LinkedHashMap;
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
        updater.storeAliases(Map.of(flavor, library));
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
        updater.storeAliases(Map.of(flavor, library));

        String withoutAccent = flavor.replace("ú", "u").substring("La ".length());
        JsonNode found = call(get("/api/cards/search").param("q", withoutAccent), null, 200);

        assertThat(found.findValuesAsText("name")).containsExactly(library);
    }

    @Test
    void readsFlavorNamesOfCardsAndFacesFromAScryfallSearchPage() throws Exception {
        JsonNode page = JSON.readTree("""
                {"object":"list","has_more":false,"data":[
                  {"name":"Sylvan Library","flavor_name":"La abundancia de Yucahú"},
                  {"name":"Brutal Cathar // Moonrage Brute","card_faces":[
                    {"name":"Brutal Cathar","flavor_name":"Cathar Front"},{"name":"Moonrage Brute"}]},
                  {"name":"Plain Card"}]}""");
        Map<String, String> aliases = new LinkedHashMap<>();

        ScryfallCatalogUpdater.collectAliases(page, aliases);

        assertThat(aliases).containsExactly(
                Map.entry("La abundancia de Yucahú", "Sylvan Library"), Map.entry("Cathar Front", "Brutal Cathar"));
    }
}
