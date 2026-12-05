package com.manaforge.engine.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import forge.StaticData;
import forge.deck.Deck;
import forge.game.Game;
import forge.game.GameRules;
import forge.game.GameStage;
import forge.game.GameType;
import forge.game.Match;
import forge.game.card.Card;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.player.RegisteredPlayer;
import forge.game.zone.ZoneType;
import forge.item.PaperCard;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/**
 * The learned model that scores the search of the hard and expert bots: it sees only what its player could know, and
 * life is never worth less than nothing to it.
 */
@Timeout(value = 5, unit = TimeUnit.MINUTES)
class LearnedPositionValueTest {

    @Test
    void moreOwnLifeNeverLooksWorseAndMoreOpponentLifeNeverLooksBetter() {
        onBoard((game, me, opponent) -> {
            var model = LearnedPositionValue.get();
            me.setLife(1, null);
            long atOne = model.value(game, me);
            long previous = atOne;
            for (int life = 2; life <= 30; life++) {
                me.setLife(life, null);
                long value = model.value(game, me);
                assertThat(value).as("my life %d", life).isGreaterThanOrEqualTo(previous);
                previous = value;
            }
            assertThat(previous).as("my life 30 against 1").isGreaterThan(atOne);

            me.setLife(20, null);
            opponent.setLife(1, null);
            atOne = model.value(game, me);
            previous = atOne;
            for (int life = 2; life <= 30; life++) {
                opponent.setLife(life, null);
                long value = model.value(game, me);
                assertThat(value).as("opponent life %d", life).isLessThanOrEqualTo(previous);
                previous = value;
            }
            assertThat(atOne).as("opponent life 1 against 30").isGreaterThan(previous);
        });
    }

    @Test
    void theFeaturesIgnoreWhatTheOpponentHoldsAndTheOrderOfTheirLibrary() {
        onBoard((game, me, opponent) -> {
            double[] before = PositionFeatures.of(game, me, opponent);

            opponent.getZone(ZoneType.Hand).removeAllCards(true);
            add(opponent, ZoneType.Hand, "Craw Wurm", "Counterspell");
            opponent.getZone(ZoneType.Library).removeAllCards(true);
            add(opponent, ZoneType.Library, "Serra Angel", "Island");

            assertThat(PositionFeatures.of(game, me, opponent)).containsExactly(before);
        });
    }

    private interface BoardCheck {
        void check(Game game, Player me, Player opponent);
    }

    /** A two-player game at the second main phase of my turn, with small fixed zones; no game loop runs. */
    private static void onBoard(BoardCheck check) {
        EngineLock.runExclusive(() -> {
            Deck deck = new DeckResolver(EngineTestKit.runtime())
                    .build(new DeckSpec("RG", BotArena.DECKS.get("rg-midrange"), List.of()));
            var players = List.of(new RegisteredPlayer(deck).setPlayer(BotSettings.BASIC.lobby("Me")),
                    new RegisteredPlayer(deck).setPlayer(BotSettings.BASIC.lobby("Opponent")));
            Game game = new Match(new GameRules(GameType.Constructed), players, "model test").createGame();
            Player me = game.getPlayers().get(0);
            Player opponent = game.getPlayers().get(1);
            add(me, ZoneType.Battlefield, "Mountain", "Forest", "Forest", "Grizzly Bears", "Hill Giant");
            add(me, ZoneType.Hand, "Lightning Bolt", "Runeclaw Bear");
            add(me, ZoneType.Library, "Forest", "Mountain", "Shock", "Llanowar Elves");
            add(opponent, ZoneType.Battlefield, "Forest", "Plains", "Centaur Courser");
            add(opponent, ZoneType.Hand, "Giant Growth", "Forest");
            add(opponent, ZoneType.Library, "Forest", "Savannah Lions");
            game.setAge(GameStage.Play);
            game.getPhaseHandler().devModeSet(PhaseType.MAIN2, me);
            check.check(game, me, opponent);
        });
    }

    private static void add(Player player, ZoneType zone, String... names) {
        for (String name : names) {
            PaperCard paper = Objects.requireNonNull(StaticData.instance().getCommonCards().getCard(name), name);
            player.getZone(zone).add(Card.fromPaperCard(paper, player));
        }
    }
}
