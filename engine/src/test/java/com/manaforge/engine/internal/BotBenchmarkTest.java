package com.manaforge.engine.internal;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;

import com.manaforge.engine.api.AiLevel;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.SplittableRandom;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/**
 * Bot against bot, to measure how the difficulty levels compare. Off unless run with -Dmanaforge.bench=true, since a
 * full run takes a long time.
 *
 * <p>A match needs a person, so seat 0 is a driver that answers every decision at random from a seeded generator.
 * Seats 1 and 2 are the two bots under test. Their seats swap every other game, so seat order does not decide results.
 *
 * <p>Each game draws its three decks at random from POOL, so a level is judged across several lists and not one. The
 * bots must learn to play, not a deck: any learned model should be evaluated on decks it did not train on.
 *
 * <p>Forge keeps game state in statics, so one JVM plays one game at a time. To use the cores, the games are split
 * across processes: each process runs the games whose index modulo the shard count is its shard, writes its own
 * results file, and a merge step builds the summary. scripts/bench-parallel.ps1 does the whole run.
 *
 * <p>The JUnit entry point runs every game in one process. The main entry point takes key=value arguments: shard,
 * shards, games, pairs, timeoutSeconds, dir, botSearch (true turns on Forge's flat Monte Carlo for the bots), and
 * mode=merge to combine the shard files.
 */
@EnabledIfSystemProperty(named = "manaforge.bench", matches = "true")
@Timeout(value = 24, unit = TimeUnit.HOURS)
class BotBenchmarkTest {

    private static final String DEFAULT_PAIRS =
            "beginner:standard,casual:standard,advanced:standard,expert:standard";
    private static final String DEFAULT_DIR = "target/bench";

    /** Four different 60-card lists. Each deck is a plausible shell, not a tuned one. */
    private static final List<DeckSpec> POOL = List.of(
            new DeckSpec("Red-green aggro", List.of(
                    card("Mountain", 12), card("Forest", 12),
                    card("Lightning Bolt", 4), card("Shock", 4), card("Goblin Guide", 4), card("Hill Giant", 6),
                    card("Grizzly Bears", 4), card("Llanowar Elves", 4), card("Giant Growth", 4),
                    card("Savannah Lions", 4), card("Shivan Dragon", 2)), List.of()),
            new DeckSpec("White-blue fliers", List.of(
                    card("Plains", 14), card("Island", 14),
                    card("Serra Angel", 4), card("Man-o'-War", 4), card("Mahamoti Djinn", 2),
                    card("Counterspell", 4), card("Swords to Plowshares", 4), card("Pacifism", 4),
                    card("Savannah Lions", 4), card("Wrath of God", 2), card("Blue Elemental Blast", 2),
                    card("Icy Manipulator", 2)), List.of()),
            new DeckSpec("Blue-black control", List.of(
                    card("Island", 12), card("Swamp", 12),
                    card("Counterspell", 4), card("Doom Blade", 4), card("Vampire Nighthawk", 4),
                    card("Gray Merchant of Asphodel", 4), card("Chainer's Edict", 4), card("Dark Ritual", 4),
                    card("Man-o'-War", 4), card("Mahamoti Djinn", 2), card("Icy Manipulator", 4),
                    card("Blue Elemental Blast", 2)), List.of()),
            new DeckSpec("Green-black midrange", List.of(
                    card("Forest", 12), card("Swamp", 12),
                    card("Llanowar Elves", 4), card("Grizzly Bears", 4), card("Baloth Gorger", 4),
                    card("Craw Wurm", 4), card("Kalonian Tusker", 4), card("Rancor", 4),
                    card("Giant Growth", 4), card("Doom Blade", 4), card("Chainer's Edict", 4)), List.of()));

    private record Pairing(AiLevel a, AiLevel b) {
        String label() {
            return a.key() + " vs " + b.key();
        }
    }

    /** outcome is seat1, seat2, driver, draw or timeout. */
    private record Game(Pairing pairing, int index, AiLevel seat1, AiLevel seat2, String deck1, String deck2,
            String outcome, int turns, int decisions, long millis) {

        /** The bot level that won, or null when the driver won, the game drew, or it timed out. */
        AiLevel winner() {
            return switch (outcome) {
                case "seat1" -> seat1;
                case "seat2" -> seat2;
                default -> null;
            };
        }
    }

    /** One game to play: its place in the run, which pairing, and the seats. */
    private record Plan(int id, Pairing pairing, int index, AiLevel seat1, AiLevel seat2, long seed) {}

    @Test
    void playsEachPairingAndWritesTheResults() throws IOException {
        Map<String, String> options = Map.of(
                "pairs", System.getProperty("manaforge.bench.pairs", DEFAULT_PAIRS),
                "games", System.getProperty("manaforge.bench.games", "10"),
                "timeoutSeconds", System.getProperty("manaforge.bench.timeoutSeconds", "900"),
                "dir", DEFAULT_DIR);
        Path dir = Path.of(DEFAULT_DIR);
        runShard(options, 0, 1, dir);
        merge(dir);
    }

    /** Plays this shard's games and writes results-shard-N.csv. */
    private static void runShard(Map<String, String> options, int shard, int shards, Path dir) throws IOException {
        List<Pairing> pairings = parse(options.get("pairs"));
        int games = Integer.parseInt(options.get("games"));
        long timeoutSeconds = Long.parseLong(options.get("timeoutSeconds"));

        var results = new ArrayList<Game>();
        for (Plan plan : plan(pairings, games)) {
            if (plan.id() % shards != shard) {
                continue;
            }
            Game game = play(plan, timeoutSeconds);
            results.add(game);
            System.out.printf(Locale.ROOT, "[bench] shard %d: %s game %d (%s vs %s): %s in %d turns, %d decisions, %d ms%n",
                    shard, plan.pairing().label(), plan.index(), game.deck1(), game.deck2(), game.outcome(),
                    game.turns(), game.decisions(), game.millis());
        }
        Files.createDirectories(dir);
        writeRows(dir.resolve("results-shard-" + shard + ".csv"), results);
    }

    /** Every game of the run, in a fixed order. The id decides which shard plays it. */
    private static List<Plan> plan(List<Pairing> pairings, int games) {
        var plans = new ArrayList<Plan>();
        for (int p = 0; p < pairings.size(); p++) {
            Pairing pairing = pairings.get(p);
            for (int index = 0; index < games; index++) {
                boolean swapped = index % 2 == 1;
                AiLevel seat1 = swapped ? pairing.b() : pairing.a();
                AiLevel seat2 = swapped ? pairing.a() : pairing.b();
                long seed = 1000L * p + index + 1;
                plans.add(new Plan(p * games + index, pairing, index, seat1, seat2, seed));
            }
        }
        return plans;
    }

    private static Game play(Plan plan, long timeoutSeconds) {
        // Decks come from their own generator, so the decks drawn do not change with the driver's choices. Plain
        // java.util.Random seeded with consecutive numbers gives correlated first draws, which skewed the deck counts.
        var draws = new SplittableRandom(plan.seed());
        DeckSpec deck1 = POOL.get(draws.nextInt(POOL.size()));
        DeckSpec deck2 = POOL.get(draws.nextInt(POOL.size()));
        DeckSpec driverDeck = POOL.get(draws.nextInt(POOL.size()));

        String matchId = "bench-" + plan.seed() + "-" + plan.index();
        var engine = EngineTestKit.engine(new EngineTestKit.InMemoryJournal());
        var choices = new SplittableRandom(plan.seed() ^ 0x5DEECE66DL);
        long started = System.nanoTime();
        long deadline = started + TimeUnit.SECONDS.toNanos(timeoutSeconds);
        int decisions = 0;

        MatchView view = engine.start(matchSeats(matchId, plan.seed(), List.of(
                person("Driver", driverDeck),
                new SeatSpec("Bot 1", false, deck1, plan.seat1()),
                new SeatSpec("Bot 2", false, deck2, plan.seat2()))));
        boolean timedOut = false;
        while (!view.finished()) {
            if (System.nanoTime() > deadline) {
                timedOut = true;
                break;
            }
            if (view.prompt() == null) {
                view = engine.awaitChange(matchId, 0, view.revision(), Duration.ofSeconds(5)).orElse(view);
                continue;
            }
            List<OptionView> options = view.prompt().options();
            OptionView pick = options.get(choices.nextInt(options.size()));
            view = engine.submit(matchId, 0, view.revision(), view.prompt().promptId(), pick.id());
            decisions++;
        }
        String outcome = timedOut ? "timeout" : outcome(view);
        return new Game(plan.pairing(), plan.index(), plan.seat1(), plan.seat2(), deck1.name(), deck2.name(),
                outcome, view.turn(), decisions, millisSince(started));
    }

    private static String outcome(MatchView view) {
        if (view.winnerSeat() == null) {
            return "draw";
        }
        return switch (view.winnerSeat()) {
            case 0 -> "driver";
            case 1 -> "seat1";
            default -> "seat2";
        };
    }

    private static long millisSince(long startedNanos) {
        return (System.nanoTime() - startedNanos) / 1_000_000L;
    }

    private static final String HEADER = "pairing,game,seat1,seat2,deck1,deck2,outcome,turns,decisions,millis";

    private static void writeRows(Path file, List<Game> results) throws IOException {
        var csv = new ArrayList<String>();
        csv.add(HEADER);
        for (Game game : results) {
            csv.add(String.join(",", game.pairing().label(), String.valueOf(game.index()),
                    game.seat1().key(), game.seat2().key(), game.deck1(), game.deck2(), game.outcome(),
                    String.valueOf(game.turns()), String.valueOf(game.decisions()), String.valueOf(game.millis())));
        }
        Files.write(file, csv);
    }

    /** Combines every results-shard file in dir into results.csv and writes summary.txt. */
    static void merge(Path dir) throws IOException {
        List<Game> results = new ArrayList<>();
        try (Stream<Path> files = Files.list(dir)) {
            for (Path file : files.filter(f -> f.getFileName().toString().startsWith("results-shard-")).sorted().toList()) {
                List<String> lines = Files.readAllLines(file);
                for (String line : lines.subList(1, lines.size())) {
                    results.add(parseRow(line));
                }
            }
        }
        results.sort(Comparator.comparing((Game game) -> game.pairing().label()).thenComparingInt(Game::index));
        writeRows(dir.resolve("results.csv"), results);

        var summary = new ArrayList<String>();
        for (Pairing pairing : results.stream().map(Game::pairing).distinct().toList()) {
            List<Game> games = results.stream().filter(game -> game.pairing().equals(pairing)).toList();
            long decided = games.stream().filter(game -> game.winner() != null).count();
            long aWins = games.stream().filter(game -> pairing.a().equals(game.winner())).count();
            double rate = decided == 0 ? 0 : (double) aWins / decided;
            double stderr = decided == 0 ? 0 : Math.sqrt(rate * (1 - rate) / decided);
            long draws = games.stream().filter(game -> "draw".equals(game.outcome())).count();
            long driverWins = games.stream().filter(game -> "driver".equals(game.outcome())).count();
            long timeouts = games.stream().filter(game -> "timeout".equals(game.outcome())).count();
            double turns = games.stream().mapToInt(Game::turns).average().orElse(0);
            double millis = games.stream().mapToLong(Game::millis).average().orElse(0);
            summary.add(String.format(Locale.ROOT,
                    "%s: %s wins %.2f +- %.2f over %d decided games (driver %d, draws %d, timeouts %d); "
                            + "avg %.1f turns, %.0f ms per game",
                    pairing.label(), pairing.a().key(), rate, stderr, decided, driverWins, draws, timeouts,
                    turns, millis));
        }
        Files.write(dir.resolve("summary.txt"), summary);
        summary.forEach(line -> System.out.println("[bench] " + line));
    }

    private static Game parseRow(String line) {
        String[] f = line.split(",");
        String[] levels = f[0].split(" vs ");
        return new Game(new Pairing(AiLevel.fromKey(levels[0]).orElseThrow(), AiLevel.fromKey(levels[1]).orElseThrow()),
                Integer.parseInt(f[1]), AiLevel.fromKey(f[2]).orElseThrow(), AiLevel.fromKey(f[3]).orElseThrow(),
                f[4], f[5], f[6], Integer.parseInt(f[7]), Integer.parseInt(f[8]), Long.parseLong(f[9]));
    }

    static List<Pairing> parse(String text) {
        var pairings = new ArrayList<Pairing>();
        for (String entry : text.split(",")) {
            String[] levels = entry.trim().split(":");
            if (levels.length != 2) {
                throw new IllegalArgumentException("A pairing looks like beginner:standard, not " + entry);
            }
            AiLevel a = level(levels[0]);
            AiLevel b = level(levels[1]);
            if (a == b) {
                throw new IllegalArgumentException("A pairing needs two different levels: " + entry);
            }
            pairings.add(new Pairing(a, b));
        }
        return pairings;
    }

    private static AiLevel level(String key) {
        return AiLevel.fromKey(key.trim()).orElseThrow(() -> new IllegalArgumentException("Unknown level: " + key));
    }

    /** Command-line entry point for the parallel run. See scripts/bench-parallel.ps1. */
    public static void main(String[] args) throws IOException {
        Map<String, String> options = new HashMap<>(Map.of(
                "shard", "0", "shards", "1", "games", "10", "pairs", DEFAULT_PAIRS,
                "timeoutSeconds", "900", "dir", DEFAULT_DIR, "mode", "run"));
        for (String arg : args) {
            int eq = arg.indexOf('=');
            if (eq < 1) {
                throw new IllegalArgumentException("Expected key=value, got " + arg);
            }
            options.put(arg.substring(0, eq), arg.substring(eq + 1));
        }
        Path dir = Path.of(options.get("dir"));
        if ("merge".equals(options.get("mode"))) {
            merge(dir);
            return;
        }
        MatchRuntime.botSearch = Boolean.parseBoolean(options.getOrDefault("botSearch", "false"));
        runShard(options, Integer.parseInt(options.get("shard")), Integer.parseInt(options.get("shards")), dir);
    }
}
