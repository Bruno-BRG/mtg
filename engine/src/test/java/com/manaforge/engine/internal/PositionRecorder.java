package com.manaforge.engine.internal;

import com.google.common.eventbus.Subscribe;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import forge.deck.Deck;
import forge.deck.DeckgenUtil;
import forge.game.Game;
import forge.game.GameEndReason;
import forge.game.event.GameEventTurnBegan;
import forge.game.event.GameEventTurnPhase;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.item.PaperCard;
import forge.model.FModel;
import forge.util.MyRandom;
import java.io.IOException;
import java.io.PrintWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.function.Predicate;

/**
 * Self-play games that record training data for the learned position model; not part of the test suite. With
 * decks=random every game deals two new random decks (one to three colours) from the card pool of a format, so the
 * model sees many decks and learns the game, not a deck. With decks=arena the decks come from {@link BotArena#DECKS},
 * which training never uses: that is the held-out test set.
 * <p>
 * At the start of every end step it writes one row per seat: the seat's {@link PositionFeatures} and, once the game is
 * over, whether that seat won. Games without a winner (a draw, the turn cap, or a Forge error) write nothing.
 *
 * <pre>
 * java -cp ... com.manaforge.engine.internal.PositionRecorder games=500 firstSeed=1 decks=random pool=Modern out=x.csv
 * </pre>
 */
public final class PositionRecorder {

    /** Games still running at this turn are stopped as draws: some generated decks can never win. */
    static final int TURN_CAP = 40;

    private PositionRecorder() {}

    public static void main(String[] args) throws IOException {
        var options = new LinkedHashMap<String, String>();
        for (String arg : args) {
            int eq = arg.indexOf('=');
            options.put(arg.substring(0, eq), arg.substring(eq + 1));
        }
        int games = Integer.parseInt(options.getOrDefault("games", "100"));
        long firstSeed = Long.parseLong(options.getOrDefault("firstSeed", "1"));
        boolean random = options.getOrDefault("decks", "random").equals("random");
        String pool = options.getOrDefault("pool", "Modern");
        BotSettings setup = BotArena.parse(options.getOrDefault("bot", "basic"));
        Path out = Path.of(options.getOrDefault("out", "positions.csv"));
        EngineTestKit.runtime();
        Predicate<PaperCard> filter = pool.equals("all") ? null : FModel.getFormats().get(pool).getFilterPrinted();
        List<String> arenaDecks = List.copyOf(BotArena.DECKS.keySet());

        int recorded = 0;
        int skipped = 0;
        try (var writer = new PrintWriter(Files.newBufferedWriter(out))) {
            writer.println("game,turn,seat,deck,opp_deck," + String.join(",", PositionFeatures.NAMES) + ",won");
            for (long seed = firstSeed; seed < firstSeed + games; seed++) {
                Deck[] decks = new Deck[2];
                String[] names = new String[2];
                long s = seed;
                EngineLock.runExclusive(() -> {
                    MyRandom.setRandom(new Random(s * 7919 + 13));
                    var pick = new Random(s * 31 + 7);
                    var resolver = new DeckResolver(EngineTestKit.runtime());
                    for (int i = 0; i < 2; i++) {
                        if (random) {
                            decks[i] = DeckgenUtil.getRandomColorDeck(filter, true);
                            names[i] = "random-" + s + "-" + i;
                        } else {
                            names[i] = arenaDecks.get(pick.nextInt(arenaDecks.size()));
                            List<CardRef> cards = BotArena.DECKS.get(names[i]);
                            decks[i] = resolver.build(new DeckSpec("Seat " + i, cards, List.of()));
                        }
                    }
                });
                var recorder = new Recorder();
                long start = System.nanoTime();
                int winner;
                try {
                    winner = BotArena.play(seed, setup, decks[0], setup, decks[1], recorder);
                } catch (RuntimeException e) {
                    // A Forge AI bug on some generated card; the game teaches nothing, the next one may.
                    System.out.println("GAME seed=" + seed + " error=" + e);
                    skipped++;
                    continue;
                }
                long ms = (System.nanoTime() - start) / 1_000_000;
                if (winner < 0) {
                    skipped++;
                } else {
                    for (Row row : recorder.rows) {
                        writer.println(seed + "," + row.turn + "," + row.seat + "," + names[row.seat] + ","
                                + names[1 - row.seat] + "," + csv(row.features) + "," + (row.seat == winner ? 1 : 0));
                        recorded++;
                    }
                }
                writer.flush();
                System.out.println("GAME seed=" + seed + " decks=" + names[0] + "/" + names[1] + " winner=" + winner
                        + " " + BotArena.lastFingerprint + " rows=" + recorder.rows.size() + " ms=" + ms);
            }
        }
        System.out.println("SUMMARY games=" + games + " rows=" + recorded + " noWinnerOrError=" + skipped);
        System.exit(0);
    }

    private static String csv(double[] values) {
        var sb = new StringBuilder();
        for (int i = 0; i < values.length; i++) {
            if (i > 0) {
                sb.append(',');
            }
            double v = values[i];
            sb.append(v == Math.rint(v) ? Long.toString((long) v) : String.format(Locale.ROOT, "%.4f", v));
        }
        return sb.toString();
    }

    record Row(int turn, int seat, double[] features) {}

    /** Takes a snapshot for both seats at the start of each end step; stops games at the turn cap. */
    static final class Recorder implements BotArena.GameObserver {
        final List<Row> rows = new ArrayList<>();
        private Game game;
        private Player[] seats;

        @Override
        public void started(Game game, Player[] seats) {
            this.game = game;
            this.seats = seats;
            game.subscribeToEvents(this);
        }

        @Override
        public void finished(Game game, Player[] seats, int winnerSeat) {}

        @Subscribe
        public void phase(GameEventTurnPhase event) {
            if (event.phase() != PhaseType.END_OF_TURN || game.isGameOver()) {
                return;
            }
            if (!seats[0].isInGame() || !seats[1].isInGame()) {
                return;
            }
            int turn = game.getPhaseHandler().getTurn();
            rows.add(new Row(turn, 0, PositionFeatures.of(game, seats[0], seats[1])));
            rows.add(new Row(turn, 1, PositionFeatures.of(game, seats[1], seats[0])));
        }

        @Subscribe
        public void turn(GameEventTurnBegan event) {
            if (event.turnNumber() > TURN_CAP && !game.isGameOver()) {
                game.setGameOver(GameEndReason.Draw);
            }
        }
    }
}
