package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.EffectView;
import com.manaforge.engine.api.EngineTypes.MatchView;
import forge.StaticData;
import forge.game.Game;
import forge.game.GameStage;
import forge.game.card.Card;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.zone.ZoneType;
import forge.item.PaperCard;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.Objects;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/** The view lists what changes the game right now, from the cards a seat can see, and nothing from hidden ones. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ActiveEffectsTest {

    /**
     * The person has Glorious Anthem and Grizzly Bears out and Tarmogoyf, whose only static ability sets its own size.
     * The bot has Rest in Peace out, and Ensnaring Bridge in hand, where it changes nothing and nobody else may see it.
     */
    static final class Board implements GameFixture {
        @Override
        public void arrange(Game game) {
            Player person = game.getPlayers().get(0);
            Player bot = game.getPlayers().get(1);
            add(person, ZoneType.Battlefield, "Glorious Anthem", "Grizzly Bears", "Tarmogoyf", "Forest");
            add(person, ZoneType.Library, "Forest", "Forest", "Forest", "Forest");
            add(bot, ZoneType.Battlefield, "Rest in Peace", "Plains");
            add(bot, ZoneType.Hand, "Ensnaring Bridge");
            add(bot, ZoneType.Library, "Plains", "Plains", "Plains", "Plains");
            game.setAge(GameStage.Play);
            game.getPhaseHandler().devModeSet(PhaseType.MAIN1, person);
            game.getPhaseHandler().onStackResolved();
        }

        private static void add(Player player, ZoneType zone, String... names) {
            for (String name : names) {
                PaperCard paper = Objects.requireNonNull(StaticData.instance().getCommonCards().getCard(name), name);
                player.getZone(zone).add(Card.fromPaperCard(paper, player));
            }
        }
    }

    @Test
    void bothSeatsSeeTheEffectsInForceAndNothingFromAHiddenHand() {
        var engine = engine(new EngineTestKit.InMemoryJournal(), new Board());
        MatchView mine = engine.start(match("effects", 3, basicDeck("Person"), basicDeck("Bot")));
        MatchView theirs = engine.view("effects", 1);

        for (MatchView view : List.of(mine, theirs)) {
            assertThat(view.effects()).extracting(EffectView::name)
                    .containsExactlyInAnyOrder("Glorious Anthem", "Rest in Peace");
            EffectView anthem = effect(view, "Glorious Anthem");
            assertThat(anthem.controllerSeat()).isZero();
            assertThat(anthem.zone()).isEqualTo("battlefield");
            assertThat(anthem.texts()).singleElement().asString().contains("+1/+1");
            assertThat(view.players().getFirst().battlefield()).anyMatch(card -> card.id() == anthem.cardId());
            assertThat(effect(view, "Rest in Peace").texts()).singleElement().asString().containsIgnoringCase("exile");
            // Ids are Forge's, not the player's.
            assertThat(view.effects()).flatExtracting(EffectView::texts).noneMatch(text -> text.matches(".*\\(\\d+\\).*"));
        }
        assertThat(mine.toString()).as("the bot's hand stays hidden").doesNotContain("Ensnaring Bridge");
    }

    private static EffectView effect(MatchView view, String name) {
        return view.effects().stream().filter(e -> e.name().equals(name)).findFirst().orElseThrow();
    }
}
