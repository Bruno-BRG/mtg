package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Casting and activating cards from the graveyard: flashback, jump-start, retrace, escape, unearth, disturb, eternalize,
 * scavenge, aftermath, and the permissions that let a card be cast from a graveyard (Snapcaster Mage, Lurrus of the
 * Dream-Den, Gravecrawler). The seat sees the card in its graveyard, the prompt says the play is from the graveyard, an
 * extra cost is asked for, and the card ends in the zone the rules name (exiled after flashback, back in the graveyard
 * after retrace, and so on).
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class GraveyardCastTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    /**
     * Flashback: Think Twice is cast from the hand, goes to the graveyard, and is then cast again from there for its
     * flashback cost. The flashback cast exiles it instead of putting it back in the graveyard.
     */
    @Test
    void flashbackIsCastFromTheGraveyardAndExiledAfterwards() {
        DeckSpec deck = new DeckSpec("Think Twice", List.of(card("Island", 24), card("Think Twice", 16)), List.of());
        MatchView view = start("flashback", 11, deck);

        // Cast one copy from the hand. It resolves into the graveyard.
        view = advance(view,
                state -> graveyard(state, 0).contains("Think Twice"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Think Twice")
                        && !option.label().contains("from your graveyard"));

        // Wait for the flashback cost to be payable; casting nothing else from the hand meanwhile.
        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Think Twice").isPresent(),
                (state, option) -> false);

        OptionView fromGrave = graveyardCast(view, "Think Twice");
        assertThat(fromGrave.label()).as("the label names the zone and the flashback cost")
                .isEqualTo("Cast Think Twice from your graveyard · {2}{U}");
        assertThat(fromGrave.cardId()).as("the graveyard card travels with its option").isEqualTo(graveyardId(view, "Think Twice"));
        assertThat(fromGrave.card()).as("the graveyard card travels with its option").isNotNull();
        int cast = fromGrave.cardId();

        view = advance(submit(view, fromGrave),
                state -> exiled(state, cast),
                (state, option) -> false);

        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
        assertThat(exileIds(view, 0)).contains(cast);
    }

    /**
     * Flashback with a discard in the effect: Faithless Looting draws two and discards two, and the flashback cast does
     * the same and then exiles the card.
     */
    @Test
    void aFlashbackCardWithAnEffectThatDiscardsIsCastFromTheGraveyard() {
        DeckSpec deck = new DeckSpec("Looting", List.of(card("Mountain", 24), card("Faithless Looting", 16)), List.of());
        MatchView view = start("looting", 7, deck);

        view = advance(view,
                state -> graveyard(state, 0).contains("Faithless Looting"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Faithless Looting")
                        && !option.label().contains("from your graveyard"));

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Faithless Looting").isPresent(),
                (state, option) -> false);

        OptionView fromGrave = graveyardCast(view, "Faithless Looting");
        assertThat(fromGrave.cardId()).isEqualTo(graveyardId(view, "Faithless Looting"));
        int cast = fromGrave.cardId();
        view = advance(submit(view, fromGrave),
                state -> exiled(state, cast),
                (state, option) -> false);

        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
        assertThat(exileIds(view, 0)).contains(cast);
    }

    /**
     * Jump-start: Radical Idea is cast from the graveyard, the discarding of a card is asked for as part of the cost (in
     * addition to the mana), and the spell is exiled after it resolves.
     */
    @Test
    void jumpStartAsksForTheDiscardAndExilesTheCard() {
        DeckSpec deck = new DeckSpec("Radical Idea", List.of(card("Island", 24), card("Radical Idea", 16)), List.of());
        MatchView view = start("jumpstart", 5, deck);

        view = advance(view,
                state -> graveyard(state, 0).contains("Radical Idea"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Radical Idea")
                        && !option.label().contains("from your graveyard"));

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Radical Idea").isPresent(),
                (state, option) -> false);

        OptionView fromGrave = graveyardCast(view, "Radical Idea");
        assertThat(fromGrave.cardId()).isEqualTo(graveyardId(view, "Radical Idea"));
        int cast = fromGrave.cardId();
        view = submit(view, fromGrave);

        // The extra cost: first the optional jump-start cost is chosen, then a card is discarded.
        boolean askedForExtraCost = false;
        for (int i = 0; i < 40 && !exiled(view, cast); i++) {
            if (view.prompt() == null) {
                break;
            }
            if (isDiscardPrompt(view)) {
                askedForExtraCost = true;
            }
            view = submit(view, extraCostOrFreeAnswer(view));
        }

        assertThat(askedForExtraCost).as("the jump-start discard was asked for").isTrue();
        assertThat(exiled(view, cast)).as(details(view)).isTrue();
        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
    }

    /**
     * Retrace: Raven's Crime is cast from the hand, resolves into the graveyard, and is then cast again from the
     * graveyard by discarding a land. Retrace does not exile the card: it goes back to the graveyard and may be cast
     * again.
     */
    @Test
    void retraceAsksForALandAndReturnsTheCardToTheGraveyard() {
        DeckSpec deck = new DeckSpec("Raven's Crime", List.of(card("Swamp", 24), card("Raven's Crime", 16)), List.of());
        MatchView view = start("retrace", 13, deck);

        view = advance(view,
                state -> graveyard(state, 0).contains("Raven's Crime"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Raven's Crime")
                        && !option.label().contains("from your graveyard"));

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Raven's Crime").isPresent(),
                (state, option) -> false);

        OptionView fromGrave = graveyardCast(view, "Raven's Crime");
        assertThat(fromGrave.cardId()).isEqualTo(graveyardId(view, "Raven's Crime"));
        int cast = fromGrave.cardId();
        view = submit(view, fromGrave);

        boolean askedForLand = false;
        for (int i = 0; i < 40; i++) {
            if (view.prompt() == null) {
                break;
            }
            if (isDiscardPrompt(view)) {
                askedForLand = true;
            }
            if (priority(view) && view.stack().isEmpty() && graveyard(view, 0).contains("Raven's Crime")) {
                break;
            }
            view = submit(view, extraCostOrFreeAnswer(view));
        }

        assertThat(askedForLand).as("the retrace discard was asked for").isTrue();
        assertThat(graveyardIds(view, 0)).as("retrace leaves the card in the graveyard").contains(cast);
        assertThat(exileIds(view, 0)).doesNotContain(cast);
    }

    /**
     * Escape: Uro, Titan of Nature's Wrath. Entomb fills the graveyard, the escape cost asks which cards to exile,
     * and the escaped creature stays (it is not sacrificed by its own enters trigger).
     */
    @Test
    void escapeAsksToExileCardsAndTheEscapedCreatureStays() {
        DeckSpec deck = new DeckSpec("Uro", List.of(card("Underground Sea", 10), card("Tropical Island", 10),
                card("Bayou", 8), card("Entomb", 8), card("Uro, Titan of Nature's Wrath", 4)), List.of());
        MatchView view = start("escape", 17, deck);

        view = castEntomb(view, "Uro, Titan of Nature's Wrath",
                state -> graveyard(state, 0).contains("Uro, Titan of Nature's Wrath"));
        view = castEntomb(view, null, state -> graveyardIds(state, 0).size() >= 4);
        view = castEntomb(view, null, state -> graveyardIds(state, 0).size() >= 6);
        view = castEntomb(view, null, state -> graveyardIds(state, 0).size() >= 8);

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Uro, Titan of Nature's Wrath").isPresent(),
                (state, option) -> false);
        OptionView escaped = graveyardCast(view, "Uro, Titan of Nature's Wrath");
        int cast = escaped.cardId();
        assertThat(escaped.cardId()).isEqualTo(graveyardId(view, "Uro, Titan of Nature's Wrath"));
        assertThat(escaped.label()).startsWith("Cast Uro, Titan of Nature's Wrath from your graveyard")
                .contains("Exile");
        int exileBefore = exileIds(view, 0).size();

        view = submit(view, escaped);
        boolean askedForExile = false;
        for (int i = 0; i < 200 && !battlefield(view, 0).contains("Uro, Titan of Nature's Wrath"); i++) {
            if (view.prompt() == null) {
                break;
            }
            if (isExilePrompt(view)) {
                askedForExile = true;
            }
            view = submit(view, answerPreferring(view, null));
        }

        assertThat(askedForExile).as("the escape cost asked which cards to exile").isTrue();
        assertThat(battlefield(view, 0)).as(details(view)).contains("Uro, Titan of Nature's Wrath");
        assertThat(exileIds(view, 0)).hasSize(exileBefore + 5);
        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
    }

    /**
     * Unearth: Hellspark Elemental is put into the graveyard, activated from there for its unearth cost, comes back with
     * haste, and is exiled at the beginning of the end step.
     */
    @Test
    void unearthActivatesFromTheGraveyardAndExilesAtTheEndStep() {
        DeckSpec deck = new DeckSpec("Unearth", List.of(card("Mountain", 14), card("Swamp", 14),
                card("Entomb", 8), card("Hellspark Elemental", 4)), List.of());
        MatchView view = start("unearth", 21, deck);

        view = castEntomb(view, "Hellspark Elemental",
                state -> graveyard(state, 0).contains("Hellspark Elemental"));

        view = advance(view,
                state -> priority(state) && unearthOption(state).isPresent(),
                (state, option) -> false);
        MatchView unearthView = view;
        OptionView unearth = unearthOption(unearthView)
                .orElseThrow(() -> new AssertionError("no unearth in " + labels(unearthView)));
        int cast = unearth.cardId();
        assertThat(unearth.cardId()).isEqualTo(graveyardId(view, "Hellspark Elemental"));
        assertThat(unearth.kind()).isEqualTo("activate");
        assertThat(unearth.label()).startsWith("Activate Hellspark Elemental from your graveyard");

        view = advance(submit(view, unearth),
                state -> exiled(state, cast),
                (state, option) -> false);

        assertThat(exiled(view, cast)).as(details(view)).isTrue();
        assertThat(battlefieldIds(view, 0)).doesNotContain(cast);
        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
    }

    /**
     * Eternalize: Adorned Pouncer is activated from the graveyard, which exiles it and creates a 4/4 Zombie Cat token
     * that copies it.
     */
    @Test
    void eternalizeCreatesATokenAndExilesTheCard() {
        DeckSpec deck = new DeckSpec("Eternalize", List.of(card("Swamp", 12), card("Plains", 16),
                card("Entomb", 8), card("Adorned Pouncer", 4)), List.of());
        MatchView view = start("eternalize", 29, deck);

        view = castEntomb(view, "Adorned Pouncer",
                state -> graveyard(state, 0).contains("Adorned Pouncer"));

        view = advance(view,
                state -> priority(state) && eternalizeOption(state).isPresent(),
                (state, option) -> false);
        MatchView eternalizeView = view;
        OptionView eternalize = eternalizeOption(eternalizeView)
                .orElseThrow(() -> new AssertionError("no eternalize in " + labels(eternalizeView)));
        int cast = eternalize.cardId();
        assertThat(eternalize.cardId()).isEqualTo(graveyardId(view, "Adorned Pouncer"));
        assertThat(eternalize.kind()).isEqualTo("activate");
        assertThat(eternalize.label()).startsWith("Activate Adorned Pouncer from your graveyard");

        view = advance(submit(view, eternalize),
                state -> exileIds(state, 0).contains(cast) && tokenView(state) != null,
                (state, option) -> false);

        CardView token = tokenView(view);
        assertThat(token).as(details(view)).isNotNull();
        assertThat(token.stats()).isEqualTo("4/4");
        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
    }

    /**
     * Scavenge: Deadbridge Goliath is activated from the graveyard, exiling itself to put +1/+1 counters equal to its
     * power on a creature the person picks.
     */
    @Test
    void scavengePutsCountersOnTheChosenCreatureAndExilesTheCard() {
        DeckSpec deck = new DeckSpec("Scavenge", List.of(card("Swamp", 11), card("Forest", 13),
                card("Entomb", 8), card("Deadbridge Goliath", 4), card("Grizzly Bears", 4)), List.of());
        MatchView view = start("scavenge", 31, deck);

        // A creature of our own for the counters.
        view = advance(view,
                state -> battlefield(state, 0).contains("Grizzly Bears"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Grizzly Bears"));
        int bear = view.players().get(0).battlefield().stream()
                .filter(card -> card.name().equals("Grizzly Bears")).map(CardView::id).findFirst().orElseThrow();

        view = castEntomb(view, "Deadbridge Goliath",
                state -> graveyard(state, 0).contains("Deadbridge Goliath"));

        view = advance(view,
                state -> priority(state) && scavengeOption(state).isPresent(),
                (state, option) -> false);
        MatchView scavengeView = view;
        OptionView scavenge = scavengeOption(scavengeView)
                .orElseThrow(() -> new AssertionError("no scavenge in " + labels(scavengeView)));
        int cast = scavenge.cardId();
        assertThat(scavenge.cardId()).isEqualTo(graveyardId(view, "Deadbridge Goliath"));
        assertThat(scavenge.kind()).isEqualTo("activate");
        assertThat(scavenge.label()).startsWith("Activate Deadbridge Goliath from your graveyard");

        view = submit(view, scavenge);
        // The target is our own Grizzly Bears, not the bot's creatures.
        for (int i = 0; i < 10 && !countersOn(view, bear).stream().anyMatch(counter -> counter.startsWith("+1/+1")); i++) {
            if (view.prompt() == null) {
                break;
            }
            if ("target".equals(view.prompt().kind())) {
                MatchView targetView = view;
                view = submit(view, targetView.prompt().options().stream()
                        .filter(option -> Integer.valueOf(bear).equals(option.cardId())).findFirst()
                        .orElseThrow(() -> new AssertionError("no target for our Grizzly Bears in " + labels(targetView))));
            } else {
                view = submit(view, answerPreferring(view, null));
            }
        }

        assertThat(countersOn(view, bear)).as(details(view)).contains("+1/+1 x5");
        assertThat(view.players().get(0).battlefield().stream().filter(card -> card.id() == bear)
                .findFirst().orElseThrow().stats()).isEqualTo("7/7");
        assertThat(exileIds(view, 0)).contains(cast);
    }

    /**
     * Disturb: Beloved Beggar is cast from the graveyard transformed, and enters as its back face, Generous Soul.
     */
    @Test
    void disturbCastsTheCardFromTheGraveyardTransformed() {
        DeckSpec deck = new DeckSpec("Disturb", List.of(card("Swamp", 12), card("Plains", 16),
                card("Entomb", 8), card("Beloved Beggar", 4)), List.of());
        MatchView view = start("disturb", 37, deck);

        view = castEntomb(view, "Beloved Beggar",
                state -> graveyard(state, 0).contains("Beloved Beggar"));

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Generous Soul").isPresent(),
                (state, option) -> false);
        // The cast is transformed, so the option names the back face it becomes, not the front face in the graveyard.
        OptionView disturb = graveyardCast(view, "Generous Soul");
        int cast = disturb.cardId();
        assertThat(disturb.cardId()).isEqualTo(graveyardId(view, "Beloved Beggar"));
        assertThat(disturb.label()).as("the transformed face and its disturb cost are named")
                .startsWith("Cast Generous Soul from your graveyard").contains("{4}{W}{W}");

        view = advance(submit(view, disturb),
                state -> battlefieldIds(state, 0).contains(cast),
                (state, option) -> false);

        CardView back = view.players().get(0).battlefield().stream()
                .filter(card -> card.id() == cast).findFirst().orElseThrow();
        assertThat(back.name()).as(details(view)).isEqualTo("Generous Soul");
        assertThat(back.stats()).isEqualTo("4/4");
        assertThat(back.faceDown()).isFalse();
    }

    /**
     * Aftermath: Cut is cast from the hand and resolves into the graveyard; Ribbons is then cast from the graveyard and
     * the card is exiled.
     */
    @Test
    void aftermathCastsTheRightHalfFromTheGraveyardAndExilesIt() {
        DeckSpec deck = new DeckSpec("Aftermath", List.of(card("Mountain", 14), card("Swamp", 12),
                card("Goblin Arsonist", 6), card("Cut // Ribbons", 8)), List.of());
        MatchView view = start("aftermath", 41, deck);

        // A creature of our own for Cut to damage, and the id of the split card in hand.
        view = advance(view,
                state -> battlefield(state, 0).contains("Goblin Arsonist"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Goblin Arsonist"));
        int cut = view.players().get(0).hand().stream()
                .filter(card -> card.name().contains("Cut") || card.name().contains("Ribbons"))
                .map(CardView::id).findFirst().orElseThrow();

        // Cast the front half at our own Goblin, so the split card lands in the graveyard.
        view = advance(view,
                state -> graveyardIds(state, 0).contains(cut),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && Integer.valueOf(cut).equals(option.cardId()));
        assertThat(view.prompt()).isNotNull();

        view = advance(view,
                state -> priority(state) && graveyardCastOptionById(state, cut).isPresent(),
                (state, option) -> false);
        MatchView aftermathView = view;
        OptionView aftermath = graveyardCastOptionById(aftermathView, cut)
                .orElseThrow(() -> new AssertionError("no aftermath cast in " + labels(aftermathView)));
        assertThat(aftermath.label()).contains("from your graveyard").contains("{X}{B}{B}");
        assertThat(aftermath.cardId()).isEqualTo(cut);

        view = advance(submit(view, aftermath),
                state -> exiled(state, cut),
                (state, option) -> false);

        assertThat(exiled(view, cut)).as(details(view)).isTrue();
        assertThat(graveyardIds(view, 0)).doesNotContain(cut);
    }

    /**
     * Snapcaster Mage: the enters trigger gives an instant in the graveyard flashback until end of turn, and the person
     * can then cast it from the graveyard.
     */
    @Test
    void snapcasterGrantsFlashbackAndTheCardIsCastFromTheGraveyard() {
        DeckSpec deck = new DeckSpec("Snapcaster", List.of(card("Island", 18),
                card("Snapcaster Mage", 4), card("Think Twice", 14), card("Grizzly Bears", 4)), List.of());
        MatchView view = start("snapcaster", 43, deck);

        view = advance(view,
                state -> graveyard(state, 0).contains("Think Twice"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Think Twice")
                        && !option.label().contains("from your graveyard"));

        view = advance(view,
                state -> state.prompt() != null && "target".equals(state.prompt().kind())
                        && state.prompt().title().contains("Snapcaster"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Snapcaster Mage")
                        && untappedLands(state, "Island") >= 4);

        // The trigger targets the instant in our graveyard.
        MatchView targetPrompt = view;
        view = submit(view, targetPrompt.prompt().options().stream()
                .filter(option -> option.label().contains("Think Twice")).findFirst()
                .orElseThrow(() -> new AssertionError("no Think Twice target in " + labels(targetPrompt))));

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Think Twice").isPresent(),
                (state, option) -> false);
        OptionView flashback = graveyardCast(view, "Think Twice");
        int cast = flashback.cardId();
        assertThat(flashback.cardId()).isEqualTo(graveyardId(view, "Think Twice"));
        assertThat(flashback.label()).startsWith("Cast Think Twice from your graveyard");

        view = advance(submit(view, flashback),
                state -> exiled(state, cast),
                (state, option) -> false);

        assertThat(exiled(view, cast)).as(details(view)).isTrue();
        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
    }

    /**
     * Lurrus of the Dream-Den: while it is on the battlefield, its controller may cast a cheap permanent spell from the
     * graveyard on each of their turns.
     */
    @Test
    void lurrusLetsThePersonCastAPermanentFromTheGraveyard() {
        DeckSpec deck = new DeckSpec("Lurrus", List.of(card("Swamp", 12), card("Plains", 12),
                card("Entomb", 8), card("Lurrus of the Dream-Den", 4), card("Savannah Lions", 4)), List.of());
        MatchView view = start("lurrus", 47, deck);

        view = castEntomb(view, "Savannah Lions",
                state -> graveyard(state, 0).contains("Savannah Lions"));

        view = advance(view,
                state -> battlefield(state, 0).contains("Lurrus of the Dream-Den"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Lurrus of the Dream-Den"));

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Savannah Lions").isPresent(),
                (state, option) -> false);
        OptionView free = graveyardCast(view, "Savannah Lions");
        int cast = free.cardId();
        assertThat(free.cardId()).isEqualTo(graveyardId(view, "Savannah Lions"));
        assertThat(free.label()).startsWith("Cast Savannah Lions from your graveyard");

        view = advance(submit(view, free),
                state -> battlefieldIds(state, 0).contains(cast),
                (state, option) -> false);

        assertThat(battlefieldIds(view, 0)).as(details(view)).contains(cast);
        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
    }

    /**
     * Gravecrawler: its own static ability lets it be cast from the graveyard while its controller controls a Zombie.
     */
    @Test
    void gravecrawlerIsCastFromTheGraveyardWhileAZombieIsControlled() {
        DeckSpec deck = new DeckSpec("Gravecrawler", List.of(card("Swamp", 20),
                card("Entomb", 8), card("Gravecrawler", 4), card("Walking Corpse", 4)), List.of());
        MatchView view = start("gravecrawler", 53, deck);

        view = castEntomb(view, "Gravecrawler",
                state -> graveyard(state, 0).contains("Gravecrawler"));

        view = advance(view,
                state -> battlefield(state, 0).contains("Walking Corpse"),
                (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                        && option.label().startsWith("Cast Walking Corpse"));

        view = advance(view,
                state -> priority(state) && graveyardCastOption(state, "Gravecrawler").isPresent(),
                (state, option) -> false);
        OptionView crawler = graveyardCast(view, "Gravecrawler");
        int cast = crawler.cardId();
        assertThat(crawler.cardId()).isEqualTo(graveyardId(view, "Gravecrawler"));
        assertThat(crawler.label()).startsWith("Cast Gravecrawler from your graveyard");

        view = advance(submit(view, crawler),
                state -> battlefieldIds(state, 0).contains(cast),
                (state, option) -> false);

        assertThat(battlefieldIds(view, 0)).as(details(view)).contains(cast);
        assertThat(graveyardIds(view, 0)).doesNotContain(cast);
    }

    // ---- Helpers ----

    /** The bot plays no spells, so a slow setup is not cut short by combat damage while the person sets up. */
    private static DeckSpec quietBot() {
        return new DeckSpec("Bot", List.of(card("Forest", 40)), List.of());
    }

    private MatchView start(String id, long seed, DeckSpec deck) {
        return toPriority(engine, engine.start(match(id, seed, deck, quietBot())));
    }

    /**
     * Answers prompts until the view satisfies done. Each answer is the first option that matches take, or a sensible
     * default: play a land, auto-pay mana, otherwise the first option.
     */
    private MatchView advance(MatchView start, Predicate<MatchView> done, java.util.function.BiPredicate<MatchView, OptionView> take) {
        return advance(start, done, take, null);
    }

    /** As advance, but a search or choice that names cards takes the preferred card when it is offered. */
    private MatchView advance(MatchView start, Predicate<MatchView> done, java.util.function.BiPredicate<MatchView, OptionView> take,
            String preferredCard) {
        MatchView view = start;
        for (int step = 0; step < 1200; step++) {
            if (done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing before the scenario is reached: " + details(view));
            }
            MatchView current = view;
            OptionView answer = current.prompt().options().stream()
                    .filter(option -> take.test(current, option)).findFirst()
                    .orElseGet(() -> answerPreferring(current, preferredCard));
            view = submit(view, answer);
        }
        throw new AssertionError("The scenario was not reached; last prompt " + view.prompt().kind() + " " + labels(view));
    }

    /** Chooses a named card when the prompt offers it, and otherwise never walks away from a choice that names cards. */
    private static OptionView answerPreferring(MatchView view, String preferredCard) {
        var options = view.prompt().options();
        if ("choose_card".equals(view.prompt().kind())) {
            if (preferredCard != null) {
                var preferred = options.stream().filter(option -> preferredCard.equals(option.label())).findFirst();
                if (preferred.isPresent()) {
                    return preferred.get();
                }
            }
            var named = options.stream().filter(option -> option.cardId() != null).findFirst();
            if (named.isPresent()) {
                return named.get();
            }
        }
        return freeAnswer(view);
    }

    private static OptionView freeAnswer(MatchView view) {
        var options = view.prompt().options();
        if ("priority".equals(view.prompt().kind())) {
            return options.stream().filter(option -> "play_land".equals(option.kind())).findFirst()
                    .orElse(options.get(0));
        }
        if ("pay_mana".equals(view.prompt().kind())) {
            return options.stream().filter(option -> "auto_pay".equals(option.kind())).findFirst()
                    .orElse(options.get(0));
        }
        // A prompt that opens with "Cancel" or "Choose none" is a cost or an optional effect: this scenario wants the
        // card or ability, not the way out.
        return "decline".equals(options.get(0).kind()) && options.size() > 1 ? options.get(1) : options.get(0);
    }

    /** An optional cost that a graveyard keyword adds (jump-start, retrace) is paid, not declined. */
    private static OptionView extraCostOrFreeAnswer(MatchView view) {
        if (view.prompt() != null && "choose_card".equals(view.prompt().kind())
                && view.prompt().title().startsWith("Pay an additional cost")) {
            return view.prompt().options().stream()
                    .filter(option -> option.label().contains("Jump-start") || option.label().contains("Retrace"))
                    .findFirst()
                    .orElse(view.prompt().options().get(view.prompt().options().size() - 1));
        }
        return freeAnswer(view);
    }

    private static boolean isDiscardPrompt(MatchView view) {
        return view.prompt() != null && "choose_card".equals(view.prompt().kind())
                && view.prompt().title().toLowerCase(java.util.Locale.ROOT).contains("discard");
    }

    private static boolean priority(MatchView view) {
        return view.prompt() != null && "priority".equals(view.prompt().kind());
    }

    /** Entomb fills the graveyard at instant speed: the person searches the library and the named card goes there. */
    private MatchView castEntomb(MatchView start, String preferred, Predicate<MatchView> done) {
        return advance(start, done, (state, option) -> state.stack().isEmpty() && "cast".equals(option.kind())
                && option.label().startsWith("Cast Entomb"), preferred);
    }

    private static java.util.Optional<OptionView> unearthOption(MatchView view) {
        return abilityOption(view, "Hellspark Elemental");
    }

    private static java.util.Optional<OptionView> eternalizeOption(MatchView view) {
        return abilityOption(view, "Adorned Pouncer");
    }

    private static java.util.Optional<OptionView> scavengeOption(MatchView view) {
        return abilityOption(view, "Deadbridge Goliath");
    }

    private static java.util.Optional<OptionView> abilityOption(MatchView view, String name) {
        if (view.prompt() == null) {
            return java.util.Optional.empty();
        }
        return view.prompt().options().stream()
                .filter(option -> "activate".equals(option.kind()))
                .filter(option -> option.label().startsWith("Activate " + name))
                .filter(option -> option.label().contains("from your graveyard"))
                .findFirst();
    }

    private static boolean isExilePrompt(MatchView view) {
        return view.prompt() != null && "choose_card".equals(view.prompt().kind())
                && view.prompt().options().stream().anyMatch(option -> option.label().startsWith("Exile "));
    }

    private static List<String> battlefield(MatchView view, int seat) {
        return names(view.players().get(seat).battlefield());
    }

    private static List<Integer> battlefieldIds(MatchView view, int seat) {
        return view.players().get(seat).battlefield().stream().map(CardView::id).toList();
    }

    private static List<String> countersOn(MatchView view, int cardId) {
        return view.players().get(0).battlefield().stream()
                .filter(card -> card.id() == cardId).findFirst().map(CardView::counters).orElse(List.of());
    }

    private static CardView tokenView(MatchView view) {
        return view.players().get(0).battlefield().stream()
                .filter(card -> card.name().equals("Adorned Pouncer") && "4/4".equals(card.stats()))
                .findFirst().orElse(null);
    }

    private static long untappedLands(MatchView view, String name) {
        return view.players().get(0).battlefield().stream()
                .filter(card -> card.name().equals(name) && !card.tapped()).count();
    }

    private static java.util.Optional<OptionView> graveyardCastOptionById(MatchView view, int cardId) {
        if (view.prompt() == null) {
            return java.util.Optional.empty();
        }
        return view.prompt().options().stream()
                .filter(option -> "cast".equals(option.kind()))
                .filter(option -> Integer.valueOf(cardId).equals(option.cardId()))
                .filter(option -> option.label().contains("from your graveyard"))
                .findFirst();
    }

    private static List<String> graveyard(MatchView view, int seat) {
        return names(view.players().get(seat).graveyard());
    }

    private static List<String> names(List<CardView> cards) {
        return EngineTestKit.names(cards);
    }

    private static List<Integer> graveyardIds(MatchView view, int seat) {
        return view.players().get(seat).graveyard().stream().map(CardView::id).toList();
    }

    private static List<Integer> exileIds(MatchView view, int seat) {
        return view.players().get(seat).exile().stream().map(CardView::id).toList();
    }

    private static boolean exiled(MatchView view, int cardId) {
        return exileIds(view, 0).contains(cardId);
    }

    private static String details(MatchView view) {
        var log = view.log();
        var tail = log.subList(Math.max(0, log.size() - 8), log.size());
        return "status " + view.status() + ", turn " + view.turn() + ", phase " + view.phase()
                + ", prompt " + (view.prompt() == null ? "none"
                : view.prompt().kind() + " " + view.prompt().title() + " " + view.prompt().options())
                + ", hand " + view.players().get(0).hand()
                + ", battlefield " + view.players().get(0).battlefield()
                + ", graveyard " + view.players().get(0).graveyard()
                + ", exile " + view.players().get(0).exile()
                + ", log " + tail;
    }

    private static Integer graveyardId(MatchView view, String name) {
        return view.players().get(0).graveyard().stream()
                .filter(card -> card.name().equals(name)).map(CardView::id).findFirst()
                .orElseThrow(() -> new AssertionError("no " + name + " in the graveyard"));
    }

    private static java.util.Optional<OptionView> graveyardCastOption(MatchView view, String name) {
        return view.prompt().options().stream()
                .filter(option -> "cast".equals(option.kind()))
                .filter(option -> option.label().startsWith("Cast " + name))
                .filter(option -> option.label().contains("from your graveyard"))
                .findFirst();
    }

    private static OptionView graveyardCast(MatchView view, String name) {
        return graveyardCastOption(view, name)
                .orElseThrow(() -> new AssertionError("no graveyard cast of " + name + " in " + labels(view)));
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }
}
