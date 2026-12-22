package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Effects that look at, and take from, an opponent's hand. A person must see what the effect shows (a revealed or looked-at
 * hand, the cards a choice offers), must be the one who chooses when the effect says "you choose", must be offered only the
 * cards the effect allows, and the hand must be hidden again once a one-shot effect is over. Telepathy's continuous reveal
 * is the exception: it keeps the opponent's hand readable.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class HandRevealTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void telepathyKeepsTheOpponentsHandVisibleToThePersonAlone() {
        DeckSpec deck = new DeckSpec("Telepaths", List.of(card("Island", 20), card("Telepathy", 20)), List.of());
        MatchView start = engine.start(match("telepathy", 3, deck, botWithSpells()));
        assertThat(start.players().get(1).hand()).as("no effect yet: the hand stays hidden").isEmpty();

        MatchView view = castThenAnswer(start, "Island", "Telepathy", after -> hasPermanent(after, "Telepathy"));

        assertThat(view.players().get(1).hand()).as("the person reads the opponent's hand").isNotEmpty();
        assertThat(view.players().get(1).hand()).hasSize(view.players().get(1).handSize());
        assertThat(view.players().get(1).hand()).allSatisfy(card -> assertThat(card.name()).isNotBlank());

        // The reveal is one-way: the opponent still cannot read this seat's hand, and still sees its own.
        MatchView opponentSeat = engine.view("telepathy", 1);
        assertThat(opponentSeat.players().get(0).hand()).as("the bot never sees the person's hand").isEmpty();
        assertThat(opponentSeat.players().get(1).hand()).hasSize(opponentSeat.players().get(1).handSize());

        // Someone who watches knows what every player knows: here both players know the opponent's hand.
        MatchView watched = engine.view("telepathy", MatchEngine.SPECTATOR);
        assertThat(watched.players().get(0).hand()).as("only its owner knows this hand").isEmpty();
        assertThat(watched.players().get(1).hand()).hasSize(watched.players().get(1).handSize());
    }

    @Test
    void peekShowsTheOpponentsHandInTheSeatsLogOnly() {
        DeckSpec deck = new DeckSpec("Peeks", List.of(card("Island", 20), card("Peek", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("peek", 5, deck, botWithSpells())), "Island", "Peek",
                after -> hasInformation(after, "Revealed to you"));

        LogLine reveal = information(view, "Forge bot's hand");
        assertThat(revealedNames(reveal)).as("the looked-at hand is listed in full")
                .hasSize(view.players().get(1).handSize()).isNotEmpty();

        // A look reveals nothing to the table and does not leave the hand readable: only that line of log remains.
        assertThat(view.players().get(1).hand()).isEmpty();
        assertThat(engine.view("peek", 1).log()).noneMatch(line -> line.text().contains("Revealed to you"));
        assertThat(engine.view("peek", MatchEngine.SPECTATOR).log())
                .isNotEmpty().noneMatch(line -> line.text().contains("Revealed to you"));
    }

    @Test
    void gitaxianProbeShowsTheOpponentsHandInTheSeatsLogOnly() {
        DeckSpec deck = new DeckSpec("Probes", List.of(card("Island", 20), card("Gitaxian Probe", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("probe", 19, deck, botWithSpells())), "Island",
                "Gitaxian Probe", after -> hasInformation(after, "Revealed to you"));

        LogLine reveal = information(view, "Forge bot's hand");
        assertThat(revealedNames(reveal)).hasSize(view.players().get(1).handSize()).isNotEmpty();
        assertThat(view.players().get(1).hand()).as("the hand is hidden again after the look").isEmpty();

        MatchView opponentSeat = engine.view("probe", 1);
        assertThat(opponentSeat.log()).noneMatch(line -> line.text().contains("Revealed to you"));
        assertThat(opponentSeat.players().get(0).hand()).isEmpty();
    }

    @Test
    void duressShowsTheWholeHandAndTakesOnlyANoncreatureNonlandCard() {
        DeckSpec deck = new DeckSpec("Duresses", List.of(card("Swamp", 20), card("Duress", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("duress", 7, deck, botWithSpells())), "Swamp", "Duress",
                after -> isDiscardChoice(after));

        // The whole revealed hand is readable, though the prompt offers only the cards Duress may take.
        LogLine reveal = information(view, "Forge bot's hand");
        List<String> hand = revealedNames(reveal);
        assertThat(hand).hasSize(view.players().get(1).handSize()).isNotEmpty();

        assertThat(view.prompt().options()).isNotEmpty();
        List<OptionView> offered = view.prompt().options();
        assertThat(offered).allSatisfy(option -> {
            assertThat(option.card()).as("an offered card travels with its option").isNotNull();
            assertThat(option.card().id()).isEqualTo(option.cardId());
            assertThat(option.label()).isEqualTo("Discard " + option.card().name());
            assertThat(option.card().typeLine()).doesNotContain("Creature").doesNotContain("Land");
        });
        assertThat(hand).containsAll(offered.stream().map(option -> option.card().name()).toList());
        // Some revealed card is illegal for Duress, and it is not offered: no land and no creature can be picked.
        assertThat(hand).anySatisfy(name -> assertThat(offered)
                .noneMatch(option -> name.equals(option.card().name())));

        // The board still hides the hand, and the opponent never gets this seat's note.
        assertThat(view.players().get(1).hand()).isEmpty();
        assertThat(engine.view("duress", 1).log()).noneMatch(line -> line.text().contains("Forge bot's hand"));

        OptionView choice = view.prompt().options().get(0);
        int chosen = choice.cardId();
        int before = view.players().get(1).handSize();
        view = submit(view, choice);
        assertThat(view.players().get(1).graveyard()).anySatisfy(card -> assertThat(card.id()).isEqualTo(chosen));
        assertThat(view.players().get(1).hand()).as("the hand is hidden again after the discard").isEmpty();
        // The next view may come after the opponent's own turn, so the hand count is only bounded here.
        assertThat(view.players().get(1).handSize()).isLessThanOrEqualTo(before);
    }

    @Test
    void thoughtseizeTakesAnyNonlandCardAndCostsTwoLife() {
        // Thoughtseize targets "player", so the person also picks the opponent among the targets.
        DeckSpec deck = new DeckSpec("Thoughtseizes", List.of(card("Swamp", 20), card("Thoughtseize", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("thoughtseize", 23, deck, botWithSpells())), "Swamp",
                "Thoughtseize", after -> isDiscardChoice(after));

        assertThat(view.prompt().options()).isNotEmpty();
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.card()).isNotNull();
            assertThat(option.card().typeLine()).as("Thoughtseize may take any nonland card")
                    .doesNotContain("Land");
        });

        int life = view.players().get(0).life();
        int before = view.players().get(1).handSize();
        OptionView choice = view.prompt().options().get(0);
        int chosen = choice.cardId();
        view = submit(view, choice);
        assertThat(view.players().get(1).graveyard()).anySatisfy(card -> assertThat(card.id()).isEqualTo(chosen));
        // The next view can be several steps later, so the life only bounds the 2-point loss.
        assertThat(view.players().get(0).life()).isLessThanOrEqualTo(life - 2);
        assertThat(view.players().get(1).handSize()).isLessThanOrEqualTo(before);
        assertThat(view.players().get(1).hand()).isEmpty();
    }

    @Test
    void inquisitionOfKozilekOffersOnlyCheapNonlandCards() {
        DeckSpec deck = new DeckSpec("Inquisitions",
                List.of(card("Swamp", 20), card("Inquisition of Kozilek", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("inquisition", 29, deck, botWithSpells())), "Swamp",
                "Inquisition of Kozilek", after -> isDiscardChoice(after));

        // The bot's hand holds Grizzly Bears (mana value 2) and Enter the Infinite (mana value 12): only the Bears are legal.
        List<String> hand = revealedNames(information(view, "Forge bot's hand"));
        assertThat(hand).hasSize(view.players().get(1).handSize());
        assertThat(hand).as("cards over the mana value limit are revealed but not offered")
                .anySatisfy(name -> assertThat(name).isNotEqualTo("Grizzly Bears"));
        assertThat(view.prompt().options()).isNotEmpty();
        assertThat(view.prompt().options()).extracting(OptionView::label)
                .isNotEmpty().allSatisfy(label -> assertThat(label).isEqualTo("Discard Grizzly Bears"));
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.card()).isNotNull();
            assertThat(option.card().name()).isEqualTo("Grizzly Bears");
        });

        int before = view.players().get(1).handSize();
        OptionView choice = view.prompt().options().get(0);
        int chosen = choice.cardId();
        view = submit(view, choice);
        assertThat(view.players().get(1).graveyard()).anySatisfy(card -> assertThat(card.id()).isEqualTo(chosen));
        assertThat(view.players().get(1).handSize()).isLessThanOrEqualTo(before);
    }

    @Test
    void agonizingRemorseRevealsTheHandAndExilesThePersonsChoice() {
        DeckSpec deck = new DeckSpec("Remorses", List.of(card("Swamp", 20), card("Agonizing Remorse", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("remorse", 31, deck, botWithSpells())), "Swamp",
                "Agonizing Remorse", HandRevealTest::isCardChoice);

        // The reveal is public, so this seat's log names the opponent's hand.
        assertThat(revealedNames(information(view, "Forge bot's hand")))
                .hasSize(view.players().get(1).handSize()).isNotEmpty();
        assertThat(view.prompt().options()).isNotEmpty();
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.card()).as("a card taken from the hand or graveyard travels with its option").isNotNull();
            assertThat(option.card().typeLine()).doesNotContain("Land");
        });

        int life = view.players().get(0).life();
        OptionView choice = view.prompt().options().get(0);
        int chosen = choice.cardId();
        view = submit(view, choice);
        assertThat(view.players().get(1).exile()).anySatisfy(card -> {
            assertThat(card.id()).isEqualTo(chosen);
            assertThat(card.faceDown()).isFalse();
        });
        assertThat(view.players().get(0).life()).isLessThanOrEqualTo(life - 1);
        assertThat(view.players().get(1).hand()).as("the hand is hidden again after the exile").isEmpty();
    }

    @Test
    void kitesailFreebooterExilesAChosenCardUntilItLeaves() {
        DeckSpec deck = new DeckSpec("Freebooters",
                List.of(card("Swamp", 20), card("Kitesail Freebooter", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("freebooter", 37, deck, botWithSpells())), "Swamp",
                "Kitesail Freebooter", HandRevealTest::isCardChoice);

        // The enter trigger reveals the hand and offers only the noncreature, nonland cards it may exile.
        List<String> hand = revealedNames(information(view, "Forge bot's hand"));
        assertThat(hand).hasSize(view.players().get(1).handSize()).isNotEmpty();
        assertThat(hand).as("a creature or land is revealed but cannot be exiled")
                .anySatisfy(name -> assertThat(name).isNotEqualTo("Enter the Infinite"));
        List<OptionView> cards = view.prompt().options().stream().filter(option -> option.card() != null).toList();
        assertThat(cards).isNotEmpty();
        assertThat(cards).allSatisfy(option -> {
            assertThat(option.card().typeLine()).doesNotContain("Creature").doesNotContain("Land");
        });

        int before = view.players().get(1).handSize();
        OptionView choice = cards.get(0);
        int chosen = choice.cardId();
        view = submit(view, choice);
        assertThat(view.players().get(1).exile()).anySatisfy(card -> assertThat(card.id()).isEqualTo(chosen));
        assertThat(view.players().get(1).handSize()).isLessThanOrEqualTo(before);
        assertThat(view.players().get(1).hand()).isEmpty();
    }

    @Test
    void kitesailFreebooterMustExileAQualifyingCard() {
        DeckSpec deck = new DeckSpec("Freebooters",
                List.of(card("Swamp", 20), card("Kitesail Freebooter", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("freebooter-must", 43, deck, botWithSpells())), "Swamp",
                "Kitesail Freebooter", HandRevealTest::isCardChoice);

        // The bot's hand holds Enter the Infinite, a noncreature, nonland card, so the choice cannot be skipped.
        assertThat(view.prompt().options()).isNotEmpty();
        assertThat(view.prompt().options()).extracting(OptionView::label).doesNotContain("None of these", "Decline");
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.card()).isNotNull();
            assertThat(option.card().typeLine()).doesNotContain("Creature").doesNotContain("Land");
        });

        OptionView choice = view.prompt().options().get(0);
        int chosen = choice.cardId();
        view = submit(view, choice);
        assertThat(view.players().get(1).exile()).as("the chosen card is exiled").anySatisfy(card -> {
            assertThat(card.id()).isEqualTo(chosen);
        });
    }

    @Test
    void mindRotLeavesTheChoiceToTheDiscardingOpponent() {
        // "Target player discards two cards": the discarder chooses, so the person is never shown their hand nor asked.
        DeckSpec deck = new DeckSpec("Mind Rots", List.of(card("Swamp", 20), card("Mind Rot", 20)), List.of());
        MatchView view = castThenAnswer(engine.start(match("mindrot", 41, deck, botWithSpells())), "Swamp", "Mind Rot",
                after -> after.players().get(1).graveyard().size() >= 2);

        assertThat(view.players().get(1).hand()).as("nobody revealed the opponent's hand").isEmpty();
        assertThat(view.log()).noneMatch(line -> line.text().contains("Revealed to you"));
        assertThat(view.players().get(1).graveyard()).hasSizeGreaterThanOrEqualTo(2);
    }

    // ---- Scenario plumbing ----

    /** The bot keeps real cards in hand: Forests, plus spells it can never cast (Enter the Infinite) or only later (Bears). */
    private static DeckSpec botWithSpells() {
        return new DeckSpec("Bot hand",
                List.of(card("Forest", 20), card("Grizzly Bears", 10), card("Enter the Infinite", 10)), List.of());
    }

    /**
     * Plays a land each turn and casts the named spell once it is offered, choosing the opponent whenever a target prompt
     * allows one, and answering every other question with its first option, until the view satisfies done.
     */
    private MatchView castThenAnswer(MatchView start, String land, String cast, Predicate<MatchView> done) {
        MatchView view = start;
        boolean casted = false;
        for (int step = 0; step < 400; step++) {
            if (view.prompt() == null || view.prompt().seat() != 0) {
                if (casted && done.test(view)) {
                    return view;
                }
                throw new AssertionError("The seat owes nothing, but the scenario is not done: " + view.status());
            }
            if (casted && done.test(view)) {
                return view;
            }
            OptionView answer = view.prompt().options().get(0);
            String kind = view.prompt().kind();
            if ("priority".equals(kind)) {
                for (OptionView option : view.prompt().options()) {
                    if (option.label().startsWith("Play " + land)) {
                        answer = option;
                    }
                }
                if (!casted) {
                    for (OptionView option : view.prompt().options()) {
                        if (option.label().startsWith("Cast " + cast)) {
                            answer = option;
                            casted = true;
                            break;
                        }
                    }
                }
            } else if ("target".equals(kind)) {
                for (OptionView option : view.prompt().options()) {
                    if ("Forge bot".equals(option.label())) {
                        answer = option;
                        break;
                    }
                }
            }
            view = submit(view, answer);
        }
        throw new AssertionError("The scenario never got to its choice.");
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static boolean isDiscardChoice(MatchView view) {
        return view.prompt() != null && "choose_card".equals(view.prompt().kind())
                && "Choose cards to discard".equals(view.prompt().title());
    }

    /** A single card picked from a revealed hand or a graveyard (exile one, take one). */
    private static boolean isCardChoice(MatchView view) {
        return view.prompt() != null && "choose_card".equals(view.prompt().kind());
    }

    private static boolean hasPermanent(MatchView view, String name) {
        return view.players().get(0).battlefield().stream().anyMatch(card -> name.equals(card.name()));
    }

    private static boolean hasInformation(MatchView view, String contains) {
        return view.log().stream().anyMatch(line -> "information".equals(line.type()) && line.text().contains(contains));
    }

    private static LogLine information(MatchView view, String contains) {
        return view.log().stream()
                .filter(line -> "information".equals(line.type()) && line.text().contains(contains))
                .findFirst()
                .orElseThrow(() -> new AssertionError("No information line containing '" + contains + "': " + view.log()));
    }

    /** The card names a "Revealed to you · X's hand: ..." line lists, in order. */
    private static List<String> revealedNames(LogLine line) {
        String text = line.text();
        int colon = text.indexOf(": ");
        if (colon < 0) {
            return List.of();
        }
        var names = new ArrayList<String>();
        for (String name : text.substring(colon + 2).split(", ")) {
            if (!name.isBlank()) {
                names.add(name);
            }
        }
        return List.copyOf(names);
    }
}
