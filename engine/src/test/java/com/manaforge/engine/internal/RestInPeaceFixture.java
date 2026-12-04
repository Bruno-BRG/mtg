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
 * The prototype's fixed non-deck scenario. The human holds Rest in Peace and Lightning Bolt. The bot has a Grizzly
 * Bears on the battlefield and an Elvish Mystic in its graveyard, and its hand holds a Runeclaw Bear.
 */
final class RestInPeaceFixture implements GameFixture {

    @Override
    public void arrange(Game game) {
        Player human = game.getPlayers().get(0);
        Player bot = game.getPlayers().get(1);
        add(human, ZoneType.Hand, "Rest in Peace", "Lightning Bolt");
        add(human, ZoneType.Battlefield, "Plains", "Plains", "Mountain", "Mountain");
        add(human, ZoneType.Library, "Plains", "Mountain", "Plains", "Mountain");
        add(bot, ZoneType.Hand, "Runeclaw Bear", "Forest");
        add(bot, ZoneType.Battlefield, "Forest", "Grizzly Bears");
        add(bot, ZoneType.Graveyard, "Elvish Mystic");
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
