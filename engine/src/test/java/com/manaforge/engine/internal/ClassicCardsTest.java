package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.EngineTypes.StackItem;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Classic cards played by a person at seat 0 against the Forge bot: the original dual lands, Tinder Wall, Lion's Eye
 * Diamond, Brain Freeze, Intuition, Thought Lash and Transmute Artifact. Every choice a person owes (a colour, three
 * cards from a library, a cumulative upkeep, a search) must arrive as a prompt, and each card's effect must land.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ClassicCardsTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    /** A bot that plays lands only: these scenarios take a few turns and must not end to an attack. */
    private static DeckSpec passiveBot() {
        return new DeckSpec("Bot", List.of(card("Forest", 30)), List.of());
    }

    // ---- the original dual lands ----

    @Test
    void taigaTapsForRedAndGreenAndHasBothBasicLandTypes() {
        assertDualLand("taiga-red", 101, "Taiga", "Mountain", "Forest", "Dragon Fodder", "R", 2);
        assertDualLand("taiga-green", 102, "Taiga", "Mountain", "Forest", "Grizzly Bears", "G", 2);
    }

    @Test
    void tropicalIslandTapsForGreenAndBlueAndHasBothBasicLandTypes() {
        assertDualLand("tropical-green", 103, "Tropical Island", "Forest", "Island", "Grizzly Bears", "G", 2);
        assertDualLand("tropical-blue", 104, "Tropical Island", "Forest", "Island", "Divination", "U", 3);
    }

    @Test
    void volcanicIslandTapsForBlueAndRedAndHasBothBasicLandTypes() {
        assertDualLand("volcanic-blue", 105, "Volcanic Island", "Island", "Mountain", "Divination", "U", 3);
        assertDualLand("volcanic-red", 106, "Volcanic Island", "Island", "Mountain", "Dragon Fodder", "R", 2);
    }

    /**
     * Plays the dual land, checks its printed type line, then casts a spell of the given colour and pays for it by
     * tapping the land with the matching basic land type. The spell must leave the stack, which proves the land really
     * produced that colour.
     */
    private void assertDualLand(String matchId, long seed, String land, String typeA, String typeB,
            String spell, String symbol, int landsNeeded) {
        DeckSpec deck = new DeckSpec(land + " " + symbol,
                List.of(card(land, 24), card(spell, 8)), List.of());
        MatchView view = toPriority(engine, engine.start(match(matchId, seed, deck, passiveBot())));

        view = advance(view, state -> onBattlefield(state, 0, land));
        CardView played = battlefield(view, 0).stream().filter(c -> land.equals(c.name()))
                .findFirst().orElseThrow(() -> new AssertionError("No " + land + " on the battlefield"));
        assertThat(played.typeLine()).as("%s has both basic land types", land)
                .contains("Land", typeA, typeB);

        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, spell) != null
                && untappedLands(state) >= landsNeeded);

        view = submit(view, castable(view, spell));
        view = advance(view, state -> "pay_mana".equals(kind(state)));

        String offered = labels(view).toString();
        OptionView source = view.prompt().options().stream()
                .filter(option -> "tap_mana".equals(option.kind()))
                .filter(option -> option.label().startsWith(land + " · "))
                .filter(option -> option.label().contains("{" + symbol + "}"))
                .findFirst().orElseThrow(() -> new AssertionError(
                        "No {" + symbol + "} from " + land + " offered: " + offered));
        int sourceId = source.cardId();

        view = submit(view, source);
        view = autoPayAll(view);
        assertThat(view.stack()).extracting(StackItem::name)
                .as("%s paid with mana from %s", spell, land).contains(spell);
        assertThat(battlefield(view, 0)).anySatisfy(c -> {
            assertThat(c.id()).isEqualTo(sourceId);
            assertThat(c.tapped()).as("the land that paid is tapped").isTrue();
        });

        view = resolveAll(view);
        assertThat(resolved(view, spell)).as("%s resolved", spell).isTrue();
    }

    // ---- Tinder Wall ----

    @Test
    void tinderWallSacrificedForTwoRedManaPaysForARedSpell() {
        // Tinder Wall: "Sacrifice Tinder Wall: Add {R}{R}." Dragon Fodder costs {1}{R}, so {R}{R} pays it whole.
        DeckSpec deck = new DeckSpec("Walls", List.of(card("Forest", 22), card("Tinder Wall", 8),
                card("Dragon Fodder", 8)), List.of());
        MatchView view = toPriority(engine, engine.start(match("tinder-wall", 107, deck, passiveBot())));

        view = castAndResolve(view, "Tinder Wall");
        assertThat(onBattlefield(view, 0, "Tinder Wall")).isTrue();

        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, "Dragon Fodder") != null
                && onBattlefield(state, 0, "Tinder Wall"));
        view = submit(view, castable(view, "Dragon Fodder"));
        view = advance(view, state -> "pay_mana".equals(kind(state)));

        String offered = labels(view).toString();
        OptionView wall = view.prompt().options().stream()
                .filter(option -> "tap_mana".equals(option.kind()))
                .filter(option -> option.label().startsWith("Tinder Wall"))
                .findFirst().orElseThrow(() -> new AssertionError(
                        "Tinder Wall's two red mana was not offered: " + offered));
        view = submit(view, wall);
        view = autoPayAll(view);

        assertThat(names(graveyard(view, 0))).as("the Wall was sacrificed for its mana").contains("Tinder Wall");
        assertThat(view.stack()).extracting(StackItem::name).contains("Dragon Fodder");

        view = resolveAll(view);
        assertThat(battlefield(view, 0)).filteredOn(permanent -> permanent.name().startsWith("Goblin"))
                .as("Dragon Fodder resolved").hasSize(2);
    }

    // ---- Target prompts ----

    @Test
    void aTargetPromptCarriesTheCardThatIsAsking() {
        // The table shows the spell or ability choosing a target. It must be the one that asks, not the last card the
        // person clicked: with several abilities in a row the page otherwise kept showing the first.
        DeckSpec deck = new DeckSpec("Bolts", List.of(card("Mountain", 20), card("Lightning Bolt", 20)), List.of());
        MatchView view = toPriority(engine, engine.start(match("source", 109, deck, passiveBot())));

        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, "Lightning Bolt") != null);
        assertThat(view.prompt().sourceCard()).isNull();
        view = submit(view, castable(view, "Lightning Bolt"));
        view = advance(view, state -> "target".equals(kind(state)));

        assertThat(view.prompt().sourceCard()).isNotNull();
        assertThat(view.prompt().sourceCard().name()).isEqualTo("Lightning Bolt");
    }

    // ---- Sol Ring ----

    @Test
    void solRingTapsForTwoColorlessFromPriority() {
        // As in Arena, an ordinary mana ability is tapped from priority to float mana, not only while paying a cost.
        DeckSpec deck = new DeckSpec("Rings", List.of(card("Mountain", 24), card("Sol Ring", 10)), List.of());
        MatchView view = toPriority(engine, engine.start(match("sol-ring", 109, deck, passiveBot())));

        view = castAndResolve(view, "Sol Ring");
        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && state.stack().isEmpty()
                && battlefield(state, 0).stream().anyMatch(c -> "Sol Ring".equals(c.name()) && !c.tapped()));

        String offered = labels(view).toString();
        OptionView ring = view.prompt().options().stream()
                .filter(option -> "tap_mana".equals(option.kind()))
                .filter(option -> option.label().startsWith("Tap Sol Ring"))
                .findFirst().orElseThrow(() -> new AssertionError("Sol Ring was not offered: " + offered));
        int ringId = ring.cardId();
        view = submit(view, ring);

        assertThat(view.players().get(0).manaPool()).as("Sol Ring adds {C}{C}").containsEntry("C", 2);
        assertThat(battlefield(view, 0)).anySatisfy(c -> {
            assertThat(c.id()).isEqualTo(ringId);
            assertThat(c.tapped()).isTrue();
        });
    }

    @Test
    void aPlainLandIsTappedForManaFromPriorityAndAGratuitousSacrificeIsNot() {
        // Any permanent with a tap-only mana ability is offered from priority in the seat's own main phase, as Arena does.
        // Tinder Wall's ability sacrifices the Wall, so it is never a click: it stays with the mana prompt, which asks.
        DeckSpec deck = new DeckSpec("Tapping", List.of(card("Forest", 22), card("Tinder Wall", 8),
                card("Dragon Fodder", 8)), List.of());
        MatchView view = toPriority(engine, engine.start(match("tap-any", 110, deck, passiveBot())));

        view = castAndResolve(view, "Tinder Wall");
        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && state.stack().isEmpty()
                && battlefield(state, 0).stream().anyMatch(c -> "Forest".equals(c.name()) && !c.tapped()));

        List<String> options = view.prompt().options().stream().map(OptionView::label).toList();
        assertThat(options).as("the Wall cannot be tapped by a click")
                .noneMatch(label -> label.startsWith("Tap Tinder Wall"));
        OptionView forest = view.prompt().options().stream()
                .filter(option -> "tap_mana".equals(option.kind()))
                .filter(option -> option.label().startsWith("Tap Forest"))
                .findFirst().orElseThrow(() -> new AssertionError("No Forest offered: " + options));
        int forestId = forest.cardId();
        view = submit(view, forest);

        assertThat(view.players().get(0).manaPool()).as("the Forest made green").containsEntry("G", 1);
        assertThat(battlefield(view, 0)).anySatisfy(c -> {
            assertThat(c.id()).isEqualTo(forestId);
            assertThat(c.tapped()).isTrue();
        });
    }

    // ---- Lion's Eye Diamond ----

    @Test
    void lionsEyeDiamondDiscardsTheHandForThreeManaOfOneChosenColour() {
        // "Activate only as an instant": the person cracks the Diamond while their own Bolt waits on the stack, picks
        // one colour and gets three mana of it. The hand it discards is gone, the Bolt still resolves.
        DeckSpec deck = new DeckSpec("Diamonds", List.of(card("Mountain", 18), card("Lion's Eye Diamond", 8),
                card("Lightning Bolt", 8)), List.of());
        MatchView view = toPriority(engine, engine.start(match("led", 108, deck, passiveBot())));

        view = castAndResolve(view, "Lion's Eye Diamond");
        assertThat(onBattlefield(view, 0, "Lion's Eye Diamond")).isTrue();

        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, "Lightning Bolt") != null
                && onBattlefield(state, 0, "Lion's Eye Diamond")
                && untappedLands(state) >= 1 && state.players().get(0).handSize() >= 2);
        view = submit(view, castable(view, "Lightning Bolt"));
        view = advance(view, state -> "target".equals(kind(state)));
        view = submit(view, targetPlayer(view, 1));
        view = autoPayAll(view);
        assertThat(view.stack()).extracting(StackItem::name).contains("Lightning Bolt");

        // With the Bolt waiting, the instant-speed mana ability is a priority play, not only a mana-prompt source.
        String offered = labels(view).toString();
        OptionView diamond = view.prompt().options().stream()
                .filter(option -> "activate".equals(option.kind()))
                .filter(option -> option.label().startsWith("Activate Lion's Eye Diamond"))
                .findFirst().orElseThrow(() -> new AssertionError(
                        "The Diamond's ability was not offered: " + offered));
        int hand = view.players().get(0).handSize();
        view = submit(view, diamond);

        // "any one color": the colour is the person's choice, then three mana of it is added.
        view = advance(view, state -> "other".equals(kind(state)) && optionLabel(state, "Red") != null);
        view = submit(view, optionLabel(view, "Red"));

        assertThat(hand).as("the hand held cards to discard").isGreaterThan(0);
        assertThat(view.players().get(0).handSize()).as("the activation discarded the whole hand").isZero();
        assertThat(names(graveyard(view, 0))).as("the Diamond paid with itself").contains("Lion's Eye Diamond");
        assertThat(view.players().get(0).manaPool()).as("three mana of the chosen colour").containsEntry("R", 3);

        view = resolveAll(view);
        assertThat(view.players().get(1).life()).as("the Bolt kept waiting and still resolved").isEqualTo(17);
    }

    // ---- Brain Freeze ----

    @Test
    void brainFreezeStormMillsNineForTwoSpellsCastBeforeIt() {
        // Two Lotus Petals are cast first, so storm copies Brain Freeze twice: three mills of three, nine cards.
        DeckSpec deck = new DeckSpec("Freezes", List.of(card("Island", 20), card("Lotus Petal", 10),
                card("Brain Freeze", 8)), List.of());
        MatchView view = toPriority(engine, engine.start(match("brain-freeze", 109, deck, passiveBot())));

        // Both free spells must be cast in the same turn as Brain Freeze, or the storm count resets.
        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, "Brain Freeze") != null
                && untappedLands(state) >= 2 && countInHand(state, "Lotus Petal") >= 2);
        view = castOffered(view, "Lotus Petal");
        view = castOffered(view, "Lotus Petal");
        view = submit(view, castable(view, "Brain Freeze"));
        view = advance(view, state -> "target".equals(kind(state)));
        view = submit(view, targetPlayer(view, 1));
        view = autoPayAll(view);

        for (int step = 0; step < 20 && stackCount(view, "Brain Freeze") != 3; step++) {
            view = submit(view, defaultAnswer(view));
        }
        assertThat(stackCount(view, "Brain Freeze")).as("Brain Freeze plus one copy per previous spell")
                .isEqualTo(3);
        assertThat(view.stack()).filteredOn(item -> "spell".equals(item.kind()))
                .allSatisfy(item -> assertThat(item.targets()).containsExactly("Forge bot"));

        int library = view.players().get(1).librarySize();
        view = resolveAll(view);
        assertThat(view.players().get(1).librarySize()).as("three Brain Freezes mill three cards each")
                .isEqualTo(library - 9);
    }

    // ---- Intuition ----

    @Test
    void intuitionLetsThePersonPickThreeCardsAndTheBotChooseOneForTheHand() {
        // Intuition: search the library for three cards, the opponent chooses one for the hand, the rest go to the
        // graveyard. The person picks; the bot (the opponent) chooses.
        DeckSpec deck = new DeckSpec("Intuitions", List.of(card("Island", 20), card("Intuition", 8),
                card("Grizzly Bears", 6), card("Opt", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("intuition", 110, deck, passiveBot())));

        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, "Intuition") != null
                && untappedLands(state) >= 3);
        view = submit(view, castable(view, "Intuition"));
        view = autoPayAll(view);

        // The search asks the person for three cards, one at a time.
        var chosen = new ArrayList<Integer>();
        for (int pick = 0; pick < 3; pick++) {
            view = advance(view, ClassicCardsTest::cardChoice);
            OptionView option = firstCardOption(view);
            chosen.add(option.cardId());
            view = submit(view, option);
        }
        assertThat(chosen).as("three different cards were asked for").doesNotHaveDuplicates();

        view = advance(view, state -> oneInHandTwoInGraveyard(state, chosen));
        List<Integer> hand = ids(view.players().get(0).hand());
        List<Integer> graveyard = ids(view.players().get(0).graveyard());
        assertThat(hand.stream().filter(chosen::contains).count())
                .as("the bot's chosen card is the only one in the hand").isEqualTo(1);
        assertThat(graveyard.stream().filter(chosen::contains).count())
                .as("the other two are in the graveyard").isEqualTo(2);
        assertThat(names(graveyard(view, 0))).contains("Intuition");
    }

    // ---- Thought Lash ----

    @Test
    void thoughtLashAsksForItsCumulativeUpkeepAndPayingExilesTheTopCards() {
        // Cumulative upkeep: pay by exiling the top card of the library, one more each upkeep. Paying must be asked,
        // and the exile happens only on the pay answer.
        DeckSpec deck = new DeckSpec("Lashes", List.of(card("Island", 26), card("Thought Lash", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("thought-lash", 111, deck, passiveBot())));

        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, "Thought Lash") != null
                && untappedLands(state) >= 4);
        view = submit(view, castable(view, "Thought Lash"));
        view = autoPayAll(view);
        view = resolveAll(view);
        assertThat(onBattlefield(view, 0, "Thought Lash")).isTrue();

        // First upkeep: one age counter, so one card.
        view = advance(view, state -> upkeepQuestion(state, "1 card"));
        assertThat(kind(view)).as("the payment is asked of the person").isEqualTo("confirm");
        int exile = view.players().get(0).exile().size();
        view = submit(view, optionLabel(view, "Yes"));
        assertThat(view.players().get(0).exile()).as("paying exiled the top card").hasSize(exile + 1);
        assertThat(onBattlefield(view, 0, "Thought Lash")).as("the Lash was kept").isTrue();

        // Second upkeep: two age counters, so two cards.
        view = advance(view, state -> upkeepQuestion(state, "2 card"));
        exile = view.players().get(0).exile().size();
        view = submit(view, optionLabel(view, "Yes"));
        assertThat(view.players().get(0).exile()).as("the second upkeep exiled two cards").hasSize(exile + 2);
        assertThat(onBattlefield(view, 0, "Thought Lash")).isTrue();
    }

    // ---- Transmute Artifact ----

    @Test
    void transmuteArtifactPutsAnArtifactOfEqualManaValueOntoTheBattlefield() {
        // Sacrifice an Ornithopter (mana value 0) and find another Ornithopter (mana value 0): equal, so it enters
        // without paying anything more.
        DeckSpec deck = new DeckSpec("Transmutes", List.of(card("Island", 20), card("Ornithopter", 10),
                card("Transmute Artifact", 6)), List.of());
        MatchView view = toPriority(engine, engine.start(match("transmute", 112, deck, passiveBot())));

        view = castAndResolve(view, "Ornithopter");
        int sacrificed = battlefield(view, 0).stream().filter(c -> "Ornithopter".equals(c.name()))
                .findFirst().orElseThrow().id();

        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, "Transmute Artifact") != null
                && untappedLands(state) >= 2);
        view = submit(view, castable(view, "Transmute Artifact"));
        view = autoPayAll(view);

        // The spell sacrifices the artifact, then the person searches the library for an artifact card.
        boolean searched = false;
        for (int step = 0; step < 40 && !searched; step++) {
            if (view.prompt() == null) {
                throw new AssertionError("Transmute Artifact stopped before the search: " + view.status());
            }
            if (isSacrificePrompt(view)) {
                view = submit(view, firstOptionStartingWith(view, "Sacrifice "));
                continue;
            }
            if ("choose_card".equals(kind(view)) && optionLabel(view, "Ornithopter") != null) {
                int found = optionLabel(view, "Ornithopter").cardId();
                view = submit(view, optionLabel(view, "Ornithopter"));
                searched = true;
                view = advance(view, state -> onBattlefield(state, 0, "Ornithopter"));
                assertThat(ids(battlefield(view, 0))).as("the searched artifact entered the battlefield")
                        .contains(found).doesNotContain(sacrificed);
                continue;
            }
            view = submit(view, defaultAnswer(view));
        }
        assertThat(searched).as("the person was asked to find an artifact card").isTrue();
        assertThat(ids(graveyard(view, 0))).as("the sacrificed artifact is in the graveyard")
                .contains(sacrificed);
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

    private static boolean priority(MatchView view) {
        return "priority".equals(kind(view));
    }

    private static boolean onBattlefield(MatchView view, int seat, String name) {
        return battlefield(view, seat).stream().anyMatch(c -> name.equals(c.name()));
    }

    private static List<CardView> battlefield(MatchView view, int seat) {
        return view.players().get(seat).battlefield();
    }

    private static List<CardView> graveyard(MatchView view, int seat) {
        return view.players().get(seat).graveyard();
    }

    private static int untappedLands(MatchView view) {
        return (int) battlefield(view, 0).stream()
                .filter(permanent -> permanent.typeLine().contains("Land") && !permanent.tapped()).count();
    }

    private static OptionView castable(MatchView view, String name) {
        return view.prompt() == null ? null : view.prompt().options().stream()
                .filter(option -> "cast".equals(option.kind()))
                .filter(option -> option.label().startsWith("Cast " + name))
                .findFirst().orElse(null);
    }

    private static long countInHand(MatchView view, String name) {
        return view.players().get(0).hand().stream().filter(c -> name.equals(c.name())).count();
    }

    private static OptionView optionLabel(MatchView view, String label) {
        return view.prompt() == null ? null : view.prompt().options().stream()
                .filter(option -> label.equals(option.label()))
                .findFirst().orElse(null);
    }

    private static OptionView firstOptionStartingWith(MatchView view, String prefix) {
        return view.prompt().options().stream()
                .filter(option -> option.label().startsWith(prefix))
                .findFirst().orElseThrow(() -> new AssertionError(
                        "No option starting with '" + prefix + "' in " + labels(view)));
    }

    private static OptionView firstCardOption(MatchView view) {
        return view.prompt().options().stream()
                .filter(option -> option.cardId() != null)
                .findFirst().orElseThrow(() -> new AssertionError("No card to choose in " + labels(view)));
    }

    /** A choice of whole cards from a library: several named card options travel with their card. */
    private static boolean cardChoice(MatchView view) {
        if (view.prompt() == null || !"choose_card".equals(view.prompt().kind())) {
            return false;
        }
        long cards = view.prompt().options().stream().filter(option -> option.cardId() != null).count();
        return cards >= 3;
    }

    private static boolean isSacrificePrompt(MatchView view) {
        return view.prompt() != null && view.prompt().options().stream()
                .anyMatch(option -> option.label().startsWith("Sacrifice "));
    }

    /** The spells named name on the stack, not the storm trigger that copies them. */
    private static long stackCount(MatchView view, String name) {
        return view.stack().stream()
                .filter(item -> "spell".equals(item.kind()) && name.equals(item.name())).count();
    }

    private static OptionView targetPlayer(MatchView view, int seat) {
        String name = view.players().get(seat).name();
        return view.prompt().options().stream().filter(option -> name.equals(option.label())).findFirst()
                .orElseThrow(() -> new AssertionError("No target '" + name + "' in " + labels(view)));
    }

    private static OptionView autoPay(MatchView view) {
        return view.prompt().options().stream()
                .filter(option -> "auto_pay".equals(option.kind()) || "tap_mana".equals(option.kind()))
                .findFirst().orElseThrow(() -> new AssertionError("Nothing to pay with in " + labels(view)));
    }

    private static List<Integer> ids(List<CardView> cards) {
        return cards.stream().map(CardView::id).toList();
    }

    private static boolean resolved(MatchView view, String name) {
        return names(view.players().get(0).graveyard()).contains(name)
                || names(view.players().get(0).battlefield()).contains(name)
                || names(view.players().get(1).graveyard()).contains(name);
    }

    private static boolean upkeepQuestion(MatchView view, String amount) {
        return "confirm".equals(kind(view))
                && view.prompt().title().toLowerCase(java.util.Locale.ROOT).contains("exile")
                && view.prompt().title().contains(amount);
    }

    private static boolean oneInHandTwoInGraveyard(MatchView view, List<Integer> chosen) {
        PlayerView human = view.players().get(0);
        long inHand = human.hand().stream().filter(card -> chosen.contains(card.id())).count();
        long inGraveyard = human.graveyard().stream().filter(card -> chosen.contains(card.id())).count();
        return inHand == 1 && inGraveyard == 2 && names(human.graveyard()).contains("Intuition");
    }

    private static OptionView defaultAnswer(MatchView view) {
        var options = view.prompt().options();
        return switch (kind(view)) {
            case "priority" -> options.stream().filter(option -> "play_land".equals(option.kind())).findFirst()
                    .or(() -> options.stream().filter(option -> "pass".equals(option.kind())).findFirst())
                    .orElse(options.getFirst());
            case "pay_mana" -> options.stream().filter(option -> "auto_pay".equals(option.kind())).findFirst()
                    .or(() -> options.stream().filter(option -> "tap_mana".equals(option.kind())).findFirst())
                    .orElse(options.getFirst());
            default -> options.getFirst();
        };
    }

    /** Answers Forge's own questions, playing a land on an empty priority, until done. */
    private MatchView advance(MatchView view, Predicate<MatchView> done) {
        for (int step = 0; step < 900; step++) {
            if (done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing but the scenario is not ready: " + view.status()
                        + " turn " + view.turn());
            }
            view = submit(view, defaultAnswer(view));
        }
        throw new AssertionError("The scenario never reached its choice: " + labels(view));
    }

    /** Casts the named card once offered, pays for it and lets it resolve. */
    private MatchView castAndResolve(MatchView view, String name) {
        view = advance(view, state -> priority(state) && state.activeSeat() == 0
                && state.phase().startsWith("MAIN") && castable(state, name) != null);
        return castOffered(view, name);
    }

    /** Casts the named card in the current view, pays for it and lets it resolve. */
    private MatchView castOffered(MatchView view, String name) {
        view = submit(view, castable(view, name));
        view = autoPayAll(view);
        return resolveAll(view);
    }

    /** Pays the mana Forge asks for while a spell is being cast. */
    private MatchView autoPayAll(MatchView view) {
        for (int step = 0; step < 10 && view.prompt() != null && "pay_mana".equals(kind(view)); step++) {
            view = submit(view, autoPay(view));
        }
        return view;
    }

    /** Passes priority until the stack is empty again. */
    private MatchView resolveAll(MatchView view) {
        for (int step = 0; step < 60 && view.prompt() != null; step++) {
            if (view.stack().isEmpty() && "priority".equals(kind(view))) {
                return view;
            }
            view = submit(view, defaultAnswer(view));
        }
        return view;
    }
}
