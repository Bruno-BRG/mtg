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
 * An attack tax. The bot's Sphere of Safety makes the human pay {1} for each creature that attacks the bot, and every land the
 * human has is already tapped, so the tax cannot be paid from mana.
 */
final class SphereOfSafetyFixture implements GameFixture {

    @Override
    public boolean asksPerson() {
        return true;
    }

    @Override
    public void arrange(Game game) {
        Player human = game.getPlayers().get(0);
        Player bot = game.getPlayers().get(1);
        add(human, ZoneType.Battlefield, "Forest", "Forest", "Grizzly Bears");
        add(human, ZoneType.Library, "Forest", "Forest", "Forest", "Forest");
        add(bot, ZoneType.Battlefield, "Plains", "Sphere of Safety");
        add(bot, ZoneType.Library, "Plains", "Plains", "Plains", "Plains");
        human.shuffle(null);
        bot.shuffle(null);
        for (Card card : human.getCardsIn(ZoneType.Battlefield)) {
            if (card.isLand()) {
                card.setTapped(true);
            } else {
                card.setTapped(false);
                card.setSickness(false);
            }
        }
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
