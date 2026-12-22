package com.manaforge.engine.internal;

import forge.game.Game;
import forge.game.player.Player;
import forge.util.MyRandom;
import java.util.List;
import java.util.Random;

/**
 * Every seat's chance to win as one player could judge it: from the board, the public counts and that player's own
 * hidden cards, never another hand ({@link PositionFeatures}). The learned model compares two players; with more, each
 * opponent is compared with the player and the odds are shared out so that they agree with every comparison.
 */
final class WinChances {

    private WinChances() {}

    /** Percent per seat, in seat order and adding up to 100. A player who has left the game has 0. */
    static int[] judgedBy(Game game, List<Player> seats, int judge) {
        double[] odds = new double[seats.size()];
        Player me = seats.get(judge);
        if (!me.isInGame()) {
            return new int[seats.size()];
        }
        // Reading the board plays the coming combat out on a copy, which may draw at random: not from the match's own
        // stream, or the match would go another way.
        Random own = MyRandom.getRandom();
        MyRandom.setRandom(new Random(game.getPhaseHandler().getTurn()));
        try {
            for (int seat = 0; seat < odds.length; seat++) {
                Player player = seats.get(seat);
                if (player.isInGame()) {
                    odds[seat] = seat == judge ? 1 : Math.exp(-LearnedPositionValue.get().margin(game, me, player));
                }
            }
        } finally {
            MyRandom.setRandom(own);
        }
        return percents(odds);
    }

    /** Whole percents in proportion to the odds. What rounding leaves over goes to the largest remainders. */
    static int[] percents(double[] odds) {
        double sum = 0;
        for (double odd : odds) {
            sum += odd;
        }
        int[] whole = new int[odds.length];
        double[] rest = new double[odds.length];
        int left = 100;
        for (int i = 0; i < odds.length; i++) {
            double exact = 100 * odds[i] / sum;
            whole[i] = (int) exact;
            rest[i] = exact - whole[i];
            left -= whole[i];
        }
        for (; left > 0; left--) {
            int largest = 0;
            for (int i = 1; i < rest.length; i++) {
                if (rest[i] > rest[largest]) {
                    largest = i;
                }
            }
            whole[largest]++;
            rest[largest] = -1;
        }
        return whole;
    }
}
