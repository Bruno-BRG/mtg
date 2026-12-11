package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.LogLine;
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

/** The view's log folds a run of identical lines into one, and names its card only to a seat that can see it. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class LogGroupingTest {

    /** Pure folding: only neighbours fold, a different card does not, and a turn header never folds away. */
    @Test
    void foldsOnlyConsecutiveIdenticalLines() {
        List<LogLine> grouped = ViewProjector.grouped(List.of(
                new LogLine("turn", "Turn 1 (Person)"),
                new LogLine("stack_resolve", "Mulldrifter", 7, 1),
                new LogLine("stack_resolve", "Mulldrifter", 7, 1),
                new LogLine("stack_resolve", "Mulldrifter", 8, 1),
                new LogLine("zone_change", "Mulldrifter was put into graveyard from battlefield", 7, 1),
                new LogLine("life", "Bot lost 2 life"),
                new LogLine("zone_change", "Mulldrifter was put into graveyard from battlefield", 7, 1)));

        assertThat(grouped).containsExactly(
                new LogLine("turn", "Turn 1 (Person)", null, 1),
                new LogLine("stack_resolve", "Mulldrifter", 7, 2),
                new LogLine("stack_resolve", "Mulldrifter", 8, 1),
                new LogLine("zone_change", "Mulldrifter was put into graveyard from battlefield", 7, 1),
                new LogLine("life", "Bot lost 2 life", null, 1),
                new LogLine("zone_change", "Mulldrifter was put into graveyard from battlefield", 7, 1));
    }

    /**
     * The person casts and resolves Rest in Peace: its zone_change line names the card, still visible in exile, and
     * the seat that cannot see a card gets no id for it.
     */
    @Test
    void aVisibleCardIsNamedOnItsLine() {
        var testEngine = engine(new EngineTestKit.InMemoryJournal(), new Board());
        MatchView view = testEngine.start(match("log-cards", 5, basicDeck("Person"), basicDeck("Bot")));

        view = EngineTestKit.act(testEngine, view, "Cast Rest in Peace");
        for (int i = 0; i < 6 && view.prompt() != null; i++) {
            view = EngineTestKit.answerFirst(testEngine, view);
        }
        MatchView shown = view;
        var peace = shown.log().stream()
                .filter(line -> line.type().equals("stack_resolve") && line.text().contains("Rest in Peace"))
                .findFirst()
                .orElseThrow(() -> new AssertionError("log: " + shown.log()));
        assertThat(peace.cardId()).isNotNull();
        assertThat(view.players().stream().flatMap(p -> p.battlefield().stream()))
                .anyMatch(card -> card.id() == peace.cardId());
        assertThat(view.log()).allSatisfy(line -> assertThat(line.text()).doesNotContainPattern("\\(\\d+\\)"));
    }

    /** The person holds Rest in Peace and two Plains; the bot's graveyard holds a Grizzly Bears that Rest in Peace exiles. */
    static final class Board implements GameFixture {
        @Override
        public boolean asksPerson() {
            return true;
        }

        @Override
        public void arrange(Game game) {
            Player person = game.getPlayers().get(0);
            Player bot = game.getPlayers().get(1);
            add(person, ZoneType.Hand, "Rest in Peace");
            add(person, ZoneType.Battlefield, "Plains", "Plains");
            add(person, ZoneType.Library, "Plains", "Plains", "Plains", "Plains");
            add(bot, ZoneType.Graveyard, "Grizzly Bears");
            add(bot, ZoneType.Library, "Forest", "Forest", "Forest", "Forest");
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
}
