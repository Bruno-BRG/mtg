package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Effects that play with the top card of the library: the person must see the card when the rules let them (and the
 * opponent only when the effect reveals it), and the card must be offered as a play from the library.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class TopOfLibraryTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void courserOfKruphixRevealsTheTopCardToEveryPlayer() {
        // Courser of Kruphix: play with the top card of your library revealed, and play lands from the top.
        DeckSpec deck = new DeckSpec("Coursers",
                List.of(card("Forest", 20), card("Courser of Kruphix", 12), card("Grizzly Bears", 8)), List.of());
        MatchView view = castThenAnswer(engine.start(match("courser", 11, deck, passiveBot())),
                "Courser of Kruphix", state -> names(state.players().get(0).battlefield()).contains("Courser of Kruphix"));

        MatchView mine = engine.view("courser", 0);
        MatchView theirs = engine.view("courser", 1);
        assertThat(mine.players().get(0).libraryTop()).as("the owner sees the revealed top card").isNotNull();
        assertThat(theirs.players().get(0).libraryTop())
                .as("the reveal is public: the opponent sees it too").isNotNull();
        assertThat(mine.players().get(1).libraryTop()).as("the bot's own top stays hidden from the owner").isNull();
        assertThat(theirs.players().get(1).libraryTop()).as("and from the bot").isNull();
        MatchView watched = engine.view("courser", MatchEngine.SPECTATOR);
        assertThat(watched.players().get(0).libraryTop()).as("a public reveal reaches a spectator").isNotNull();
        assertThat(watched.players().get(1).libraryTop()).isNull();

        view = advanceUntil(view, state -> {
            CardView top = state.players().get(0).libraryTop();
            return top != null && "Forest".equals(top.name()) && topCardOption(state) != null;
        }, 120);
        OptionView play = topCardOption(view);
        assertThat(play.kind()).isEqualTo("play_land");
        assertThat(play.cardId()).isEqualTo(view.players().get(0).libraryTop().id());

        int library = view.players().get(0).librarySize();
        view = submit(view, play);
        assertThat(view.players().get(0).librarySize()).as("the land left the top of the library")
                .isEqualTo(library - 1);
    }

    @Test
    void futureSightLetsThePersonPlayTheTopCardAndRevealsItToAll() {
        // Future Sight: play with the top card of your library revealed. You may play lands and cast spells from it.
        DeckSpec deck = new DeckSpec("Futures",
                List.of(card("Island", 20), card("Future Sight", 12), card("Ornithopter", 8)), List.of());
        MatchView view = castThenAnswer(engine.start(match("future", 13, deck, passiveBot())),
                "Future Sight", state -> names(state.players().get(0).battlefield()).contains("Future Sight"));

        MatchView mine = engine.view("future", 0);
        MatchView theirs = engine.view("future", 1);
        assertThat(mine.players().get(0).libraryTop()).as("the owner sees the revealed top card").isNotNull();
        assertThat(theirs.players().get(0).libraryTop()).as("the reveal is public").isNotNull();
        assertThat(mine.players().get(1).libraryTop()).as("the bot's own top stays hidden").isNull();

        view = advanceUntil(view, state -> topCardOption(state) != null, 80);
        CardView top = view.players().get(0).libraryTop();
        OptionView play = topCardOption(view);
        assertThat(play.kind()).as("the top card is played or cast from the library").isIn("cast", "play_land");
        assertThat(play.cardId()).as("the option carries the card").isEqualTo(top.id());
        assertThat(play.label()).as("the option names the card").contains(top.name());

        int library = view.players().get(0).librarySize();
        view = submit(view, play);
        assertThat(view.players().get(0).librarySize()).as("playing the top card takes it from the library")
                .isEqualTo(library - 1);
    }

    @Test
    void muaddibLooksAtTheTopCardPrivatelyAndDeliriumAloneCouldPlayIt() {
        // Muad'Dib: look at the top card any time. Delirium (four card types in the graveyard) would let you play it.
        DeckSpec deck = new DeckSpec("Muaddibs",
                List.of(card("Island", 10), card("Forest", 10), card("Mountain", 10),
                        card("Muad'Dib, Prophet Foretold", 10)), List.of());
        MatchView view = castThenAnswer(engine.start(match("muaddib", 41, deck, passiveBot())),
                "Muad'Dib, Prophet Foretold",
                state -> names(state.players().get(0).battlefield()).contains("Muad'Dib, Prophet Foretold"));
        assertTopIsPrivate("muaddib");

        assertThat(topCardOption(view))
                .as("without delirium the top card is not playable, even though it can be seen").isNull();
    }

    /** A bot that can only play lands: it never attacks, so the scenario has all the turns it needs. */
    private static DeckSpec passiveBot() {
        return new DeckSpec("Bot", List.of(card("Forest", 60)), List.of());
    }

    /** The option that plays the current top card of seat 0's library, if one is offered. */
    private static OptionView topCardOption(MatchView view) {
        CardView top = view.players().get(0).libraryTop();
        if (view.prompt() == null || top == null) {
            return null;
        }
        return view.prompt().options().stream()
                .filter(option -> Integer.valueOf(top.id()).equals(option.cardId()))
                .findFirst().orElse(null);
    }

    /** Asserts seat 0 may look at its top card and seat 1 may not, then that the bot's own top stays hidden. */
    private void assertTopIsPrivate(String matchId) {
        MatchView mine = engine.view(matchId, 0);
        MatchView theirs = engine.view(matchId, 1);
        assertThat(mine.players().get(0).libraryTop()).as("the owner looks at the top card").isNotNull();
        assertThat(theirs.players().get(0).libraryTop()).as("the opponent does not see it").isNull();
        assertThat(mine.players().get(1).libraryTop()).as("nor the owner the bot's").isNull();
    }

    /** Asserts both seats see seat 0's top card, while the bot's own top stays hidden. */
    private void assertTopIsRevealed(String matchId) {
        MatchView mine = engine.view(matchId, 0);
        MatchView theirs = engine.view(matchId, 1);
        assertThat(mine.players().get(0).libraryTop()).as("the owner sees the revealed top card").isNotNull();
        assertThat(theirs.players().get(0).libraryTop()).as("the reveal is public").isNotNull();
        assertThat(mine.players().get(1).libraryTop()).as("the bot's own top stays hidden").isNull();
    }

    @Test
    void vizierOfTheMenagerieHidesTheTopCardButLetsThePersonCastCreaturesFromIt() {
        // Vizier: you may look at the top card any time, and cast creature spells from the top of your library.
        DeckSpec deck = new DeckSpec("Viziers",
                List.of(card("Forest", 20), card("Vizier of the Menagerie", 12), card("Grizzly Bears", 8)), List.of());
        MatchView view = castThenAnswer(engine.start(match("vizier", 17, deck, passiveBot())),
                "Vizier of the Menagerie",
                state -> names(state.players().get(0).battlefield()).contains("Vizier of the Menagerie"));
        assertTopIsPrivate("vizier");

        view = advanceUntil(view, state -> topCardOption(state) != null, 200);
        CardView top = view.players().get(0).libraryTop();
        OptionView cast = topCardOption(view);
        assertThat(cast.kind()).as("only creature spells come from the top").isEqualTo("cast");
        assertThat(cast.cardId()).isEqualTo(top.id());
        assertThat(cast.label()).contains(top.name());

        int library = view.players().get(0).librarySize();
        view = submit(view, cast);
        assertThat(view.players().get(0).librarySize()).isEqualTo(library - 1);
    }

    @Test
    void experimentalFrenzyPlaysTheTopCardAndBlocksTheHand() {
        // Experimental Frenzy: play lands and cast spells from the top; neither is possible from the hand.
        DeckSpec deck = new DeckSpec("Frenzies",
                List.of(card("Mountain", 20), card("Experimental Frenzy", 12), card("Ornithopter", 8)), List.of());
        MatchView view = castThenAnswer(engine.start(match("frenzy", 19, deck, passiveBot())),
                "Experimental Frenzy",
                state -> names(state.players().get(0).battlefield()).contains("Experimental Frenzy"));
        assertTopIsPrivate("frenzy");

        view = advanceUntil(view, state -> topCardOption(state) != null, 80);
        OptionView play = topCardOption(view);
        assertThat(play.kind()).isIn("cast", "play_land");
        assertThat(play.label()).contains(view.players().get(0).libraryTop().name());

        List<Integer> hand = view.players().get(0).hand().stream().map(CardView::id).toList();
        List<OptionView> fromHand = view.prompt().options().stream()
                .filter(option -> option.cardId() != null && hand.contains(option.cardId())).toList();
        assertThat(fromHand).as("nothing in the hand is playable while the Frenzy is out").isEmpty();
    }

    @Test
    void bolassCitadelPaysLifeForTheTopCard() {
        // Bolas's Citadel: look at the top card, play it from there; a spell cast that way costs life, not mana.
        DeckSpec deck = new DeckSpec("Citadels",
                List.of(card("Swamp", 30), card("Bolas's Citadel", 8), card("Grizzly Bears", 2)), List.of());
        MatchView view = castThenAnswer(engine.start(match("citadel", 23, deck, passiveBot())),
                "Bolas's Citadel", state -> names(state.players().get(0).battlefield()).contains("Bolas's Citadel"));
        assertTopIsPrivate("citadel");

        view = advanceUntil(view, state -> {
            CardView top = state.players().get(0).libraryTop();
            return top != null && !top.typeLine().contains("Land") && topCardOption(state) != null;
        }, 240);
        OptionView cast = topCardOption(view);
        assertThat(cast.kind()).isEqualTo("cast");
        assertThat(cast.label()).as("the alternative cost is shown").contains("life");
        CardView top = view.players().get(0).libraryTop();
        int manaValue = "Grizzly Bears".equals(top.name()) ? 2 : 6;

        int life = view.players().get(0).life();
        int library = view.players().get(0).librarySize();
        view = submit(view, cast);
        assertThat(view.players().get(0).life()).as("life paid instead of mana").isEqualTo(life - manaValue);
        assertThat(view.players().get(0).librarySize()).isEqualTo(library - 1);
    }

    @Test
    void mysticForgeCastsAnArtifactFromTheTop() {
        // Mystic Forge: look at the top card; cast artifact and colorless spells from it.
        DeckSpec deck = new DeckSpec("Forges",
                List.of(card("Island", 20), card("Mystic Forge", 12), card("Ornithopter", 8)), List.of());
        MatchView view = castThenAnswer(engine.start(match("forge", 29, deck, passiveBot())),
                "Mystic Forge", state -> names(state.players().get(0).battlefield()).contains("Mystic Forge"));
        assertTopIsPrivate("forge");

        view = advanceUntil(view, state -> topCardOption(state) != null, 120);
        CardView top = view.players().get(0).libraryTop();
        OptionView cast = topCardOption(view);
        assertThat(cast.kind()).as("an artifact spell comes from the top").isEqualTo("cast");
        assertThat(cast.label()).contains(top.name());

        int library = view.players().get(0).librarySize();
        view = submit(view, cast);
        assertThat(view.players().get(0).librarySize()).isEqualTo(library - 1);
    }

    @Test
    void oracleOfMulDayaRevealsTheTopCardAndPlaysALandFromIt() {
        // Oracle of Mul Daya: play with the top card revealed, play lands from the top, one extra land a turn.
        DeckSpec deck = new DeckSpec("Oracles",
                List.of(card("Forest", 30), card("Oracle of Mul Daya", 6), card("Grizzly Bears", 4)), List.of());
        MatchView view = castThenAnswer(engine.start(match("oracle", 31, deck, passiveBot())),
                "Oracle of Mul Daya", state -> names(state.players().get(0).battlefield()).contains("Oracle of Mul Daya"));
        assertTopIsRevealed("oracle");

        view = advanceUntil(view, state -> {
            CardView top = state.players().get(0).libraryTop();
            return top != null && "Forest".equals(top.name()) && topCardOption(state) != null;
        }, 160);
        OptionView play = topCardOption(view);
        assertThat(play.kind()).isEqualTo("play_land");
        CardView top = view.players().get(0).libraryTop();
        assertThat(play.cardId()).isEqualTo(top.id());

        int library = view.players().get(0).librarySize();
        int lands = (int) view.players().get(0).battlefield().stream()
                .filter(card -> "Forest".equals(card.name())).count();
        view = submit(view, play);
        assertThat(view.players().get(0).battlefield()).as("the top land entered the battlefield")
                .anySatisfy(card -> assertThat(card.id()).isEqualTo(top.id()));
        assertThat(view.players().get(0).librarySize()).as("playing the top land took it from the library")
                .isLessThan(library);
        assertThat(view.players().get(0).battlefield().stream()
                .filter(card -> "Forest".equals(card.name())).count()).isEqualTo(lands + 1);
    }

    @Test
    void garruksHordeRevealsTheTopCardAndCastsACreatureFromIt() {
        // Garruk's Horde: play with the top card revealed; cast creature spells from the top.
        DeckSpec deck = new DeckSpec("Hordes",
                List.of(card("Forest", 32), card("Garruk's Horde", 8)), List.of());
        MatchView view = castThenAnswer(engine.start(match("horde", 37, deck, passiveBot())),
                "Garruk's Horde", state -> names(state.players().get(0).battlefield()).contains("Garruk's Horde"));
        assertTopIsRevealed("horde");

        view = advanceUntil(view, state -> topCardOption(state) != null, 200);
        CardView top = view.players().get(0).libraryTop();
        OptionView cast = topCardOption(view);
        assertThat(cast.kind()).isEqualTo("cast");
        assertThat(cast.label()).contains(top.name());
    }

    @Test
    void muadDibLetsItsOwnerSeeTheTopCardAndPlayItOnlyWithDelirium() {
        // Muad'Dib, Prophet Foretold: look at the top card any time; landfall may mill a card; with delirium (four or more
        // card types in the graveyard) the top card may be played. The deck mixes five card types, so milling gets there.
        DeckSpec deck = new DeckSpec("Muad'Dib", List.of(card("Forest", 7), card("Island", 7), card("Mountain", 7),
                card("Muad'Dib, Prophet Foretold", 6), card("Grizzly Bears", 5), card("Lightning Bolt", 4),
                card("Divination", 4), card("Mind Stone", 4)), List.of());
        MatchView view = castThenAnswer(engine.start(match("muaddib", 23, deck, passiveBot())),
                "Muad'Dib, Prophet Foretold",
                state -> names(state.players().get(0).battlefield()).contains("Muad'Dib, Prophet Foretold"));
        assertTopIsPrivate("muaddib");

        // Land each turn and mill on every landfall, until the top card is offered; never before delirium.
        for (int step = 0; step < 400 && topCardOption(view) == null; step++) {
            assertThat(view.prompt()).as("the seat owes a decision").isNotNull();
            OptionView answer = view.prompt().options().get(0);
            for (OptionView option : view.prompt().options()) {
                if ("play_land".equals(option.kind()) || option.label().matches("(?i)(yes|mill).*")) {
                    answer = option;
                    break;
                }
            }
            view = submit(view, answer);
            if (cardTypesInGraveyard(view) < 4) {
                assertThat(topCardOption(view)).as("no play from the top without delirium").isNull();
            }
        }
        OptionView play = topCardOption(view);
        assertThat(play).as("with delirium the top card is offered").isNotNull();
        assertThat(cardTypesInGraveyard(view)).isGreaterThanOrEqualTo(4);
        assertThat(play.kind()).isIn("cast", "play_land");
    }

    private static long cardTypesInGraveyard(MatchView view) {
        return view.players().get(0).graveyard().stream()
                .flatMap(card -> java.util.Arrays.stream(card.typeLine().split(" [-—] ")[0].split(" ")))
                .filter(type -> List.of("Artifact", "Battle", "Creature", "Enchantment", "Instant", "Kindred", "Land",
                        "Planeswalker", "Sorcery").contains(type))
                .distinct().count();
    }

    /**
     * Plays a land each turn and casts the named spell once it is offered, answering every other question with its first
     * option, until the view satisfies done.
     */
    private MatchView castThenAnswer(MatchView start, String cast, Predicate<MatchView> done) {
        MatchView view = start;
        boolean casted = false;
        for (int step = 0; step < 400; step++) {
            if (casted && done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The seat owes nothing, but the scenario is not done: status " + view.status()
                        + " casted " + casted + " turn " + view.turn() + " phase " + view.phase()
                        + " hand " + names(view.players().get(0).hand()) + " battlefield "
                        + names(view.players().get(0).battlefield()));
            }
            OptionView answer = view.prompt().options().get(0);
            if (!casted) {
                for (OptionView option : view.prompt().options()) {
                    if (option.label().startsWith("Cast " + cast)) {
                        answer = option;
                        casted = true;
                        break;
                    }
                    if ("play_land".equals(option.kind())) {
                        answer = option;
                    }
                }
            }
            view = submit(view, answer);
        }
        throw new AssertionError("The scenario never got to its choice.");
    }

    /** Answers prompts with the first option, preferring a land play, until condition holds. */
    private MatchView advanceUntil(MatchView start, Predicate<MatchView> condition, int maxSteps) {
        MatchView view = start;
        for (int step = 0; step < maxSteps; step++) {
            if (condition.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                break;
            }
            OptionView answer = view.prompt().options().get(0);
            for (OptionView option : view.prompt().options()) {
                if ("play_land".equals(option.kind())) {
                    answer = option;
                    break;
                }
            }
            view = submit(view, answer);
        }
        if (!condition.test(view)) {
            throw new AssertionError("The condition never held. Top "
                    + (view.players().get(0).libraryTop() == null ? "hidden"
                    : view.players().get(0).libraryTop().name())
                    + " turn " + view.turn() + " status " + view.status() + " life " + view.players().get(0).life()
                    + " prompt " + (view.prompt() == null ? "none"
                    : view.prompt().title() + " " + view.prompt().options())
                    + " hand " + names(view.players().get(0).hand()));
        }
        return view;
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }
}
