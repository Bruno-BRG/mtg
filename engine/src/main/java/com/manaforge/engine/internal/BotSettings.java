package com.manaforge.engine.internal;

import forge.ai.AiController;
import forge.ai.LobbyPlayerAi;
import forge.ai.PlayerControllerAi;
import forge.game.player.Player;

/**
 * How a bot seat thinks. profile names a Forge AI profile (res/ai/*.ai; empty means Forge's built-in defaults).
 * search switches on Forge's flat Monte Carlo search, which plays each candidate out on copies of the game before it
 * chooses. maxSearch gives that search Forge's largest settings. Budgets are counted in rollouts (see
 * ForgeRuntime), so the same settings make the same choices on any machine.
 */
record BotSettings(String profile, boolean search, boolean maxSearch) {

    /** What every bot seat did before bot settings existed: default profile, no search. */
    static final BotSettings BASIC = new BotSettings("", false, false);

    LobbyPlayerAi lobby(String name) {
        var lobby = new LobbyPlayerAi(name, null);
        lobby.setAiProfile(profile);
        return lobby;
    }

    /** Applies the search switches to a bot's ingame player. Call once the game is created, before it starts. */
    void applyTo(Player player) {
        AiController ai = ((PlayerControllerAi) player.getController()).getAi();
        ai.setFlatMonteCarloOverride(search);
        ai.setFlatMonteCarloMaxOverride(search && maxSearch);
    }
}
