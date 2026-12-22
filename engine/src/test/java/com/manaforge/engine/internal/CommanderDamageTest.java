package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CommanderDamage;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import forge.StaticData;
import forge.game.Game;
import forge.game.GameStage;
import forge.game.card.Card;
import forge.game.phase.PhaseType;
import forge.game.player.Player;
import forge.game.zone.ZoneType;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static org.assertj.core.api.Assertions.assertThat;

/** The view counts the combat damage each commander has dealt to a player, the same for every seat. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class CommanderDamageTest {

    private static final String MATCH = "commander-damage";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void onlyTheCommandersCombatDamageCountsAndEverySeatReadsIt() {
        ForgeMatchEngine engine = engine(journal, new CommanderAttack());
        engine.start(matchSeats(MATCH, 21, List.of(person("Attacker", basicDeck("A")), person("Defender", basicDeck("D")))));
        MatchView view = asked(engine);
        assertThat(view.players()).allSatisfy(player -> assertThat(player.commanderDamage()).isEmpty());

        for (int step = 0; step < 40 && view.players().get(1).life() == 20; step++) {
            view = answer(engine, view);
        }

        assertThat(view.players().get(1).life()).as("the commander and the bear both hit").isEqualTo(15);
        for (int seat = 0; seat < 2; seat++) {
            MatchView seen = engine.view(MATCH, seat);
            assertThat(seen.players().get(0).commanderDamage()).as("nothing hit seat 0").isEmpty();
            assertThat(seen.players().get(1).commanderDamage()).as("as seat %d reads it", seat).singleElement()
                    .satisfies(dealt -> {
                        assertThat(dealt.name()).isEqualTo("Hill Giant");
                        assertThat(dealt.ownerSeat()).isZero();
                        assertThat(dealt.damage()).as("the bear's 2 are not commander damage").isEqualTo(3);
                        assertThat(dealt.lethal()).isEqualTo(21);
                    });
        }

        List<CommanderDamage> before = view.players().get(1).commanderDamage();
        MatchView rebuilt = engine(journal, new CommanderAttack()).view(MATCH, 1);
        assertThat(rebuilt.players().get(1).commanderDamage()).as("the journal replays it").isEqualTo(before);
    }

    /** Attacks with everything that can, then passes. */
    private static MatchView answer(ForgeMatchEngine engine, MatchView view) {
        List<OptionView> options = view.prompt().options();
        OptionView choice = options.stream().filter(o -> "attack".equals(o.kind()) && o.cardId() != null).findFirst()
                .or(() -> options.stream().filter(o -> "pass".equals(o.kind())).findFirst())
                .orElse(options.get(0));
        engine.submit(MATCH, view.prompt().seat(), view.revision(), view.prompt().promptId(), choice.id());
        return asked(engine);
    }

    /** The view of the seat that owes a decision. */
    private static MatchView asked(ForgeMatchEngine engine) {
        MatchView first = engine.view(MATCH, 0);
        if (first.prompt() != null) {
            return first;
        }
        MatchView second = engine.view(MATCH, 1);
        return second.prompt() != null ? second : EngineTestKit.untilPrompt(engine, first);
    }

    /** Seat 0's commander, a Hill Giant, and a Grizzly Bears face an empty board in seat 0's first main phase. */
    private static final class CommanderAttack implements GameFixture {

        @Override
        public boolean asksPerson() {
            return true;
        }

        @Override
        public void arrange(Game game) {
            Player attacker = game.getPlayers().get(0);
            add(attacker, ZoneType.Battlefield, "Hill Giant").setCommander(true);
            add(attacker, ZoneType.Battlefield, "Grizzly Bears");
            for (Player player : game.getPlayers()) {
                for (int i = 0; i < 4; i++) {
                    add(player, ZoneType.Library, "Forest");
                }
            }
            game.setAge(GameStage.Play);
            game.getPhaseHandler().devModeSet(PhaseType.MAIN1, attacker);
            game.getPhaseHandler().onStackResolved();
        }

        private static Card add(Player player, ZoneType zone, String name) {
            Card card = Card.fromPaperCard(StaticData.instance().getCommonCards().getCard(name), player);
            player.getZone(zone).add(card);
            card.setSickness(false);
            return card;
        }
    }
}
