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
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/**
 * The learned position model's inputs on a fixed board. The model's weights depend on these values exactly, so a
 * cheaper way of computing them must not move them.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class PositionFeaturesTest {

    @Test
    void aFixedBoardHasTheseFeatures() {
        EngineLock.runExclusive(() -> {
            Game game = fixedGame();
            double[] features = PositionFeatures.of(game, game.getPlayers().get(0), game.getPlayers().get(1));
            assertThat(features).as(Arrays.toString(features)).containsExactly(EXPECTED);
        });
    }

    @Test
    void aSecondIdenticalBoardSeesTheSameFeatures() {
        EngineLock.runExclusive(() -> {
            Game first = fixedGame();
            double[] before = PositionFeatures.of(first, first.getPlayers().get(0), first.getPlayers().get(1));
            Game second = fixedGame();
            double[] other = PositionFeatures.of(second, second.getPlayers().get(0), second.getPlayers().get(1));
            assertThat(other).as("the evaluator keeps no state between calls").containsExactly(before);
            assertThat(PositionFeatures.of(first, first.getPlayers().get(0), first.getPlayers().get(1)))
                    .containsExactly(before);
        });
    }

    /**
     * The numbers these values had before the evaluator was reused: computed once, never re-derived. A change here
     * means the model must be retrained, so the test spells out every feature instead of a hash.
     */
    private static final double[] EXPECTED = {
        20.0, 0.0, 2.0, 4.0, 0.0, 3.0, 3.0, 2.0, 5.0, 5.0, 3.0, 2.0, 5.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
        0.0, 0.0, 0.0, 0.0, 3.5700000000000003, 0.0, 0.0, 0.0, 20.0, 0.0, 2.0, 2.0, 0.0, 2.0, 2.0, 1.0, 3.0, 3.0,
        3.0, 1.0, 3.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.91, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0,
        3.0, 2.0, 0.5, 1.0, 1.0, 1.0, 7.74, 4.0, 7.0, 0.0, 2.0, 1.6600000000000004, 0.0, 1.0,
    };

    /** A two-player game at the second main phase of my turn, with small fixed zones; no game loop runs. */
    private static Game fixedGame() {
        Deck deck = new DeckResolver(EngineTestKit.runtime())
                .build(new DeckSpec("RG", BotArena.DECKS.get("rg-midrange"), List.of()));
        var players = List.of(new RegisteredPlayer(deck).setPlayer(BotSettings.BASIC.lobby("Me")),
                new RegisteredPlayer(deck).setPlayer(BotSettings.BASIC.lobby("Opponent")));
        Game game = new Match(new GameRules(GameType.Constructed), players, "features test").createGame();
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
        return game;
    }

    private static void add(Player player, ZoneType zone, String... names) {
        for (String name : names) {
            PaperCard paper = Objects.requireNonNull(StaticData.instance().getCommonCards().getCard(name), name);
            player.getZone(zone).add(Card.fromPaperCard(paper, player));
        }
    }
}
