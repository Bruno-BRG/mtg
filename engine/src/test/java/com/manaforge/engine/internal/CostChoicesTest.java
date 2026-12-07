package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Alternate, optional and variable costs at a real table: kicker and multikicker, X, delve, evoke, overload,
 * buyback, entwine and the alternative costs that replace mana with life or cards. Seat 0 is a person; every
 * assertion is on the seat view or on a prompt the person answers.
 */
@Timeout(value = 120, unit = TimeUnit.SECONDS)
class CostChoicesTest {

    private static final String ID = "cost-choices";
    private static final long SEED = 711;
    private static final int MAX_STEPS = 4000;

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final MatchEngine engine = engine(journal);

    // --- kicker and multikicker ------------------------------------------------------------------------------

    @Test
    void thePersonIsAskedToPayKickerAndTheCreatureEntersKicked() {
        MatchView view = untilCast(deck("Goblin Bushwhacker", 4, "Mountain", 20), "Cast Goblin Bushwhacker", 3);
        view = select(view, "Cast Goblin Bushwhacker");

        assertThat(view.prompt()).isNotNull();
        assertThat(view.prompt().title()).contains("additional cost");
        assertThat(labels(view)).as("the kicker is offered").anyMatch(label -> label.contains("Kicker"));

        view = select(view, "Kicker");
        view = until(view, state -> "2/1".equals(statsOrNull(state, 0, "Goblin Bushwhacker")), 40);
        assertThat(human(view).battlefield().stream().filter(CardView::tapped).count())
                .as("the kicker's {R} was paid too").isEqualTo(2);
        assertThat(stats(view, 0, "Goblin Bushwhacker")).isEqualTo("2/1");
    }

    @Test
    void aKickedBurstLightningDealsFourDamage() {
        MatchView view = untilCast(deck("Burst Lightning", 4, "Mountain", 20), "Cast Burst Lightning", 5);
        int botLife = bot(view).life();
        view = select(view, "Cast Burst Lightning");
        assertThat(labels(view)).as("the kicker is offered").anyMatch(label -> label.contains("Kicker"));
        view = select(view, "Kicker");

        view = until(view, state -> state.prompt() != null && "target".equals(state.prompt().kind()), 20);
        view = select(view, "Forge bot");
        view = until(view, state -> bot(state).life() == botLife - 4, 40);
        assertThat(bot(view).life()).isEqualTo(botLife - 4);
    }

    @Test
    void multikickerAsksHowManyTimesToPay() {
        MatchView view = untilCast(deck("Everflowing Chalice", 4, "Island", 20), "Cast Everflowing Chalice", 6);
        view = select(view, "Cast Everflowing Chalice");

        assertThat(view.prompt()).isNotNull();
        assertThat(view.prompt().title()).contains("Multikicker");
        assertThat(labels(view)).contains("2");
        view = select(view, "2");

        view = until(view, state -> names(human(state).battlefield()).contains("Everflowing Chalice"), 40);
        assertThat(counters(view, 0, "Everflowing Chalice")).as("one charge counter per kick")
                .anyMatch(counter -> counter.endsWith(" x2"));
    }

    // --- X ----------------------------------------------------------------------------------------------------

    @Test
    void thePersonChoosesXAndFireballDealsThatMuchDamage() {
        MatchView view = untilCast(deck("Fireball", 4, "Mountain", 20), "Cast Fireball", 4);
        int botLife = bot(view).life();
        view = select(view, "Cast Fireball");

        assertThat(view.prompt()).isNotNull();
        assertThat(view.prompt().title()).contains("Choose X");
        assertThat(labels(view)).contains("2");
        view = select(view, "2");

        view = until(view, state -> state.prompt() != null && "target".equals(state.prompt().kind()), 20);
        view = select(view, "Forge bot");
        // Fireball can take more targets; the first option after the first target avoids another one.
        view = answer(view);
        view = until(view, state -> bot(state).life() == botLife - 2, 40);
        assertThat(bot(view).life()).isEqualTo(botLife - 2);
    }

    @Test
    void strokeOfGeniusDrawsTheXThePersonChose() {
        MatchView view = untilCast(deck("Stroke of Genius", 4, "Island", 20), "Cast Stroke of Genius", 5);
        // Keep priority after the draw resolves, so the assertion does not race the next turn's draw.
        view = select(view, "Full control");
        int libraryBefore = human(view).librarySize();
        view = select(view, "Cast Stroke of Genius");
        assertThat(labels(view)).contains("2");
        view = select(view, "2");

        view = until(view, state -> state.prompt() != null && "target".equals(state.prompt().kind()), 20);
        view = select(view, "You");
        view = until(view, state -> human(state).librarySize() == libraryBefore - 2, 40);
        assertThat(human(view).librarySize()).isEqualTo(libraryBefore - 2);
    }

    @Test
    void hydroidKrasisUsesXForItsCastTriggerAndItsCounters() {
        DeckSpec human = new DeckSpec("Human",
                List.of(card("Hydroid Krasis", 4), card("Forest", 10), card("Island", 10)), List.of());
        MatchView view = untilCast(human, "Cast Hydroid Krasis", 7);
        int lifeBefore = human(view).life();
        view = select(view, "Cast Hydroid Krasis");
        assertThat(labels(view)).contains("4");
        view = select(view, "4");

        view = until(view, state -> names(human(state).battlefield()).contains("Hydroid Krasis"), 40);
        assertThat(stats(view, 0, "Hydroid Krasis")).isEqualTo("4/4");
        assertThat(counters(view, 0, "Hydroid Krasis")).as("one +1/+1 counter per X").anyMatch(c -> c.endsWith(" x4"));
        assertThat(human(view).life()).isEqualTo(lifeBefore + 2);
    }

    // --- alternative costs -------------------------------------------------------------------------------------

    @Test
    void forceOfWillIsOfferedForLifeAndABlueCard() {
        DeckSpec human = new DeckSpec("Human",
                List.of(card("Force of Will", 4), card("Divination", 8), card("Island", 12)), List.of());
        DeckSpec bot = new DeckSpec("Bot", List.of(card("Lightning Bolt", 4), card("Mountain", 20)), List.of());
        MatchView view = start(human, bot);
        view = untilOpponentSpell(view, "Cast Force of Will");
        String countered = view.stack().get(0).name();
        int lifeBefore = human(view).life();

        assertThat(labels(view)).as("the alternative cost is readable: " + labels(view))
                .anyMatch(l -> l.contains("blue card"));
        view = select(view, "blue card");

        view = until(view, state -> state.prompt() != null && "target".equals(state.prompt().kind()), 20);
        assertThat(labels(view)).anyMatch(l -> l.startsWith("On the stack:"));
        view = select(view, "On the stack:");
        view = until(view, state -> names(bot(state).graveyard()).contains(countered), 40);
        assertThat(names(bot(view).graveyard())).contains(countered);
        assertThat(human(view).life()).isEqualTo(lifeBefore - 1);
    }

    @Test
    void snuffOutCanBeCastForFourLife() {
        MatchView view = untilBotCreature(start(deck("Snuff Out", 4, "Swamp", 20), basicDeck("Bot")));
        int lifeBefore = human(view).life();
        int bearsBefore = countNamed(bot(view).battlefield(), "Grizzly Bears");
        assertThat(labels(view)).as("paying life is readable").anyMatch(l -> l.contains("4 life"));
        view = select(view, "4 life");

        view = until(view, state -> state.prompt() != null && "target".equals(state.prompt().kind()), 20);
        view = selectCreatureTarget(view, 1);
        view = until(view, state -> countNamed(bot(state).battlefield(), "Grizzly Bears") == bearsBefore - 1, 40);
        assertThat(countNamed(bot(view).battlefield(), "Grizzly Bears")).isEqualTo(bearsBefore - 1);
        assertThat(human(view).life()).isEqualTo(lifeBefore - 4);
    }

    @Test
    void evokeIsOfferedAndSacrificesTheCreature() {
        MatchView view = untilCast(deck("Mulldrifter", 4, "Island", 20), "Cast Mulldrifter", 3);
        assertThat(labels(view)).as("the evoke cost is readable").anyMatch(l -> l.contains("Evoke"));
        int handBefore = human(view).handSize();
        // Keep priority after the sacrifice resolves, so the assertion does not race the next turn's draw.
        view = select(view, "Full control");
        view = select(view, "Evoke");

        view = until(view, state -> names(human(state).graveyard()).contains("Mulldrifter"), 40);
        assertThat(names(human(view).graveyard())).contains("Mulldrifter");
        assertThat(human(view).handSize()).isEqualTo(handBefore + 1);
    }

    @Test
    void overloadIsOfferedAndReturnsEveryNonlandPermanent() {
        DeckSpec bot = new DeckSpec("Bot", List.of(card("Wall of Wood", 4), card("Forest", 20)), List.of());
        MatchView view = start(deck("Cyclonic Rift", 4, "Island", 20), bot);
        view = untilOverloadAffordable(view, 8);
        // Keep priority after the spell resolves, so the bounce is counted before the bot's next turn.
        view = select(view, "Full control");
        int handBefore = bot(view).handSize();
        int nonLandsBefore = (int) bot(view).battlefield().stream()
                .filter(card -> card.typeLine() != null && !card.typeLine().contains("Land"))
                .count();
        assertThat(labels(view)).as("the overload cost is readable").anyMatch(l -> l.contains("overload"));
        view = select(view, "overload");

        view = until(view, state -> bot(state).battlefield().stream().noneMatch(
                c -> c.typeLine() != null && !c.typeLine().contains("Land")), 40);
        assertThat(bot(view).battlefield()).allMatch(c -> c.typeLine() != null && c.typeLine().contains("Land"));
        assertThat(bot(view).handSize()).isEqualTo(handBefore + nonLandsBefore);
    }

    @Test
    void buybackReturnsCapsizeToItsOwnersHand() {
        DeckSpec human = new DeckSpec("Human", List.of(card("Capsize", 1), card("Island", 23)), List.of());
        MatchView view = untilCast(human, "Cast Capsize", 6);
        view = select(view, "Cast Capsize");
        assertThat(view.prompt()).isNotNull();
        assertThat(labels(view)).as("the buyback cost is offered").anyMatch(l -> l.contains("Buyback"));
        view = select(view, "Buyback");

        view = until(view, state -> state.prompt() != null && "target".equals(state.prompt().kind()), 20);
        view = submit(view, 0);
        view = until(view, state -> names(human(state).hand()).contains("Capsize"), 40);
        assertThat(names(human(view).hand())).contains("Capsize");
        assertThat(names(human(view).graveyard())).doesNotContain("Capsize");
    }

    @Test
    void entwineLetsBothModesHappen() {
        DeckSpec human = new DeckSpec("Human", List.of(card("Journey of Discovery", 1), card("Forest", 23)), List.of());
        MatchView view = untilCast(human, "Cast Journey of Discovery", 5);
        int forestsInHand = countNamed(human(view).hand(), "Forest");
        view = select(view, "Cast Journey of Discovery");
        assertThat(view.prompt()).isNotNull();
        assertThat(labels(view)).as("the entwine cost is offered").anyMatch(l -> l.contains("Entwine"));
        view = select(view, "Entwine");

        // The "search your library" mode is up to two basic lands: take two Forests, then let the spell resolve.
        for (int step = 0; step < 60 && countNamed(human(view).hand(), "Forest") < forestsInHand + 2; step++) {
            assertThat(view.prompt()).as("the search keeps asking until the lands are taken").isNotNull();
            if ("choose_card".equals(view.prompt().kind()) && indexContaining(view, "Forest") >= 0) {
                view = select(view, "Forest");
            } else {
                view = answer(view);
            }
        }
        // Both modes: the two basic lands went to hand, and the extra land plays stay as an effect.
        assertThat(countNamed(human(view).hand(), "Forest")).isEqualTo(forestsInHand + 2);
        assertThat(names(human(view).graveyard())).contains("Journey of Discovery");
    }

    // --- delve, convoke and improvise ---------------------------------------------------------------------

    @Test
    void thePersonChoosesTheCardsToExileForDelve() {
        DeckSpec human = new DeckSpec("Human",
                List.of(card("Treasure Cruise", 4), card("Opt", 4), card("Island", 20)), List.of());
        MatchView view = untilCast(human, "Cast Opt", 1);
        view = select(view, "Cast Opt");
        for (int step = 0; step < 60 && !names(human(view).graveyard()).contains("Opt"); step++) {
            view = answer(view);
        }
        assertThat(names(human(view).graveyard())).as("Opt is in the graveyard to delve").contains("Opt");

        view = untilCast(view, "Cast Treasure Cruise", 8);
        view = select(view, "Cast Treasure Cruise");
        assertThat(labels(view)).as("delve asks which cards to exile")
                .anyMatch(l -> l.equals("Exile Opt for delve"));
        assertThat(labels(view)).as("delve is optional").contains("Done");
        view = select(view, "Exile Opt for delve");
        assertThat(view.prompt().kind()).as("mana is paid after the cards are exiled").isEqualTo("pay_mana");

        view = select(view, "Auto pay");
        view = until(view, state -> !names(human(state).graveyard()).contains("Opt"), 40);
        assertThat(names(human(view).exile())).as("the delved card is exiled").contains("Opt");
    }

    @Test
    void thePersonChoosesWhichCreaturesToConvoke() {
        DeckSpec human = new DeckSpec("Human",
                List.of(card("Chord of Calling", 4), card("Dryad Arbor", 20)), List.of());
        MatchView view = untilCast(human, "Cast Chord of Calling", 4);
        view = select(view, "Cast Chord of Calling");
        assertThat(labels(view)).as("convoke asks which creatures to tap")
                .anyMatch(l -> l.startsWith("Tap") && l.contains("for convoke"));
        assertThat(labels(view)).as("convoke is optional").contains("Done");
        view = submit(view, indexContaining(view, "for convoke"));
        view = select(view, "Done");
        assertThat(view.prompt().kind()).as("the rest of the cost is paid with mana").isEqualTo("pay_mana");
    }

    @Test
    void thePersonChoosesWhichArtifactsToTapForImprovise() {
        DeckSpec human = new DeckSpec("Human",
                List.of(card("Reverse Engineer", 4), card("Seat of the Synod", 20)), List.of());
        MatchView view = untilCast(human, "Cast Reverse Engineer", 6);
        view = select(view, "Cast Reverse Engineer");
        assertThat(labels(view)).as("improvise asks which artifacts to tap")
                .anyMatch(l -> l.startsWith("Tap") && l.contains("for improvise"));
        assertThat(labels(view)).as("improvise is optional").contains("Done");
        view = submit(view, indexContaining(view, "for improvise"));
        view = select(view, "Done");
        assertThat(view.prompt().kind()).as("the rest of the cost is paid with mana").isEqualTo("pay_mana");
    }

    // --- play helpers ------------------------------------------------------------------------------------

    private MatchView start(DeckSpec human) {
        return start(human, passiveBot());
    }

    private MatchView start(DeckSpec human, DeckSpec bot) {
        return toPriority(engine, engine.start(match(ID, SEED, human, bot)));
    }

    /** A bot with no spells: it never attacks, so the person has as many turns as the test needs. */
    private static DeckSpec passiveBot() {
        return new DeckSpec("Bot", List.of(card("Island", 24)), List.of());
    }

    private static DeckSpec deck(String name, int copies, String land, int lands) {
        return new DeckSpec("Human", List.of(card(name, copies), card(land, lands)), List.of());
    }

    private MatchView untilCast(DeckSpec human, String label, int lands) {
        return untilCast(start(human), label, lands);
    }

    /** Play lands and pass until the priority prompt offers label with at least lands lands on the battlefield. */
    private MatchView untilCast(MatchView view, String label, int lands) {
        for (int step = 0; step < MAX_STEPS; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The match ended before " + label + ": " + state(view));
            }
            if ("priority".equals(view.prompt().kind()) && landCount(view) >= lands && indexContaining(view, label) >= 0) {
                return view;
            }
            view = answer(view);
        }
        throw new AssertionError("Never offered " + label + "; prompt was " + labels(view) + " " + state(view));
    }

    /** Play lands and pass until the bot has a spell on the stack and the person may cast label. */
    private MatchView untilOpponentSpell(MatchView view, String label) {
        for (int step = 0; step < MAX_STEPS; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The match ended before " + label + ": " + state(view));
            }
            boolean botSpell = view.stack().stream().anyMatch(item -> item.controllerSeat() == 1);
            if ("priority".equals(view.prompt().kind()) && botSpell && indexContaining(view, label) >= 0) {
                return view;
            }
            view = answer(view);
        }
        throw new AssertionError("Never offered " + label + " over a spell; prompt was " + labels(view) + " "
                + state(view));
    }

    /** Waits for a nonblack creature of the bot to be on the battlefield while the person may cast Snuff Out. */
    private MatchView untilBotCreature(MatchView view) {
        for (int step = 0; step < MAX_STEPS; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The match ended before a creature could be targeted: " + state(view));
            }
            boolean creature = bot(view).battlefield().stream()
                    .anyMatch(card -> "Grizzly Bears".equals(card.name()));
            if ("priority".equals(view.prompt().kind()) && creature && indexContaining(view, "Cast Snuff Out") >= 0) {
                return view;
            }
            view = answer(view);
        }
        throw new AssertionError("The bot never had a creature; prompt was " + labels(view));
    }

    private MatchView untilOverloadAffordable(MatchView view, int lands) {
        for (int step = 0; step < MAX_STEPS; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The match ended before the overload: " + state(view));
            }
            boolean permanent = bot(view).battlefield().stream()
                    .anyMatch(card -> card.typeLine() != null && !card.typeLine().contains("Land"));
            if ("priority".equals(view.prompt().kind()) && permanent && landCount(view) >= lands
                    && indexContaining(view, "overload") >= 0) {
                return view;
            }
            view = answer(view);
        }
        throw new AssertionError("Never offered the overload; prompt was " + labels(view));
    }

    private MatchView until(MatchView view, Predicate<MatchView> done, int maxSteps) {
        for (int step = 0; step < maxSteps && view.prompt() != null && !done.test(view); step++) {
            view = answer(view);
        }
        assertThat(done.test(view)).as("the expected state was reached; last prompt " + labels(view)).isTrue();
        return view;
    }

    /** Plays a land when offered, otherwise takes the first option (pass, trigger choice, target, confirm). */
    private MatchView answer(MatchView view) {
        int land = indexOfKind(view, "play_land");
        return submit(view, land >= 0 ? land : 0);
    }

    private MatchView select(MatchView view, String text) {
        int option = indexContaining(view, text);
        if (option < 0) {
            throw new AssertionError("No option containing '" + text + "' in " + labels(view));
        }
        return submit(view, option);
    }

    private MatchView selectCreatureTarget(MatchView view, int seat) {
        List<OptionView> options = view.prompt().options();
        for (int option = 0; option < options.size(); option++) {
            Integer cardId = options.get(option).cardId();
            if ("target".equals(options.get(option).kind()) && cardId != null
                    && view.players().get(seat).battlefield().stream().anyMatch(card -> card.id() == cardId)) {
                return submit(view, option);
            }
        }
        throw new AssertionError("No creature target of seat " + seat + " in " + labels(view));
    }

    private MatchView submit(MatchView view, int option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option);
    }

    private static int indexContaining(MatchView view, String text) {
        List<OptionView> options = view.prompt().options();
        for (int option = 0; option < options.size(); option++) {
            if (options.get(option).label() != null && options.get(option).label().contains(text)) {
                return option;
            }
        }
        return -1;
    }

    private static int indexOfKind(MatchView view, String kind) {
        List<OptionView> options = view.prompt().options();
        for (int option = 0; option < options.size(); option++) {
            if (kind.equals(options.get(option).kind())) {
                return option;
            }
        }
        return -1;
    }

    private static long landCount(MatchView view) {
        return human(view).battlefield().stream()
                .filter(card -> card.typeLine() != null && card.typeLine().contains("Land"))
                .count();
    }

    private static String state(MatchView view) {
        return "status=" + view.status() + " turn=" + view.turn() + " finished=" + view.finished()
                + " life=" + human(view).life() + "/" + bot(view).life()
                + " hand=" + names(human(view).hand())
                + " botGrave=" + names(bot(view).graveyard());
    }

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    private static PlayerView bot(MatchView view) {
        return view.players().get(1);
    }

    private static String statsOrNull(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream()
                .filter(card -> name.equals(card.name()))
                .map(CardView::stats)
                .findFirst()
                .orElse(null);
    }

    private static String stats(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream()
                .filter(card -> name.equals(card.name()))
                .map(CardView::stats)
                .findFirst()
                .orElseThrow(() -> new AssertionError(name + " is not on the battlefield"));
    }

    private static List<String> counters(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream()
                .filter(card -> name.equals(card.name()))
                .findFirst()
                .orElseThrow(() -> new AssertionError(name + " is not on the battlefield"))
                .counters();
    }

    private static int countNamed(List<CardView> cards, String name) {
        return (int) cards.stream().filter(card -> name.equals(card.name())).count();
    }
}
