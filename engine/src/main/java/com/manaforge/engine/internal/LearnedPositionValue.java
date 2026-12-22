package com.manaforge.engine.internal;

import forge.ai.simulation.FlatMonteCarloPicker;
import forge.game.Game;
import forge.game.player.Player;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;

/**
 * Scores the end of a search rollout with the learned position model instead of Forge's board score: the model's
 * log-odds that the seat wins, times the model's scale, which puts it on the board score's scale so that the
 * search's other terms (held-up mana, crack-back risk) keep their weight. The model was trained on two-player games
 * only, so other games keep the board score.
 */
final class LearnedPositionValue implements FlatMonteCarloPicker.PositionValue {

    static final String RESOURCE = "/bot/position-model.txt";

    private static volatile LearnedPositionValue instance;

    private final PositionModel model;

    LearnedPositionValue(PositionModel model) {
        if (!model.features().equals(PositionFeatures.NAMES)) {
            throw new IllegalStateException("The position model was trained on other features than PositionFeatures");
        }
        this.model = model;
    }

    /** The model in the engine's resources, read once. */
    static LearnedPositionValue get() {
        if (instance == null) {
            synchronized (LearnedPositionValue.class) {
                if (instance == null) {
                    try (InputStream in = LearnedPositionValue.class.getResourceAsStream(RESOURCE)) {
                        if (in == null) {
                            throw new IllegalStateException("Missing resource " + RESOURCE);
                        }
                        instance = new LearnedPositionValue(PositionModel.read(in));
                    } catch (IOException e) {
                        throw new UncheckedIOException(e);
                    }
                }
            }
        }
        return instance;
    }

    @Override
    public Long value(Game game, Player ai) {
        if (game.getRegisteredPlayers().size() != 2) {
            return null;
        }
        Player opponent = ai.getWeakestOpponent();
        if (opponent == null) {
            return null;
        }
        return Math.round(model.scale() * margin(game, ai, opponent));
    }

    /** The model's log-odds that me, not opponent, wins, from what me could know. */
    double margin(Game game, Player me, Player opponent) {
        return model.margin(PositionFeatures.of(game, me, opponent));
    }
}
