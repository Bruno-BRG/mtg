package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.support.ApiTest;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class ScryfallCatalogUpdaterTest extends ApiTest {

    @Autowired
    private ScryfallCatalogUpdater updater;

    @Autowired
    private CardRepository cards;

    @Autowired
    private CardPrintingIndex index;

    @Test
    void addsOnlyMissingCardsForgeCanPlayAndLeavesTheRestAlone() throws Exception {
        String taiga = unique("Taiga");
        String noScript = unique("Unscripted");
        String token = unique("Goblin Token");
        String modal = unique("Front") + " // " + unique("Back");
        String taigaId = UUID.randomUUID().toString();
        String modalId = UUID.randomUUID().toString();
        catalog.missing.add(noScript);
        catalog.missing.add(modal); // Forge knows a two-faced card by its front face.

        String oracle = "[" + String.join(",",
                card(taigaId, taiga, "normal", "expansion", "Land — Mountain Forest"),
                card(UUID.randomUUID().toString(), noScript, "normal", "expansion", "Instant"),
                card(UUID.randomUUID().toString(), token, "token", "token", "Token Creature — Goblin"),
                modal(modalId, modal)) + "]";

        List<String> added = updater.addMissing(stream(oracle));

        assertThat(added).containsExactlyInAnyOrder(taiga, modal);
        CardRecord land = cards.findByScryfallId(taigaId).orElseThrow();
        assertThat(land.name()).isEqualTo(taiga);
        assertThat(land.typeLine()).isEqualTo("Land — Mountain Forest");
        assertThat(land.colorIdentity()).isEqualTo("G,R");
        assertThat(land.setCode()).isEqualTo("LEA");
        CardRecord twoFaced = cards.findByScryfallId(modalId).orElseThrow();
        assertThat(twoFaced.manaCost()).isEqualTo("{1}{U}");
        assertThat(twoFaced.oracleText()).isEqualTo("Draw a card.\n—\nScry 1.");
        assertThat(index.scryfallIdByName(taiga)).contains(taigaId);

        assertThat(updater.addMissing(stream(oracle))).isEmpty();
    }

    @Test
    void storesPrintedTokensByTheirTokenSetAndKeepsThemOutOfTheNameLookup() throws Exception {
        String knight = UUID.randomUUID().toString();
        String saga = UUID.randomUUID().toString();
        var page = JSON.readTree("""
                {"data":[
                 {"id":"%s","name":"Knight","set":"TDOM","collector_number":"1","layout":"token",
                  "image_uris":{"art_crop":"https://img/k-art.jpg","normal":"https://img/k.jpg"}},
                 {"id":"%s","name":"Incubator // Phyrexian","set":"tmom","collector_number":"2",
                  "layout":"double_faced_token","card_faces":[{"image_uris":{"art_crop":"https://img/i-art.jpg"}},{}]},
                 {"id":"","name":"Broken","set":"tx","collector_number":"9"}]}""".formatted(knight, saga));
        var tokens = new java.util.ArrayList<CardRepository.TokenPrinting>();

        ScryfallCatalogUpdater.collectTokens(page, tokens);
        cards.replaceTokenPrintings(tokens);
        index.rebuild();

        assertThat(tokens).extracting(CardRepository.TokenPrinting::setCode).containsExactly("tdom", "tmom");
        assertThat(index.scryfallId("TDOM", "1")).contains(knight);
        assertThat(index.scryfallId("tmom", "2")).contains(saga);
        assertThat(cards.findTokenByScryfallId(saga).orElseThrow().imageArtCrop()).isEqualTo("https://img/i-art.jpg");
        assertThat(index.scryfallIdByName("Knight")).as("a token name says nothing of its stats").isNotEqualTo(java.util.Optional.of(knight));
    }

    @Test
    void readsOneCardALineToo() throws Exception {
        String name = unique("Tinder Wall");
        String id = UUID.randomUUID().toString();
        String lines = card(id, name, "normal", "expansion", "Creature — Plant Wall") + "\n";

        assertThat(updater.addMissing(stream(lines))).containsExactly(name);
        assertThat(cards.findByScryfallId(id)).isPresent();
    }

    @Test
    void downloadsTheGzippedJsonLinesFileTheBulkIndexNames() throws Exception {
        var bulk = JSON.readTree("""
                {"object":"bulk_data","type":"oracle_cards",
                 "jsonl_download_uri":"https://data.scryfall.io/oracle-cards/oracle-cards.jsonl.gz"}""");
        assertThat(ScryfallCatalogUpdater.downloadUri(bulk))
                .isEqualTo("https://data.scryfall.io/oracle-cards/oracle-cards.jsonl.gz");
        assertThat(ScryfallCatalogUpdater.downloadUri(JSON.readTree("{\"download_uri\":\"https://x/a.json\"}")))
                .isEqualTo("https://x/a.json");

        String name = unique("Brain Freeze");
        String id = UUID.randomUUID().toString();
        var zipped = new java.io.ByteArrayOutputStream();
        try (var gzip = new java.util.zip.GZIPOutputStream(zipped)) {
            gzip.write((card(id, name, "normal", "expansion", "Instant") + "\n").getBytes(StandardCharsets.UTF_8));
        }

        var body = ScryfallCatalogUpdater.gunzipIfNeeded(new ByteArrayInputStream(zipped.toByteArray()));

        assertThat(updater.addMissing(body)).containsExactly(name);
        assertThat(cards.findByScryfallId(id)).isPresent();
    }

    private static String card(String id, String name, String layout, String setType, String typeLine) {
        return """
                {"id":"%s","name":"%s","layout":"%s","set_type":"%s","type_line":"%s","mana_cost":"",
                 "cmc":0,"oracle_text":"","colors":[],"color_identity":["G","R"],"rarity":"rare","set":"lea",
                 "set_name":"Limited Edition Alpha","collector_number":"283","artist":"Rob Alexander","keywords":[],
                 "image_uris":{"normal":"https://img/n.jpg","art_crop":"https://img/a.jpg"}}"""
                .formatted(id, name, layout, setType, typeLine);
    }

    private static String modal(String id, String name) {
        String[] faces = name.split(" // ");
        return """
                {"id":"%s","name":"%s","layout":"modal_dfc","set_type":"expansion","cmc":2,"color_identity":["U"],
                 "rarity":"uncommon","set":"znr","set_name":"Zendikar Rising","collector_number":"1","keywords":[],
                 "card_faces":[
                   {"name":"%s","mana_cost":"{1}{U}","type_line":"Sorcery","oracle_text":"Draw a card.",
                    "colors":["U"],"artist":"A","image_uris":{"normal":"https://img/f.jpg","art_crop":"https://img/fa.jpg"}},
                   {"name":"%s","mana_cost":"","type_line":"Land","oracle_text":"Scry 1.","colors":[],
                    "artist":"A","image_uris":{"normal":"https://img/b.jpg","art_crop":"https://img/ba.jpg"}}]}"""
                .formatted(id, name, faces[0], faces[1]);
    }

    private static ByteArrayInputStream stream(String text) {
        return new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8));
    }
}
