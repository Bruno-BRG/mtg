package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.BotLevel;
import forge.ai.AiController;
import forge.ai.LobbyPlayerAi;
import forge.ai.PlayerControllerAi;
import forge.game.player.Player;

/**
 * How a bot seat thinks. profile names a Forge AI profile (res/ai/*.ai; empty means Forge's built-in defaults).
 * search switches on Forge's flat Monte Carlo search, which plays each candidate out on copies of the game before it
 * chooses; attackSearch lets it compare attacks that way too; maxSearch gives the search Forge's largest settings,
 * attacks included. Budgets are counted in rollouts (see ForgeRuntime), so the same settings make the same choices on
 * any machine. learned scores the search's rollouts with the learned position model ({@link LearnedPositionValue})
 * instead of Forge's board score. slipPercent makes the bot miss plays now and then ({@link EngineBot}); every bot seat
 * is an EngineBot, which also keeps the match's time budget. lookaheadPercent is how much of the opponent's next turn
 * the rollouts count (the search's {@code opponentLookaheadPercent}); null keeps the profile's value.
 */
record BotSettings(String profile, boolean search, boolean attackSearch, boolean maxSearch, boolean learned,
                   int slipPercent, Integer lookaheadPercent) {

    /** What every bot seat did before bot settings existed: default profile, no search. */
    static final BotSettings BASIC = new BotSettings("", false, false, false, false, 0, null);

    /** The settings of a level; no level (a seat journaled before levels existed) gets the basic bot. */
    static BotSettings of(BotLevel level) {
        if (level == null) {
            return BASIC;
        }
        return switch (level) {
            case EASY -> new BotSettings("", false, false, false, false, 30, null);
            case MEDIUM -> BASIC;
            case HARD -> new BotSettings("", true, true, false, true, 0, 50);
            case EXPERT -> new BotSettings("", true, true, true, true, 0, 50);
        };
    }

    LobbyPlayerAi lobby(String name) {
        LobbyPlayerAi lobby = new EngineBot(name, slipPercent);
        lobby.setAiProfile(profile);
        return lobby;
    }

    /** Applies the search switches to a bot's ingame player. Call once the game is created, before it starts. */
    void applyTo(Player player) {
        AiController ai = ((PlayerControllerAi) player.getController()).getAi();
        ai.setFlatMonteCarloOverride(search);
        ai.setFlatMonteCarloAttackOverride(search && attackSearch ? Boolean.TRUE : null);
        ai.setFlatMonteCarloMaxOverride(search && maxSearch);
        ai.setFlatMonteCarloPositionValue(search && learned ? LearnedPositionValue.get() : null);
        ai.setFlatMonteCarloLookahead(lookaheadPercent);
    }
}
