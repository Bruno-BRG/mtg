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
 * "Choose a source": the human holds Reverse Damage with three untapped Plains, and a creature stands on each side, so
 * Forge's pool of sources holds several cards and its section headers.
 */
final class ReverseDamageFixture implements GameFixture {

    @Override
    public boolean asksPerson() {
        return true;
    }

    @Override
    public void arrange(Game game) {
        Player human = game.getPlayers().get(0);
        Player bot = game.getPlayers().get(1);
        add(human, ZoneType.Battlefield, "Plains", "Plains", "Plains", "Savannah Lions");
        add(human, ZoneType.Hand, "Reverse Damage");
        add(human, ZoneType.Library, "Plains", "Plains", "Plains", "Plains");
        add(bot, ZoneType.Battlefield, "Forest", "Grizzly Bears");
        add(bot, ZoneType.Library, "Forest", "Forest", "Forest", "Forest");
        human.shuffle(null);
        bot.shuffle(null);
        game.setAge(GameStage.Play);
        game.getPhaseHandler().devModeSet(PhaseType.MAIN1, human);
        game.getPhaseHandler().onStackResolved();
    }

    private static void add(Player player, ZoneType zone, String... names) {
        for (String name : names) {
            PaperCard paper = Objects.requireNonNull(StaticData.instance().getCommonCards().getCard(name), name);
            player.getZone(zone).add(Card.fromPaperCard(paper, player));
        }
    }
}
