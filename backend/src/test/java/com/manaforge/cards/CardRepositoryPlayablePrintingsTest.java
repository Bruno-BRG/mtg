package com.manaforge.cards;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.support.ApiTest;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** The batched playable-printing lookup must agree with the one-name lookup for every name it is given. */
class CardRepositoryPlayablePrintingsTest extends ApiTest {

    @Autowired
    private CardRepository cards;

    @Autowired
    private ScryfallCatalogUpdater updater;

    @Test
    void prefersPrintingsWithAnImageAndOutsideListOnlySetsThenLowestId() {
        String name = unique("Sol Ring");
        insertPrinting(name, "Instant", "tst", "");
        insertPrinting(name, "Instant", "cmb1", "https://img/cmb1.jpg");
        insertPrinting(name, "Instant", "cmb2", "https://img/cmb2.jpg");
        insertPrinting(name, "Instant", "mb2", "https://img/mb2.jpg");
        insertPrinting(name, "Instant", "unk", "https://img/unk.jpg");
        insertPrinting(name, "Instant", "plst", "https://img/plst.jpg");
        insertPrinting(name, "Instant", "sld", "https://img/sld.jpg");
        long preferred = insertPrinting(name, "Instant", "m21", "https://img/m21.jpg");
        insertPrinting(name, "Instant", "m21", "https://img/m21-second.jpg");

        Map<String, CardRecord> found = assertBatchMatchesSingles(name);

        assertThat(found).containsOnlyKeys(name);
        assertThat(found.get(name).id()).isEqualTo(preferred);
        assertThat(cards.findPlayablePrinting(name).orElseThrow().id()).isEqualTo(preferred);
    }

    @Test
    void resolvesDoubleFacedCardsByFrontFaceAndFullName() {
        String front = unique("Fable of the Mirror-Breaker");
        String full = front + " // " + unique("Reflection of Kiki-Jiki");
        insertPrinting(full, "Instant", "plst", "");
        long preferred = insertPrinting(full, "Instant", "stx", "https://img/fable.jpg");

        Map<String, CardRecord> found = assertBatchMatchesSingles(front, full);

        assertThat(found).containsOnlyKeys(front, full);
        assertThat(found.get(front).id()).isEqualTo(preferred);
        assertThat(found.get(full).id()).isEqualTo(preferred);
    }

    @Test
    void resolvesANameThatOnlyExistsThroughCardNameAliases() {
        String name = unique("Sylvan Library");
        insertPrinting(name, "Instant", "lea", "");
        long preferred = insertPrinting(name, "Instant", "c16", "https://img/library.jpg");
        String alias = unique("La abundancia de Yucahú");
        updater.storeAliases(List.of(new CardAlias(alias, name, null)));

        Map<String, CardRecord> found = assertBatchMatchesSingles(alias);

        assertThat(found).containsOnlyKeys(alias);
        assertThat(found.get(alias).id()).isEqualTo(preferred);
    }

    @Test
    void leavesTokensAndNonGameEntriesOutOfTheMap() {
        String token = unique("Goblin Token");
        insertPrinting(token, "Token Creature - Goblin", "tst", "https://img/token.jpg");
        String emblem = unique("Emblem of the Planeswalker");
        insertPrinting(emblem, "Emblem", "tst", "https://img/emblem.jpg");
        String stickers = unique("Sticker Sheet");
        insertPrinting(stickers, "Stickers", "tst", "");

        Map<String, CardRecord> found = assertBatchMatchesSingles(token, emblem, stickers);

        assertThat(found).isEmpty();
    }

    @Test
    void leavesAnUnknownNameOutOfTheMap() {
        String unknown = unique("No Such Card");

        Map<String, CardRecord> found = assertBatchMatchesSingles(unknown);

        assertThat(found).isEmpty();
    }

    @Test
    void matchesNamesWithoutRegardToCase() {
        String name = unique("Sol Ring");
        insertPrinting(name, "Instant", "plst", "");
        long preferred = insertPrinting(name, "Instant", "m21", "https://img/sol.jpg");
        String upper = name.toUpperCase(Locale.ROOT);

        Map<String, CardRecord> found = assertBatchMatchesSingles(upper);

        assertThat(found).containsOnlyKeys(upper);
        assertThat(found.get(upper).id()).isEqualTo(preferred);
    }

    /** The batch result has the same card id as the one-name lookup for every name, and the same absences. */
    private Map<String, CardRecord> assertBatchMatchesSingles(String... names) {
        Map<String, CardRecord> batch = cards.findPlayablePrintings(List.of(names));
        for (String name : names) {
            Optional<CardRecord> single = cards.findPlayablePrinting(name);
            if (single.isPresent()) {
                assertThat(batch).containsKey(name);
                assertThat(batch.get(name).id()).as(name).isEqualTo(single.get().id());
            } else {
                assertThat(batch).doesNotContainKey(name);
            }
        }
        return batch;
    }

    private long insertPrinting(String name, String typeLine, String setCode, String imageNormal) {
        String scryfallId = UUID.randomUUID().toString();
        jdbc.sql("INSERT INTO cards (scryfall_id, name, oracle_text, type_line, set_code, image_normal) "
                        + "VALUES (:scryfallId, :name, 'Test card.', :typeLine, :setCode, :imageNormal)")
                .param("scryfallId", scryfallId)
                .param("name", name)
                .param("typeLine", typeLine)
                .param("setCode", setCode)
                .param("imageNormal", imageNormal)
                .update();
        return jdbc.sql("SELECT id FROM cards WHERE scryfall_id = :scryfallId")
                .param("scryfallId", scryfallId)
                .query(Long.class)
                .single();
    }
}
