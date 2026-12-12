package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

@Timeout(value = 15, unit = TimeUnit.MINUTES)
class DeckResolverTest {

    private final ForgeRuntime runtime = EngineTestKit.runtime();
    private final DeckResolver resolver = new DeckResolver(runtime);

    @Test
    void resolvesNamedCards() {
        assertThat(resolver.ready()).isTrue();
        assertThat(resolver.find(card("Lightning Bolt", 1))).isPresent();
        assertThat(resolver.find(card("Rest in Peace", 1))).isPresent();
        assertThat(resolver.find(card("Grizzly Bears", 1))).isPresent();
    }

    @Test
    void prefersTheRequestedPrinting() {
        var byName = resolver.find(card("Lightning Bolt", 1)).orElseThrow();

        var bySetAndNumber = resolver.find(new CardRef("Lightning Bolt", byName.getEdition(), byName.getCollectorNumber(), 1));

        assertThat(bySetAndNumber).isPresent();
        assertThat(bySetAndNumber.get().getEdition()).isEqualTo(byName.getEdition());
        assertThat(bySetAndNumber.get().getCollectorNumber()).isEqualTo(byName.getCollectorNumber());
    }

    @Test
    void fallsBackToTheNameWhenTheSetIsUnknown() {
        assertThat(resolver.find(new CardRef("Lightning Bolt", "ZZZ", "1", 1))).isPresent();
    }

    @Test
    void resolvesSplitAndDoubleFacedNames() {
        assertThat(resolver.find(card("Fire // Ice", 1))).isPresent();
        assertThat(resolver.find(card("Delver of Secrets // Insectile Aberration", 1))).isPresent();
    }

    @Test
    void rejectsAFrontFaceJoinedToAnUnrelatedBack() {
        assertThat(resolver.find(card("Delver of Secrets // Lightning Bolt", 1))).isEmpty();
    }

    @Test
    void reportsUnknownNamesInDeckOrderWithoutDuplicates() {
        var deck = new DeckSpec("Unknowns",
                List.of(card("Lightning Bolt", 4), card("No Such Card", 2), card("Grizzly Bears", 4), card("Another Missing", 1)),
                List.of(card("No Such Card", 1)));

        assertThat(resolver.unresolved(deck)).containsExactly("No Such Card", "Another Missing");
    }

    @Test
    void acceptsTwoConstructedDecks() {
        resolver.check(List.of(basicDeck("A"), basicDeck("B")));
    }

    @Test
    void acceptsFourConstructedDecks() {
        resolver.check(List.of(basicDeck("A"), basicDeck("B"), basicDeck("C"), basicDeck("D")));
    }

    @Test
    void rejectsDecksBelowSevenMainboardCards() {
        var short6 = new DeckSpec("Short", List.of(card("Forest", 6)), List.of());

        UnsupportedDeck error = catchThrowableOfType(() -> resolver.check(List.of(short6, basicDeck("B"))), UnsupportedDeck.class);

        assertThat(error).isNotNull();
        assertThat(error.unresolved()).isEmpty();
    }

    @Test
    void rejectsMixingCommanderAndConstructedDecks() {
        var commanderDeck = new DeckSpec("Commander", List.of(card("Forest", 20), card("Plains", 20)),
                List.of(card("Grizzly Bears", 1)));

        UnsupportedDeck error = catchThrowableOfType(() -> resolver.check(List.of(commanderDeck, basicDeck("B"))), UnsupportedDeck.class);

        assertThat(error).isNotNull();
    }

    @Test
    void rejectsMixingKindsAcrossThreeSeats() {
        var commanderDeck = new DeckSpec("Commander", List.of(card("Forest", 20), card("Plains", 20)),
                List.of(card("Grizzly Bears", 1)));

        UnsupportedDeck error = catchThrowableOfType(
                () -> resolver.check(List.of(basicDeck("A"), commanderDeck, basicDeck("C"))), UnsupportedDeck.class);

        assertThat(error).isNotNull();
    }

    @Test
    void acceptsTwoCommanderDecksWithOneCommanderEach() {
        var first = new DeckSpec("Commander A", List.of(card("Forest", 20), card("Plains", 20)), List.of(card("Grizzly Bears", 1)));
        var second = new DeckSpec("Commander B", List.of(card("Forest", 20), card("Plains", 20)), List.of(card("Lightning Bolt", 1)));

        resolver.check(List.of(first, second));
    }

    @Test
    void rejectsMoreThanTwoCommanders() {
        var crowded = new DeckSpec("Crowded", List.of(card("Forest", 20), card("Plains", 20)),
                List.of(card("Grizzly Bears", 1), card("Lightning Bolt", 1), card("Fire // Ice", 1)));
        var second = new DeckSpec("Commander B", List.of(card("Forest", 20), card("Plains", 20)), List.of(card("Grizzly Bears", 1)));

        UnsupportedDeck error = catchThrowableOfType(() -> resolver.check(List.of(crowded, second)), UnsupportedDeck.class);

        assertThat(error).isNotNull();
    }

    @Test
    void reportsUnresolvedCardsWhenCheckingDecks() {
        var missing = new DeckSpec("Missing", List.of(card("Forest", 10), card("No Such Card", 1), card("Plains", 10)), List.of());

        UnsupportedDeck error = catchThrowableOfType(() -> resolver.check(List.of(missing, basicDeck("B"))), UnsupportedDeck.class);

        assertThat(error).isNotNull();
        assertThat(error.unresolved()).containsExactly("No Such Card");
    }

    @Test
    void reportsTheCatalogLoadTime() {
        System.out.println("TIMING catalog load: " + runtime.loadMillis().orElse(-1) + " ms");
        assertThat(runtime.loadMillis()).isPresent();
    }

    @Test
    void listsEveryScriptedCardWithItsPrintings() {
        var cards = resolver.scriptedCards();
        var byName = new java.util.HashMap<String, com.manaforge.engine.api.EngineTypes.ScriptedCard>();
        cards.forEach(card -> byName.put(card.name(), card));

        assertThat(cards).hasSizeGreaterThan(30_000);
        var lotus = byName.get("Black Lotus");
        assertThat(lotus.manaCost()).isEqualTo("{0}");
        assertThat(lotus.typeLine()).isEqualTo("Artifact");
        assertThat(lotus.oracleText()).isEqualTo("{T}, Sacrifice Black Lotus: Add three mana of any one color.");
        assertThat(lotus.printings()).extracting(p -> p.scryfallSetCode()).contains("lea", "leb", "2ed");

        var bolt = byName.get("Lightning Bolt");
        assertThat(bolt.colors()).isEqualTo("R");
        assertThat(bolt.colorIdentity()).isEqualTo("R");

        assertThat(byName.get("Fire // Ice").oracleText()).contains("Fire deals 2 damage").contains("Tap target permanent");
        var delver = byName.get("Delver of Secrets");
        assertThat(delver.oracleText()).contains("\n—\n");
        assertThat(delver.power()).isEqualTo("1");

        // Arena's rebalanced cards and the Walking Dead names Scryfall no longer lists are scripted all the same.
        assertThat(byName).containsKeys("A-Acererak the Archlich", "Rick, Steadfast Leader");
        assertThat(byName.get("A-Acererak the Archlich").printings())
                .anySatisfy(p -> assertThat(p.collectorNumber()).isEqualTo("A-87"));
    }
}
