package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Forge's AI never decides for a person: searches, X, the cards paid as a cost, attackers and the other choices an effect
 * makes all reach the browser as prompts, with the cards in them shown.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class HumanChoicesTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aTutorShowsTheCardsItFindsAndTheSearchIsThePersonsChoice() {
        // Mystical Tutor: search for an instant or sorcery, then put it on top of the library.
        DeckSpec deck = new DeckSpec("Tutors", List.of(card("Island", 20), card("Mystical Tutor", 10), card("Opt", 10)), List.of());
        MatchView view = drive(engine.start(match("tutor", 3, deck, basicDeck("Bot"))), "Cast Mystical Tutor", "Play Island",
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), null);

        assertThat(view.prompt().options()).isNotEmpty();
        assertThat(view.prompt().options()).allSatisfy(option -> {
            if (!"decline".equals(option.kind())) {
                assertThat(option.card()).as("a card found travels with its option").isNotNull();
            }
        });
        assertThat(view.prompt().options()).extracting(OptionView::label).contains("Opt");
    }

    @Test
    void xIsAskedAndCostsTheManaChosen() {
        // Mind Spring: X blue mana plus UU, draw X cards.
        DeckSpec deck = new DeckSpec("Springs", List.of(card("Island", 24), card("Mind Spring", 16)), List.of());
        MatchView view = drive(engine.start(match("x", 5, deck, basicDeck("Bot"))), "Cast Mind Spring", "Play Island",
                state -> state.prompt() != null && state.prompt().title().startsWith("Choose X"), state -> lands(state) >= 4);

        assertThat(view.prompt().options()).extracting(OptionView::label).contains("0", "1");
        // Four lands pay UU and an X of two at most: nothing the seat cannot pay is offered.
        assertThat(view.prompt().options()).extracting(OptionView::label).doesNotContain("3", "10", "50");
        int hand = view.players().get(0).hand().size();
        OptionView two = view.prompt().options().stream().filter(option -> option.label().equals("2")).findFirst().orElseThrow();
        view = submit(view, two);
        // The spell is cast for X = 2 and resolves after the person lets it, drawing two cards.
        for (int step = 0; step < 20 && !(view.prompt() != null && view.prompt().title().contains("on the stack")); step++) {
            view = submit(view, view.prompt().options().get(0));
        }
        view = submit(view, view.prompt().options().get(0));
        assertThat(view.players().get(0).hand().size()).isEqualTo(hand + 2);
    }

    @Test
    void aCostThatDiscardsAsksWhichCardsGo() {
        // Tormenting Voice: as an additional cost, discard a card. Then draw two cards.
        DeckSpec deck = new DeckSpec("Voices", List.of(card("Mountain", 20), card("Tormenting Voice", 20)), List.of());
        MatchView view = drive(engine.start(match("cost", 4, deck, basicDeck("Bot"))), "Cast Tormenting Voice", "Play Mountain",
                state -> state.prompt() != null && state.prompt().title().startsWith("Discard"), null);

        assertThat(view.prompt().options()).hasSizeGreaterThan(1);
        assertThat(view.prompt().options()).allSatisfy(option -> {
            if (!"decline".equals(option.kind())) {
                assertThat(option.label()).startsWith("Discard ");
                assertThat(option.card()).isNotNull();
            }
        });
    }

    @Test
    void attackersAreChosenOneByOneAndForgeNeverChoosesThem() {
        DeckSpec deck = new DeckSpec("Lions", List.of(card("Plains", 20), card("Savannah Lions", 20)), List.of());
        MatchView view = drive(engine.start(match("attack", 6, deck, basicDeck("Bot"))), "Cast Savannah Lions", "Play Plains",
                state -> state.prompt() != null && "attackers".equals(state.prompt().kind()), null);

        assertThat(view.prompt().options()).extracting(OptionView::label)
                .contains("Do not attack", "Attack with Savannah Lions")
                .noneMatch(label -> label.contains("Let Forge"));
        OptionView attack = view.prompt().options().stream()
                .filter(option -> option.label().equals("Attack with Savannah Lions")).findFirst().orElseThrow();
        view = submit(view, attack);

        assertThat(view.prompt().kind()).isEqualTo("attackers");
        assertThat(view.prompt().options().get(0).label()).startsWith("Attack with 1 creature");
        assertThat(view.prompt().options()).extracting(OptionView::label).contains("Do not attack with Savannah Lions");
        view = submit(view, view.prompt().options().get(0));

        // The attack went through: pass until the Lions' damage lands on the bot.
        for (int step = 0; step < 30 && view.prompt() != null && view.players().get(1).life() == 20; step++) {
            view = submit(view, view.prompt().options().get(0));
        }
        assertThat(view.players().get(1).life()).isLessThan(20);
    }

    @Test
    void blockersAreChosenByThePersonToo() {
        // A bot with creatures attacks; this seat holds Lions and is asked which of them blocks what.
        // Hill Giants are bigger than the Lions, so the bot attacks into them safely and this seat is asked to block.
        DeckSpec bears = new DeckSpec("Giants", List.of(card("Mountain", 24), card("Hill Giant", 16)), List.of());
        DeckSpec lions = new DeckSpec("Lions", List.of(card("Plains", 20), card("Savannah Lions", 20)), List.of());
        MatchView view = drive(engine.start(match("block", 8, lions, bears)), "Cast Savannah Lions", "Play Plains",
                state -> state.prompt() != null && "blockers".equals(state.prompt().kind()), null);

        assertThat(view.prompt().options()).extracting(OptionView::label)
                .contains("Do not block", "Block with Savannah Lions")
                .noneMatch(label -> label.contains("Let Forge"));
    }

    @Test
    void aTargetedSpellAsksForItsTarget() {
        DeckSpec deck = new DeckSpec("Bolts", List.of(card("Mountain", 20), card("Lightning Bolt", 20)), List.of());
        MatchView view = drive(engine.start(match("bolt", 11, deck, basicDeck("Bot"))), "Cast Lightning Bolt", "Play Mountain",
                state -> state.prompt() != null && "target".equals(state.prompt().kind()), null);

        assertThat(view.prompt().title()).contains("Lightning Bolt");
        assertThat(view.prompt().options()).extracting(OptionView::label).hasSizeGreaterThanOrEqualTo(2);
    }

    @Test
    void theStackListsTheBottomFirstAndTheLastItemResolvesNext() {
        DeckSpec deck = new DeckSpec("Burn", List.of(card("Mountain", 20), card("Lightning Bolt", 10), card("Burst Lightning", 10)),
                List.of());
        MatchView view = drive(engine.start(match("stack", 16, deck, basicDeck("Bot"))), "Cast Lightning Bolt", "Play Mountain",
                state -> state.prompt() != null && state.prompt().title().equals("Lightning Bolt is on the stack"),
                state -> lands(state) >= 2 && state.prompt().options().stream().anyMatch(o -> o.label().startsWith("Cast Burst")));
        OptionView respond = view.prompt().options().stream().filter(option -> option.label().startsWith("Cast Burst"))
                .findFirst().orElseThrow();
        view = submit(view, respond);
        for (int step = 0; step < 10 && !view.prompt().kind().equals("priority"); step++) {
            view = submit(view, view.prompt().options().get(0));
        }

        assertThat(view.stack()).extracting(item -> item.name()).containsExactly("Lightning Bolt", "Burst Lightning");
        assertThat(view.prompt().title()).isEqualTo("Burst Lightning is on the stack");
        // Each item says what it is and what it is aimed at, so the whole table can read it before it resolves.
        assertThat(view.stack()).allSatisfy(item -> {
            assertThat(item.kind()).isEqualTo("spell");
            assertThat(item.targets()).hasSize(1);
        });
    }

    @Test
    void theGameLogTellsWhatWasCastAndWhatResolved() {
        DeckSpec deck = new DeckSpec("Burn", List.of(card("Mountain", 20), card("Lightning Bolt", 20)), List.of());
        MatchView view = drive(engine.start(match("log", 17, deck, basicDeck("Bot"))), "Cast Lightning Bolt", "Play Mountain",
                state -> state.prompt() != null && state.prompt().title().equals("Lightning Bolt is on the stack"), null);

        assertThat(view.log()).anySatisfy(line -> {
            assertThat(line.type()).isEqualTo("stack_add");
            assertThat(line.text()).contains("Lightning Bolt");
        });
        assertThat(view.log()).anySatisfy(line -> assertThat(line.type()).isEqualTo("land"));
        view = submit(view, view.prompt().options().get(0));
        for (int step = 0; step < 10 && view.prompt() != null && view.prompt().title().contains("on the stack"); step++) {
            view = submit(view, view.prompt().options().get(0));
        }
        assertThat(view.log()).anySatisfy(line -> {
            assertThat(line.type()).isEqualTo("stack_resolve");
            assertThat(line.text()).contains("Lightning Bolt");
        });
    }

    @Test
    void aCreatureSpellsResolveLineSaysWhatItDoes() {
        // Mulldrifter cast from hand: the resolve line names the spell, and the log adds its rules text, so the table can
        // read what the creature brings in before the enters trigger resolves.
        DeckSpec deck = new DeckSpec("Draw", List.of(card("Island", 24), card("Mulldrifter", 16)), List.of());
        MatchView view = drive(engine.start(match("creature-log", 21, deck, basicDeck("Bot"))), "Cast Mulldrifter", "Play Island",
                state -> state.prompt() != null && state.prompt().title().contains("on the stack"), state -> lands(state) >= 5);
        for (int step = 0; step < 10 && view.prompt() != null && view.prompt().title().contains("on the stack"); step++) {
            view = submit(view, view.prompt().options().get(0));
        }

        assertThat(view.log()).anySatisfy(line -> {
            assertThat(line.type()).isEqualTo("stack_resolve");
            assertThat(line.text()).startsWith("Mulldrifter").contains("Flying").doesNotContain("(35)").doesNotContain("[Zone");
        });
    }

    @Test
    void brainstormAsksWhichTwoCardsGoBack() {
        DeckSpec deck = new DeckSpec("Storms", List.of(card("Island", 20), card("Brainstorm", 20)), List.of());
        MatchView view = drive(engine.start(match("storm", 12, deck, basicDeck("Bot"))), "Cast Brainstorm", "Play Island",
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), null);

        assertThat(view.prompt().options()).isNotEmpty();
        assertThat(view.prompt().options()).allSatisfy(option -> assertThat(option.card()).isNotNull());
    }

    @Test
    void aCardPickedAmongSeveralIsNotOfferedAgainAndItsAnswerIsSpent() {
        DeckSpec deck = new DeckSpec("Storms", List.of(card("Island", 20), card("Brainstorm", 20)), List.of());
        MatchView view = drive(engine.start(match("storm-pick", 12, deck, basicDeck("Bot"))), "Cast Brainstorm", "Play Island",
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), null);

        OptionView first = view.prompt().options().stream().filter(option -> option.card() != null).findFirst().orElseThrow();
        int picked = first.card().id();
        MatchView next = submit(view, first);

        assertThat(next.prompt().kind()).isEqualTo("choose_card");
        assertThat(next.prompt().options()).noneMatch(option -> option.card() != null && option.card().id() == picked);
        assertThatThrownBy(() -> engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), first.id()))
                .isInstanceOf(StaleChoice.class);
    }

    @Test
    void aModalEnterTriggerAsksForTheMode() {
        // Charming Prince: when it enters, choose one (scry 2, gain 3 life, or blink another creature).
        DeckSpec deck = new DeckSpec("Princes", List.of(card("Plains", 20), card("Charming Prince", 20)), List.of());
        MatchView view = drive(engine.start(match("prince", 13, deck, basicDeck("Bot"))), "Cast Charming Prince", "Play Plains",
                state -> state.prompt() != null && "mode".equals(state.prompt().kind()), null);

        assertThat(view.prompt().options().size()).isGreaterThanOrEqualTo(2);
    }

    @Test
    void aLandSearchShowsTheLandsFound() {
        DeckSpec deck = new DeckSpec("Growth", List.of(card("Forest", 20), card("Rampant Growth", 20)), List.of());
        MatchView view = drive(engine.start(match("growth", 14, deck, basicDeck("Bot"))), "Cast Rampant Growth", "Play Forest",
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), null);

        assertThat(view.prompt().options()).extracting(OptionView::label).contains("Forest");
    }

    @Test
    void aMulliganAsksWhichCardsGoToTheBottom() {
        DeckSpec deck = new DeckSpec("Lands", List.of(card("Island", 40)), List.of());
        MatchView view = engine.start(match("mull", 15, deck, basicDeck("Bot")));
        assertThat(view.prompt().kind()).isEqualTo("mulligan");
        OptionView mulligan = view.prompt().options().stream().filter(option -> option.kind().equals("mulligan")).findFirst()
                .orElseThrow();
        view = submit(view, mulligan);
        // The new hand is kept at once: one card goes to the bottom, chosen by the person.
        assertThat(view.prompt().kind()).isEqualTo("choose_card");
        assertThat(view.prompt().title()).startsWith("Put 1 card on the bottom");
        assertThat(view.prompt().options()).hasSize(7);
        assertThat(view.prompt().options()).allSatisfy(option -> assertThat(option.card()).isNotNull());
    }

    private static int lands(MatchView view) {
        return (int) view.players().get(0).battlefield().stream().filter(card -> card.typeLine().contains("Land")).count();
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    /**
     * Plays a land each turn and casts the named spell once it is offered (and ready, when given), answering every other
     * question with its first option, until the view satisfies done.
     */
    private MatchView drive(MatchView start, String cast, String land, Predicate<MatchView> done, Predicate<MatchView> ready) {
        MatchView view = start;
        boolean casting = false;
        var seen = new java.util.LinkedHashSet<String>();
        for (int step = 0; step < 600; step++) {
            if (view.prompt() == null || view.prompt().seat() != 0) {
                if (done.test(view)) {
                    return view;
                }
                throw new AssertionError("The seat owes nothing, but the scenario is not done: " + view.status() + " after "
                        + step + " steps; kinds " + seen);
            }
            seen.add(step + " " + view.prompt().kind() + " " + view.prompt().title() + " "
                    + view.prompt().options().stream().map(OptionView::label).toList());
            if ((casting || ready == null || ready.test(view)) && done.test(view)) {
                return view;
            }
            OptionView answer = view.prompt().options().get(0);
            if ("priority".equals(view.prompt().kind())) {
                for (OptionView option : view.prompt().options()) {
                    if (option.label().startsWith(land)) {
                        answer = option;
                    }
                }
                if (ready == null || ready.test(view)) {
                    for (OptionView option : view.prompt().options()) {
                        if (option.label().startsWith(cast)) {
                            answer = option;
                            casting = true;
                            break;
                        }
                    }
                }
            } else if ("attackers".equals(view.prompt().kind()) && done.test(view)) {
                return view;
            } else if ("blockers".equals(view.prompt().kind()) && done.test(view)) {
                return view;
            }
            view = submit(view, answer);
        }
        throw new AssertionError("The scenario never got to its choice.");
    }
}
