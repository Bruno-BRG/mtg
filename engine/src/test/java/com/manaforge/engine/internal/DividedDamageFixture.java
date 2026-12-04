package com.manaforge.engine.internal;

import forge.StaticData;
import forge.game.GameStage;
import forge.game.card.Card;
import forge.game.Game;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.zone.ZoneType;
import forge.item.PaperCard;

import java.util.Objects;

/**
 * A divided-damage scenario. The human holds Fire // Ice with mana for it. The bot has a Grizzly Bears on the
 * battlefield, so Fire has a creature to aim at.
 */
final class DividedDamageFixture implements GameFixture {

    @Override
    public void arrange(Game game) {
        Player human = game.getPlayers().get(0);
        Player bot = game.getPlayers().get(1);
        add(human, ZoneType.Hand, "Fire // Ice");
        add(human, ZoneType.Battlefield, "Mountain", "Plains");
        add(human, ZoneType.Library, "Plains", "Mountain", "Plains", "Mountain");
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
