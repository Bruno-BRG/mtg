package com.manaforge.engine.internal;

import forge.ai.LobbyPlayerAi;
import forge.ai.PlayerControllerAi;
import forge.game.Game;
import forge.game.player.Player;
import forge.game.spellability.SpellAbility;
import forge.util.MyRandom;
import java.util.List;

/**
 * Forge's AI with a new player's slips: when it is about to cast a spell or activate an ability, it lets the chance go
 * by with the given probability (land drops always happen). It can still make the play later, at its next priority.
 * The slips draw on the match's random stream, so a journal replay makes the same ones.
 */
final class SlippingBot extends LobbyPlayerAi {

    private final int slipPercent;

    SlippingBot(String name, int slipPercent) {
        super(name, null);
        this.slipPercent = slipPercent;
    }

    @Override
    public Player createIngamePlayer(Game game, int id) {
        Player player = new Player(getName(), game, id);
        player.setFirstController(new Controller(game, player, this, slipPercent));
        return player;
    }

    static final class Controller extends PlayerControllerAi {

        private final int slipPercent;

        Controller(Game game, Player player, LobbyPlayerAi lobby, int slipPercent) {
            super(game, player, lobby);
            this.slipPercent = slipPercent;
        }

        @Override
        public List<SpellAbility> chooseSpellAbilityToPlay() {
            List<SpellAbility> plays = super.chooseSpellAbilityToPlay();
            if (plays == null || plays.isEmpty() || plays.get(0).isLandAbility()) {
                return plays;
            }
            return MyRandom.getRandom().nextInt(100) < slipPercent ? null : plays;
        }
    }
}
