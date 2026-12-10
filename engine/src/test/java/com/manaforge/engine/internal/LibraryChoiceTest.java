package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Effects that look at a library ask the person, and show the cards they look at: a dig picks a card for the hand and
 * orders the rest, a scry keeps a card on top or puts it on the bottom. Forge's AI never decides these for a person.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class LibraryChoiceTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aDigShowsTheCardsItLooksAtAndLetsThePersonChooseAndOrder() {
        // Impulse: look at the top four cards, put one into your hand and the rest on the bottom in any order.
        DeckSpec deck = new DeckSpec("Impulses", List.of(card("Island", 20), card("Impulse", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("dig", 5, deck, basicDeck("Bot"))), "Cast Impulse",
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()));

        List<OptionView> cards = cardOptions(view);
        assertThat(cards).hasSize(4);
        assertThat(cards).allSatisfy(option -> {
            assertThat(option.card()).as("a card looked at travels with its option").isNotNull();
            assertThat(option.card().id()).isEqualTo(option.cardId());
            assertThat(option.label()).isEqualTo(option.card().name());
        });
        int chosen = cards.get(0).cardId();
        view = engine.submit("dig", 0, view.revision(), view.prompt().promptId(), cards.get(0).id());

        // The other three go to the bottom in an order the person picks: two picks, the last card follows by itself.
        for (int pick = 0; pick < 2; pick++) {
            assertThat(view.prompt()).isNotNull();
            assertThat(view.prompt().title()).contains("bottom");
            assertThat(view.prompt().options()).allSatisfy(option -> {
                assertThat(option.kind()).isEqualTo("bottom");
                assertThat(option.card()).isNotNull();
            });
            assertThat(view.prompt().options()).hasSize(3 - pick);
            view = engine.submit("dig", 0, view.revision(), view.prompt().promptId(), 0);
        }

        assertThat(view.players().get(0).hand()).anySatisfy(card -> assertThat(card.id()).isEqualTo(chosen));
        assertThat(engine(journal).view("dig", 0)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    @Test
    void aScryAsksWhetherTheCardStaysOnTop() {
        // Opt: scry 1, then draw a card.
        DeckSpec deck = new DeckSpec("Opts", List.of(card("Island", 20), card("Opt", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("scry", 9, deck, basicDeck("Bot"))), "Cast Opt",
                state -> state.prompt() != null && "arrange".equals(state.prompt().kind()));

        assertThat(view.prompt().title()).isEqualTo("Scry 1: choose the cards for the bottom");
        assertThat(view.prompt().options()).extracting(OptionView::kind).containsExactly("confirm", "bottom");
        assertThat(view.prompt().options().get(0).label()).isEqualTo("Done: 1 on top, 0 to the bottom");
        OptionView bottom = view.prompt().options().get(1);
        assertThat(bottom.card()).isNotNull();
        int library = view.players().get(0).librarySize();

        view = engine.submit("scry", 0, view.revision(), view.prompt().promptId(), bottom.id());
        assertThat(view.prompt().kind()).as("the card can still come back before Done").isEqualTo("arrange");
        assertThat(view.prompt().options()).extracting(OptionView::kind).containsExactly("confirm", "top");
        assertThat(view.prompt().options().get(0).label()).isEqualTo("Done: 0 on top, 1 to the bottom");
        view = engine.submit("scry", 0, view.revision(), view.prompt().promptId(), view.prompt().options().get(0).id());

        // Opt then draws the card that is now on top, which is not the one sent to the bottom.
        assertThat(view.players().get(0).librarySize()).isEqualTo(library - 1);
        assertThat(view.players().get(0).hand()).noneSatisfy(card -> assertThat(card.id()).isEqualTo(bottom.cardId()));
    }

    @Test
    void aScryShowsEveryCardAtOnceThenOrdersTheOnesKeptOnTop() {
        // Preordain: scry 2, then draw a card.
        DeckSpec deck = new DeckSpec("Preordains", List.of(card("Island", 20), card("Preordain", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("scry-two", 9, deck, basicDeck("Bot"))), "Cast Preordain",
                state -> state.prompt() != null && "arrange".equals(state.prompt().kind()));

        assertThat(view.prompt().title()).isEqualTo("Scry 2: choose the cards for the bottom");
        List<OptionView> looked = view.prompt().options().stream().filter(o -> o.card() != null).toList();
        assertThat(looked).as("both cards are shown from the first answer").hasSize(2)
                .allSatisfy(option -> assertThat(option.kind()).isEqualTo("bottom"));
        assertThat(engine.view("scry-two", 1).prompt()).as("the opponent owes nothing").isNull();
        assertThat(engine.view("scry-two", 1).players().get(0).hand()).as("and sees no card").isEmpty();

        view = engine.submit("scry-two", 0, view.revision(), view.prompt().promptId(), view.prompt().options().get(0).id());
        assertThat(view.prompt().kind()).isEqualTo("arrange");
        assertThat(view.prompt().title()).isEqualTo("Choose the card for the top of the library");
        OptionView second = view.prompt().options().stream()
                .filter(o -> o.cardId().equals(looked.get(1).cardId())).findFirst().orElseThrow();
        assertThat(second.kind()).isEqualTo("top");

        view = engine.submit("scry-two", 0, view.revision(), view.prompt().promptId(), second.id());
        view = EngineTestKit.untilPrompt(engine, view);
        assertThat(view.players().get(0).hand()).as("Preordain draws the card put on top")
                .anySatisfy(card -> assertThat(card.id()).isEqualTo(second.cardId()));
        assertThat(engine(journal).view("scry-two", 0)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    @Test
    void aSurveilSendsTheChosenCardsToTheGraveyard() {
        // Consider: surveil 1, then draw a card.
        DeckSpec deck = new DeckSpec("Considers", List.of(card("Island", 20), card("Consider", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("surveil", 9, deck, basicDeck("Bot"))), "Cast Consider",
                state -> state.prompt() != null && "arrange".equals(state.prompt().kind()));

        assertThat(view.prompt().title()).isEqualTo("Surveil 1: choose the cards for the graveyard");
        OptionView graveyard = view.prompt().options().get(1);
        assertThat(graveyard.kind()).isEqualTo("graveyard");
        view = engine.submit("surveil", 0, view.revision(), view.prompt().promptId(), graveyard.id());
        assertThat(view.prompt().options().get(0).label()).isEqualTo("Done: 0 on top, 1 to the graveyard");
        view = engine.submit("surveil", 0, view.revision(), view.prompt().promptId(), view.prompt().options().get(0).id());

        assertThat(view.players().get(0).graveyard()).anySatisfy(card -> assertThat(card.id()).isEqualTo(graveyard.cardId()));
    }

    @Test
    void anEffectThatLetsYouLookShowsTheTopCardToYouAlone() {
        // Lens of Clarity: "You may look at the top card of your library ... any time", like Muad'Dib, Prophet Foretold.
        DeckSpec deck = new DeckSpec("Lenses", List.of(card("Island", 20), card("Lens of Clarity", 20)), List.of());
        MatchView start = engine.start(match("look", 3, deck, basicDeck("Bot")));
        assertThat(start.players().get(0).libraryTop()).as("no effect yet: the library stays hidden").isNull();

        MatchView view = castThenAnswer(start, "Cast Lens of Clarity", state -> state.players().get(0).battlefield()
                .stream().anyMatch(card -> card.name().equals("Lens of Clarity")));

        assertThat(view.players().get(0).libraryTop()).as("the owner sees the top card").isNotNull();
        assertThat(engine.view("look", 1).players().get(0).libraryTop()).as("the opponent does not").isNull();
        assertThat(view.players().get(1).libraryTop()).as("nor does the owner see the opponent's").isNull();
    }

    /**
     * Plays a land each turn and casts the named spell once it is offered, answering every other question with its first
     * option, until the view satisfies done.
     */
    private MatchView castThenAnswer(MatchView start, String cast, Predicate<MatchView> done) {
        MatchView view = start;
        boolean casted = false;
        for (int step = 0; step < 300; step++) {
            if (casted && done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing, but the scenario is not done.");
            }
            OptionView answer = view.prompt().options().get(0);
            if (!casted) {
                for (OptionView option : view.prompt().options()) {
                    if (option.label().startsWith(cast)) {
                        answer = option;
                        casted = true;
                        break;
                    }
                    if (option.label().startsWith("Play Island")) {
                        answer = option;
                    }
                }
            }
            view = submit(engine, view, answer);
        }
        throw new AssertionError("The scenario never got to its choice.");
    }

    private static MatchView submit(MatchEngine engine, MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static List<OptionView> cardOptions(MatchView view) {
        return view.prompt().options().stream().filter(option -> option.cardId() != null).toList();
    }
}
