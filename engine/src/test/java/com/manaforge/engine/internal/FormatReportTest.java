package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Timeout(value = 15, unit = TimeUnit.MINUTES)
class FormatReportTest {

    private final DeckResolver resolver = new DeckResolver(EngineTestKit.runtime());

    private static DeckLines main(CardRef... cards) {
        return new DeckLines(List.of(cards), List.of(), List.of());
    }

    private static DeckLines commanderDeck(CardRef commander, CardRef... cards) {
        return new DeckLines(List.of(cards), List.of(), List.of(commander));
    }

    @Test
    void aSixtyCardModernDeckWithFourCopiesIsLegal() {
        FormatReport report = resolver.formatReport("modern", main(card("Mountain", 56), card("Lightning Bolt", 4)));

        assertThat(report.format()).isEqualTo("Modern");
        assertThat(report.legal()).isTrue();
    }

    @Test
    void aFifthCopyBreaksTheConstructedLimit() {
        FormatReport report = resolver.formatReport("modern", main(card("Mountain", 55), card("Lightning Bolt", 5)));

        assertThat(report.cardProblems()).contains("Lightning Bolt: 5 copies, the Modern limit is 4.");
        assertThat(report.legal()).isFalse();
    }

    @Test
    void copiesInTheSideboardCountTowardTheLimit() {
        var deck = new DeckLines(List.of(card("Mountain", 56), card("Lightning Bolt", 3)),
                List.of(card("Lightning Bolt", 2)), List.of());

        FormatReport report = resolver.formatReport("modern", deck);

        assertThat(report.cardProblems()).contains("Lightning Bolt: 5 copies, the Modern limit is 4.");
    }

    @Test
    void pauperUsesTheConstructedLimitNotForgesOneCopyPauperDeck() {
        FormatReport report = resolver.formatReport("pauper", main(card("Mountain", 55), card("Lightning Bolt", 5)));

        assertThat(report.format()).isEqualTo("Pauper");
        assertThat(report.cardProblems()).contains("Lightning Bolt: 5 copies, the Pauper limit is 4.");
    }

    @Test
    void basicLandsHaveNoCopyLimit() {
        FormatReport report = resolver.formatReport("modern", main(card("Mountain", 60)));

        assertThat(report.legal()).isTrue();
    }

    @Test
    void aCardOutsideTheFormatIsReportedByName() {
        FormatReport report = resolver.formatReport("modern", main(card("Mountain", 59), card("Black Lotus", 1)));

        assertThat(report.cardProblems()).contains("Black Lotus is not legal in Modern.");
    }

    @Test
    void aConstructedDeckNeedsSixtyCards() {
        FormatReport report = resolver.formatReport("modern", main(card("Mountain", 40)));

        assertThat(report.cardProblems()).isEmpty();
        assertThat(report.deckProblems()).containsExactly("This deck should have at least 60 cards.");
        assertThat(report.legal()).isFalse();
    }

    @Test
    void cardsForgeDoesNotKnowAreNamedInsteadOfMiscounted() {
        FormatReport report = resolver.formatReport("modern", main(card("Mountain", 60), card("No Such Card", 10)));

        assertThat(report.cardProblems()).isEmpty();
        assertThat(report.deckProblems()).contains("Forge does not know No Such Card.");
        assertThat(report.legal()).isFalse();
    }

    @Test
    void basicLandsOfAnyColourFitAnyCommander() {
        FormatReport report = resolver.formatReport("commander",
                commanderDeck(card("Zurgo Helmsmasher", 1), card("Mountain", 50), card("Forest", 49)));

        assertThat(report.problems()).isEmpty();
    }

    @Test
    void aSingletonCommanderDeckWithOneCommanderIsLegal() {
        FormatReport report = resolver.formatReport("commander",
                commanderDeck(card("Zurgo Helmsmasher", 1), card("Forest", 99)));

        assertThat(report.format()).isEqualTo("Commander");
        assertThat(report.problems()).isEmpty();
    }

    @Test
    void aCommanderDeckAllowsOneCopyOfANonBasicCard() {
        FormatReport report = resolver.formatReport("commander",
                commanderDeck(card("Zurgo Helmsmasher", 1), card("Lightning Bolt", 2), card("Forest", 97)));

        assertThat(report.cardProblems()).contains("Lightning Bolt: 2 copies, the Commander limit is 1.");
    }

    @Test
    void aCommanderDeckNeedsNinetyNineCardsBesideTheCommander() {
        FormatReport report = resolver.formatReport("commander",
                commanderDeck(card("Zurgo Helmsmasher", 1), card("Forest", 98)));

        assertThat(report.cardProblems()).isEmpty();
        assertThat(report.deckProblems())
                .containsExactly("This deck has 98 cards in its main deck, and should have at least 99 (not counting commanders).");
    }

    @Test
    void aCommanderDeckWithoutACommanderAndTooFewCardsReportsBothProblems() {
        FormatReport report = resolver.formatReport("commander", main(card("Forest", 40)));

        assertThat(report.deckProblems()).containsExactly(
                "This deck doesn't have a commander.",
                "This deck has 40 cards in its main deck, and should have at least 99 (not counting commanders).");
    }

    @Test
    void aCardOutsideTheCommandersColourIdentityIsAProblem() {
        FormatReport report = resolver.formatReport("commander",
                commanderDeck(card("Zurgo Helmsmasher", 1), card("Grizzly Bears", 1), card("Forest", 98)));

        assertThat(report.cardProblems()).isEmpty();
        assertThat(report.deckProblems()).isNotEmpty();
    }

    @Test
    void casualDecksHaveNoRules() {
        FormatReport report = resolver.formatReport("casual", main(card("Lightning Bolt", 40)));

        assertThat(report.format()).isEqualTo("Casual");
        assertThat(report.legal()).isTrue();
    }

    @Test
    void unknownFormatNamesAreRejected() {
        assertThatThrownBy(() -> resolver.formatReport("legacy", main(card("Mountain", 60))))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
