package com.manaforge.engine.internal;

import forge.ai.LobbyPlayerAi;
import forge.ai.PlayerControllerAi;
import forge.game.Game;
import forge.game.combat.Combat;
import forge.game.player.Player;
import forge.game.spellability.SpellAbility;
import forge.util.MyRandom;
import java.util.List;

/**
 * Forge's AI as a table bot, with two additions. A new player's slips: with slipPercent, when the bot is about to cast a
 * spell or activate an ability, it lets the chance go by (land drops always happen). It can still make the play later,
 * at its next priority. The slips draw on the match's random stream, so a journal replay makes the same ones. And the
 * match's time budget: before each spell choice, attack, block and target choice, the bot checks the budget
 * ({@link EngineLock#checkBudget}), so a match that runs too long stops instead of holding the engine.
 */
final class EngineBot extends LobbyPlayerAi {

    private final int slipPercent;

    EngineBot(String name, int slipPercent) {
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
        public Player chooseStartingPlayer(boolean firstGame) {
            var match = EngineLock.current();
            return match == null || match.fixture() ? super.chooseStartingPlayer(firstGame) : match.startingPlayer(getGame());
        }

        @Override
        public List<SpellAbility> chooseSpellAbilityToPlay() {
            EngineLock.checkBudget();
            List<SpellAbility> plays = super.chooseSpellAbilityToPlay();
            // No slip draw at all when slips are off, so a bot without slips uses the random stream exactly as before.
            if (slipPercent == 0 || plays == null || plays.isEmpty() || plays.get(0).isLandAbility()) {
                return plays;
            }
            return MyRandom.getRandom().nextInt(100) < slipPercent ? null : plays;
        }

        @Override
        public void declareAttackers(Player attacker, Combat combat) {
            EngineLock.checkBudget();
            super.declareAttackers(attacker, combat);
        }

        @Override
        public void declareBlockers(Player defender, Combat combat) {
            EngineLock.checkBudget();
            super.declareBlockers(defender, combat);
        }

        @Override
        public boolean chooseTargetsFor(SpellAbility currentAbility) {
            EngineLock.checkBudget();
            return super.chooseTargetsFor(currentAbility);
        }
    }
}
