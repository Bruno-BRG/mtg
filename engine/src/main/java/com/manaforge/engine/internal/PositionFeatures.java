package com.manaforge.engine.internal;

import forge.ai.ComputerUtilCard;
import forge.ai.simulation.GameStateEvaluator;
import forge.game.Game;
import forge.game.card.Card;
import forge.game.keyword.Keyword;
import forge.game.player.Player;
import forge.game.zone.ZoneType;
import java.util.ArrayList;
import java.util.List;

/**
 * What the learned position model sees of a two-player game: counts and totals that mean the same in every deck
 * (life, cards, lands, creature power, keywords, Forge's own board score), never a card's name, so the model learns
 * the game and not a deck. A seat sees only what its player could know: the board, the sizes of every hand and
 * library, its own hand, and the make-up (not the order) of its own library, because it built the deck.
 */
final class PositionFeatures {

    /** Per side, once for the seat ("my_") and once for its opponent ("opp_"). */
    private static final String[] SIDE = {"life", "poison", "hand", "library", "graveyard", "lands", "untapped_lands",
            "creatures", "power", "toughness", "max_power", "untapped_creatures", "untapped_power", "flying_power",
            "air_blockers", "deathtouch", "first_strike", "lifelink", "trample", "vigilance", "menace", "hexproof",
            "indestructible", "defender", "creature_value", "tokens", "other_permanents", "loyalty"};

    /** Only the seat's own hidden cards. */
    private static final String[] OWN = {"hand_lands", "hand_creatures", "hand_instants_sorceries", "hand_cmc",
            "hand_castable", "library_land_share", "library_mean_cmc"};

    private static final String[] GAME = {"turn", "my_turn", "board_score", "turns_to_kill", "turns_to_die",
            "life_diff", "power_diff", "creature_value_diff", "hand_diff", "lands_diff"};

    static final List<String> NAMES = names();

    /**
     * One evaluator for every leaf: it keeps no state between calls (its debugging flag stays off and its creature
     * evaluator is stateless), so reusing it changes no feature value, and the rollouts are single-threaded.
     */
    private static final GameStateEvaluator EVALUATOR = new GameStateEvaluator();

    private PositionFeatures() {}

    /** The features of the position for me, in the order of {@link #NAMES}. */
    static double[] of(Game game, Player me, Player opponent) {
        double[] f = new double[NAMES.size()];
        side(me, f, 0);
        side(opponent, f, SIDE.length);
        int at = 2 * SIDE.length;
        at = own(me, f, at);

        double myLife = f[0];
        double oppLife = f[SIDE.length];
        double myPower = f[8];
        double oppPower = f[SIDE.length + 8];
        f[at++] = game.getPhaseHandler().getTurn();
        f[at++] = game.getPhaseHandler().isPlayerTurn(me) ? 1 : 0;
        f[at++] = EVALUATOR.getScoreForGameState(game, me).value / 100.0;
        f[at++] = turns(oppLife, myPower);
        f[at++] = turns(myLife, oppPower);
        f[at++] = myLife - oppLife;
        f[at++] = myPower - oppPower;
        f[at++] = f[24] - f[SIDE.length + 24];
        f[at++] = f[2] - f[SIDE.length + 2];
        f[at] = f[5] - f[SIDE.length + 5];
        return f;
    }

    /** Attacks of this much power needed to take this much life, capped; a board with no power never gets there. */
    private static double turns(double life, double power) {
        return power <= 0 ? 20 : Math.min(20, Math.ceil(Math.max(0, life) / power));
    }

    private static void side(Player p, double[] f, int at) {
        f[at] = p.getLife();
        f[at + 1] = p.getPoisonCounters();
        f[at + 2] = p.getCardsIn(ZoneType.Hand).size();
        f[at + 3] = p.getCardsIn(ZoneType.Library).size();
        f[at + 4] = p.getCardsIn(ZoneType.Graveyard).size();
        for (Card c : p.getCardsIn(ZoneType.Battlefield)) {
            if (c.isPhasedOut()) {
                continue;
            }
            if (c.isLand()) {
                f[at + 5]++;
                if (c.isUntapped()) {
                    f[at + 6]++;
                }
            }
            if (c.isToken()) {
                f[at + 25]++;
            }
            if (c.isCreature()) {
                int power = Math.max(0, c.getNetPower());
                f[at + 7]++;
                f[at + 8] += power;
                f[at + 9] += Math.max(0, c.getNetToughness());
                f[at + 10] = Math.max(f[at + 10], power);
                if (c.isUntapped()) {
                    f[at + 11]++;
                    f[at + 12] += power;
                }
                if (c.hasKeyword(Keyword.FLYING)) {
                    f[at + 13] += power;
                }
                if (c.hasKeyword(Keyword.FLYING) || c.hasKeyword(Keyword.REACH)) {
                    f[at + 14]++;
                }
                count(f, at + 15, c.hasKeyword(Keyword.DEATHTOUCH));
                count(f, at + 16, c.hasKeyword(Keyword.FIRST_STRIKE) || c.hasKeyword(Keyword.DOUBLE_STRIKE));
                count(f, at + 17, c.hasKeyword(Keyword.LIFELINK));
                count(f, at + 18, c.hasKeyword(Keyword.TRAMPLE));
                count(f, at + 19, c.hasKeyword(Keyword.VIGILANCE));
                count(f, at + 20, c.hasKeyword(Keyword.MENACE));
                count(f, at + 21, c.hasKeyword(Keyword.HEXPROOF) || c.hasKeyword(Keyword.SHROUD));
                count(f, at + 22, c.hasKeyword(Keyword.INDESTRUCTIBLE));
                count(f, at + 23, c.hasKeyword(Keyword.DEFENDER));
                f[at + 24] += ComputerUtilCard.evaluateCreature(c) / 100.0;
            } else if (!c.isLand()) {
                f[at + 26]++;
                if (c.isPlaneswalker()) {
                    f[at + 27] += c.getCurrentLoyalty();
                }
            }
        }
    }

    private static void count(double[] f, int at, boolean has) {
        if (has) {
            f[at]++;
        }
    }

    private static int own(Player me, double[] f, int at) {
        double lands = f[5];
        int handLands = 0;
        int creatures = 0;
        int instants = 0;
        int cmc = 0;
        int castable = 0;
        for (Card c : me.getCardsIn(ZoneType.Hand)) {
            if (c.isLand()) {
                handLands++;
                continue;
            }
            if (c.isCreature()) {
                creatures++;
            }
            if (c.isInstant() || c.isSorcery()) {
                instants++;
            }
            cmc += c.getCMC();
            if (c.getCMC() <= lands + 1) {
                castable++;
            }
        }
        int libraryLands = 0;
        int librarySpells = 0;
        int libraryCmc = 0;
        for (Card c : me.getCardsIn(ZoneType.Library)) {
            if (c.isLand()) {
                libraryLands++;
            } else {
                librarySpells++;
                libraryCmc += c.getCMC();
            }
        }
        int library = libraryLands + librarySpells;
        f[at++] = handLands;
        f[at++] = creatures;
        f[at++] = instants;
        f[at++] = cmc;
        f[at++] = castable;
        f[at++] = library == 0 ? 0 : (double) libraryLands / library;
        f[at++] = librarySpells == 0 ? 0 : (double) libraryCmc / librarySpells;
        return at;
    }

    private static List<String> names() {
        var names = new ArrayList<String>();
        for (String s : SIDE) {
            names.add("my_" + s);
        }
        for (String s : SIDE) {
            names.add("opp_" + s);
        }
        names.addAll(List.of(OWN));
        names.addAll(List.of(GAME));
        return List.copyOf(names);
    }
}
