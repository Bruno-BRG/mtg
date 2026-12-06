package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineExceptions.UnsupportedDeck;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.CombatLine;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.TableAnchor;
import com.manaforge.engine.api.EngineTypes.TableLink;
import forge.StaticData;
import forge.game.card.Card;
import forge.game.card.CounterEnumType;
import forge.game.combat.Combat;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.zone.ZoneType;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** What the engine refuses, and what each seat is allowed to see. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class MatchBoundaryTest {

    private static final String ID = "boundary";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void rejectsAChoiceWithAStaleRevisionOrPromptId() {
        MatchView view = started();
        long promptId = view.prompt().promptId();

        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision() + 1, promptId, 0)).isInstanceOf(StaleChoice.class);
        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId + 1, 0)).isInstanceOf(StaleChoice.class);
        assertThat(engine.view(ID, 0)).isEqualTo(view);
    }

    @Test
    void rejectsAnOptionThatWasNotOffered() {
        MatchView view = started();
        long promptId = view.prompt().promptId();

        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId, 999)).isInstanceOf(IllegalChoice.class);
        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId, -1)).isInstanceOf(IllegalChoice.class);
        assertThat(engine.view(ID, 0)).isEqualTo(view);
    }

    @Test
    void theBotNeverChooses() {
        MatchView view = started();

        assertThatThrownBy(() -> engine.submit(ID, 1, view.revision(), view.prompt().promptId(), 0))
                .isInstanceOf(IllegalChoice.class)
                .hasMessage("The bot does not choose.");
    }

    @Test
    void eachSeatSeesOnlyItsOwnHandAndPrompt() {
        MatchView view = started();

        MatchView human = engine.view(ID, 0);
        assertThat(human.players().get(0).hand()).isNotEmpty();
        assertThat(human.players().get(1).hand()).isEmpty();
        assertThat(human.players().get(1).handSize()).isPositive();
        assertThat(human.prompt()).isNotNull();

        MatchView bot = engine.view(ID, 1);
        assertThat(bot.prompt()).isNull();
        assertThat(bot.players().get(0).hand()).isEmpty();
        assertThat(bot.players().get(0).handSize()).isEqualTo(human.players().get(0).hand().size());
        assertThat(bot.revision()).isEqualTo(view.revision());
    }

    @Test
    void combatLinksUseTheActualPlaneswalkerAndBattleDefenders() {
        var combatEngine = engine(journal, game -> {
            new DividedDamageFixture().arrange(game);
            Player human = game.getPlayers().get(0);
            Player bot = game.getPlayers().get(1);
            Card lions = addPermanent(human, "Savannah Lions");
            Card bear = addPermanent(human, "Grizzly Bears");
            Card planeswalker = addPermanent(bot, "Gideon of the Trials");
            planeswalker.setCounters(CounterEnumType.LOYALTY, 3);
            Card battle = addPermanent(human, "Invasion of Zendikar");
            battle.setCounters(CounterEnumType.DEFENSE, 3);
            battle.setProtectingPlayer(bot);

            game.getPhaseHandler().devModeSet(PhaseType.COMBAT_DECLARE_BLOCKERS, human);
            var combat = new Combat(human);
            game.getPhaseHandler().setCombat(combat);
            combat.addAttacker(lions, planeswalker);
            combat.addAttacker(bear, battle);
        });
        MatchView view = combatEngine.start(match(ID, 1, basicDeck("Human"), basicDeck("Bot")));
        var lions = permanent(view, 0, "Savannah Lions");
        var bear = permanent(view, 0, "Grizzly Bears");
        var planeswalker = permanent(view, 1, "Gideon of the Trials");
        var battle = permanent(view, 0, "Invasion of Zendikar");

        assertThat(view.links()).containsExactlyInAnyOrder(
                new TableLink("attack", lions, planeswalker), new TableLink("attack", bear, battle));
        assertThat(view.combat()).containsExactlyInAnyOrder(
                new CombatLine(lions.id(), 1, List.of()), new CombatLine(bear.id(), 0, List.of()));
    }

    @Test
    void aRepeatedChoiceIsStale() {
        MatchView view = started();
        long promptId = view.prompt().promptId();

        MatchView after = engine.submit(ID, 0, view.revision(), promptId, 0);
        assertThat(after.revision()).isEqualTo(view.revision() + 1);
        assertThatThrownBy(() -> engine.submit(ID, 0, view.revision(), promptId, 0)).isInstanceOf(StaleChoice.class);
        assertThat(engine.view(ID, 0)).isEqualTo(after);
    }

    @Test
    void aFailedJournalWriteLeavesTheMatchUnchanged() {
        MatchView before = started();
        long promptId = before.prompt().promptId();

        journal.failNextAppends(1);
        assertThatThrownBy(() -> engine.submit(ID, 0, before.revision(), promptId, 0))
                .isInstanceOf(IllegalStateException.class);
        assertThat(engine.view(ID, 0)).isEqualTo(before);
        assertThat(journal.entries(ID)).hasSize((int) before.revision());

        MatchView after = answerFirst(engine, before);
        assertThat(after.revision()).isEqualTo(before.revision() + 1);
        assertThat(journal.entries(ID)).hasSize((int) after.revision());
    }

    @Test
    void unknownMatchesAndSeatsAreNotFound() {
        started();

        assertThatThrownBy(() -> engine.view("missing", 0)).isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.view(ID, 2)).isInstanceOf(MatchNotFound.class);
        assertThatThrownBy(() -> engine.submit(ID, 2, 0, 1, 0)).isInstanceOf(MatchNotFound.class);
    }

    @Test
    void aDeckTheEngineCannotPlayIsRefusedBeforeItIsJournaled() {
        var short6 = new DeckSpec("Short", List.of(card("Forest", 6)), List.of());

        assertThatThrownBy(() -> engine.start(match("short", 1, short6, basicDeck("B"))))
                .isInstanceOf(UnsupportedDeck.class);
        assertThat(journal.find("short")).isEmpty();
    }

    @Test
    void aMatchIdCanBeStartedOnlyOnce() {
        MatchView view = started();

        assertThatThrownBy(() -> engine.start(match(ID, 1, basicDeck("A"), basicDeck("B"))))
                .isInstanceOf(IllegalStateException.class);
        assertThat(journal.entries(ID)).hasSize((int) view.revision());
    }

    private MatchView started() {
        return toPriority(engine, engine.start(match(ID, 3, basicDeck("A"), basicDeck("B"))));
    }

    private static Card addPermanent(Player player, String name) {
        Card card = Card.fromPaperCard(StaticData.instance().getCommonCards().getCard(name), player);
        player.getZone(ZoneType.Battlefield).add(card);
        return card;
    }

    private static TableAnchor permanent(MatchView view, int seat, String name) {
        int id = view.players().get(seat).battlefield().stream()
                .filter(card -> card.name().equals(name)).findFirst().map(CardView::id).orElseThrow();
        return new TableAnchor("card", id);
    }
}
