package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.StackItem;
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
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * The stack itself: a copied spell, a storm of copies, a cascade cast, and the taxes that counter a spell unless its
 * controller pays. The person sees every copy on the stack with what it is aimed at, and every question the rules ask
 * them (a cascade cast, a free cast, a tax) reaches the browser instead of being decided by Forge's AI.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class StackEffectsTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void forkCopiesThePersonsInstantAndTheCopyDealsItsDamage() {
        // Fork: copy target instant or sorcery, and the copy may choose new targets. It copies this seat's Lightning Bolt.
        DeckSpec deck = new DeckSpec("Forks",
                List.of(card("Mountain", 20), card("Fork", 10), card("Lightning Bolt", 10)), List.of());
        MatchView view = toPriority(engine, engine.start(match("fork", 31, deck, basicDeck("Bot"))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 3
                && castable(state, "Lightning Bolt") != null && inHand(state, "Fork"));

        view = submit(view, castable(view, "Lightning Bolt"));
        assertThat(kind(view)).isEqualTo("target");
        view = submit(view, targetPlayer(view, 1));
        view = autoPayAll(view);
        assertThat(view.stack()).extracting(StackItem::name).containsExactly("Lightning Bolt");

        view = submit(view, castable(view, "Fork"));
        assertThat(kind(view)).isEqualTo("target");
        view = submit(view, onStack(view, "Lightning Bolt"));
        view = autoPayAll(view);

        // Fork resolves and the copy appears: two Lightning Bolts on the stack, both aimed at the bot.
        for (int step = 0; step < 12 && !twoCopiesOf(view, "Lightning Bolt"); step++) {
            view = submit(view, resolve(view));
        }
        assertThat(view.stack()).hasSize(2).allSatisfy(item -> {
            assertThat(item.name()).isEqualTo("Lightning Bolt");
            assertThat(item.controllerSeat()).isEqualTo(0);
            assertThat(item.targets()).containsExactly("Forge bot");
        });

        view = resolveAll(view);
        assertThat(view.players().get(1).life()).as("the Bolt and its copy both hit the bot").isEqualTo(14);
    }

    @Test
    void twincastCopiesThePersonsInstant() {
        // Twincast: copy target instant or sorcery spell. Here it copies this seat's Opt, so the seat scries and draws twice.
        DeckSpec deck = new DeckSpec("Twincasts",
                List.of(card("Island", 28), card("Twincast", 6), card("Opt", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("twincast", 37, deck, basicDeck("Bot"))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 3
                && castable(state, "Opt") != null && inHand(state, "Twincast"));

        int hand = view.players().get(0).hand().size();
        view = submit(view, castable(view, "Opt"));
        view = autoPayAll(view);
        assertThat(view.stack()).extracting(StackItem::name).containsExactly("Opt");

        view = submit(view, castable(view, "Twincast"));
        assertThat(kind(view)).isEqualTo("target");
        view = submit(view, onStack(view, "Opt"));
        view = autoPayAll(view);
        for (int step = 0; step < 12 && !twoCopiesOf(view, "Opt"); step++) {
            view = submit(view, resolve(view));
        }
        assertThat(view.stack()).hasSize(2).allSatisfy(item -> {
            assertThat(item.name()).isEqualTo("Opt");
            assertThat(item.controllerSeat()).isEqualTo(0);
        });

        view = resolveAll(view);
        // Opt and its copy each draw a card, and the two cards cast leave the hand.
        assertThat(view.players().get(0).hand()).hasSize(hand - 2 + 2);
    }

    @Test
    void grapeshotStormPutsACopyOnTheStackForEachSpellCastBeforeIt() {
        // Two Lotus Petals are cast first, so storm copies Grapeshot twice: three points of damage from one spell.
        DeckSpec deck = new DeckSpec("Grapeshots",
                List.of(card("Mountain", 14), card("Lotus Petal", 12), card("Grapeshot", 14)), List.of());
        MatchView view = toPriority(engine, engine.start(match("grapeshot", 41, deck, basicDeck("Bot"))));
        int petals = 0;
        boolean storming = false;
        for (int step = 0; step < 800; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing before the storm: " + view.status());
            }
            if (!"priority".equals(kind(view))) {
                view = submit(view, answerDefault(view));
                continue;
            }
            if (!storming && castable(view, "Lotus Petal") != null && castOptions(view, "Lotus Petal") >= 2
                    && castable(view, "Grapeshot") != null) {
                storming = true;
            }
            if (storming && petals < 2 && castable(view, "Lotus Petal") != null) {
                view = submit(view, castable(view, "Lotus Petal"));
                petals++;
                continue;
            }
            if (storming && petals == 2 && view.stack().isEmpty() && castable(view, "Grapeshot") != null) {
                view = submit(view, castable(view, "Grapeshot"));
                break;
            }
            if (storming && !view.stack().isEmpty()) {
                view = submit(view, resolve(view));
                continue;
            }
            OptionView land = playableLand(view);
            view = submit(view, land != null ? land : answerDefault(view));
        }
        assertThat(petals).as("two free spells built the storm count").isEqualTo(2);

        while (view.prompt() != null && "pay_mana".equals(kind(view))) {
            view = submit(view, autoPay(view));
        }
        if ("target".equals(kind(view))) {
            view = submit(view, targetPlayer(view, 1));
            while (view.prompt() != null && "pay_mana".equals(kind(view))) {
                view = submit(view, autoPay(view));
            }
        }
        for (int step = 0; step < 20 && spellCopies(view, "Grapeshot") != 3; step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(spellsNamed(view, "Grapeshot")).as("Grapeshot plus one copy per previous spell").hasSize(3)
                .allSatisfy(item -> assertThat(item.targets()).containsExactly("Forge bot"));

        view = resolveAll(view);
        assertThat(view.players().get(1).life()).as("three Grapeshot resolutions").isEqualTo(17);
    }

    @Test
    void emptyTheWarrensStormCreatesTwoGoblinsPerCopy() {
        // Two Lotus Petals, then Empty the Warrens: storm copies it twice, so three resolutions make six Goblins.
        DeckSpec deck = new DeckSpec("Warrens",
                List.of(card("Mountain", 16), card("Lotus Petal", 10), card("Empty the Warrens", 14)), List.of());
        MatchView view = toPriority(engine, engine.start(match("warrens", 43, deck, basicDeck("Bot"))));
        int petals = 0;
        boolean storming = false;
        for (int step = 0; step < 800; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing before the storm: " + view.status());
            }
            if (!"priority".equals(kind(view))) {
                view = submit(view, answerDefault(view));
                continue;
            }
            if (!storming && castable(view, "Lotus Petal") != null && castOptions(view, "Lotus Petal") >= 2
                    && castable(view, "Empty the Warrens") != null) {
                storming = true;
            }
            if (storming && petals < 2 && castable(view, "Lotus Petal") != null) {
                view = submit(view, castable(view, "Lotus Petal"));
                petals++;
                continue;
            }
            if (storming && petals == 2 && view.stack().isEmpty() && castable(view, "Empty the Warrens") != null) {
                view = submit(view, castable(view, "Empty the Warrens"));
                break;
            }
            if (storming && !view.stack().isEmpty()) {
                view = submit(view, resolve(view));
                continue;
            }
            OptionView land = playableLand(view);
            view = submit(view, land != null ? land : answerDefault(view));
        }
        assertThat(petals).as("two free spells built the storm count").isEqualTo(2);

        while (view.prompt() != null && "pay_mana".equals(kind(view))) {
            view = submit(view, autoPay(view));
        }
        for (int step = 0; step < 20 && spellCopies(view, "Empty the Warrens") != 3; step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(spellsNamed(view, "Empty the Warrens")).as("Empty the Warrens plus one copy per previous spell")
                .hasSize(3).allSatisfy(item -> assertThat(item.targets()).isEmpty());

        view = resolveAll(view);
        long goblins = view.players().get(0).battlefield().stream()
                .filter(permanent -> permanent.name().startsWith("Goblin")).count();
        assertThat(goblins).as("three resolutions, two Goblins each").isEqualTo(6);
    }

    @Test
    void bloodbraidElfCascadeAsksWhetherToCastTheRevealedCardAndForItsTarget() {
        // Cascade reveals cards until a cheaper nonland card (Lightning Bolt), then the person decides to cast it.
        DeckSpec deck = new DeckSpec("Bloodbraids",
                List.of(card("Forest", 14), card("Mountain", 14), card("Bloodbraid Elf", 6), card("Lightning Bolt", 6)),
                List.of());
        MatchView view = toPriority(engine, engine.start(match("bloodbraid", 47, deck, basicDeck("Bot"))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 4
                && castable(state, "Bloodbraid Elf") != null);

        view = submit(view, castable(view, "Bloodbraid Elf"));
        view = autoPayAll(view);
        for (int step = 0; step < 40 && !cascadeQuestion(view); step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The cascade never asked: " + view.status());
            }
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).isEqualTo("confirm");
        assertThat(view.prompt().title()).contains("Lightning Bolt");
        assertThat(view.prompt().options()).extracting(OptionView::label).containsExactly("Yes", "No");
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.card()).as("the revealed card travels with the question").isNotNull();
            assertThat(option.card().name()).isEqualTo("Lightning Bolt");
        });
        assertThat(names(view.players().get(0).exile())).contains("Lightning Bolt");

        view = submit(view, optionKind(view, "confirm"));
        // The revealed card is cast for free, and its target is still the person's choice.
        assertThat(kind(view)).isEqualTo("target");
        assertThat(view.prompt().title()).contains("Lightning Bolt");
        view = submit(view, targetPlayer(view, 1));

        view = resolveAll(view);
        assertThat(view.players().get(1).life()).as("the free Bolt hit the bot").isEqualTo(17);
        assertThat(names(view.players().get(0).graveyard())).contains("Lightning Bolt");
    }

    @Test
    void shardlessAgentCascadeCastsTheRevealedSpellForFree() {
        // Cascade with Shardless Agent reveals Opt, and the person may cast it without paying.
        DeckSpec deck = new DeckSpec("Shardless",
                List.of(card("Island", 14), card("Forest", 14), card("Shardless Agent", 6), card("Opt", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("shardless", 53, deck, basicDeck("Bot"))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 4
                && castable(state, "Shardless Agent") != null);

        view = submit(view, castable(view, "Shardless Agent"));
        view = autoPayAll(view);
        for (int step = 0; step < 40 && !cascadeQuestion(view); step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The cascade never asked: " + view.status());
            }
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).isEqualTo("confirm");
        assertThat(view.prompt().title()).contains("Opt");
        assertThat(view.prompt().options()).extracting(OptionView::label).containsExactly("Yes", "No");
        view = submit(view, optionKind(view, "confirm"));

        // Opt was cast for free: its scry is still asked of the person.
        for (int step = 0; step < 20 && !"arrange".equals(kind(view)) && view.prompt() != null; step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).isEqualTo("arrange");
        assertThat(view.prompt().title()).startsWith("Scry 1");
    }

    @Test
    void manaLeakAsksTheSpellControllerToPayTheTax() {
        // Mana Leak counters this seat's own Opt unless the seat pays {3}. Declining counters it.
        DeckSpec deck = new DeckSpec("Leaks",
                List.of(card("Island", 26), card("Mana Leak", 7), card("Opt", 7)), List.of());
        DeckSpec islands = new DeckSpec("Islands", List.of(card("Island", 40)), List.of());
        MatchView view = toPriority(engine, engine.start(match("mana-leak", 59, deck, islands)));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 6
                && castable(state, "Opt") != null && inHand(state, "Mana Leak"));
        int hand = view.players().get(0).hand().size();

        view = submit(view, castable(view, "Opt"));
        view = autoPayAll(view);
        view = submit(view, castable(view, "Mana Leak"));
        assertThat(kind(view)).isEqualTo("target");
        view = submit(view, onStack(view, "Opt"));
        view = autoPayAll(view);
        assertThat(view.stack()).hasSize(2);
        assertThat(view.stack().get(1).name()).isEqualTo("Mana Leak");
        assertThat(view.stack().get(1).targets()).containsExactly("Opt");

        boolean asked = false;
        for (int step = 0; step < 20 && view.prompt() != null; step++) {
            if ("pay_mana".equals(kind(view))) {
                asked = true;
                assertThat(view.prompt().options()).anyMatch(option -> "auto_pay".equals(option.kind()));
                view = submit(view, optionKind(view, "decline"));
                continue;
            }
            if (asked && view.stack().isEmpty() && "priority".equals(kind(view))) {
                break;
            }
            view = submit(view, answerDefault(view));
        }

        assertThat(asked).as("the tax reached the person, not the AI").isTrue();
        assertThat(names(view.players().get(0).graveyard())).contains("Opt", "Mana Leak");
        assertThat(view.players().get(0).hand()).as("the countered Opt drew nothing").hasSize(hand - 2);
    }

    @Test
    void manaLeakTaxPaidLetsTheSpellResolve() {
        DeckSpec deck = new DeckSpec("Leaks",
                List.of(card("Island", 26), card("Mana Leak", 7), card("Opt", 7)), List.of());
        DeckSpec islands = new DeckSpec("Islands", List.of(card("Island", 40)), List.of());
        MatchView view = toPriority(engine, engine.start(match("mana-leak-pay", 61, deck, islands)));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 6
                && state.activeSeat() == 0 && state.phase().startsWith("MAIN")
                && castable(state, "Opt") != null && inHand(state, "Mana Leak"));
        int hand = view.players().get(0).hand().size();

        view = submit(view, castable(view, "Opt"));
        view = autoPayAll(view);
        view = submit(view, castable(view, "Mana Leak"));
        view = submit(view, onStack(view, "Opt"));
        view = autoPayAll(view);
        for (int step = 0; step < 20 && !"pay_mana".equals(kind(view)) && view.prompt() != null; step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).as("the {3} tax is asked: " + labels(view)).isEqualTo("pay_mana");
        view = submit(view, autoPay(view));
        view = resolveAll(view);

        assertThat(names(view.players().get(0).graveyard())).contains("Opt", "Mana Leak");
        assertThat(view.players().get(0).hand()).as("the tax was paid, so Opt drew a card")
                .hasSizeGreaterThanOrEqualTo(hand - 1);
    }

    @Test
    void krosanGripSplitSecondOffersNoResponsesWhileItIsOnTheStack() {
        // Split second: while Krosan Grip waits, nobody may cast a spell. The seat still holds a Bolt and must not be offered it.
        DeckSpec deck = new DeckSpec("Grips",
                List.of(card("Forest", 20), card("Krosan Grip", 10), card("Lightning Bolt", 10)), List.of());
        DeckSpec bot = new DeckSpec("Thopters", List.of(card("Mountain", 20), card("Ornithopter", 20)), List.of());
        MatchView view = toPriority(engine, engine.start(match("split-second", 67, deck, bot)));
        view = waitUntil(view, state -> {
            if (!"priority".equals(kind(state)) || untappedLands(state) < 3 || castable(state, "Krosan Grip") == null) {
                return false;
            }
            return state.players().get(1).battlefield().stream().anyMatch(c -> c.name().equals("Ornithopter"));
        });

        view = submit(view, castable(view, "Krosan Grip"));
        assertThat(kind(view)).isEqualTo("target");
        OptionView thopter = view.prompt().options().stream()
                .filter(option -> option.label().startsWith("Ornithopter #")).findFirst().orElseThrow();
        int before = (int) view.players().get(1).battlefield().stream()
                .filter(permanent -> permanent.name().equals("Ornithopter")).count();
        view = submit(view, thopter);
        view = autoPayAll(view);

        assertThat(kind(view)).as("Grip waits on the stack: " + labels(view)).isEqualTo("priority");
        assertThat(view.prompt().title()).contains("Krosan Grip");
        assertThat(view.prompt().options().stream().map(OptionView::kind))
                .as("split second forbids spells and nonmana abilities").doesNotContain("cast", "activate");
        assertThat(labels(view)).contains("Resolve");

        view = resolveAll(view);
        int after = (int) view.players().get(1).battlefield().stream()
                .filter(permanent -> permanent.name().equals("Ornithopter")).count();
        assertThat(after).isEqualTo(before - 1);
        assertThat(names(view.players().get(1).graveyard())).contains("Ornithopter");
    }

    @Test
    void wardAsksThePersonToPayOrLoseTheSpell() {
        // Armguard Familiar has ward {2}: the person who Bolts it is asked to pay {2} or the Bolt is countered.
        DeckSpec deck = new DeckSpec("Bolts", List.of(card("Mountain", 20), card("Lightning Bolt", 20)), List.of());
        DeckSpec bot = new DeckSpec("Familiars", List.of(card("Island", 20), card("Armguard Familiar", 20)), List.of());
        MatchView view = toPriority(engine, engine.start(match("ward", 71, deck, bot)));
        view = waitUntil(view, state -> {
            if (!"priority".equals(kind(state)) || untappedLands(state) < 3 || castable(state, "Lightning Bolt") == null) {
                return false;
            }
            return state.players().get(1).battlefield().stream().anyMatch(c -> c.name().equals("Armguard Familiar"));
        });

        int familiars = (int) view.players().get(1).battlefield().stream()
                .filter(permanent -> permanent.name().equals("Armguard Familiar")).count();
        view = submit(view, castable(view, "Lightning Bolt"));
        assertThat(kind(view)).isEqualTo("target");
        OptionView familiar = view.prompt().options().stream()
                .filter(option -> option.label().startsWith("Armguard Familiar #")).findFirst().orElseThrow();
        view = submit(view, familiar);
        // Bolt's own cost was already paid before the target; the next mana question is ward's.
        view = autoPayAll(view);

        boolean asked = false;
        for (int step = 0; step < 30 && view.prompt() != null && !asked; step++) {
            if ("pay_mana".equals(kind(view))) {
                asked = true;
                assertThat(view.prompt().options()).as("the {2} is payable").anyMatch(o -> "auto_pay".equals(o.kind()));
                view = submit(view, optionKind(view, "decline"));
                continue;
            }
            view = submit(view, answerDefault(view));
        }

        assertThat(asked).as("ward asked the person who cast the spell").isTrue();
        assertThat(names(view.players().get(0).graveyard())).contains("Lightning Bolt");
        assertThat((int) view.players().get(1).battlefield().stream()
                .filter(permanent -> permanent.name().equals("Armguard Familiar")).count()).isEqualTo(familiars);
    }

    @Test
    void rhysticStudyAsksThePersonWhetherToDraw() {
        // The person controls Rhystic Study; when the bot casts, the person is asked to draw unless the bot pays {1}.
        DeckSpec deck = new DeckSpec("Studies", List.of(card("Island", 24), card("Rhystic Study", 16)), List.of());
        // The bot casts cheap spells that do not damage this seat, so the Study stays in play long enough to trigger.
        DeckSpec bot = new DeckSpec("Opts", List.of(card("Island", 20), card("Opt", 20)), List.of());
        MatchView view = toPriority(engine, engine.start(match("rhystic", 73, deck, bot)));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 3
                && castable(state, "Rhystic Study") != null);
        view = submit(view, castable(view, "Rhystic Study"));
        view = autoPayAll(view);
        view = resolveAll(view);
        assertThat(view.players().get(0).battlefield()).extracting(CardView::name).contains("Rhystic Study");

        // The bot's next spell triggers the Study. The person is the optional decider.
        int hand = view.players().get(0).hand().size();
        Predicate<MatchView> drawQuestion = state -> state.prompt() != null
                && ("confirm".equals(state.prompt().kind()) || "decline".equals(state.prompt().kind()))
                && state.prompt().title().toLowerCase(java.util.Locale.ROOT).contains("draw");
        for (int step = 0; step < 400 && !drawQuestion.test(view); step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The Study never asked before the match ended: " + view.status());
            }
            view = submit(view, answerDefault(view));
        }
        assertThat(drawQuestion.test(view))
                .as("the Study's draw question reached the person: " + labels(view)).isTrue();
        view = submit(view, optionKind(view, "confirm"));

        // The bot may pay {1}; either way the person never loses a card to the question.
        assertThat(view.players().get(0).hand().size()).isBetween(hand, hand + 1);
    }

    @Test
    void discoverAsksWhetherToCastTheFoundCardAndForItsTarget() {
        // Geological Appraiser discovers 3 on entering: the found Bolt is cast for free, or goes to the hand.
        DeckSpec deck = new DeckSpec("Appraisers",
                List.of(card("Mountain", 20), card("Geological Appraiser", 10), card("Lightning Bolt", 10)), List.of());
        MatchView view = toPriority(engine, engine.start(match("discover", 79, deck, basicDeck("Bot"))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 4
                && castable(state, "Geological Appraiser") != null);

        view = submit(view, castable(view, "Geological Appraiser"));
        for (int step = 0; step < 30 && !(("confirm".equals(kind(view)))
                && view.prompt().options().stream().anyMatch(o -> "Cast".equals(o.label()))); step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).isEqualTo("confirm");
        assertThat(view.prompt().options()).extracting(OptionView::label).containsExactly("Cast", "Hand");
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.card()).as("the discovered card travels with the question").isNotNull();
            assertThat(option.card().name()).isEqualTo("Lightning Bolt");
        });
        assertThat(names(view.players().get(0).exile())).contains("Lightning Bolt");

        view = submit(view, optionKind(view, "confirm"));
        // Discover's free cast still asks this person for the Bolt's target.
        assertThat(kind(view)).isEqualTo("target");
        assertThat(view.prompt().title()).contains("Lightning Bolt");
        view = submit(view, targetPlayer(view, 1));

        view = resolveAll(view);
        assertThat(view.players().get(1).life()).as("the discovered Bolt hit the bot").isEqualTo(17);
    }

    @Test
    void aCopyLetsThePersonChooseNewTargets() {
        // Fork's copy may choose new targets: the person keeps the old one or aims it elsewhere.
        DeckSpec deck = new DeckSpec("Forks",
                List.of(card("Mountain", 20), card("Fork", 10), card("Lightning Bolt", 10)), List.of());
        MatchView view = toPriority(engine, engine.start(match("fork-targets", 83, deck, basicDeck("Bot"))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 3
                && castable(state, "Lightning Bolt") != null && inHand(state, "Fork"));
        view = submit(view, castable(view, "Lightning Bolt"));
        view = submit(view, targetPlayer(view, 1));
        view = autoPayAll(view);
        view = submit(view, castable(view, "Fork"));
        view = submit(view, onStack(view, "Lightning Bolt"));
        view = autoPayAll(view);

        for (int step = 0; step < 12 && !"target".equals(kind(view)); step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).as("the copy asks the person where it goes: " + labels(view)).isEqualTo("target");
        assertThat(view.prompt().title()).contains("New target for Lightning Bolt");
        assertThat(view.prompt().options()).extracting(OptionView::label).contains("Keep current target", "Forge bot");
        view = submit(view, targetPlayer(view, 1));

        for (int step = 0; step < 12 && !twoCopiesOf(view, "Lightning Bolt"); step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(view.stack()).hasSize(2).allSatisfy(item ->
                assertThat(item.targets()).containsExactly("Forge bot"));
    }

    @Test
    void aCopyOfADividedSpellLetsThePersonChooseEachTarget() {
        // Electrolyze divides two points among one or two targets. Fork's copy asks, slot by slot, so one point keeps
        // hitting the bot and the other moves from this seat to a Goblin that is now a legal target.
        DeckSpec deck = new DeckSpec("Electrolyzes",
                List.of(card("Mountain", 14), card("Island", 8), card("Raging Goblin", 6),
                        card("Electrolyze", 6), card("Fork", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("electrolyze-targets", 61, deck,
                new DeckSpec("Lands", List.of(card("Forest", 24)), List.of()))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && castable(state, "Raging Goblin") != null
                && inHand(state, "Fork") && inHand(state, "Electrolyze"));
        view = submit(view, castable(view, "Raging Goblin"));
        view = autoPayAll(view);
        view = waitUntil(view, state -> "priority".equals(kind(state))
                && onBattlefield(state, 0, "Raging Goblin") && untappedLands(state) >= 6
                && castable(state, "Electrolyze") != null);

        view = submit(view, castable(view, "Electrolyze"));
        view = submit(view, targetPlayer(view, 1));
        view = submit(view, targetPlayer(view, 0));
        view = autoPayAll(view);
        assertThat(view.stack()).extracting(StackItem::name).containsExactly("Electrolyze");

        view = submit(view, castable(view, "Fork"));
        view = submit(view, onStack(view, "Electrolyze"));
        view = autoPayAll(view);

        // The copy first asks whether to change the targets at all.
        for (int step = 0; step < 12 && !"confirm".equals(kind(view)); step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).as("the copy asks before touching any target: " + labels(view)).isEqualTo("confirm");
        assertThat(view.prompt().title()).contains("New targets for Electrolyze");
        assertThat(view.prompt().options()).extracting(OptionView::label)
                .contains("Change targets", "Keep all targets");
        view = submit(view, optionLabel(view, "Change targets"));

        // One slot per prompt: keep the bot's point, move the other one to the Goblin.
        assertThat(kind(view)).isEqualTo("target");
        assertThat(view.prompt().title()).contains("New target for Electrolyze (1 of 2)");
        view = submit(view, optionStartingWith(view, "Keep Forge bot"));
        assertThat(view.prompt().title()).contains("New target for Electrolyze (2 of 2)");
        view = submit(view, optionStartingWith(view, "Raging Goblin"));

        for (int step = 0; step < 12 && view.stack().size() < 2; step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(view.stack()).hasSize(2).allSatisfy(item -> assertThat(item.name()).isEqualTo("Electrolyze"));
        StackItem copy = view.stack().stream()
                .filter(item -> item.targets().stream().anyMatch(target -> target.startsWith("Raging Goblin")))
                .findFirst().orElseThrow(() -> new AssertionError("No retargeted copy on the stack"));
        assertThat(copy.targets()).contains("Forge bot");
        assertThat(copy.targets()).anyMatch(target -> target.startsWith("Raging Goblin"));

        view = resolveAll(view);
        assertThat(view.players().get(0).life()).as("only the original's point hits this seat").isEqualTo(19);
        assertThat(view.players().get(1).life()).as("one point from the original and one from the copy").isEqualTo(18);
        assertThat(names(view.players().get(0).graveyard())).as("the Goblin took the copy's point").contains("Raging Goblin");
    }

    @Test
    void aCopyOfAMultiTypeSpellKeepsTheTargetsThePersonLeavesAlone() {
        // Decimate targets an artifact, a creature, an enchantment and a land through four target abilities. Fork's copy
        // asks once per target: the person keeps the permanent targets and sends the land at a different one.
        DeckSpec deck = new DeckSpec("Decimates",
                List.of(card("Mountain", 12), card("Forest", 10), card("Ornithopter", 5),
                        card("Hardened Scales", 4), card("Decimate", 5), card("Fork", 5)), List.of());
        MatchView view = toPriority(engine, engine.start(match("decimate-targets", 67, deck,
                new DeckSpec("Lands", List.of(card("Forest", 24)), List.of()))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && castable(state, "Ornithopter") != null);
        view = submit(view, castable(view, "Ornithopter"));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && onBattlefield(state, 0, "Ornithopter")
                && castable(state, "Hardened Scales") != null);
        view = submit(view, castable(view, "Hardened Scales"));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 7
                && castable(state, "Decimate") != null && inHand(state, "Fork")
                // Decimate plus Fork cost RRR{G}; wait until the mana base can pay both in one turn.
                && state.players().get(0).battlefield().stream()
                        .filter(land -> !land.tapped() && "Mountain".equals(land.name())).count() >= 3
                && state.players().get(0).battlefield().stream()
                        .filter(land -> !land.tapped() && "Forest".equals(land.name())).count() >= 1);

        view = submit(view, castable(view, "Decimate"));
        view = submit(view, optionStartingWith(view, "Ornithopter"));      // artifact
        view = submit(view, optionStartingWith(view, "Ornithopter"));      // creature
        view = submit(view, optionStartingWith(view, "Hardened Scales"));  // enchantment
        OptionView firstLand = view.prompt().options().stream()
                .filter(option -> option.kind().equals("target") && option.card() != null
                        && option.card().controllerSeat() == 0 && option.card().typeLine().contains("Land"))
                .findFirst().orElseThrow(() -> new AssertionError("No land to target"));
        int firstLandId = firstLand.card().id();
        view = submit(view, firstLand);
        view = autoPayAll(view);

        view = submit(view, castable(view, "Fork"));
        view = submit(view, onStack(view, "Decimate"));
        view = autoPayAll(view);

        for (int step = 0; step < 12 && !"target".equals(kind(view)); step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(view.prompt().title()).as("the copy asks for its own targets").contains("New target for Decimate");
        view = submit(view, optionLabel(view, "Keep current target"));       // artifact
        view = submit(view, optionLabel(view, "Keep current target"));       // creature
        view = submit(view, optionLabel(view, "Keep current target"));       // enchantment
        OptionView otherLand = view.prompt().options().stream()
                .filter(option -> option.kind().equals("target") && option.card() != null
                        && option.card().controllerSeat() == 0 && option.card().id() != firstLandId
                        && option.card().typeLine().contains("Land"))
                .findFirst().orElseThrow(() -> new AssertionError("No other land to retarget"));
        int secondLandId = otherLand.card().id();
        view = submit(view, otherLand);

        for (int step = 0; step < 12 && view.stack().size() < 2; step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(view.stack()).hasSize(2).allSatisfy(item -> assertThat(item.name()).isEqualTo("Decimate"));

        view = resolveAll(view);
        assertThat(names(view.players().get(0).graveyard())).as("the copy destroyed the kept permanents")
                .contains("Ornithopter", "Hardened Scales");
        assertThat(ids(view.players().get(0).graveyard())).as("the copy destroyed the land it was aimed at")
                .contains(secondLandId);
        assertThat(ids(view.players().get(0).graveyard())).as("the original Decimate kept its own land target")
                .contains(firstLandId);
    }

    @Test
    void aCopyThatDeclinesKeepsAllTargets() {
        // Twincast's copy may choose new targets. Saying no keeps both of Electrolyze's targets, damage and all.
        DeckSpec deck = new DeckSpec("Twincasts",
                List.of(card("Island", 18), card("Mountain", 8), card("Electrolyze", 6), card("Twincast", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("twincast-declined", 71, deck,
                new DeckSpec("Lands", List.of(card("Forest", 24)), List.of()))));
        view = waitUntil(view, state -> "priority".equals(kind(state)) && untappedLands(state) >= 5
                && castable(state, "Electrolyze") != null && inHand(state, "Twincast"));

        view = submit(view, castable(view, "Electrolyze"));
        view = submit(view, targetPlayer(view, 1));
        view = submit(view, targetPlayer(view, 0));
        view = autoPayAll(view);
        view = submit(view, castable(view, "Twincast"));
        view = submit(view, onStack(view, "Electrolyze"));
        view = autoPayAll(view);

        for (int step = 0; step < 12 && !"confirm".equals(kind(view)); step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).isEqualTo("confirm");
        view = submit(view, optionLabel(view, "Keep all targets"));

        for (int step = 0; step < 12 && view.stack().size() < 2; step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(view.stack()).hasSize(2).allSatisfy(item -> {
            assertThat(item.name()).isEqualTo("Electrolyze");
            assertThat(item.targets()).containsExactly("Forge bot", "You");
        });

        view = resolveAll(view);
        assertThat(view.players().get(0).life()).as("the copy kept the point aimed at this seat").isEqualTo(18);
        assertThat(view.players().get(1).life()).as("and the point aimed at the bot").isEqualTo(18);
    }

    @Test
    void deflectingSwatTargetsTheSpellAndRedirectsIt() {
        // Deflecting Swat must target the spell on the stack, not the card that hosts it: the card is not what
        // ChangeTargets sees, so choosing it lets the spell resolve with its old target.
        DeckSpec deck = new DeckSpec("Swats",
                List.of(card("Mountain", 24), card("Deflecting Swat", 6)), List.of());
        DeckSpec bot = new DeckSpec("Spears",
                List.of(card("Mountain", 24), card("Searing Spear", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("deflecting-swat", 3, deck, bot)));

        for (int step = 0; step < 1500; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The match ended before a Searing Spear could be redirected");
            }
            boolean spearWaits = view.stack().stream().anyMatch(item -> "Searing Spear".equals(item.name()));
            if ("priority".equals(kind(view)) && spearWaits && castable(view, "Deflecting Swat") != null) {
                break;
            }
            if ("priority".equals(kind(view))) {
                OptionView land = playableLand(view);
                view = submit(view, land != null ? land : answerDefault(view));
            } else if ("pay_mana".equals(kind(view))) {
                view = submit(view, autoPay(view));
            } else {
                view = submit(view, answerDefault(view));
            }
        }
        assertThat(kind(view)).as("a Spear waits on the stack with mana for Deflecting Swat").isEqualTo("priority");

        view = submit(view, castable(view, "Deflecting Swat"));
        assertThat(kind(view)).isEqualTo("target");
        assertThat(view.prompt().options()).filteredOn(option -> option.label().contains("Searing Spear"))
                .extracting(OptionView::label).as("only the spell on the stack, never its host card")
                .containsExactly("On the stack: Searing Spear");
        view = submit(view, onStack(view, "Searing Spear"));
        view = autoPayAll(view);

        for (int step = 0; step < 12 && !"confirm".equals(kind(view)); step++) {
            view = submit(view, answerDefault(view));
        }
        assertThat(kind(view)).isEqualTo("confirm");
        view = submit(view, optionKind(view, "confirm"));
        assertThat(kind(view)).as("the redirect asks for the spell's new target: " + labels(view)).isEqualTo("target");
        assertThat(view.prompt().title()).contains("New target for Searing Spear");
        assertThat(view.prompt().options()).extracting(OptionView::label).contains("You", "Forge bot");
        view = submit(view, targetPlayer(view, 1));

        int myLife = view.players().get(0).life();
        int botLife = view.players().get(1).life();
        view = resolveAll(view);
        assertThat(view.players().get(0).life()).as("the redirected Spear no longer hits this seat").isEqualTo(myLife);
        assertThat(view.players().get(1).life()).as("it hits the bot instead").isEqualTo(botLife - 3);
    }

    // ---- helpers ----

    private MatchView submit(MatchView view, OptionView option) {
        if (option == null) {
            throw new AssertionError("No option to submit in " + labels(view));
        }
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static String kind(MatchView view) {
        return view.prompt() == null ? null : view.prompt().kind();
    }

    private static boolean inHand(MatchView view, String name) {
        return view.players().get(0).hand().stream().anyMatch(card -> name.equals(card.name()));
    }

    private static boolean onBattlefield(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream().anyMatch(card -> name.equals(card.name()));
    }

    private static OptionView optionLabel(MatchView view, String label) {
        return view.prompt().options().stream().filter(option -> label.equals(option.label())).findFirst()
                .orElseThrow(() -> new AssertionError("No option '" + label + "' in " + labels(view)));
    }

    private static OptionView optionStartingWith(MatchView view, String prefix) {
        return view.prompt().options().stream().filter(option -> option.label().startsWith(prefix)).findFirst()
                .orElseThrow(() -> new AssertionError("No option starting with '" + prefix + "' in " + labels(view)));
    }

    private static List<Integer> ids(List<CardView> cards) {
        return cards.stream().map(CardView::id).toList();
    }

    /** Whether Forge is asking the person whether to cast the card cascade revealed. */
    private static boolean cascadeQuestion(MatchView view) {
        return view.prompt() != null && "confirm".equals(view.prompt().kind())
                && view.prompt().options().stream().anyMatch(option -> "Yes".equals(option.label()));
    }

    private static OptionView castable(MatchView view, String name) {
        return view.prompt() == null ? null : view.prompt().options().stream()
                .filter(option -> "cast".equals(option.kind()) && option.label().startsWith("Cast " + name))
                .findFirst().orElse(null);
    }

    private static long castOptions(MatchView view, String name) {
        return view.prompt() == null ? 0 : view.prompt().options().stream()
                .filter(option -> "cast".equals(option.kind()) && option.label().startsWith("Cast " + name))
                .count();
    }

    private static OptionView playableLand(MatchView view) {
        return view.prompt() == null ? null : view.prompt().options().stream()
                .filter(option -> "play_land".equals(option.kind())).findFirst().orElse(null);
    }

    private static OptionView optionKind(MatchView view, String kind) {
        return view.prompt().options().stream().filter(option -> kind.equals(option.kind())).findFirst()
                .orElseThrow(() -> new AssertionError("No '" + kind + "' option in " + labels(view)));
    }

    private static OptionView onStack(MatchView view, String name) {
        return view.prompt().options().stream().filter(option -> ("On the stack: " + name).equals(option.label()))
                .findFirst().orElseThrow(() -> new AssertionError("No spell " + name + " to target in " + labels(view)));
    }

    private static OptionView targetPlayer(MatchView view, int seat) {
        String name = view.players().get(seat).name();
        return view.prompt().options().stream().filter(option -> name.equals(option.label())).findFirst()
                .orElseThrow(() -> new AssertionError("No target '" + name + "' in " + labels(view)));
    }

    private static OptionView resolve(MatchView view) {
        return view.prompt().options().stream().filter(option -> "pass".equals(option.kind())).findFirst()
                .orElseGet(() -> view.prompt().options().get(0));
    }

    private static OptionView autoPay(MatchView view) {
        return view.prompt().options().stream()
                .filter(option -> "auto_pay".equals(option.kind()) || "tap_mana".equals(option.kind()))
                .findFirst().orElseThrow(() -> new AssertionError("Nothing to pay with in " + labels(view)));
    }

    /** Pays the mana Forge asks for while a spell is being cast. */
    private MatchView autoPayAll(MatchView view) {
        for (int step = 0; step < 10 && view.prompt() != null && "pay_mana".equals(kind(view)); step++) {
            view = submit(view, autoPay(view));
        }
        return view;
    }

    /** Answers Forge's own questions: pass, resolve, yes, auto-pay, the first target and the first card. */
    private static OptionView answerDefault(MatchView view) {
        var options = view.prompt().options();
        return switch (kind(view)) {
            case "priority" -> resolve(view);
            case "confirm" -> optionKind(view, "confirm");
            case "pay_mana" -> options.stream().filter(option -> "auto_pay".equals(option.kind())).findFirst()
                    .or(() -> options.stream().filter(option -> "tap_mana".equals(option.kind())).findFirst())
                    .orElse(options.get(0));
            default -> options.get(0);
        };
    }

    private static int untappedLands(MatchView view) {
        return (int) view.players().get(0).battlefield().stream()
                .filter(permanent -> permanent.typeLine().contains("Land") && !permanent.tapped()).count();
    }

    private static boolean twoCopiesOf(MatchView view, String name) {
        return view.stack().size() == 2 && allNamed(view, name);
    }

    private static boolean allNamed(MatchView view, String name) {
        return view.stack().stream().allMatch(item -> name.equals(item.name()));
    }

    private static List<StackItem> spellsNamed(MatchView view, String name) {
        return view.stack().stream()
                .filter(item -> "spell".equals(item.kind()) && name.equals(item.name())).toList();
    }

    private static int spellCopies(MatchView view, String name) {
        return spellsNamed(view, name).size();
    }

    private static List<String> names(List<CardView> cards) {
        return cards.stream().map(CardView::name).toList();
    }

    /** Advances until done, playing lands and letting Forge resolve whatever else it asks. */
    private MatchView waitUntil(MatchView view, Predicate<MatchView> done) {
        for (int step = 0; step < 800; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing but the scenario is not ready: " + view.status()
                        + " turn " + view.turn());
            }
            if (done.test(view)) {
                return view;
            }
            OptionView land = "priority".equals(kind(view)) ? playableLand(view) : null;
            view = submit(view, land != null ? land : answerDefault(view));
        }
        throw new AssertionError("The scenario never got to its choice");
    }

    /** Passes priority until the stack is empty again. */
    private MatchView resolveAll(MatchView view) {
        for (int step = 0; step < 40 && view.prompt() != null; step++) {
            if (view.stack().isEmpty() && "priority".equals(kind(view))) {
                return view;
            }
            view = submit(view, answerDefault(view));
        }
        return view;
    }
}
