package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.FormatReport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static org.assertj.core.api.Assertions.assertThat;

/** The bot decks the backend seeds from backend/src/main/resources/starter-decks must be legal Commander decks. */
@Timeout(value = 15, unit = TimeUnit.MINUTES)
class StarterDecksTest {

    private static final Path DIR = Path.of("..", "backend", "src", "main", "resources", "starter-decks");

    private final DeckResolver resolver = new DeckResolver(EngineTestKit.runtime());

    @Test
    void everyStarterDeckIsALegalCommanderDeck() throws IOException {
        List<Path> decks;
        try (var files = Files.list(DIR)) {
            decks = files.filter(path -> path.toString().endsWith(".txt")).sorted().toList();
        }

        assertThat(decks).hasSize(3);
        for (Path file : decks) {
            FormatReport report = resolver.formatReport("commander", read(file));
            assertThat(report.problems()).as(file.getFileName().toString()).isEmpty();
        }
    }

    /** Reads the "Commander" and "Deck" sections, with one "N Name" line per card. */
    private static DeckLines read(Path file) throws IOException {
        List<CardRef> mainboard = new ArrayList<>();
        List<CardRef> commanders = new ArrayList<>();
        boolean inCommanderZone = false;
        for (String raw : Files.readAllLines(file)) {
            String line = raw.strip();
            if (line.isEmpty()) {
                continue;
            }
            if (line.equals("Commander")) {
                inCommanderZone = true;
                continue;
            }
            if (line.equals("Deck")) {
                inCommanderZone = false;
                continue;
            }
            int space = line.indexOf(' ');
            CardRef entry = card(line.substring(space + 1), Integer.parseInt(line.substring(0, space)));
            if (inCommanderZone) {
                commanders.add(entry);
            } else {
                mainboard.add(entry);
            }
        }
        return new DeckLines(mainboard, List.of(), commanders);
    }
}
