package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.engine.api.EngineTypes.ScriptedCard;
import com.manaforge.engine.api.EngineTypes.ScriptedPrinting;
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
    void aReversiblePrintingIsItsFrontFace() throws Exception {
        var reversible = JSON.readTree("""
                {"id":"r1","name":"Ghalta, Primal Hunger // Ghalta, Primal Hunger","layout":"reversible_card",
                 "set":"sld","cmc":12,"card_faces":[
                   {"name":"Ghalta, Primal Hunger","mana_cost":"{10}{G}{G}","type_line":"Legendary Creature",
                    "oracle_text":"Trample","image_uris":{"normal":"front.jpg"}},
                   {"name":"Ghalta, Primal Hunger","mana_cost":"{10}{G}{G}","type_line":"Legendary Creature",
                    "oracle_text":"Trample","image_uris":{"normal":"back.jpg"}}]}
                """);

        var card = ScryfallCatalogUpdater.oneCard(reversible);

        assertThat(card.path("name").asText()).isEqualTo("Ghalta, Primal Hunger");
        assertThat(card.path("id").asText()).isEqualTo("r1");
        assertThat(card.path("oracle_text").asText()).isEqualTo("Trample");
        assertThat(card.path("image_uris").path("normal").asText()).isEqualTo("front.jpg");
        assertThat(card.has("card_faces")).isFalse();
        var split = JSON.readTree("""
                {"id":"s1","name":"Fire // Ice","layout":"split","card_faces":[{"name":"Fire"},{"name":"Ice"}]}""");
        assertThat(ScryfallCatalogUpdater.oneCard(split)).isSameAs(split);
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

    @Test
    void addsArenaOnlyCardsForgeCanPlay() throws Exception {
        String name = unique("Absorb Energy");
        String id = UUID.randomUUID().toString();

        assertThat(updater.addMissing(stream(card(id, name, "normal", "alchemy", "Instant")))).containsExactly(name);
    }

    @Test
    void addsEveryScriptedCardTheCatalogLacksFromItsPrintingASpellingOrTheScriptAlone() throws Exception {
        String rick = unique("Rick, Steadfast Leader");
        String greymond = unique("Greymond, Avacyn's Stalwart");
        String rickPrinting = UUID.randomUUID().toString();
        String colon = unique("Ratonhnhake:ton");
        String colonPrinting = UUID.randomUUID().toString();
        String original = unique("Goldspan Dragon");
        String rebalanced = "A-" + original;
        String avatar = unique("Birds of Paradise Avatar");
        String known = unique("Known Card");
        String borg = unique("Borg Queen, One Who Is Many");
        String artCard = UUID.randomUUID().toString();
        updater.addMissing(stream(card(UUID.randomUUID().toString(), original, "normal", "expansion", "Creature")
                + "\n" + card(UUID.randomUUID().toString(), known, "normal", "expansion", "Instant")));
        catalog.scripted.add(scripted(rick, "Legendary Creature — Human Soldier", "sld", "1784"));
        catalog.scripted.add(scripted(colon, "Legendary Creature — Human Assassin", "acr", "999"));
        catalog.scripted.add(scripted(rebalanced, "Creature — Dragon", "afr", "A-139"));
        catalog.scripted.add(scripted(avatar, "Vanguard", "pvan", "1"));
        catalog.scripted.add(scripted(known, "Instant", "lea", "1"));
        catalog.scripted.add(scripted(borg, "Legendary Artifact Creature — Borg Noble", "trc", "131"));
        String printings = String.join("\n",
                """
                {"id":"%s","name":"%s","printed_name":"%s","lang":"en","layout":"normal","set_type":"box",
                 "type_line":"Legendary Creature — Human Soldier","set":"sld","set_name":"Secret Lair Drop",
                 "collector_number":"1784","rarity":"rare","artist":"Ryan Pancoast","color_identity":["W"],
                 "image_uris":{"normal":"https://img/rick.jpg","art_crop":"https://img/rick-art.jpg"}}"""
                        .formatted(rickPrinting, greymond, rick).replace("\n", " "),
                card(colonPrinting, colon.replace(":", "\uA789"), "normal", "draft_innovation", "Legendary Creature")
                        .replace("\n", " "),
                card(artCard, borg + " // " + borg, "art_series", "memorabilia", "Card // Card").replace("\n", " "));

        var pass = updater.addScripted(stream(printings));

        assertThat(pass.added()).containsExactlyInAnyOrder(rick, colon, rebalanced, borg);
        assertThat(cards.findByScryfallId(artCard)).as("an art card is not the card").isEmpty();
        CardRecord borgRow = cards.findByNameOrFrontFace(borg.toLowerCase(java.util.Locale.ROOT)).orElseThrow();
        assertThat(borgRow.setCode()).isEqualTo("TRC");
        assertThat(UUID.fromString(borgRow.scryfallId()).version())
                .as("a script-only card has a name-made UUID v3 id, which phones skip for images")
                .isEqualTo(3);
        CardRecord rickRow = cards.findByScryfallId(rickPrinting).orElseThrow();
        assertThat(rickRow.name()).as("Forge plays it by this name").isEqualTo(rick);
        assertThat(rickRow.oracleText()).isEqualTo("Text of " + rick);
        assertThat(rickRow.setCode()).isEqualTo("SLD");
        assertThat(rickRow.imageNormal()).isEqualTo("https://img/rick.jpg");
        assertThat(cards.findByScryfallId(colonPrinting).orElseThrow().name()).isEqualTo(colon);
        CardRecord arena = cards.findByNameOrFrontFace(rebalanced.toLowerCase(java.util.Locale.ROOT)).orElseThrow();
        assertThat(arena.setCode()).isEqualTo("AFR");
        assertThat(arena.collectorNumber()).isEqualTo("A-139");
        assertThat(arena.imageArtCrop()).as("the original card's art").isEqualTo("https://img/a.jpg");
        assertThat(arena.imageNormal()).isEmpty();
        assertThat(cards.findByNameOrFrontFace(avatar.toLowerCase(java.util.Locale.ROOT))).isEmpty();
        assertThat(pass.printedNames().get(rick).name()).isEqualTo(greymond);

        assertThat(updater.addScripted(stream(printings)).added()).as("a second run adds nothing").isEmpty();
    }

    @Test
    void addsEveryOtherPrintingOfACardButSearchShowsTheCardOnce() throws Exception {
        String lotus = unique("Black Lotus");
        String first = UUID.randomUUID().toString();
        String reprint = UUID.randomUUID().toString();
        String artCard = UUID.randomUUID().toString();
        updater.addMissing(stream(card(first, lotus, "normal", "masters", "Artifact")));
        String printings = String.join("\n",
                card(first, lotus, "normal", "masters", "Artifact").replace("\n", " "),
                card(reprint, lotus, "normal", "core", "Artifact").replace("\n", " ").replace("\"283\"", "\"232\""),
                card(artCard, lotus + " // " + lotus, "art_series", "memorabilia", "Card // Card").replace("\n", " "));

        var pass = updater.addScripted(stream(printings));

        assertThat(pass.printings()).isEqualTo(1);
        assertThat(cards.printingsOf(lotus)).extracting(CardRecord::scryfallId).containsExactly(first, reprint);
        assertThat(cards.findPlayablePrinting(lotus).orElseThrow().scryfallId())
                .as("a name still means the printing it meant").isEqualTo(first);
        assertThat(index.scryfallId("LEA", "232")).contains(reprint);
        assertThat(cards.search(lotus.toLowerCase(java.util.Locale.ROOT), "", 10, 0)).extracting(found -> found.card().scryfallId())
                .containsExactly(first);
        assertThat(cards.countMatching(lotus.toLowerCase(java.util.Locale.ROOT), "")).isEqualTo(1);
        assertThat(updater.addScripted(stream(printings)).printings()).isZero();
    }

    private static ScriptedCard scripted(String name, String typeLine, String set, String number) {
        return new ScriptedCard(name, "{2}{R}", 3, typeLine, "Text of " + name, "R", "R", "2", "2", null,
                List.of(new ScriptedPrinting(set.toUpperCase(java.util.Locale.ROOT), set, "Set " + set, number, "R",
                        "Artist")));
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
