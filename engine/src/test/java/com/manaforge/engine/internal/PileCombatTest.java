package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.CombatLine;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Identical creatures attack and block as a pile, a count at a time; the view predicts the damage of each attacker and
 * the defender's life after combat; and a person may ask Forge's blocking AI to declare their blocks.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class PileCombatTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void aPileAttacksACountAtATimeAndTheRestStaysReady() {
        ForgeMatchEngine engine = engine(journal, new PileCombatFixture(20));
        MatchView view = start(engine, "pile-attack");
        view = until(engine, view, v -> v.prompt().seat() == 0 && "attackers".equals(v.prompt().kind()));

        view = submit(engine, view, option(view, "attack_pile", "Attack with 6 × Grizzly Bears"));
        assertThat(view.prompt().kind()).as("one defender: the count comes next").isEqualTo("other");
        assertThat(view.prompt().title()).isEqualTo("How many Grizzly Bears attack Defender?");
        assertThat(labels(view)).containsExactly("1", "2", "3", "4", "5", "All 6");

        view = submit(engine, view, option(view, "other", "4"));
        assertThat(view.prompt().kind()).isEqualTo("attackers");
        assertThat(view.combat()).hasSize(4);
        assertThat(view.combat()).allSatisfy(line -> {
            assertThat(line.defenderSeat()).isEqualTo(1);
            assertThat(line.damage()).as("a Grizzly Bears deals 2 unblocked").isEqualTo(2);
            assertThat(line.blockerDamage()).isZero();
        });
        assertThat(labels(view)).as("the two left still form a pile").contains("Attack with 2 × Grizzly Bears");
        assertThat(view.players().get(1).combatLife()).as("20 life less four unblocked bears").isEqualTo(12);
        assertThat(view.players().get(0).combatLife()).as("nothing attacks seat 0").isNull();

        MatchView rebuilt = engine(journal, new PileCombatFixture(20)).view("pile-attack", 0);
        assertThat(rebuilt.combat()).as("the journal replays the pile and its count").isEqualTo(view.combat());
        assertThat(rebuilt.prompt().promptId()).isEqualTo(view.prompt().promptId());
    }

    @Test
    void aPileBlocksOneAttackerAndTheViewPredictsTheDamage() {
        ForgeMatchEngine engine = engine(journal, new PileCombatFixture(20));
        MatchView view = attackWithAll(engine, "pile-block");
        view = until(engine, view, v -> v.prompt().seat() == 1 && "blockers".equals(v.prompt().kind()));
        assertThat(labels(view)).contains("Block with 5 × Memnite", "Auto-block");

        view = submit(engine, view, option(view, "block_pile", "Block with 5 × Memnite"));
        assertThat(view.prompt().title()).isEqualTo("Block with 5 × Memnite: which attacker?");
        int attacker = view.prompt().options().get(0).cardId();
        view = submit(engine, view, view.prompt().options().get(0));
        assertThat(view.prompt().title()).startsWith("How many Memnite block Grizzly Bears");
        view = submit(engine, view, option(view, "other", "All 5"));

        CombatLine blocked = view.combat().stream().filter(line -> line.attackerId() == attacker).findFirst().orElseThrow();
        assertThat(blocked.blockerIds()).hasSize(5);
        assertThat(blocked.blockerDamage()).as("five Memnites deal 5 to the bear").isEqualTo(5);
        assertThat(view.players().get(1).combatLife()).as("five bears unblocked").isEqualTo(10);
    }

    @Test
    void autoBlockLetsForgeDeclareTheBlocksAndThePersonStillDecides() {
        ForgeMatchEngine engine = engine(journal, new PileCombatFixture(5));
        MatchView view = attackWithAll(engine, "auto-block");
        view = until(engine, view, v -> v.prompt().seat() == 1 && "blockers".equals(v.prompt().kind()));

        view = submit(engine, view, option(view, "auto_block", "Auto-block"));
        assertThat(view.prompt().kind()).as("the person still ends the declaration").isEqualTo("blockers");
        long blocks = view.combat().stream().mapToLong(line -> line.blockerIds().size()).sum();
        assertThat(blocks).as("at 5 life facing 12 damage, Forge blocks").isGreaterThan(0);
        assertThat(view.players().get(1).combatLife()).as("the blocks keep seat 1 alive").isGreaterThan(0);

        MatchView rebuilt = engine(journal, new PileCombatFixture(5)).view("auto-block", 1);
        assertThat(rebuilt.combat()).as("the journal replays Forge's blocks").isEqualTo(view.combat());
    }

    @Test
    void aStaleOrUnofferedPileAnswerIsRefused() {
        ForgeMatchEngine engine = engine(journal, new PileCombatFixture(20));
        MatchView view = start(engine, "pile-stale");
        view = until(engine, view, v -> v.prompt().seat() == 0 && "attackers".equals(v.prompt().kind()));
        MatchView asked = view;
        OptionView pile = option(asked, "attack_pile", "Attack with 6 × Grizzly Bears");
        submit(engine, asked, pile);

        assertThatThrownBy(() -> engine.submit(asked.matchId(), 0, asked.revision(), asked.prompt().promptId(), pile.id()))
                .as("the pile prompt was answered already").isInstanceOf(StaleChoice.class);
        MatchView count = engine.view("pile-stale", 0);
        assertThatThrownBy(() -> engine.submit(count.matchId(), 1, count.revision(), count.prompt().promptId(), 0))
                .as("seat 1 does not owe seat 0's count").isInstanceOf(IllegalChoice.class);
        assertThatThrownBy(() -> engine.submit(count.matchId(), 0, count.revision(), count.prompt().promptId(), 99))
                .as("no such count was offered").isInstanceOf(IllegalChoice.class);
    }

    private static MatchView start(ForgeMatchEngine engine, String id) {
        engine.start(matchSeats(id, 21, List.of(person("Attacker", basicDeck("A")), person("Defender", basicDeck("D")))));
        return current(engine, id);
    }

    private static MatchView attackWithAll(ForgeMatchEngine engine, String id) {
        MatchView view = until(engine, start(engine, id), v -> v.prompt().seat() == 0 && "attackers".equals(v.prompt().kind()));
        view = submit(engine, view, option(view, "attack_pile", "Attack with 6 × Grizzly Bears"));
        view = submit(engine, view, option(view, "other", "All 6"));
        return submit(engine, view, option(view, "attack", "Attack with 6 creatures"));
    }

    /** The view of the seat that owes a decision. */
    private static MatchView current(ForgeMatchEngine engine, String id) {
        MatchView first = engine.view(id, 0);
        if (first.prompt() != null) {
            return first;
        }
        MatchView second = engine.view(id, 1);
        return second.prompt() != null ? second : EngineTestKit.untilPrompt(engine, first);
    }

    /** Passes (or takes the first answer) for whichever seat is asked, until a prompt matches. */
    private static MatchView until(ForgeMatchEngine engine, MatchView start, Predicate<MatchView> stop) {
        MatchView view = start;
        for (int step = 0; step < 40 && !stop.test(view); step++) {
            OptionView pass = view.prompt().options().stream().filter(o -> "pass".equals(o.kind())).findFirst()
                    .orElse(view.prompt().options().get(0));
            view = submit(engine, view, pass);
        }
        assertThat(stop.test(view)).as("reached the expected prompt, at " + view.prompt()).isTrue();
        return view;
    }

    private static MatchView submit(ForgeMatchEngine engine, MatchView view, OptionView option) {
        engine.submit(view.matchId(), view.prompt().seat(), view.revision(), view.prompt().promptId(), option.id());
        return current(engine, view.matchId());
    }

    private static OptionView option(MatchView view, String kind, String label) {
        return view.prompt().options().stream().filter(o -> kind.equals(o.kind()) && label.equals(o.label())).findFirst()
                .orElseThrow(() -> new AssertionError("No " + kind + " '" + label + "' in " + labels(view)));
    }

    private static List<String> labels(MatchView view) {
        return view.prompt().options().stream().map(OptionView::label).toList();
    }
}
