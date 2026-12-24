package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.support.ApiTest;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The card search's filters. Every name here ends in one mark, so a search with it sees these cards alone. */
class CardSearchFiltersApiTest extends ApiTest {

    private String mark;

    @BeforeEach
    void cards() {
        mark = UUID.randomUUID().toString().substring(0, 8);
        card("Dragon", "Legendary Creature — Dragon", "Flying", "R,U", "R,U", "mythic", 6);
        card("Whelp", "Creature — Dragon", "Flying", "R", "R", "common", 2);
        card("Bolt", "Instant", "Deals 3 damage.", "R", "R", "common", 1);
        card("Rock", "Artifact", "{T}: Add {C}{C}.", "", "", "uncommon", 1);
        card("Tundra", "Land — Plains Island", "({T}: Add {W} or {U}.)", "", "U,W", "rare", 0);
        card("Walker", "Legendary Planeswalker — Test", "Walker can be your commander.", "W", "W", "mythic", 4);
        card("Hidden", "Creature — Human // Legendary Creature — Demon", "", "B", "B", "rare", 3);
        card("Emblem", "Emblem", "Dragon", "R", "R", "mythic", 0);
    }

    @Test
    void filtersByTypeColourRarityAndCost() throws Exception {
        found("t:dragon", "Dragon", "Whelp");
        found("t:dragon r:mythic", "Dragon");
        found("t:instant mv<=2", "Bolt");
        found("t:instant cmc>1");
        found("c:ur", "Dragon");
        found("c:red", "Bolt", "Dragon", "Whelp");
        found("c=r", "Bolt", "Whelp");
        found("c:colorless", "Rock", "Tundra");
        found("c:multicolor", "Dragon");
        found("id<=ur t:creature", "Dragon", "Whelp");
        found("id=2", "Dragon", "Tundra");
        found("c>r", "Dragon");
        found("c<ur mv>0", "Bolt", "Rock", "Whelp");
        found("r>=rare", "Dragon", "Hidden", "Tundra", "Walker");
        found("r:u", "Rock");
        found("t:\"dragon\" -r:mythic", "Whelp");
    }

    @Test
    void thePagesQuickFiltersFindTheirCards() throws Exception {
        found("is:commander", "Dragon", "Walker");
        found("t:artifact -t:creature -t:land o:\"{T}: Add\"", "Rock");
        found("t:land id=2 o:\"} or {\"", "Tundra");
        found("t:planeswalker", "Walker");
    }

    @Test
    void aTermThatIsNoFilterIsPartOfTheName() throws Exception {
        insertCard("Circle: Red " + mark);
        insertCard("Ezio:ton " + mark);

        found("circle: red", "Circle: Red");
        found("ezio:ton", "Ezio:ton");
        found("order:edhrec");
        found("mv<=many");
        found("c:purple");
    }

    @Test
    void filtersAloneListTheMostReprintedFirst() throws Exception {
        for (int i = 0; i < 3; i++) {
            card("Whelp", "Creature — " + mark, "Flying", "R", "R", "common", 2);
        }
        String type = "Creature — " + mark;
        card("Aardvark", type, "", "G", "G", "common", 2);
        jdbc.sql("UPDATE cards SET type_line = :type WHERE name = :name").param("type", type)
                .param("name", "Whelp " + mark).update();

        JsonNode body = call(get("/api/cards/search").param("q", "t:" + mark), null, 200);

        assertThat(body.get("data").findValuesAsText("name")).containsExactly("Whelp " + mark, "Aardvark " + mark);
        assertThat(body.at("/meta/total").asInt()).isEqualTo(2);
    }

    /** Searches these filters among this test's cards and checks which come back, and that the total agrees. */
    private void found(String filters, String... names) throws Exception {
        JsonNode body = call(get("/api/cards/search").param("q", filters + " " + mark), null, 200);
        assertThat(body.get("data").findValuesAsText("name")).as(filters)
                .containsExactlyInAnyOrderElementsOf(List.of(names).stream().map(name -> name + " " + mark).toList());
        assertThat(body.at("/meta/total").asInt()).as(filters).isEqualTo(names.length);
    }

    private void card(String name, String type, String text, String colors, String identity, String rarity, int cmc) {
        String id = insertCardWithKeywords(name + " " + mark, "", text);
        jdbc.sql("UPDATE cards SET type_line = :type, colors = :colors, color_identity = :identity, rarity = :rarity, "
                        + "cmc = :cmc WHERE scryfall_id = :id")
                .param("type", type)
                .param("colors", colors)
                .param("identity", identity)
                .param("rarity", rarity)
                .param("cmc", cmc)
                .param("id", id)
                .update();
    }
}
