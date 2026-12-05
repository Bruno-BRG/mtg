package com.manaforge.engine.internal;

import static com.manaforge.engine.internal.EngineTestKit.card;

import com.manaforge.engine.api.EngineTypes.BotLevel;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import forge.deck.Deck;
import forge.game.Game;
import forge.game.GameRules;
import forge.game.GameType;
import forge.game.Match;
import forge.game.player.Player;
import forge.game.player.RegisteredPlayer;
import forge.util.MyRandom;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Bot-versus-bot games for measuring bot strength; not part of the test suite. Each deal is played twice with the
 * same seed and decks, once with each setup in each seat, so luck of the draw and of the decks cancels out.
 *
 * <pre>
 * java -cp ... com.manaforge.engine.internal.BotArena a=Default+search b=Default deals=50 firstSeed=1 decks=all
 * </pre>
 * See {@link #parse} for how a setup is written. Prints one GAME line per game and a SUMMARY line.
 */
public final class BotArena {

    /** Forty-card decks of plain, well-known cards across all colours, so a result does not hang on one deck. */
    static final Map<String, List<CardRef>> DECKS = new LinkedHashMap<>();

    static {
        DECKS.put("red-aggro", List.of(card("Mountain", 16), card("Jackal Pup", 4), card("Monastery Swiftspear", 4),
                card("Raging Goblin", 4), card("Lightning Bolt", 4), card("Shock", 4), card("Hill Giant", 4)));
        DECKS.put("green-stompy", List.of(card("Forest", 16), card("Llanowar Elves", 4), card("Grizzly Bears", 4),
                card("Kalonian Tusker", 4), card("Giant Growth", 4), card("Centaur Courser", 4), card("Craw Wurm", 4)));
        DECKS.put("white-weenie", List.of(card("Plains", 16), card("Savannah Lions", 4), card("Elite Vanguard", 4),
                card("Glorious Anthem", 4), card("Serra Angel", 4), card("Pacifism", 4), card("Swords to Plowshares", 4)));
        DECKS.put("blue-tempo", List.of(card("Island", 17), card("Counterspell", 4), card("Wind Drake", 4),
                card("Man-o'-War", 4), card("Air Elemental", 3), card("Unsummon", 4), card("Opt", 4)));
        DECKS.put("black-control", List.of(card("Swamp", 17), card("Doom Blade", 4), card("Vampire Nighthawk", 4),
                card("Gravedigger", 4), card("Sengir Vampire", 3), card("Mind Rot", 4), card("Sign in Blood", 4)));
        DECKS.put("rg-midrange", List.of(card("Mountain", 8), card("Forest", 8), card("Grizzly Bears", 4),
                card("Hill Giant", 4), card("Lightning Bolt", 4), card("Shock", 4), card("Llanowar Elves", 4),
                card("Runeclaw Bear", 4)));
        DECKS.put("wu-fliers", List.of(card("Plains", 8), card("Island", 8), card("Suntail Hawk", 4),
                card("Wind Drake", 4), card("Serra Angel", 4), card("Pacifism", 4), card("Counterspell", 4),
                card("Air Elemental", 4)));
        DECKS.put("br-removal", List.of(card("Swamp", 8), card("Mountain", 8), card("Lightning Bolt", 4),
                card("Doom Blade", 4), card("Hill Giant", 4), card("Gravedigger", 4), card("Vampire Nighthawk", 4),
                card("Shock", 4)));
        DECKS.put("gw-creatures", List.of(card("Forest", 8), card("Plains", 8), card("Savannah Lions", 4),
                card("Grizzly Bears", 4), card("Centaur Courser", 4), card("Serra Angel", 4), card("Giant Growth", 4),
                card("Pacifism", 4)));
        DECKS.put("ub-control", List.of(card("Island", 8), card("Swamp", 9), card("Counterspell", 4),
                card("Doom Blade", 4), card("Sign in Blood", 4), card("Man-o'-War", 4), card("Sengir Vampire", 4),
                card("Air Elemental", 3)));
    }

    /** Turn count and final life totals of the last game, to check that a replay ends the same way. */
    static String lastFingerprint = "";

    private BotArena() {}

    /**
     * A setup: a Forge profile name ("basic" for none) or a level name (easy, medium, hard, expert), then flags:
     * +search, +attack (search attacks too), +max (search with the largest settings), +learned (score rollouts with the
     * learned model), +slipN (miss N percent of plays), +lookN (count N percent of the opponent's next turn in rollouts).
     */
    static BotSettings parse(String setup) {
        String[] parts = setup.split("\\+");
        for (BotLevel level : BotLevel.values()) {
            if (parts[0].equalsIgnoreCase(level.name()) && parts.length == 1) {
                return BotSettings.of(level);
            }
        }
        String profile = parts[0].equalsIgnoreCase("basic") ? "" : parts[0];
        boolean search = false;
        boolean attack = false;
        boolean max = false;
        boolean learned = false;
        int slip = 0;
        Integer lookahead = null;
        for (int i = 1; i < parts.length; i++) {
            switch (parts[i]) {
                case "search" -> search = true;
                case "attack" -> {
                    search = true;
                    attack = true;
                }
                case "max" -> {
                    search = true;
                    max = true;
                }
                case "learned" -> learned = true;
                default -> {
                    if (parts[i].startsWith("slip")) {
                        slip = Integer.parseInt(parts[i].substring(4));
                    } else if (parts[i].startsWith("look")) {
                        lookahead = Integer.parseInt(parts[i].substring(4));
                    } else {
                        throw new IllegalArgumentException("Unknown setup flag: " + parts[i]);
                    }
                }
            }
        }
        return new BotSettings(profile, search, attack, max, learned, slip, lookahead);
    }

    /**
     * Plays one game: seat 0 plays deck0 with setup0, seat 1 plays deck1 with setup1. Returns the winning seat, or -1
     * for a draw. Runs under EngineLock like every other engine step.
     */
    static int play(long seed, BotSettings setup0, List<CardRef> deck0, BotSettings setup1, List<CardRef> deck1,
                    GameObserver observer) {
        Deck[] decks = new Deck[2];
        EngineLock.runExclusive(() -> {
            var resolver = new DeckResolver(EngineTestKit.runtime());
            decks[0] = resolver.build(new DeckSpec("Seat 0", deck0, List.of()));
            decks[1] = resolver.build(new DeckSpec("Seat 1", deck1, List.of()));
        });
        return play(seed, setup0, decks[0], setup1, decks[1], observer);
    }

    static int play(long seed, BotSettings setup0, Deck deck0, BotSettings setup1, Deck deck1, GameObserver observer) {
        int[] winner = {-1};
        EngineLock.runExclusive(() -> {
            var players = new ArrayList<RegisteredPlayer>();
            players.add(new RegisteredPlayer(deck0).setPlayer(setup0.lobby("Seat 0")));
            players.add(new RegisteredPlayer(deck1).setPlayer(setup1.lobby("Seat 1")));
            MyRandom.setRandom(new Random(seed));
            Match match = new Match(new GameRules(GameType.Constructed), players, "arena " + seed);
            Game game = match.createGame();
            Player[] seats = game.getPlayers().toArray(new Player[0]);
            setup0.applyTo(seats[0]);
            setup1.applyTo(seats[1]);
            if (observer != null) {
                observer.started(game, seats);
            }
            match.startGame(game);
            if (seats[0].hasLost() != seats[1].hasLost()) {
                winner[0] = seats[0].hasLost() ? 1 : 0;
            }
            lastFingerprint = "turns=" + game.getPhaseHandler().getTurn() + " life=" + seats[0].getLife() + "/"
                    + seats[1].getLife();
            if (observer != null) {
                observer.finished(game, seats, winner[0]);
            }
        });
        return winner[0];
    }

    /** Hook for tools that record games (training data). Called on the match thread, under EngineLock. */
    interface GameObserver {
        void started(Game game, Player[] seats);

        void finished(Game game, Player[] seats, int winnerSeat);
    }

    public static void main(String[] args) {
        var options = new LinkedHashMap<String, String>();
        for (String arg : args) {
            int eq = arg.indexOf('=');
            options.put(arg.substring(0, eq), arg.substring(eq + 1));
        }
        BotSettings a = parse(options.getOrDefault("a", "Default+search"));
        BotSettings b = parse(options.getOrDefault("b", "Default"));
        int deals = Integer.parseInt(options.getOrDefault("deals", "20"));
        long firstSeed = Long.parseLong(options.getOrDefault("firstSeed", "1"));
        List<String> deckNames = options.getOrDefault("decks", "all").equals("all")
                ? List.copyOf(DECKS.keySet())
                : List.of(options.get("decks").split(","));
        EngineTestKit.runtime();
        if (Boolean.getBoolean("arena.wallClock")) {
            forge.util.AITimeoutTracker.setFixedWork(false); // only to compare with the old, time-bound search
        }

        int aWins = 0;
        int bWins = 0;
        int draws = 0;
        long millis = 0;
        for (long seed = firstSeed; seed < firstSeed + deals; seed++) {
            var pick = new Random(seed * 31 + 7);
            String deck0 = deckNames.get(pick.nextInt(deckNames.size()));
            String deck1 = deckNames.get(pick.nextInt(deckNames.size()));
            for (int swap = 0; swap < 2; swap++) {
                boolean aFirst = swap == 0;
                long start = System.nanoTime();
                int seat = aFirst
                        ? play(seed, a, DECKS.get(deck0), b, DECKS.get(deck1), null)
                        : play(seed, b, DECKS.get(deck0), a, DECKS.get(deck1), null);
                long ms = (System.nanoTime() - start) / 1_000_000;
                millis += ms;
                String winner = seat < 0 ? "draw" : (seat == 0) == aFirst ? "a" : "b";
                switch (winner) {
                    case "a" -> aWins++;
                    case "b" -> bWins++;
                    default -> draws++;
                }
                System.out.println("GAME seed=" + seed + " decks=" + deck0 + "/" + deck1 + " aSeat=" + (aFirst ? 0 : 1)
                        + " winner=" + winner + " " + lastFingerprint + " ms=" + ms);
            }
        }
        int games = 2 * deals;
        System.out.println("SUMMARY a=" + options.getOrDefault("a", "Default+search") + " b="
                + options.getOrDefault("b", "Default") + " games=" + games + " aWins=" + aWins + " bWins=" + bWins
                + " draws=" + draws + " avgMs=" + (millis / Math.max(1, games)));
        // Search statistics cover every searching seat in the run (a's decisions when b does not search).
        System.out.println(forge.ai.simulation.FlatMonteCarloStats.summary());
        System.exit(0);
    }
}
