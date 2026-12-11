package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Cards whose printed card has more than one face: transform, daybound, saga, adventure, split, fuse, modal
 * double-faced and flip. The table must name the face a choice plays, show the face a permanent currently has, and
 * never let the opponent see the hand it comes from.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class CardFacesTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aSplitCardOffersEachHalfByName() {
        // Fire // Ice. Each half is castable on its own; Fire is the red half, Ice the blue one.
        DeckSpec deck = new DeckSpec("FireIce",
                List.of(card("Mountain", 10), card("Island", 10), card("Fire // Ice", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("split", 13, deck, basicDeck("Bot"))),
                plan(Set.of(), true), state -> state.prompt() != null && "priority".equals(state.prompt().kind())
                        && hasOption(state, "Cast Fire") && hasOption(state, "Cast Ice"), 300);

        OptionView fire = option(view, "Cast Fire");
        OptionView ice = option(view, "Cast Ice");
        assertThat(fire.cardId()).as("both halves name the same card in hand").isEqualTo(ice.cardId());
        CardView inHand = cardById(human(view).hand(), fire.cardId());
        assertThat(inHand.name()).as("a split card in hand shows both halves").isEqualTo("Fire // Ice");

        view = submit(view, ice);
        view = advanceUntil(view, plan(Set.of(), true),
                state -> state.prompt() != null && "target".equals(state.prompt().kind()), 20);
        assertThat(view.prompt().title()).as("the target prompt names the half, not the whole card").contains("Ice");

        view = advanceUntil(view, plan(Set.of(), true),
                state -> human(state).graveyard().stream().anyMatch(card -> "Fire // Ice".equals(card.name())), 200);
        PlayerView asSeenBy = humanAsSeenByOpponent(view);
        assertThat(asSeenBy.hand()).as("the opponent never sees the hand").isEmpty();
        assertThat(asSeenBy.handSize()).isEqualTo(human(view).hand().size());
    }

    @Test
    void anAdventureIsCastUnderItsOwnNameAndWaitsInExileAsTheCreature() {
        // Bonecrusher Giant // Stomp. Stomp is the adventure half; the creature waits in exile to be cast later.
        DeckSpec deck = new DeckSpec("Giants", List.of(card("Mountain", 20), card("Bonecrusher Giant", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("adventure", 11, deck, basicDeck("Bot"))),
                plan(Set.of(), true), state -> state.prompt() != null && "priority".equals(state.prompt().kind())
                        && hasOption(state, "Cast Stomp") && hasOption(state, "Cast Bonecrusher Giant"), 300);

        OptionView stomp = option(view, "Cast Stomp");
        OptionView giant = option(view, "Cast Bonecrusher Giant");
        assertThat(stomp.cardId()).as("both faces name the same card in hand").isEqualTo(giant.cardId());
        CardView inHand = cardById(human(view).hand(), stomp.cardId());
        assertThat(inHand.name()).isEqualTo("Bonecrusher Giant");
        assertThat(inHand.typeLine()).isEqualTo("Creature - Giant");

        view = submit(view, stomp);
        view = advanceUntil(view, plan(Set.of(), true), state -> anyNamed(human(state).exile(), "Bonecrusher Giant"), 400);

        CardView exiled = cardNamed(human(view).exile(), "Bonecrusher Giant");
        assertThat(exiled.typeLine()).isEqualTo("Creature - Giant");
        assertThat(exiled.stats()).isEqualTo("4/3");
        assertThat(human(view).exile()).as("only the creature face waits in exile")
                .extracting(CardView::name).doesNotContain("Stomp");
        assertThat(cardById(humanAsSeenByOpponent(view).exile(), exiled.id()))
                .as("exile is public for both seats").isNotNull();

        // Once the creature is affordable, the exile card is offered as its own face.
        int exiledId = exiled.id();
        MatchView withCast = advanceUntil(view, state -> pickCastOfCard(state, exiledId), state -> state.prompt() != null
                && "priority".equals(state.prompt().kind()) && castOptionOfCard(state, exiledId) != null, 600);
        OptionView fromExile = castOptionOfCard(withCast, exiledId);
        assertThat(fromExile.label()).startsWith("Cast Bonecrusher Giant");

        view = submit(withCast, fromExile);
        view = advanceUntil(view, plan(Set.of(), true), state -> cardById(human(state).battlefield(), exiledId) != null, 200);
        CardView creature = cardById(human(view).battlefield(), exiledId);
        assertThat(creature.name()).isEqualTo("Bonecrusher Giant");
        assertThat(creature.typeLine()).isEqualTo("Creature - Giant");
        assertThat(creature.stats()).isEqualTo("4/3");
        assertThat(cardById(human(view).exile(), exiledId)).isNull();
    }

    @Test
    void aHeartAdventureMakesItsTokenAndLeavesTheCreatureInExile() {
        // Lovestruck Beast // Heart's Desire. The adventure is a sorcery that makes a 1/1 Human.
        DeckSpec deck = new DeckSpec("Beasts", List.of(card("Forest", 20), card("Lovestruck Beast", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("hearts", 32, deck, basicDeck("Bot"))),
                plan(Set.of(), true), state -> state.prompt() != null && "priority".equals(state.prompt().kind())
                        && hasOption(state, "Cast Heart's Desire") && hasOption(state, "Cast Lovestruck Beast"), 300);

        OptionView heart = option(view, "Cast Heart's Desire");
        OptionView beast = option(view, "Cast Lovestruck Beast");
        assertThat(heart.cardId()).isEqualTo(beast.cardId());
        assertThat(cardById(human(view).hand(), heart.cardId()).name()).isEqualTo("Lovestruck Beast");

        view = submit(view, heart);
        view = advanceUntil(view, plan(Set.of(), true), state -> anyType(human(state).battlefield(), "Creature - Human")
                && anyNamed(human(state).exile(), "Lovestruck Beast"), 400);

        CardView token = cardByType(human(view).battlefield(), "Creature - Human");
        assertThat(token.stats()).isEqualTo("1/1");
        assertThat(token.scryfallId())
                .as("a token is its printed token card, in its edition's token set, never a real card of that set")
                .matches("scry-t[a-z0-9]+-\\S+")
                .doesNotStartWith("scry-name-")
                .isNotEqualTo("scry-" + token.setCode().toLowerCase() + "-" + token.collectorNumber());
        PlayerView asSeenBy = humanAsSeenByOpponent(view);
        assertThat(asSeenBy.hand()).as("the opponent never sees the hand").isEmpty();
        assertThat(asSeenBy.handSize()).isEqualTo(human(view).hand().size());

        CardView exiled = cardNamed(human(view).exile(), "Lovestruck Beast");
        assertThat(exiled.typeLine()).isEqualTo("Creature - Beast Noble");
        assertThat(exiled.stats()).isEqualTo("5/5");

        int exiledId = exiled.id();
        view = advanceUntil(view, state -> pickCastOfCard(state, exiledId),
                state -> castOptionOfCard(state, exiledId) != null, 400);
        assertThat(castOptionOfCard(view, exiledId).label()).startsWith("Cast Lovestruck Beast");
    }

    @Test
    void aModalDoubleFacedCardIsPlayedAsItsLandFaceAndCastAsItsSpellFace() {
        // Valakut Awakening // Valakut Stoneforge. In hand the card shows the spell; as a land it is the back face.
        DeckSpec deck = new DeckSpec("Valakut", List.of(card("Mountain", 20), card("Valakut Awakening", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("modal", 12, deck, basicDeck("Bot"))),
                plan(Set.of(), true), state -> state.prompt() != null && "priority".equals(state.prompt().kind())
                        && hasOption(state, "Play Valakut Stoneforge") && hasOption(state, "Cast Valakut Awakening"), 300);

        OptionView playLand = option(view, "Play Valakut Stoneforge");
        OptionView castSpell = option(view, "Cast Valakut Awakening");
        assertThat(cardById(human(view).hand(), playLand.cardId()).name()).isEqualTo("Valakut Awakening");
        assertThat(playLand.label()).as("the land play names the land face").doesNotContain("Awakening");

        view = submit(view, playLand);
        int landId = playLand.cardId();
        view = advanceUntil(view, plan(Set.of(), true), state -> cardById(human(state).battlefield(), landId) != null, 200);

        CardView land = cardById(human(view).battlefield(), landId);
        assertThat(land.name()).isEqualTo("Valakut Stoneforge");
        assertThat(land.typeLine()).isEqualTo("Land");
        assertThat(land.stats()).isNull();
        assertThat(cardById(humanAsSeenByOpponent(view).battlefield(), landId)).as("the land face is public").isNotNull();
        PlayerView asSeenBy = humanAsSeenByOpponent(view);
        assertThat(asSeenBy.hand()).as("the opponent never sees the hand").isEmpty();
        assertThat(asSeenBy.handSize()).isEqualTo(human(view).hand().size());
        assertThat(human(view).hand()).as("a card in hand shows its front face")
                .extracting(CardView::name).doesNotContain("Valakut Stoneforge");
        assertThat(human(view).hand()).filteredOn(card -> "Valakut Awakening".equals(card.name()))
                .allSatisfy(card -> assertThat(card.typeLine()).isEqualTo("Instant"));
    }

    @Test
    void fireSharesItsDividedDamageAndTheMatchResolves() {
        DeckSpec deck = new DeckSpec("FireIce",
                List.of(card("Mountain", 10), card("Island", 10), card("Fire // Ice", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("fire-divide", 41, deck, basicDeck("Bot"))),
                plan(Set.of(), true), state -> state.prompt() != null && "priority".equals(state.prompt().kind())
                        && hasOption(state, "Cast Fire"), 300);
        view = submit(view, option(view, "Cast Fire"));
        // There is no divide prompt yet: the engine shares the damage out across the targets it recorded, so the
        // divided-damage resolution must not stop the match.
        view = advanceUntil(view, plan(Set.of(), true),
                state -> anyNamed(human(state).graveyard(), "Fire // Ice"), 100);
        assertThat(view.status()).isNotEqualTo("error");
        assertThat(humanAsSeenByOpponent(view).hand()).as("the opponent never sees the hand").isEmpty();
    }

    @Test
    void aFusedSplitCardIsCastAsBothHalves() {
        // Beck // Call with fuse: seven mana casts both halves and makes four 1/1 Birds.
        DeckSpec deck = new DeckSpec("Becks",
                List.of(card("Island", 6), card("Forest", 6), card("Plains", 6), card("Beck // Call", 12)), List.of());
        DeckSpec passive = new DeckSpec("Passive", List.of(card("Plains", 40)), List.of());
        MatchView view = advanceUntil(engine.start(match("fuse", 26, deck, passive)),
                plan(Set.of("Cast Beck // Call"), true), state -> state.prompt() != null
                        && "priority".equals(state.prompt().kind()) && hasOption(state, "Cast Beck // Call"), 900);

        OptionView fused = option(view, "Cast Beck // Call");
        assertThat(cardById(human(view).hand(), fused.cardId()).name()).isEqualTo("Beck // Call");
        view = submit(view, fused);

        view = advanceUntil(view, plan(Set.of(), true),
                state -> countByType(human(state).battlefield(), "Creature - Bird") == 4, 300);
        assertThat(human(view).battlefield()).filteredOn(card -> "Creature - Bird".equals(card.typeLine()))
                .allSatisfy(card -> assertThat(card.stats()).isEqualTo("1/1"));
        assertThat(human(view).graveyard()).extracting(CardView::name).contains("Beck // Call");
    }

    @Test
    void aTransformCardShowsItsCurrentFaceToBothSeats() {
        // Delver of Secrets // Insectile Aberration transforms on upkeep when the top card is an instant or sorcery.
        DeckSpec deck = new DeckSpec("Delvers",
                List.of(card("Island", 20), card("Delver of Secrets", 12), card("Opt", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("transform", 14, deck, basicDeck("Bot"))),
                plan(Set.of("Cast Delver of Secrets"), true),
                state -> anyNamed(human(state).battlefield(), "Insectile Aberration"), 900);

        CardView back = cardNamed(human(view).battlefield(), "Insectile Aberration");
        assertThat(back.typeLine()).isEqualTo("Creature - Human Insect");
        assertThat(back.stats()).isEqualTo("3/2");
        assertThat(back.faceDown()).isFalse();

        CardView opponentSees = cardById(humanAsSeenByOpponent(view).battlefield(), back.id());
        assertThat(opponentSees).as("the transformed face is public").isNotNull();
        assertThat(opponentSees.name()).isEqualTo("Insectile Aberration");
        PlayerView asSeenBy = humanAsSeenByOpponent(view);
        assertThat(asSeenBy.hand()).as("the opponent never sees the hand").isEmpty();
        assertThat(asSeenBy.handSize()).isEqualTo(human(view).hand().size());
        assertThat(human(view).battlefield()).extracting(CardView::name).doesNotContain("Delver of Secrets");
    }

    @Test
    void aSagaThatTransformsTurnsIntoItsBackFace() {
        // Fable of the Mirror-Breaker exiles itself on the third chapter and returns transformed.
        DeckSpec deck = new DeckSpec("Fables",
                List.of(card("Mountain", 20), card("Fable of the Mirror-Breaker", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("saga", 21, deck, basicDeck("Bot"))),
                plan(Set.of("Cast Fable of the Mirror-Breaker"), true),
                state -> anyNamed(human(state).battlefield(), "Reflection of Kiki-Jiki"), 800);

        CardView back = cardNamed(human(view).battlefield(), "Reflection of Kiki-Jiki");
        assertThat(back.typeLine()).isEqualTo("Enchantment Creature - Goblin Shaman");
        assertThat(back.stats()).isEqualTo("2/2");
        assertThat(human(view).battlefield()).extracting(CardView::name).doesNotContain("Fable of the Mirror-Breaker");
        assertThat(cardById(humanAsSeenByOpponent(view).battlefield(), back.id())).as("the back face is public").isNotNull();
    }

    @Test
    void aDayboundPermanentTransformsWhenItBecomesNight() {
        // Arlinn, the Pack's Hope // Arlinn, the Moon's Fury. Casting no spells on your own turn makes it night.
        DeckSpec deck = new DeckSpec("Arlinns",
                List.of(card("Mountain", 10), card("Forest", 10), card("Arlinn, the Pack's Hope", 12)), List.of());
        DeckSpec passive = new DeckSpec("Passive", List.of(card("Plains", 40)), List.of());
        MatchView view = advanceUntil(engine.start(match("day", 23, deck, passive)),
                plan(Set.of("Cast Arlinn, the Pack's Hope"), true),
                state -> anyNamed(human(state).battlefield(), "Arlinn, the Moon's Fury"), 600);

        CardView back = cardNamed(human(view).battlefield(), "Arlinn, the Moon's Fury");
        assertThat(back.typeLine()).isEqualTo("Legendary Planeswalker - Arlinn");
        assertThat(back.stats()).isNull();
        assertThat(human(view).battlefield()).extracting(CardView::name).doesNotContain("Arlinn, the Pack's Hope");
        assertThat(cardById(humanAsSeenByOpponent(view).battlefield(), back.id())).as("the back face is public").isNotNull();
    }

    @Test
    void aFlipCardTurnsIntoItsOtherHalf() {
        // Erayo flips when the fourth spell of a turn is cast; free Ornithopters supply the other three.
        DeckSpec deck = new DeckSpec("Erayos",
                List.of(card("Island", 8), card("Ornithopter", 24), card("Erayo, Soratami Ascendant", 12)), List.of());
        MatchView view = advanceUntil(engine.start(match("flip", 24, deck, basicDeck("Bot"))),
                planCastAnythingAfter(Set.of("Cast Erayo, Soratami Ascendant")),
                state -> anyNamed(human(state).battlefield(), "Erayo's Essence"), 600);

        CardView back = cardNamed(human(view).battlefield(), "Erayo's Essence");
        assertThat(back.typeLine()).isEqualTo("Legendary Enchantment");
        assertThat(back.stats()).isNull();
        assertThat(human(view).battlefield()).extracting(CardView::name).doesNotContain("Erayo, Soratami Ascendant");
        assertThat(cardById(humanAsSeenByOpponent(view).battlefield(), back.id())).as("the flipped face is public").isNotNull();
    }

    @Test
    void aMeldPutsItsCombinedPermanentOnTheBattlefield() {
        // Bruna and Gisela meld at the end step into Brisela, Voice of Nightmares.
        DeckSpec deck = new DeckSpec("Melds", List.of(card("Plains", 24),
                card("Bruna, the Fading Light", 8), card("Gisela, the Broken Blade", 8)), List.of());
        MatchView view = advanceUntil(engine.start(match("meld", 25, deck, basicDeck("Bot"))),
                plan(Set.of("Cast Bruna, the Fading Light", "Cast Gisela, the Broken Blade"), true),
                state -> anyNamed(human(state).battlefield(), "Brisela, Voice of Nightmares"), 900);

        CardView melded = cardNamed(human(view).battlefield(), "Brisela, Voice of Nightmares");
        assertThat(melded.typeLine()).isEqualTo("Legendary Creature - Eldrazi Angel");
        assertThat(melded.stats()).isEqualTo("9/10");
        assertThat(human(view).battlefield()).extracting(CardView::name)
                .doesNotContain("Bruna, the Fading Light", "Gisela, the Broken Blade");
        assertThat(cardById(humanAsSeenByOpponent(view).battlefield(), melded.id()))
                .as("the melded permanent is public").isNotNull();
        PlayerView asSeenBy = humanAsSeenByOpponent(view);
        assertThat(asSeenBy.hand()).as("the opponent never sees the hand").isEmpty();
        assertThat(asSeenBy.handSize()).isEqualTo(human(view).hand().size());
    }

    // --- helpers ---

    /** An answer strategy: which option the person takes for a view. */
    private interface Answer extends Function<MatchView, OptionView> {}

    /** Plays lands and casts each of casts once, then answers everything else with the first option. */
    private static Answer plan(Set<String> casts, boolean playLands) {
        Set<String> remaining = new LinkedHashSet<>(casts);
        return view -> {
            List<OptionView> options = view.prompt().options();
            if ("target".equals(view.prompt().kind())) {
                OptionView confirm = firstOfKind(options, "confirm");
                if (confirm != null) {
                    return confirm;
                }
                OptionView opponent = optionLabel(options, "Forge bot");
                if (opponent != null) {
                    return opponent;
                }
                // A spell that must target a permanent (Ice taps one) cannot be cast without a target, so take one
                // before falling back to a non-target option.
                OptionView target = firstOfKind(options, "target");
                if (target != null) {
                    return target;
                }
                // A non-target option in a targeting prompt is the way to stop dividing damage.
                for (OptionView option : options) {
                    if (!"target".equals(option.kind())) {
                        return option;
                    }
                }
                return options.get(0);
            }
            OptionView noAttack = firstOfKind(options, "no_attack");
            if (noAttack != null) {
                return noAttack;
            }
            for (OptionView option : options) {
                if (!"cast".equals(option.kind()) && !"play_land".equals(option.kind())) {
                    continue;
                }
                for (String label : new ArrayList<>(remaining)) {
                    if (option.label().equals(label) || option.label().startsWith(label + " ")) {
                        remaining.remove(label);
                        return option;
                    }
                }
            }
            if (playLands) {
                OptionView land = firstOfKind(options, "play_land");
                if (land != null) {
                    return land;
                }
            }
            return options.get(0);
        };
    }

    /** Casts each of casts once; afterwards casts whatever is offered, the way a free spell flips Erayo. */
    private static Answer planCastAnythingAfter(Set<String> casts) {
        Answer base = plan(casts, true);
        Set<String> remaining = new LinkedHashSet<>(casts);
        return view -> {
            OptionView first = base.apply(view);
            if (remaining.isEmpty()) {
                OptionView any = firstOfKind(view.prompt().options(), "cast");
                if (any != null) {
                    return any;
                }
            }
            for (String label : casts) {
                if (view.prompt().options().contains(first) && first.label().startsWith(label)) {
                    remaining.remove(label);
                }
            }
            return first;
        };
    }

    /** Casts the offered option that refers to the given card id, otherwise behaves like plan(no casts). */
    private static OptionView pickCastOfCard(MatchView view, int cardId) {
        OptionView option = castOptionOfCard(view, cardId);
        if (option != null) {
            return option;
        }
        return plan(Set.of(), true).apply(view);
    }

    private MatchView advanceUntil(MatchView start, Answer answer, Predicate<MatchView> done, int steps) {
        MatchView view = start;
        for (int step = 0; step < steps; step++) {
            if (done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The match stopped before the scenario: status " + view.status());
            }
            OptionView choice = answer.apply(view);
            view = submit(view, choice);
        }
        throw new AssertionError("The scenario never got to its choice.");
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    /** The human's board as the opponent's projection shows it. */
    private PlayerView humanAsSeenByOpponent(MatchView view) {
        return engine.view(view.matchId(), 1).players().get(0);
    }

    private static boolean hasOption(MatchView view, String label) {
        return view.prompt() != null && optionLabel(view.prompt().options(), label) != null;
    }

    private static OptionView option(MatchView view, String label) {
        OptionView option = optionLabel(view.prompt().options(), label);
        if (option == null) {
            throw new AssertionError("No option " + label + " in " + view.prompt().options().stream()
                    .map(OptionView::label).toList());
        }
        return option;
    }

    private static OptionView optionLabel(List<OptionView> options, String label) {
        return options.stream().filter(option -> option.label().equals(label)
                || option.label().startsWith(label + " ")).findFirst().orElse(null);
    }

    private static OptionView firstOfKind(List<OptionView> options, String kind) {
        return options.stream().filter(option -> kind.equals(option.kind())).findFirst().orElse(null);
    }

    private static OptionView castOptionOfCard(MatchView view, int cardId) {
        if (view.prompt() == null || !"priority".equals(view.prompt().kind())) {
            return null;
        }
        return view.prompt().options().stream()
                .filter(option -> "cast".equals(option.kind()))
                .filter(option -> option.cardId() != null && option.cardId() == cardId)
                .findFirst().orElse(null);
    }

    private static CardView cardById(List<CardView> cards, int id) {
        return cards.stream().filter(card -> card.id() == id).findFirst().orElse(null);
    }

    private static CardView cardNamed(List<CardView> cards, String name) {
        return cards.stream().filter(card -> name.equals(card.name())).findFirst()
                .orElseThrow(() -> new AssertionError(name + " is not there: "
                        + cards.stream().map(CardView::name).toList()));
    }

    private static CardView cardByType(List<CardView> cards, String typeLine) {
        return cards.stream().filter(card -> typeLine.equals(card.typeLine())).findFirst()
                .orElseThrow(() -> new AssertionError("No " + typeLine + " there"));
    }

    private static boolean anyNamed(List<CardView> cards, String name) {
        return cards.stream().anyMatch(card -> name.equals(card.name()));
    }

    private static boolean anyType(List<CardView> cards, String typeLine) {
        return cards.stream().anyMatch(card -> typeLine.equals(card.typeLine()));
    }

    private static long countByType(List<CardView> cards, String typeLine) {
        return cards.stream().filter(card -> typeLine.equals(card.typeLine())).count();
    }
}
