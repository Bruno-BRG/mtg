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
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * The bot decks the backend seeds from backend/src/main/resources/starter-decks must be legal in their format. The
 * format is the file name's first word: commander-, standard-, pioneer-, modern-, pauper- or casual-.
 */
@Timeout(value = 15, unit = TimeUnit.MINUTES)
class StarterDecksTest {

    private static final Path DIR = Path.of("..", "backend", "src", "main", "resources", "starter-decks");

    private final DeckResolver resolver = new DeckResolver(EngineTestKit.runtime());

    @Test
    void everyStarterDeckIsLegalInItsFormat() throws IOException {
        List<Path> decks;
        try (var files = Files.list(DIR)) {
            decks = files.filter(path -> path.toString().endsWith(".txt")).sorted().toList();
        }

        Set<String> formats = new TreeSet<>();
        // Every deck is checked before the test fails, so one run names all the decks that are not legal.
        StringBuilder illegal = new StringBuilder();
        for (Path file : decks) {
            String name = file.getFileName().toString();
            String format = name.substring(0, name.indexOf('-'));
            formats.add(format);
            FormatReport report = resolver.formatReport(format, read(file));
            if (!report.problems().isEmpty()) {
                illegal.append('\n').append(name).append(": ").append(report.problems());
            }
        }
        assertThat(illegal.toString()).as("starter decks that are not legal in their format").isEmpty();
        assertThat(formats).containsExactly("casual", "commander", "modern", "pauper", "pioneer", "standard");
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
