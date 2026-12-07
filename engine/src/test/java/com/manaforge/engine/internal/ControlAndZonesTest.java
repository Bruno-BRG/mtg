package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Effects that change who controls a permanent, search a library, or use a zone the table usually cannot see. The person
 * must see the cards the rules let them look at (their own search, a card exiled face down that they may look at), never
 * the opponent's hidden cards, and the prompt must give them the choice the card describes.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ControlAndZonesTest {

    private static final DeckSpec ISLAND_MIND_CONTROL =
            new DeckSpec("Mind Controls", List.of(card("Island", 24), card("Mind Control", 16)), List.of());
    private static final DeckSpec ISLAND_CONTROL_MAGIC =
            new DeckSpec("Control Magics", List.of(card("Island", 24), card("Control Magic", 16)), List.of());
    private static final DeckSpec MOUNTAIN_ACT_OF_TREASON =
            new DeckSpec("Treasons", List.of(card("Mountain", 24), card("Act of Treason", 16)), List.of());
    private static final DeckSpec ISLAND_BRIBERY =
            new DeckSpec("Briberies", List.of(card("Island", 24), card("Bribery", 16)), List.of());
    private static final DeckSpec SWAMP_PRAETORS_GRASP =
            new DeckSpec("Grasps", List.of(card("Swamp", 10), card("Forest", 10), card("Praetor's Grasp", 4)), List.of());
    private static final DeckSpec SWAMP_DEMONIC_TUTOR =
            new DeckSpec("Tutors", List.of(card("Swamp", 18), card("Demonic Tutor", 4), card("Grizzly Bears", 2)), List.of());
    private static final DeckSpec FOREST_SYLVAN_LIBRARY =
            new DeckSpec("Libraries", List.of(card("Forest", 24), card("Sylvan Library", 16)), List.of());
    private static final DeckSpec ISLAND_SCROLL_RACK =
            new DeckSpec("Racks", List.of(card("Island", 24), card("Scroll Rack", 16)), List.of());
    private static final DeckSpec PLAINS_TEFERIS_PROTECTION =
            new DeckSpec("Protections", List.of(card("Plains", 24), card("Teferi's Protection", 16)), List.of());
    private static final DeckSpec FOREST_MUTATE =
            new DeckSpec("Mutates", List.of(card("Forest", 12), card("Grizzly Bears", 6), card("Gemrazer", 6)), List.of());
    private static final DeckSpec ISLAND_BRAINSTORM =
            new DeckSpec("Storms", List.of(card("Island", 24), card("Brainstorm", 16)), List.of());
    private static final DeckSpec FOREST_CREATURES =
            new DeckSpec("Creatures", List.of(card("Forest", 8), card("Grizzly Bears", 8), card("Runeclaw Bear", 8)),
                    List.of());

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void mindControlMovesTheCreatureToTheNewControllersBattlefieldAndHeCanAttackWithIt() {
        Taken taken = castAndTake(engine.start(match("mind-control", 3, ISLAND_MIND_CONTROL, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Mind Control"));
        MatchView view = taken.view();

        // The stolen creature sits under the person's battlefield, with that seat as its controller, and is gone from the
        // bot's. Both seats see the same public board.
        assertThat(view.players().get(0).battlefield()).filteredOn(card -> card.id() == taken.cardId())
                .singleElement().satisfies(card -> assertThat(card.controllerSeat()).isEqualTo(0));
        assertThat(view.players().get(1).battlefield()).noneMatch(card -> card.id() == taken.cardId());
        assertThat(engine.view("mind-control", 1).players().get(0).battlefield())
                .anyMatch(card -> card.id() == taken.cardId());

        // Once it is no longer summoning sick, the person is offered the attack.
        assertThat(attacksWith(view, taken.name())).as("the stolen creature can attack once the sickness is over").isTrue();
    }

    @Test
    void controlMagicAlsoTakesTheCreature() {
        Taken taken = castAndTake(engine.start(match("control-magic", 5, ISLAND_CONTROL_MAGIC, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Control Magic"));
        MatchView view = taken.view();

        assertThat(view.players().get(0).battlefield()).filteredOn(card -> card.id() == taken.cardId())
                .singleElement().satisfies(card -> assertThat(card.controllerSeat()).isEqualTo(0));
        assertThat(view.players().get(1).battlefield()).noneMatch(card -> card.id() == taken.cardId());
    }

    @Test
    void actOfTreasonStealsUntilEndOfTurnAndTheCreatureReturns() {
        Taken taken = castAndTake(engine.start(match("treason", 7, MOUNTAIN_ACT_OF_TREASON, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Act of Treason"));
        MatchView view = taken.view();

        assertThat(view.players().get(0).battlefield()).filteredOn(card -> card.id() == taken.cardId())
                .singleElement().satisfies(card -> assertThat(card.tapped()).isFalse());
        assertThat(attacksWith(view, taken.name())).as("haste lets it attack this turn").isTrue();

        // Refuse the attack, then let the turn end: the creature goes back to its owner.
        view = answerUntil(view, state -> state.players().get(1).battlefield().stream()
                .anyMatch(card -> card.id() == taken.cardId() && card.controllerSeat() == 1), 400);
        assertThat(view.players().get(0).battlefield()).noneMatch(card -> card.id() == taken.cardId());
    }

    @Test
    void briberySearchesTheOpponentsLibraryAndShowsOnlyTheCardItTakes() {
        MatchView view = play(engine.start(match("bribery", 9, ISLAND_BRIBERY, FOREST_CREATURES)),
                option -> option.label().startsWith("Cast Bribery"),
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), 400);

        List<OptionView> found = cardOptions(view);
        Set<Integer> foundIds = new HashSet<>();
        found.forEach(option -> foundIds.add(option.cardId()));
        assertThat(found).as("the opponent's creature cards are the search").isNotEmpty();
        assertThat(found).allSatisfy(option -> {
            assertThat(option.card()).as("a card seen in the search travels with its option").isNotNull();
            assertThat(option.label()).isEqualTo(option.card().name());
        });

        // While the search is open, the cards are in the prompt only: the seat view still shows the library as a count,
        // for the person looking as much as for the opponent.
        assertThat(visibleIds(view)).as("the person's seat view during the search").doesNotContainAnyElementsOf(foundIds);
        assertThat(visibleIds(engine.view("bribery", 1))).as("the opponent's seat view")
                .doesNotContainAnyElementsOf(foundIds);

        int libraryBefore = view.players().get(1).librarySize();
        OptionView taken = found.get(0);
        view = submit(view, taken);
        view = answerUntil(view, state -> controls(state, 0, taken.card().name()), 30);

        assertThat(controls(view, 0, taken.card().name())).isTrue();
        assertThat(battlefield(view, 0, taken.card().name()).controllerSeat()).isEqualTo(0);
        // One card left the library; the bot may also have drawn since, so only the decrease is fixed.
        assertThat(view.players().get(1).librarySize()).isLessThan(libraryBefore);
    }

    @Test
    void praetorsGraspExilesFaceDownButThePersonWhoTookItMayLookAtAndCastIt() {
        MatchView view = play(engine.start(match("grasp", 11, SWAMP_PRAETORS_GRASP, FOREST_CREATURES)),
                option -> option.label().startsWith("Cast Praetor's Grasp"),
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), 400);

        OptionView taken = cardOptions(view).stream()
                .filter(option -> option.card().name().equals("Grizzly Bears")).findFirst().orElseThrow();
        view = submit(view, taken);
        view = answerUntil(view, state -> !state.players().get(1).exile().isEmpty(), 30);

        // The card is face down in its owner's exile: the person who took it may look at it, the owner may not.
        CardView mine = view.players().get(1).exile().get(0);
        assertThat(mine.name()).as("the taker sees the exiled card").isEqualTo("Grizzly Bears");
        CardView theirs = engine.view("grasp", 1).players().get(1).exile().get(0);
        assertThat(theirs.name()).as("the owner only sees a face-down card").isEqualTo(ViewProjector.FACE_DOWN_NAME);
        assertThat(theirs.faceDown()).isTrue();

        // With an untapped Forest it can be cast from exile, as the effect allows.
        view = play(view, option -> option.label().startsWith("Cast Grizzly Bears"),
                state -> controls(state, 0, "Grizzly Bears"), 400);
        assertThat(controls(view, 0, "Grizzly Bears")).as("the exiled card was cast from exile").isTrue();
    }

    @Test
    void demonicTutorShowsTheWholeLibraryAndTakesOneCard() {
        MatchView view = play(engine.start(match("tutor", 13, SWAMP_DEMONIC_TUTOR, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Demonic Tutor"),
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), 400);

        List<OptionView> library = cardOptions(view);
        assertThat(library).as("a tutor shows the library").isNotEmpty();
        assertThat(library).allSatisfy(option -> {
            assertThat(option.card()).isNotNull();
            assertThat(option.label()).isEqualTo(option.card().name());
        });

        OptionView picked = library.get(0);
        Set<Integer> otherIds = new HashSet<>();
        library.forEach(option -> otherIds.add(option.cardId()));
        otherIds.remove(picked.cardId());
        view = submit(view, picked);
        view = answerUntil(view, state -> state.players().get(0).hand().stream()
                .anyMatch(card -> card.id() == picked.cardId()), 30);

        assertThat(view.players().get(0).hand()).extracting(CardView::id).contains(picked.cardId());
        assertThat(visibleIds(view)).as("the cards not taken stay hidden").doesNotContainAnyElementsOf(otherIds);
    }

    @Test
    void aTriggeredLibrarySearchIsAnsweredByThePerson() {
        // A dungeon room that searches ("Secret Entrance") runs as a triggered ability of the dungeon, so the search
        // does not go through a spell. Wood Elves' enter trigger is the same call on a permanent.
        DeckSpec human = new DeckSpec("Elves", List.of(card("Forest", 20), card("Wood Elves", 4)), List.of());
        MatchView view = play(engine.start(match("elves-search", 47, human, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Wood Elves"),
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind())
                        && state.prompt().title().toLowerCase(java.util.Locale.ROOT).contains("library"), 400);

        List<OptionView> forests = cardOptions(view);
        assertThat(forests).isNotEmpty();
        assertThat(forests).allSatisfy(option -> {
            assertThat(option.label()).isEqualTo("Forest");
            assertThat(option.card()).as("a card looked at in the library travels with its option").isNotNull();
        });

        OptionView picked = forests.get(0);
        view = submit(view, picked);
        view = answerUntil(view, state -> state.players().get(0).battlefield().stream()
                .anyMatch(card -> card.id() == picked.cardId()), 400);
        assertThat(view.players().get(0).battlefield()).extracting(CardView::id).contains(picked.cardId());
    }

    @Test
    void sylvanLibraryDrawsTwoAndAsksWhetherToPayLifeOrPutThemBack() {
        MatchView view = play(engine.start(match("sylvan", 15, FOREST_SYLVAN_LIBRARY, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Sylvan Library"),
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), 400);

        List<OptionView> drawn = cardOptions(view);
        assertThat(drawn).as("the two extra cards are the ones to choose from").hasSizeGreaterThanOrEqualTo(2);
        assertThat(drawn).allSatisfy(option -> assertThat(option.card()).isNotNull());

        int hand = view.players().get(0).hand().size();
        view = submit(view, drawn.get(0));
        view = submit(view, view.prompt().options().stream()
                .filter(option -> "choose_card".equals(option.kind()) && option.cardId() != null)
                .findFirst().orElseThrow());

        // For each chosen card the seat either pays 4 life or puts it back on top.
        int life = view.players().get(0).life();
        Set<String> prompts = new HashSet<>();
        while (view.prompt() != null && !"priority".equals(view.prompt().kind())) {
            prompts.add(view.prompt().kind() + ": " + view.prompt().title());
            view = submit(view, view.prompt().options().get(0));
        }
        assertThat(prompts).anyMatch(prompt -> prompt.contains("4 life"));
        assertThat(view.players().get(0).life()).as("both chosen cards were paid for").isEqualTo(life - 8);
        assertThat(view.players().get(0).hand().size()).isEqualTo(hand);
    }

    @Test
    void scrollRackExilesFaceDownLetsThePersonLookAndOrderTheReturn() {
        MatchView view = play(engine.start(match("rack", 17, ISLAND_SCROLL_RACK, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Scroll Rack")
                        || option.label().startsWith("Activate Scroll Rack"),
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind())
                        && state.prompt().title().contains("hand"), 400);

        // Exile any number from hand: each hand card is offered by name, and stopping is offered too.
        int hand = view.players().get(0).hand().size();
        List<OptionView> cards = cardOptions(view);
        assertThat(cards).hasSizeGreaterThanOrEqualTo(2);
        assertThat(view.prompt().options()).extracting(OptionView::kind).contains("decline");
        assertThat(cards).allSatisfy(option -> {
            assertThat(option.card()).isNotNull();
            assertThat(option.label()).isEqualTo(option.card().name());
        });
        OptionView first = cards.get(0);
        OptionView second = cards.get(1);
        view = submit(view, first);
        view = submit(view, view.prompt().options().stream().filter(option -> second.cardId().equals(option.cardId()))
                .findFirst().orElseThrow());
        // Two is enough: "None of these" stops the selection, then the search-cancel question is answered yes.
        view = submit(view, view.prompt().options().stream().filter(option -> "decline".equals(option.kind()))
                .findFirst().orElseThrow());
        view = submit(view, view.prompt().options().get(0));

        // The two exiled cards wait face down while the dig is done, then the person orders them back on top. At the
        // ordering prompt their identities are the taker's alone: the opponent's view shows card backs.
        while (view.prompt() != null && !"choose_card".equals(view.prompt().kind())) {
            view = submit(view, view.prompt().options().get(0));
        }
        assertThat(view.prompt().title()).contains("top of the library");
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.label()).startsWith("Put on top: ");
            assertThat(option.card()).isNotNull();
        });
        assertThat(view.players().get(0).exile()).extracting(CardView::name)
                .contains(first.card().name(), second.card().name());
        assertThat(engine.view("rack", 1).players().get(0).exile()).extracting(CardView::name)
                .as("the opponent sees only face-down cards")
                .allMatch(name -> name.equals(ViewProjector.FACE_DOWN_NAME));

        view = submit(view, view.prompt().options().get(0));
        assertThat(view.players().get(0).exile()).isEmpty();
        // Two left the hand and two came back from the library.
        assertThat(view.players().get(0).hand()).hasSize(hand);
    }

    @Test
    void teferisProtectionPhasesEveryPermanentOutAndBackIn() {
        MatchView view = play(engine.start(match("teferi", 19, PLAINS_TEFERIS_PROTECTION, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Teferi's Protection"),
                state -> state.players().get(0).battlefield().isEmpty(), 400);

        // Every permanent phased out: the table does not show them, and they are not in any other public zone.
        assertThat(view.players().get(0).battlefield()).isEmpty();
        assertThat(view.players().get(0).graveyard()).extracting(CardView::name).doesNotContain("Plains");
        assertThat(view.players().get(0).exile()).extracting(CardView::name).doesNotContain("Plains");

        // They phase in before the person's next untap step.
        view = answerUntil(view, state -> !state.players().get(0).battlefield().isEmpty(), 600);
        assertThat(view.players().get(0).battlefield()).extracting(CardView::name).contains("Plains");
    }

    @Test
    void mutatePutsOneCreatureOnTopOfAnotherAsThePersonChooses() {
        MatchView view = engine.start(match("mutate", 21, FOREST_MUTATE, basicDeck("Bot")));
        boolean castBear = false;
        List<String> seen = new ArrayList<>();
        for (int step = 0; step < 700; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing, but no mutated creature is in play; seen " + seen);
            }
            if (view.players().get(0).battlefield().stream()
                    .anyMatch(card -> card.name().equals("Gemrazer") && "4/4".equals(card.stats()))) {
                break;
            }
            final MatchView now = view;
            var prompt = now.prompt();
            seen.add(prompt.kind() + " " + prompt.title());
            OptionView answer = null;
            if ("priority".equals(prompt.kind())) {
                // Mutate only once a creature it owns is in play, so cast a Bear first and prefer the mutate cost after.
                answer = prompt.options().stream()
                        .filter(option -> option.label().startsWith("Cast Gemrazer")
                                && option.label().contains("(mutate)"))
                        .findFirst().orElse(null);
                if (answer == null && !castBear) {
                    answer = prompt.options().stream()
                            .filter(option -> option.label().startsWith("Cast Grizzly Bears")).findFirst().orElse(null);
                    castBear = answer != null;
                }
            } else if (prompt.options().stream().anyMatch(option -> option.label().equals("Gemrazer"))) {
                // "Choose creature to be top": the person puts Gemrazer over the Bears.
                answer = prompt.options().stream().filter(option -> option.label().equals("Gemrazer")).findFirst().orElseThrow();
            }
            if (answer == null) {
                answer = prompt.options().stream().filter(option -> "play_land".equals(option.kind())).findFirst()
                        .orElseGet(() -> prompt.options().get(0));
            }
            view = submit(now, answer);
        }

        // Mutating Gemrazer over the Bears leaves one merged creature whose characteristics are the top card's.
        List<CardView> battlefield = view.players().get(0).battlefield();
        assertThat(battlefield).filteredOn(card -> card.name().equals("Gemrazer")).hasSize(1);
        assertThat(battlefield).filteredOn(card -> card.name().equals("Grizzly Bears")).isEmpty();
        assertThat(battlefield(view, 0, "Gemrazer").stats()).isEqualTo("4/4");
        assertThat(battlefield(view, 0, "Gemrazer").typeLine()).contains("Creature");
    }

    @Test
    void brainstormAsksWhichTwoCardsGoBackAndInWhatOrder() {
        MatchView view = play(engine.start(match("brainstorm", 23, ISLAND_BRAINSTORM, basicDeck("Bot"))),
                option -> option.label().startsWith("Cast Brainstorm"),
                state -> state.prompt() != null && "choose_card".equals(state.prompt().kind()), 400);

        int hand = view.players().get(0).hand().size();
        List<OptionView> handCards = cardOptions(view);
        assertThat(handCards).hasSizeGreaterThanOrEqualTo(2);
        view = submit(view, handCards.get(0));
        view = submit(view, view.prompt().options().stream()
                .filter(option -> "choose_card".equals(option.kind()) && option.cardId() != null
                        && option.cardId() != handCards.get(0).cardId())
                .findFirst().orElseThrow());

        // The two cards go back one at a time, the first pick being the very top of the library.
        assertThat(view.prompt().title()).contains("top of the library");
        assertThat(view.prompt().options()).allSatisfy(option -> {
            assertThat(option.label()).startsWith("Put on top: ");
            assertThat(option.card()).isNotNull();
        });
        view = submit(view, view.prompt().options().get(0));

        // The prompt came after the three were drawn and the spell itself left the hand: two go back.
        assertThat(view.players().get(0).hand()).hasSize(hand - 2);
        assertThat(view.players().get(0).hand()).extracting(CardView::id)
                .doesNotContain(handCards.get(0).cardId());
    }

    // ---- Helpers ----

    /** The exact permanent taken, so a second copy of the same creature does not confuse the assertions. */
    private record Taken(MatchView view, int cardId, String name) {
    }

    /**
     * Plays lands until the spell is offered, picks the spell, takes the first creature target, then answers until that
     * exact card is controlled by the person.
     */
    private Taken castAndTake(MatchView start, Predicate<OptionView> cast) {
        MatchView view = start;
        Integer targetId = null;
        List<String> seen = new ArrayList<>();
        for (int step = 0; step < 500; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing, but nothing was taken; seen " + seen);
            }
            final MatchView now = view;
            var prompt = now.prompt();
            if (targetId == null && "target".equals(prompt.kind())) {
                OptionView option = prompt.options().stream().filter(o -> o.cardId() != null).findFirst()
                        .orElseThrow(() -> new AssertionError("No creature to take: " + prompt.title() + " " + seen));
                targetId = option.cardId();
                view = submit(now, option);
                continue;
            }
            if (targetId != null) {
                Integer id = targetId;
                var mine = now.players().get(0).battlefield().stream()
                        .filter(card -> card.id() == id && card.controllerSeat() == 0).findFirst();
                if (mine.isPresent()) {
                    return new Taken(now, id, mine.get().name());
                }
            }
            seen.add(prompt.kind() + " " + prompt.title());
            OptionView answer = prompt.options().stream().filter(cast).findFirst()
                    .or(() -> prompt.options().stream().filter(o -> "play_land".equals(o.kind())).findFirst())
                    .orElseGet(() -> prompt.options().get(0));
            view = submit(now, answer);
        }
        throw new AssertionError("The spell never took a creature; seen " + seen);
    }

    /** Answers prompts with the first matching option (or a land, or the first option) until the scenario is done. */
    private MatchView play(MatchView start, Predicate<OptionView> action, Predicate<MatchView> done, int maxSteps) {
        return answerUntil(start, action, done, maxSteps);
    }

    /** Like play, stopping at the first view that satisfies done, whether or not the action was taken. */
    private MatchView answerUntil(MatchView start, Predicate<OptionView> action, Predicate<MatchView> done, int maxSteps) {
        MatchView view = start;
        List<String> seen = new ArrayList<>();
        for (int step = 0; step < maxSteps; step++) {
            if (done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing at step " + step + ", status " + view.status()
                        + "; seen " + seen);
            }
            seen.add(view.prompt().kind() + " " + view.prompt().title());
            final MatchView now = view;
            OptionView answer = now.prompt().options().stream().filter(action).findFirst()
                    .or(() -> now.prompt().options().stream().filter(option -> "play_land".equals(option.kind())).findFirst())
                    .orElseGet(() -> now.prompt().options().get(0));
            view = submit(now, answer);
        }
        if (done.test(view)) {
            return view;
        }
        throw new AssertionError("The scenario never got to its choice; last prompts " + seen);
    }

    private MatchView answerUntil(MatchView start, Predicate<MatchView> done, int maxSteps) {
        return answerUntil(start, option -> false, done, maxSteps);
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    /** True when the seat controls a permanent with that name, as the seat's own view reports it. */
    private static boolean controls(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream()
                .anyMatch(card -> card.name().equals(name) && card.controllerSeat() == seat);
    }

    private static CardView battlefield(MatchView view, int seat, String name) {
        return view.players().get(seat).battlefield().stream()
                .filter(card -> card.name().equals(name)).findFirst()
                .orElseThrow(() -> new AssertionError(name + " is not on seat " + seat + "'s battlefield"));
    }

    /** Walks the view until an attacker's prompt offers this creature, so the person could have attacked with it. */
    private boolean attacksWith(MatchView start, String creature) {
        MatchView view = start;
        for (int step = 0; step < 400 && view.prompt() != null; step++) {
            if ("attackers".equals(view.prompt().kind())) {
                boolean offered = view.prompt().options().stream()
                        .anyMatch(option -> option.label().equals("Attack with " + creature));
                if (offered) {
                    return true;
                }
            }
            view = submit(view, view.prompt().options().get(0));
        }
        return false;
    }

    private static List<OptionView> cardOptions(MatchView view) {
        return view.prompt().options().stream().filter(option -> option.cardId() != null).toList();
    }

    /** Every card id either seat's view shows anywhere a card can be listed. */
    private static Set<Integer> visibleIds(MatchView view) {
        Set<Integer> ids = new HashSet<>();
        for (PlayerView player : view.players()) {
            player.hand().forEach(card -> ids.add(card.id()));
            player.battlefield().forEach(card -> ids.add(card.id()));
            player.graveyard().forEach(card -> ids.add(card.id()));
            player.exile().forEach(card -> ids.add(card.id()));
            player.command().forEach(card -> ids.add(card.id()));
            if (player.libraryTop() != null) {
                ids.add(player.libraryTop().id());
            }
        }
        return ids;
    }
}
