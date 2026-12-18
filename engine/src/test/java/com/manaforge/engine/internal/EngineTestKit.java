package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchRecord;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.engine.api.PrintingIndex;

import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/** Shared setup for the engine tests. The card database loads once per JVM and every test reuses it. */
final class EngineTestKit {

    /** The forge-gui folder of the vendored checkout, the folder that holds res/. Override with -Dmanaforge.forge.res-dir. */
    static final String RES_DIR = System.getProperty("manaforge.forge.res-dir",
            Path.of("..", "forge", "forge-gui").toAbsolutePath().normalize().toString());

    static final String REVISION = "1e586452";

    static final PrintingIndex PRINTING = new PrintingIndex() {
        @Override
        public Optional<String> scryfallId(String setCode, String collectorNumber) {
            return Optional.of("scry-" + setCode.toLowerCase() + "-" + collectorNumber);
        }

        @Override
        public Optional<String> scryfallIdByName(String name) {
            return Optional.of("scry-name-" + name.replace(' ', '-').toLowerCase());
        }
    };

    private static ForgeRuntime runtime;

    private EngineTestKit() {}

    /** Starts the card database on first use and waits for it. Later calls return the same runtime. */
    static synchronized ForgeRuntime runtime() {
        if (runtime == null) {
            var started = new ForgeRuntime(new ForgeProperties(RES_DIR, REVISION));
            started.start();
            if (!started.awaitLoaded(Duration.ofMinutes(10))) {
                throw new IllegalStateException("The card database did not load: " + started.failure().orElse("timeout"));
            }
            runtime = started;
        }
        return runtime;
    }

    static ForgeMatchEngine engine(MatchJournal journal, GameFixture fixture) {
        ForgeRuntime loaded = runtime();
        return new ForgeMatchEngine(journal, PRINTING, loaded, new DeckResolver(loaded),
                new ForgeProperties(RES_DIR, REVISION), fixture);
    }

    static ForgeMatchEngine engine(MatchJournal journal) {
        return engine(journal, null);
    }

    static CardRef card(String name, int quantity) {
        return new CardRef(name, "", "", quantity);
    }

    /** A 24-card constructed deck: lands plus a few creatures. */
    static DeckSpec basicDeck(String name) {
        return new DeckSpec(name, List.of(card("Forest", 12), card("Plains", 8), card("Grizzly Bears", 4)), List.of());
    }

    /** A one-versus-bot match: seat 0 is a person, seat 1 is the Forge bot. */
    static MatchSpec match(String matchId, long seed, DeckSpec first, DeckSpec second) {
        return matchSeats(matchId, seed, List.of(person("You", first), bot(second)));
    }

    static MatchSpec matchSeats(String matchId, long seed, List<SeatSpec> seats) {
        return new MatchSpec(matchId, "table-" + matchId, seed, seats);
    }

    static SeatSpec person(String name, DeckSpec deck) {
        return new SeatSpec(name, true, deck);
    }

    static SeatSpec bot(DeckSpec deck) {
        return new SeatSpec("Forge bot", false, deck);
    }

    static Optional<OptionView> option(MatchView view, String label) {
        return view.prompt() == null ? Optional.empty()
                : view.prompt().options().stream().filter(option -> label.equals(option.label())).findFirst();
    }

    /** Answers the prompt with the option labelled label. The view must be the one the prompt belongs to. */
    static MatchView act(MatchEngine engine, MatchView view, String label) {
        OptionView option = option(view, label).orElseThrow(() -> new AssertionError(
                "No option '" + label + "' in " + labels(view)));
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    static List<String> labels(MatchView view) {
        var labels = new ArrayList<String>();
        if (view.prompt() != null) {
            view.prompt().options().forEach(option -> labels.add(option.label()));
        }
        return labels;
    }

    /** Takes the first option offered: pass priority, keep hand, play first, or Forge's own declaration. */
    static MatchView answerFirst(MatchEngine engine, MatchView view) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), 0);
    }

    /** Answers the opening decisions (play or draw, keep hand) until seat 0 holds priority. */
    static MatchView toPriority(MatchEngine engine, MatchView view) {
        MatchView current = view;
        for (int i = 0; i < 10 && current.prompt() != null && !"priority".equals(current.prompt().kind()); i++) {
            current = answerFirst(engine, current);
        }
        if (current.prompt() == null || !"priority".equals(current.prompt().kind())) {
            throw new AssertionError("No priority prompt after the opening decisions: " + current.prompt());
        }
        return current;
    }

    /** Answers only the opening decisions (play or draw, keep hand) and stops at whatever comes next, priority or not. */
    static MatchView toOpeningHand(MatchEngine engine, MatchView view) {
        MatchView current = view;
        for (int i = 0; i < 10 && current.prompt() != null
                && List.of("play_or_draw", "mulligan").contains(current.prompt().kind()); i++) {
            current = answerFirst(engine, current);
        }
        return current;
    }

    /** Follows seat 0's stream from a step until the seat owes a decision again. */
    static MatchView untilPrompt(MatchEngine engine, MatchView from) {
        MatchView current = from;
        while (current.prompt() == null) {
            MatchView last = current;
            current = engine.awaitChange(last.matchId(), 0, last.frame(), Duration.ofMinutes(1))
                    .orElseThrow(() -> new AssertionError("No step after frame " + last.frame()));
        }
        return current;
    }

    static List<String> names(List<CardView> cards) {
        return cards.stream().map(CardView::name).toList();
    }

    /** Test journal. Appends can be made to fail once, and entries can be tampered with to simulate a bad record. */
    static final class InMemoryJournal implements MatchJournal {

        private final Map<String, MatchRecord> records = new ConcurrentHashMap<>();
        private final Map<String, List<JournalEntry>> entries = new ConcurrentHashMap<>();
        private volatile int appendsToFail;

        @Override
        public synchronized void create(MatchRecord record) {
            records.put(record.matchId(), record);
            entries.put(record.matchId(), new ArrayList<>());
        }

        @Override
        public Optional<MatchRecord> find(String matchId) {
            return Optional.ofNullable(records.get(matchId));
        }

        @Override
        public synchronized Optional<MatchRecord> findOpenByTable(String tableCode) {
            return records.values().stream()
                    .filter(record -> tableCode.equals(record.tableCode()))
                    .filter(record -> !"finished".equals(record.status()) && !"error".equals(record.status()))
                    .findFirst();
        }

        @Override
        public synchronized Optional<MatchRecord> findLatestByTable(String tableCode) {
            return records.values().stream()
                    .filter(record -> tableCode.equals(record.tableCode()))
                    .max(java.util.Comparator.comparing(MatchRecord::createdAt));
        }

        @Override
        public synchronized void append(String matchId, JournalEntry entry) {
            if (appendsToFail > 0) {
                appendsToFail--;
                throw new IllegalStateException("The journal is unavailable.");
            }
            entries.get(matchId).add(entry);
        }

        @Override
        public synchronized List<JournalEntry> entries(String matchId) {
            return List.copyOf(entries.get(matchId));
        }

        @Override
        public synchronized void setStatus(String matchId, String status) {
            MatchRecord old = records.get(matchId);
            records.put(matchId, new MatchRecord(old.matchId(), old.tableCode(), old.seed(), old.seats(),
                    status, old.createdAt(), old.forgeRevision(), old.winnerSeat(), old.clockSeconds()));
        }

        @Override
        public synchronized void finish(String matchId, Integer winnerSeat) {
            MatchRecord old = records.get(matchId);
            records.put(matchId, new MatchRecord(old.matchId(), old.tableCode(), old.seed(), old.seats(),
                    "finished", old.createdAt(), old.forgeRevision(), winnerSeat, old.clockSeconds()));
        }

        void failNextAppends(int count) {
            appendsToFail = count;
        }

        synchronized void replaceEntry(String matchId, int index, JournalEntry entry) {
            entries.get(matchId).set(index, entry);
        }

        synchronized void setForgeRevision(String matchId, String forgeRevision) {
            MatchRecord old = records.get(matchId);
            records.put(matchId, new MatchRecord(old.matchId(), old.tableCode(), old.seed(), old.seats(),
                    old.status(), old.createdAt(), forgeRevision, old.winnerSeat(), old.clockSeconds()));
        }

        synchronized String status(String matchId) {
            return records.get(matchId).status();
        }
    }
}
