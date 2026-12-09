package com.manaforge.decks;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class DeckParserTest {

    private static final String GOLDFISH = "4 Lightning Bolt\n2 Shock\n\n3 Negate\n";

    @Test
    void mtgGoldfishReadsABlankLineAsTheStartOfTheSideboard() {
        List<DeckParser.Line> lines = DeckParser.parse(GOLDFISH, "mtggoldfish");

        assertThat(lines).extracting(DeckParser.Line::zone).containsExactly("mainboard", "mainboard", "sideboard");
    }

    @Test
    void otherFormatsKeepEverythingInTheMainboardWithoutAHeading() {
        List<DeckParser.Line> lines = DeckParser.parse(GOLDFISH, "moxfield");

        assertThat(lines).extracting(DeckParser.Line::zone).containsOnly("mainboard");
    }

    @Test
    void headingsStillWinOverTheBlankLineRule() {
        List<DeckParser.Line> lines =
                DeckParser.parse("Commander\n1 Atraxa, Praetors' Voice\n\nDeck\n1 Sol Ring\n", "mtggoldfish");

        assertThat(lines).extracting(DeckParser.Line::zone).containsExactly("commander", "mainboard");
    }
}
