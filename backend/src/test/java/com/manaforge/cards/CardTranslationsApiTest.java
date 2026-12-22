package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.config.ManaForgeProperties;
import com.manaforge.support.ApiTest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockHttpSession;

class CardTranslationsApiTest extends ApiTest {

    @Autowired
    private CardTranslations translations;

    @Autowired
    private ManaForgeProperties properties;

    /** The Portuguese printing of a catalog printing, and its name and text, as a Scryfall page would bring them. */
    private String translate(String scryfallId, String name, String printedName) {
        Map<String, Object> printing =
                jdbc.sql("SELECT set_code, collector_number, artist FROM cards WHERE scryfall_id = :id")
                        .param("id", scryfallId).query().singleRow();
        String translated = "pt" + scryfallId.substring(2);
        var collected = new CardTranslations.Collected();
        collected.listed = 1;
        collected.card(new CardTranslations.Translation(name, printedName, "Mágica Instantânea", "Compre um card."));
        collected.printing(new CardTranslations.Printing(printing.get("set_code").toString(),
                printing.get("collector_number").toString(), translated, name, printing.get("artist").toString()));
        translations.replace("pt", collected);
        return translated;
    }

    @Test
    void aPageOfScryfallGivesTheNewestTextOfEachCardAndFace() throws Exception {
        JsonNode page = JSON.readTree("""
                {"total_cards":4,"data":[
                  {"id":"new","name":"Opt","printed_name":"Optar","printed_type_line":"Mágica Instantânea",
                   "printed_text":"Use vidência 1.","set":"dom","collector_number":"60","image_status":"lowres"},
                  {"id":"old","name":"Opt","printed_name":"Opção","set":"inv","collector_number":"64",
                   "image_status":"missing"},
                  {"id":"two","name":"Brutal Cathar // Moonrage Brute","set":"mid","collector_number":"7",
                   "image_status":"highres_scan","card_faces":[
                     {"name":"Brutal Cathar","printed_name":"Cátaro Brutal","printed_text":"A"},
                     {"name":"Moonrage Brute","printed_name":"Bruto da Fúria Lunar","printed_text":"B"}]},
                  {"id":"none","name":"Untranslated"}]}""");
        var collected = new CardTranslations.Collected();

        ScryfallCatalogUpdater.collectTranslations(page, collected);

        assertThat(collected.cards.values()).extracting(CardTranslations.Translation::printedName).containsExactly(
                "Optar", "Cátaro Brutal", "Bruto da Fúria Lunar", "Cátaro Brutal // Bruto da Fúria Lunar");
        assertThat(collected.cards.get("brutal cathar // moonrage brute").oracleText()).isEqualTo("A\n—\nB");
        assertThat(collected.printings.values()).extracting(CardTranslations.Printing::scryfallId)
                .containsExactly("new", "two");
    }

    @Test
    void namesAndTextsAreAnsweredByEnglishName() throws Exception {
        String name = unique("Opt");
        translate(insertCard(name), name, "Optar");

        JsonNode names = call(get("/api/cards/translations/names").param("lang", "pt"), null, 200);
        assertThat(names.get("names").get(name).get(0).asText()).isEqualTo("Optar");

        JsonNode found = call(get("/api/cards/translations").param("lang", "pt")
                .param("name", name.toUpperCase(), "Unknown Card"), null, 200);
        assertThat(found.get("data")).hasSize(1);
        assertThat(found.at("/data/0/printed_name").asText()).isEqualTo("Optar");
        assertThat(found.at("/data/0/oracle_text").asText()).isEqualTo("Compre um card.");

        call(get("/api/cards/translations/names").param("lang", "xx"), null, 422);
    }

    @Test
    void searchAndImportAcceptThePrintedName() throws Exception {
        String name = unique("Opt");
        String printed = unique("Opção");
        translate(insertCard(name), name, printed);

        JsonNode found = call(get("/api/cards/search").param("q", printed.replace("çã", "ca")).param("lang", "pt"),
                null, 200);
        assertThat(found.findValuesAsText("name")).containsExactly(name);
        assertThat(call(get("/api/cards/search").param("q", printed), null, 200).get("data")).isEmpty();

        MockHttpSession owner = register("Owner");
        JsonNode imported = call(send(post("/api/decks/import"),
                Map.of("name", "Meu deck", "format", "casual", "text", "1 " + printed)), owner, 201);
        assertThat(imported.get("unresolved")).isEmpty();
    }

    @Test
    void theImageOfALanguageIsThatPrintingAndElseTheCardItself() throws Exception {
        String name = unique("Opt");
        String scryfallId = insertCard(name);
        String untranslated = insertCard(unique("Shock"));
        jdbc.sql("UPDATE cards SET collector_number = '2' WHERE scryfall_id = :id").param("id", untranslated).update();
        String translated = translate(scryfallId, name, "Optar");
        Path cache = Path.of(properties.images().cacheDir());
        Files.createDirectories(cache);
        Files.write(cache.resolve(translated + "_normal.jpg"), new byte[] {7});
        Files.write(cache.resolve(untranslated + "_normal.jpg"), new byte[] {8});

        assertThat(imageOf(scryfallId)).containsExactly(7);
        assertThat(imageOf(untranslated)).containsExactly(8);

        String large = mvc.perform(get("/api/cards/{id}/image", scryfallId).param("size", "large").param("lang", "pt"))
                .andReturn().getResponse().getHeader("Location");
        assertThat(large).startsWith("https://cards.scryfall.io/large/front/").contains(translated.toLowerCase());
    }

    @Test
    void anotherPrintingStandsInOnlyWithTheSameArt() throws Exception {
        String name = unique("Befuddle");
        String translated = translate(printing(name, "1", "Svetlin Velinov"), name, "Desconcertar");
        String sameArt = printing(name, "2", "Svetlin Velinov");
        String otherArt = printing(name, "3", "Another Artist");

        assertThat(translations.printingOf("pt", sameArt)).contains(translated);
        assertThat(translations.printingOf("pt", otherArt)).isEmpty();
        // The catalog of the test database is longer than a page, so the page starts at these printings.
        long before = jdbc.sql("SELECT id FROM cards WHERE scryfall_id = :id").param("id", sameArt)
                .query(Long.class).single() - 1;
        JsonNode copied = call(get("/api/mobile/translated-printings").param("after", String.valueOf(before)), null, 200);
        assertThat(copied.findValuesAsText("scryfall_id")).contains(sameArt).doesNotContain(otherArt);
    }

    private String printing(String name, String number, String artist) {
        String id = insertCard(name);
        jdbc.sql("UPDATE cards SET collector_number = :number, artist = :artist WHERE scryfall_id = :id")
                .param("number", number).param("artist", artist).param("id", id).update();
        return id;
    }

    @Test
    void thePhoneCopiesTextsAndPrintingsByPages() throws Exception {
        String name = unique("Opt");
        String scryfallId = insertCard(name);
        String translated = translate(scryfallId, name, "Optar");

        JsonNode cards = call(get("/api/mobile/translations"), null, 200);
        assertThat(cards.at("/cards/0/printed_name").asText()).isEqualTo("Optar");
        assertThat(cards.get("version").asLong()).isEqualTo(1);
        JsonNode end = call(get("/api/mobile/translations").param("after", cards.get("next_after").asText()), null, 200);
        assertThat(end.get("cards")).isEmpty();
        assertThat(end.get("next_after").isNull()).isTrue();

        JsonNode printings = call(get("/api/mobile/translated-printings"), null, 200);
        assertThat(printings.findValuesAsText("translated_id")).contains(translated);
    }

    private byte[] imageOf(String scryfallId) throws Exception {
        return mvc.perform(get("/api/cards/{id}/image", scryfallId).param("lang", "pt")).andReturn().getResponse()
                .getContentAsByteArray();
    }
}
