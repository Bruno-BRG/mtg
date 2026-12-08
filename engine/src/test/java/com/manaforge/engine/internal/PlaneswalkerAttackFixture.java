package com.manaforge.engine.internal;

import forge.StaticData;
import forge.game.Game;
import forge.game.GameStage;
import forge.game.card.Card;
import forge.game.card.CounterEnumType;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.zone.ZoneType;
import forge.item.PaperCard;

import java.util.Objects;

/** The person has a Grizzly Bears ready to attack; the bot controls Jace Beleren, so the bears may attack it or the bot. */
final class PlaneswalkerAttackFixture implements GameFixture {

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
        add(bot, ZoneType.Battlefield, "Island", "Jace Beleren");
        add(bot, ZoneType.Library, "Island", "Island", "Island", "Island");
        for (Card card : bot.getCardsIn(ZoneType.Battlefield)) {
            if (card.isPlaneswalker()) {
                card.addCounterInternal(CounterEnumType.LOYALTY, 3, bot, false, null, null);
            }
        }
        human.shuffle(null);
        bot.shuffle(null);
        for (Card card : human.getCardsIn(ZoneType.Battlefield)) {
            card.setTapped(false);
            card.setSickness(false);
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
