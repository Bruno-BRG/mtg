package com.manaforge.engine.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import forge.StaticData;
import forge.ai.PlayerControllerAi;
import forge.deck.Deck;
import forge.game.Game;
import forge.game.GameRules;
import forge.game.GameStage;
import forge.game.GameType;
import forge.game.Match;
import forge.game.card.Card;
import forge.game.combat.Combat;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.player.RegisteredPlayer;
import forge.game.spellability.SpellAbility;
import forge.game.zone.ZoneType;
import forge.item.PaperCard;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/** What the bot does with an instant once combat is under way. No game loop runs: each test stages one board. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class BotCombatTricksTest {

    @Test
    void theAttackingBotBurnsTheBlockerThatWouldKillItsCreature() {
        onBlockedBears("Hill Giant", (blocker, plays) -> {
            assertThat(plays).as("the bot casts its bolt now, while it still saves the Bears").isNotNull().isNotEmpty();
            SpellAbility bolt = plays.get(0);
            assertThat(bolt.getHostCard().getName()).isEqualTo("Lightning Bolt");
            assertThat(bolt.getTargetCard()).as("the bolt goes to the blocker, not the better creature").isSameAs(blocker);
        });
    }

    @Test
    void theAttackingBotDoesNotBurnABlockerItsCreatureSurvives() {
        onBlockedBears("Wall of Wood", (blocker, plays) -> {
            if (plays != null && !plays.isEmpty()) {
                assertThat(plays.get(0).getTargetCard()).as("a 0/3 wall does not threaten the Bears").isNotSameAs(blocker);
            }
        });
    }

    private interface BlockCheck {
        void check(Card blocker, List<SpellAbility> plays);
    }

    /**
     * The bot attacks with Grizzly Bears, holding Lightning Bolt and an untapped Mountain. The opponent blocks with the
     * named creature and also has a Vampire Nighthawk, which the bolt kills and which is worth more, that does not block.
     * The check gets the blocker and what the bot chooses to play at its priority in the declare-blockers step.
     */
    private static void onBlockedBears(String blockerName, BlockCheck check) {
        EngineTestKit.runtime(); // loads the cards; outside the lock, which the loader takes itself
        EngineLock.runExclusive(() -> {
            Game game = twoBots();
            Player bot = game.getPlayers().get(0);
            Player opponent = game.getPlayers().get(1);
            add(bot, ZoneType.Battlefield, "Mountain");
            Card bears = add(bot, ZoneType.Battlefield, "Grizzly Bears");
            add(bot, ZoneType.Hand, "Lightning Bolt");
            add(bot, ZoneType.Library, "Mountain", "Mountain");
            Card blocker = add(opponent, ZoneType.Battlefield, blockerName);
            add(opponent, ZoneType.Battlefield, "Vampire Nighthawk");
            add(opponent, ZoneType.Library, "Forest", "Forest");
            game.setAge(GameStage.Play);
            game.getPhaseHandler().devModeSet(PhaseType.COMBAT_DECLARE_BLOCKERS, bot);
            Combat combat = new Combat(bot);
            combat.addAttacker(bears, opponent);
            combat.addBlocker(bears, blocker);
            combat.orderBlockersForDamageAssignment();
            game.getPhaseHandler().setCombat(combat);
            bears.setTapped(true);

            check.check(blocker, ((PlayerControllerAi) bot.getController()).getAi().chooseSpellAbilityToPlay());
        });
    }

    private static Game twoBots() {
        Deck deck = new DeckResolver(EngineTestKit.runtime())
                .build(new DeckSpec("RG", BotArena.DECKS.get("rg-midrange"), List.of()));
        var players = List.of(new RegisteredPlayer(deck).setPlayer(BotSettings.BASIC.lobby("Bot")),
                new RegisteredPlayer(deck).setPlayer(BotSettings.BASIC.lobby("Opponent")));
        return new Match(new GameRules(GameType.Constructed), players, "combat tricks test").createGame();
    }

    private static Card add(Player player, ZoneType zone, String... names) {
        Card last = null;
        for (String name : names) {
            PaperCard paper = Objects.requireNonNull(StaticData.instance().getCommonCards().getCard(name), name);
            last = Card.fromPaperCard(paper, player);
            player.getZone(zone).add(last);
        }
        return last;
    }
}
