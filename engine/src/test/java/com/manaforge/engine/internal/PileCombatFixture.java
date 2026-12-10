package com.manaforge.engine.internal;

import forge.StaticData;
import forge.game.Game;
import forge.game.GameStage;
import forge.game.card.Card;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.zone.ZoneType;
import forge.item.PaperCard;

import java.util.Objects;

/**
 * Two people. Seat 0 has six Grizzly Bears ready to attack; seat 1 has five Memnites and a Hill Giant to block with, and
 * the life the test gives it. It is seat 0's first main phase.
 */
final class PileCombatFixture implements GameFixture {

    private final int defenderLife;

    PileCombatFixture(int defenderLife) {
        this.defenderLife = defenderLife;
    }

    @Override
    public boolean asksPerson() {
        return true;
    }

    @Override
    public void arrange(Game game) {
        Player attacker = game.getPlayers().get(0);
        Player defender = game.getPlayers().get(1);
        for (int i = 0; i < 6; i++) {
            add(attacker, ZoneType.Battlefield, "Grizzly Bears");
        }
        for (int i = 0; i < 5; i++) {
            add(defender, ZoneType.Battlefield, "Memnite");
        }
        add(defender, ZoneType.Battlefield, "Hill Giant");
        for (Player player : game.getPlayers()) {
            for (int i = 0; i < 4; i++) {
                add(player, ZoneType.Library, "Forest");
            }
            for (Card card : player.getCardsIn(ZoneType.Battlefield)) {
                card.setTapped(false);
                card.setSickness(false);
            }
        }
        defender.setLife(defenderLife, null);
        game.setAge(GameStage.Play);
        game.getPhaseHandler().devModeSet(PhaseType.MAIN1, attacker);
        game.getPhaseHandler().onStackResolved();
    }

    private static void add(Player player, ZoneType zone, String name) {
        PaperCard paper = Objects.requireNonNull(StaticData.instance().getCommonCards().getCard(name), name);
        player.getZone(zone).add(Card.fromPaperCard(paper, player));
    }
}
