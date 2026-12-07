package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Impulse draw: cards exiled from the top of the library that their owner may play for a window. The person must see
 * the exiled cards in exile, must be offered to play and cast them while the window is open, must not be offered
 * after it closes, and must decide the choices those cards ask (a mode, a card to cast).
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ImpulseDrawTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    /** The turn on which drive cast its spell. The view it returns may already be a later turn. */
    private int driveCastTurn = -1;

    @Test
    void actOnImpulseExilesPlayableCardsUntilEndOfTurn() {
        // Act on Impulse: exile the top three cards. Until end of turn, you may play cards exiled this way.
        DeckSpec deck = new DeckSpec("Impulses", List.of(
                card("Mountain", 28), card("Sol Ring", 4), card("Act on Impulse", 8)), List.of());
        MatchView view = drive(engine.start(match("act", 5, deck, basicDeck("Bot"))),
                "Cast Act on Impulse", null, state -> state.prompt() != null && playableFromExile(state).isPresent());
        int castTurn = view.turn();

        List<CardView> exiled = human(view).exile();
        assertThat(exiled).as("the three exiled cards are in their owner's exile").hasSize(3);
        assertThat(exileNames(engine.view("act", 1), 0)).as("exile is public: the opponent sees the same cards")
                .containsExactlyElementsOf(names(exiled));
        assertThat(human(view).hand()).as("the person still sees only their own hand").isNotEmpty();
        assertThat(view.players().get(1).hand()).as("the opponent's hand stays hidden").isEmpty();

        OptionView land = playableFromExile(view).orElseThrow();
        assertThat(land.kind()).isEqualTo("play_land");
        assertThat(land.label()).startsWith("Play ");
        int landId = land.cardId();

        MatchView afterLand = submit(view, land);
        assertThat(human(afterLand).battlefield()).anySatisfy(card -> assertThat(card.id()).isEqualTo(landId));
        assertThat(human(afterLand).exile()).noneSatisfy(card -> assertThat(card.id()).isEqualTo(landId));

        // The window is until end of this turn: once the turn passes, the cards left in exile are not offered.
        MatchView later = advancePastTurn(afterLand, castTurn);
        assertThat(playableIdsAt(later)).as("no card exiled by Act on Impulse is playable after the turn").isEmpty();
    }

    @Test
    void lightUpTheStageKeepsItsCardsPlayableThroughYourNextTurn() {
        // Light Up the Stage: exile the top two cards. Until the end of your next turn, you may play them.
        DeckSpec deck = new DeckSpec("Stages", List.of(
                card("Mountain", 24), card("Sol Ring", 4), card("Light Up the Stage", 6),
                card("Lightning Bolt", 6)), List.of());
        MatchView view = drive(engine.start(match("light", 11, deck, basicDeck("Bot"))),
                "Cast Light Up the Stage", null,
                state -> state.prompt() != null && human(state).exile().size() == 2);
        int castTurn = driveCastTurn;

        List<CardView> exiled = human(view).exile();
        assertThat(exiled).as("two cards are exiled").hasSize(2);
        assertThat(exileNames(engine.view("light", 1), 0)).containsExactlyElementsOf(names(exiled));

        MatchView next = advanceToPersonMain(view, castTurn);
        assertThat(exileIds(next)).as("the exiled cards are still in exile a turn later")
                .containsAll(exiled.stream().map(CardView::id).toList());
        assertThat(playableIdsAt(next)).as("the exiled cards are still offered on your next turn: %s", labels(next))
                .isNotEmpty();

        // The deck's nonlands are all castable by the next turn, so an exiled spell must be offered to cast.
        boolean spellExiled = exiled.stream().anyMatch(card -> !card.typeLine().contains("Land"));
        assertThat(spellExiled).as("this seed exiles a spell too: %s", names(exiled)).isTrue();
        List<Integer> exiledIds = exiled.stream().map(CardView::id).toList();
        assertThat(next.prompt().options()).as("the exiled spell is offered to cast: %s", labels(next))
                .anySatisfy(option -> {
                    assertThat(option.kind()).isEqualTo("cast");
                    assertThat(option.cardId()).isIn(exiledIds);
                });
    }

    @Test
    void recklessImpulseOffersWhatItExiledAfterTheBotTurn() {
        // Reckless Impulse: exile the top two cards. Until the end of your next turn, you may play them.
        DeckSpec deck = new DeckSpec("Reckless", List.of(
                card("Mountain", 24), card("Sol Ring", 4), card("Reckless Impulse", 6),
                card("Lightning Bolt", 6)), List.of());
        MatchView view = drive(engine.start(match("reckless", 13, deck, basicDeck("Bot"))),
                "Cast Reckless Impulse", null,
                state -> state.prompt() != null && human(state).exile().size() == 2);
        int castTurn = view.turn();

        assertThat(human(view).exile()).hasSize(2);
        MatchView next = advanceToPersonMain(view, castTurn);
        assertThat(playableIdsAt(next)).as("the exiled cards are still offered: %s", labels(next)).isNotEmpty();
    }

    @Test
    void jeskaWillAsksThePersonForTheModeAndOffersTheExiledCards() {
        // Jeska's Will: choose one. The exile mode exiles three cards you may play this turn.
        DeckSpec deck = new DeckSpec("Jeska", List.of(
                card("Mountain", 28), card("Sol Ring", 4), card("Jeska's Will", 8)), List.of());
        MatchView view = drive(engine.start(match("jeska", 5, deck, basicDeck("Bot"))),
                "Cast Jeska's Will", null,
                state -> state.prompt() != null && "mode".equals(state.prompt().kind()));
        int castTurn = view.turn();

        assertThat(view.prompt().title()).contains("Jeska's Will");
        assertThat(labels(view)).as("the modes read as their rules text").anySatisfy(label ->
                assertThat(label).contains("Exile the top three cards"));
        assertThat(labels(view)).anySatisfy(label -> assertThat(label).contains("Add {R}"));
        view = submit(view, option(view, "Exile the top three cards").orElseThrow());

        view = until(view, state -> state.prompt() != null && human(state).exile().size() == 3);
        assertThat(exileNames(view, 0)).hasSize(3);
        assertThat(exileNames(engine.view("jeska", 1), 0)).containsExactlyElementsOf(exileNames(view, 0));

        MatchView offered = until(view, state -> state.prompt() != null && playableFromExile(state).isPresent());
        assertThat(offered.turn()).isEqualTo(castTurn);
        assertThat(playableFromExile(offered).orElseThrow().kind()).isEqualTo("play_land");
    }

    @Test
    void outpostSiegeAsksKhansOrDragonsAndExilesOnYourUpkeep() {
        // Outpost Siege (Khans): at the beginning of your upkeep, exile the top card. Until end of turn, you may play it.
        DeckSpec deck = new DeckSpec("Sieges", List.of(
                card("Mountain", 28), card("Sol Ring", 4), card("Outpost Siege", 8)), List.of());
        MatchView view = drive(engine.start(match("siege", 19, deck, basicDeck("Bot"))),
                "Cast Outpost Siege", null, state -> state.prompt() != null
                        && state.prompt().options().stream().anyMatch(option -> option.label().contains("Khans")));

        assertThat(String.join(" | ", labels(view))).as("the mode choice is the person's")
                .contains("Khans", "Dragons");
        view = submit(view, option(view, "Khans").orElseThrow());

        view = until(view, state -> state.prompt() != null
                && state.phase().contains("MAIN")
                && state.activeSeat() == 0
                && playableFromExile(state).isPresent());
        assertThat(exileNames(view, 0)).as("the upkeep exile is in the owner's exile").hasSize(1);
        assertThat(exileNames(engine.view("siege", 1), 0)).containsExactlyElementsOf(exileNames(view, 0));
        assertThat(playableFromExile(view).orElseThrow().label()).startsWith("Play ");
    }

    @Test
    void chandraTorchOfDefianceLetsThePersonDeclineTheExiledCard() {
        // Chandra, Torch of Defiance +1: exile the top card. You may cast it. If you don't, she deals 2 to each opponent.
        DeckSpec deck = new DeckSpec("Chandras", List.of(
                card("Mountain", 24), card("Sol Ring", 4), card("Chandra, Torch of Defiance", 8),
                card("Lightning Bolt", 4)), List.of());
        // Chandra may only cast the exiled card, so this seed must exile a spell, not one of the Mountains.
        MatchView view = drive(engine.start(match("chandra", 2, deck, basicDeck("Bot"))),
                "Cast Chandra, Torch of Defiance", null,
                state -> state.prompt() != null && state.prompt().options().stream()
                        .anyMatch(option -> option.label().startsWith("Activate Chandra, Torch of Defiance")));

        MatchView chandraPriority = view;
        view = submit(view, option(view, "Exile the top card")
                .orElseThrow(() -> new AssertionError("Chandra abilities: " + labels(chandraPriority))));
        view = until(view, state -> state.prompt() != null
                && "choose_card".equals(state.prompt().kind())
                && playableFromExile(state).isPresent());

        List<CardView> exiled = human(view).exile();
        assertThat(exiled).as("Chandra exiled one card").hasSize(1);
        OptionView offered = playableFromExile(view).orElseThrow();
        assertThat(offered.cardId()).isEqualTo(exiled.get(0).id());

        // The rules say "you may cast it", so declining must be offered: keep the card in exile and take 2 damage.
        int botLife = view.players().get(1).life();
        view = submit(view, offered);
        view = until(view, state -> state.prompt() != null && "confirm".equals(state.prompt().kind()));
        assertThat(labels(view)).as("the may-cast question is a yes or no").contains("Yes", "No");
        MatchView declined = submit(view, option(view, "No").orElseThrow());
        declined = until(declined, state -> state.players().get(1).life() == botLife - 2);
        assertThat(exileIds(declined)).as("declining leaves the card exiled").contains(exiled.get(0).id());
    }

    @Test
    void prosperExilesAtTheEndStepAndTheCardIsPlayableOnYourNextTurn() {
        // Prosper, Tome-Bound: at the beginning of your end step, exile the top card. Until end of your next turn,
        // you may play it.
        DeckSpec deck = new DeckSpec("Prosper", List.of(
                card("Swamp", 18), card("Mountain", 10), card("Sol Ring", 4), card("Prosper, Tome-Bound", 8)),
                List.of());
        MatchView view = drive(engine.start(match("prosper", 29, deck, basicDeck("Bot"))),
                "Cast Prosper, Tome-Bound", null,
                state -> state.prompt() != null && human(state).exile().size() == 1);
        int castTurn = view.turn();

        assertThat(human(view).exile()).as("the end-step trigger exiled one card").hasSize(1);
        assertThat(exileNames(engine.view("prosper", 1), 0)).containsExactlyElementsOf(exileNames(view, 0));

        MatchView next = advanceToPersonMain(view, castTurn);
        assertThat(playableIdsAt(next)).as("the card stays playable until the end of your next turn: %s",
                labels(next)).isNotEmpty();
    }

    @Test
    void escapeToTheWildsExilesFiveAndLetsALandBePlayedFromExile() {
        // Escape to the Wilds: exile the top five cards, play them until end of your next turn, and play an
        // additional land this turn.
        DeckSpec deck = new DeckSpec("Escapes", List.of(
                card("Mountain", 13), card("Forest", 13), card("Sol Ring", 4), card("Escape to the Wilds", 10)),
                List.of());
        MatchView view = drive(engine.start(match("escape", 31, deck, basicDeck("Bot"))),
                "Cast Escape to the Wilds", null,
                state -> state.prompt() != null && human(state).exile().size() == 5);

        assertThat(human(view).exile()).as("five cards are exiled").hasSize(5);
        assertThat(exileNames(engine.view("escape", 1), 0)).containsExactlyElementsOf(exileNames(view, 0));

        OptionView land = playableFromExile(view).orElseThrow(() -> new AssertionError(
                "The exiled land is not offered despite the extra land play: " + labels(view)));
        assertThat(land.kind()).isEqualTo("play_land");
        MatchView played = submit(view, land);
        assertThat(human(played).battlefield()).anySatisfy(card -> assertThat(card.id()).isEqualTo(land.cardId()));
    }

    /** Plays lands and a Sol Ring, casts the named spell, and answers every other prompt as instructed. */
    private MatchView drive(MatchView start, String castPrefix, String prefer, Predicate<MatchView> done) {
        MatchView view = start;
        boolean casted = false;
        for (int step = 0; step < 400; step++) {
            if (casted && done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing (status " + view.status() + ", finished "
                        + view.finished() + ", turn " + view.turn() + "), but the scenario is not done.");
            }
            OptionView target = null;
            OptionView setup = null;
            OptionView land = null;
            for (OptionView option : view.prompt().options()) {
                if (option.label().startsWith(castPrefix)) {
                    target = option;
                    break;
                }
                if (option.label().startsWith("Cast Sol Ring")) {
                    setup = option;
                }
                if ("play_land".equals(option.kind())) {
                    land = option;
                }
            }
            OptionView answer;
            if (!casted && target != null) {
                answer = target;
                casted = true;
                driveCastTurn = view.turn();
            } else if (!casted && setup != null) {
                answer = setup;
            } else if (!casted && land != null) {
                answer = land;
            } else {
                answer = preferred(view, prefer);
            }
            view = submit(view, answer);
        }
        throw new AssertionError("The scenario never got to its choice.");
    }

    /** Answers every prompt with its first option until done. */
    private MatchView until(MatchView start, Predicate<MatchView> done) {
        MatchView view = start;
        for (int step = 0; step < 400; step++) {
            if (done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing (status " + view.status() + ", finished "
                        + view.finished() + ", turn " + view.turn() + "), but the scenario is not done.");
            }
            view = submit(view, view.prompt().options().get(0));
        }
        throw new AssertionError("The scenario never got to its choice.");
    }

    /** Passes priority until a priority prompt on a later turn. */
    private MatchView advancePastTurn(MatchView start, int turn) {
        MatchView view = start;
        for (int step = 0; step < 400; step++) {
            if (view.prompt() != null && "priority".equals(view.prompt().kind()) && view.turn() > turn) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The game asked nothing while advancing turns.");
            }
            view = submit(view, view.prompt().options().get(0));
        }
        throw new AssertionError("The turn never passed.");
    }

    /** Passes priority until the person's main phase on a later turn, where a land may be played. */
    private MatchView advanceToPersonMain(MatchView start, int turn) {
        MatchView view = start;
        for (int step = 0; step < 400; step++) {
            if (view.prompt() != null && "priority".equals(view.prompt().kind())
                    && view.turn() > turn && view.activeSeat() == 0 && view.phase().contains("MAIN")) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The game asked nothing while advancing turns.");
            }
            view = submit(view, view.prompt().options().get(0));
        }
        throw new AssertionError("The person's main phase never came.");
    }

    private static OptionView preferred(MatchView view, String prefer) {
        if (prefer == null) {
            return view.prompt().options().get(0);
        }
        return option(view, prefer).orElseGet(() -> view.prompt().options().get(0));
    }

    private static Optional<OptionView> option(MatchView view, String label) {
        return view.prompt().options().stream().filter(option -> option.label().contains(label)).findFirst();
    }

    /** The first option that offers a card sitting in the person's own exile. */
    private static Optional<OptionView> playableFromExile(MatchView view) {
        if (view.prompt() == null) {
            return Optional.empty();
        }
        var inExile = exileIds(view);
        return view.prompt().options().stream()
                .filter(option -> option.cardId() != null && inExile.contains(option.cardId()))
                .findFirst();
    }

    /** Ids offered by the current prompt that name a card in the person's own exile. */
    private static List<Integer> playableIdsAt(MatchView view) {
        if (view.prompt() == null) {
            return List.of();
        }
        var inExile = exileIds(view);
        return view.prompt().options().stream()
                .map(OptionView::cardId)
                .filter(id -> id != null && inExile.contains(id))
                .toList();
    }

    private static Set<Integer> exileIds(MatchView view) {
        var ids = new HashSet<Integer>();
        human(view).exile().forEach(card -> ids.add(card.id()));
        return ids;
    }

    private static List<String> exileNames(MatchView view, int seat) {
        return names(view.players().get(seat).exile());
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    private static List<String> names(List<CardView> cards) {
        return cards.stream().map(CardView::name).toList();
    }

    private static List<String> labels(MatchView view) {
        return view.prompt() == null ? List.of()
                : view.prompt().options().stream().map(OptionView::label).toList();
    }
}
