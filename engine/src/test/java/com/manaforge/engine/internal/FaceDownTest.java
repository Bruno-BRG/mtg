package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Face-down cards at the table. A morph, megamorph, disguise, manifested, foretold or hidden-away card is face down to
 * every other seat, but the seat the rules let look at it must see the real card: the controller of a face-down
 * permanent (CR 708.2), the owner of a card exiled face down (CR 406.3), and the player an effect shows it to. The same
 * seat must also get the choice that goes with it, such as turning a morph face up or casting a foretold card.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class FaceDownTest {

    private static final String FACE_DOWN = "Face-down card";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aMorphIsFaceDownToTheOpponentButItsControllerSeesIt() {
        MatchView view = engine.start(match("morph", 7, deck("Plains", 20, "Exalted Angel", 10), basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Cast Exalted Angel face down")), FaceDownTest::hasFaceDownPermanent, transcript);
        int id = firstFaceDown(human(view).battlefield());

        CardView mine = byId(human(view).battlefield(), id);
        assertThat(mine.name()).as("the controller sees the front face").isEqualTo("Exalted Angel");
        assertThat(mine.faceDown()).as("the permanent is still face down on the table").isTrue();
        assertThat(mine.typeLine()).contains("Creature");
        assertThat(mine.stats()).isEqualTo("4/5");
        assertThat(mine.scryfallId()).isNotBlank();
        assertThat(mine.oracleText()).contains("Flying");

        CardView theirs = byId(seatOne(view).players().get(0).battlefield(), id);
        assertThat(theirs.name()).as("the opponent gets only the placeholder").isEqualTo(FACE_DOWN);
        assertThat(theirs.faceDown()).isTrue();
        assertThat(theirs.typeLine()).isNull();
        assertThat(theirs.stats()).isNull();
        assertThat(theirs.scryfallId()).isNull();
        assertThat(theirs.oracleText()).isNull();
        CardView watched = byId(engine.view("morph", MatchEngine.SPECTATOR).players().get(0).battlefield(), id);
        assertThat(watched).as("a spectator gets the opponent's placeholder").isEqualTo(theirs);

        view = drive(view, List.of(new Pick("Turn this face up")), state -> notFaceDown(state, id), transcript);
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Activate Exalted Angel")
                .contains("Morph {2}{W}{W}")
                .contains("Turn this face up"));

        CardView turned = byId(human(view).battlefield(), id);
        assertThat(turned.faceDown()).isFalse();
        assertThat(turned.name()).isEqualTo("Exalted Angel");
        assertThat(byId(seatOne(view).players().get(0).battlefield(), id).name()).isEqualTo("Exalted Angel");
    }

    @Test
    void megamorphAddsACounterWhenTurnedUp() {
        MatchView view = engine.start(match("megamorph", 7, deck("Forest", 20, "Den Protector", 10), basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Cast Den Protector face down")), FaceDownTest::hasFaceDownPermanent, transcript);
        int id = firstFaceDown(human(view).battlefield());
        assertThat(byId(human(view).battlefield(), id).name()).isEqualTo("Den Protector");
        assertThat(byId(seatOne(view).players().get(0).battlefield(), id).name()).isEqualTo(FACE_DOWN);

        view = drive(view, List.of(new Pick("Turn this face up")), state -> notFaceDown(state, id), transcript);
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Activate Den Protector")
                .contains("Megamorph {1}{G}")
                .contains("Turn this face up"));

        CardView turned = byId(human(view).battlefield(), id);
        assertThat(turned.faceDown()).isFalse();
        assertThat(turned.stats()).isEqualTo("3/2");
        assertThat(turned.counters()).contains("+1/+1 x1");
    }

    @Test
    void aDisguisedCreatureIsHiddenUntilItTurnsFaceUp() {
        MatchView view = engine.start(match("disguise", 7, deck("Swamp", 20, "Hunted Bonebrute", 10), basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Cast Hunted Bonebrute face down")), FaceDownTest::hasFaceDownPermanent, transcript);
        int id = firstFaceDown(human(view).battlefield());
        CardView mine = byId(human(view).battlefield(), id);
        assertThat(mine.name()).isEqualTo("Hunted Bonebrute");
        assertThat(mine.faceDown()).isTrue();
        assertThat(mine.stats()).isEqualTo("6/2");

        CardView theirs = byId(seatOne(view).players().get(0).battlefield(), id);
        assertThat(theirs.name()).isEqualTo(FACE_DOWN);
        assertThat(theirs.stats()).isNull();

        view = drive(view, List.of(new Pick("Turn this face up")), state -> notFaceDown(state, id), transcript);
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Activate Hunted Bonebrute")
                .contains("Disguise {1}{B}")
                .contains("Turn this face up"));
        assertThat(byId(human(view).battlefield(), id).faceDown()).isFalse();
        assertThat(byId(seatOne(view).players().get(0).battlefield(), id).name()).isEqualTo("Hunted Bonebrute");
    }

    @Test
    void aManifestedCardIsKnownToItsControllerOnly() {
        MatchView view = engine.start(match("manifest", 7, deck("Plains", 20, "Soul Summons", 10), basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Cast Soul Summons")), FaceDownTest::hasFaceDownPermanent, transcript);
        int id = firstFaceDown(human(view).battlefield());

        CardView mine = byId(human(view).battlefield(), id);
        assertThat(mine.faceDown()).isTrue();
        assertThat(mine.name()).as("the controller may look at the manifested card").isIn("Plains", "Soul Summons");

        CardView theirs = byId(seatOne(view).players().get(0).battlefield(), id);
        assertThat(theirs.name()).isEqualTo(FACE_DOWN);
        assertThat(theirs.faceDown()).isTrue();
    }

    @Test
    void aForetoldCardIsCastOnALaterTurnByItsOwner() {
        MatchView view = engine.start(match("foretell", 7, deck("Island", 24, "Behold the Multiverse", 4), basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Activate Behold the Multiverse")),
                state -> human(state).exile().stream().anyMatch(CardView::faceDown), transcript);
        int id = firstFaceDown(human(view).exile());

        CardView mine = byId(human(view).exile(), id);
        assertThat(mine.faceDown()).isTrue();
        assertThat(mine.name()).as("the owner sees the foretold card").isEqualTo("Behold the Multiverse");
        assertThat(mine.typeLine()).isEqualTo("Instant");
        assertThat(mine.manaCost()).isEqualTo("{3}{U}");
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Activate Behold the Multiverse")
                .contains("Foretell"));

        CardView theirs = byId(seatOne(view).players().get(0).exile(), id);
        assertThat(theirs.name()).as("the opponent sees an anonymous exiled card").isEqualTo(FACE_DOWN);
        assertThat(seatOne(view).toString()).doesNotContain("Behold the Multiverse");

        // On a later turn the foretold card is cast from exile for its foretell cost and resolves (a scry, then draws).
        view = drive(view, List.of(new Pick("Cast Behold the Multiverse", id)),
                state -> human(state).graveyard().stream().anyMatch(card -> card.id() == id), transcript);
        assertThat(transcript).anySatisfy(line -> assertThat(line).contains("Cast Behold the Multiverse"));
        assertThat(human(view).exile()).noneMatch(card -> card.id() == id);
        assertThat(byId(human(view).graveyard(), id).name()).isEqualTo("Behold the Multiverse");
    }

    @Test
    void hideawayOnACreatureExilesACardOnlyItsControllerMayLookAt() {
        MatchView view = engine.start(match("hideaway", 7, deck("Island", 20, "Watcher for Tomorrow", 10), basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Cast Watcher for Tomorrow")),
                state -> human(state).exile().stream().anyMatch(CardView::faceDown), transcript);
        int id = firstFaceDown(human(view).exile());
        CardView mine = byId(human(view).exile(), id);
        assertThat(mine.faceDown()).isTrue();
        assertThat(mine.name()).as("the controller sees the hidden-away card").isIn("Island", "Watcher for Tomorrow");
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Choose card(s) to put into exile")
                .contains(mine.name()));

        CardView theirs = byId(seatOne(view).players().get(0).exile(), id);
        assertThat(theirs.name()).isEqualTo(FACE_DOWN);
        assertThat(theirs.faceDown()).isTrue();
    }

    @Test
    void hideawayOnALandExilesItsChoiceFaceDown() {
        DeckSpec deck = new DeckSpec("Bridge", List.of(card("Forest", 20), card("Mosswort Bridge", 4)), List.of());
        MatchView view = engine.start(match("mosswort", 7, deck, basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Play Mosswort Bridge")),
                state -> human(state).exile().stream().anyMatch(CardView::faceDown), transcript);
        int id = firstFaceDown(human(view).exile());
        assertThat(byId(human(view).exile(), id).name()).isIn("Forest", "Mosswort Bridge");
        assertThat(transcript).anySatisfy(line -> assertThat(line).contains("Choose card(s) to put into exile"));

        CardView theirs = byId(seatOne(view).players().get(0).exile(), id);
        assertThat(theirs.name()).isEqualTo(FACE_DOWN);
        assertThat(theirs.faceDown()).isTrue();
    }

    @Test
    void gontiLetsItsControllerLookAtAndCastTheCardItExiles() {
        DeckSpec bot = new DeckSpec("Bears", List.of(card("Grizzly Bears", 24)), List.of());
        MatchView view = engine.start(match("gonti", 7, deck("Swamp", 20, "Gonti, Lord of Luxury", 10), bot));
        var transcript = new ArrayList<String>();

        // The exiled card belongs to the opponent, so it is listed under that seat's exile; the Gonti controller may
        // look at it, so the human's view carries its front face.
        view = drive(view, List.of(new Pick("Cast Gonti, Lord of Luxury")),
                state -> bot(state).exile().stream().anyMatch(CardView::faceDown), transcript);
        int id = firstFaceDown(bot(view).exile());
        CardView mine = byId(bot(view).exile(), id);
        assertThat(mine.faceDown()).isTrue();
        assertThat(mine.name()).as("the controller of Gonti may look at the exiled card").isEqualTo("Grizzly Bears");
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Choose card(s) to put into exile")
                .contains("Grizzly Bears"));

        // The effect lets that seat cast the card for as long as it remains exiled, and any mana may be spent.
        view = drive(view, List.of(new Pick("Cast Grizzly Bears", id)),
                state -> human(state).battlefield().stream().anyMatch(card -> card.id() == id), transcript);
        assertThat(transcript).anySatisfy(line -> assertThat(line).contains("Cast Grizzly Bears"));
        assertThat(byId(human(view).battlefield(), id).name()).isEqualTo("Grizzly Bears");
    }

    @Test
    void exposeTheCulpritTurnsAFaceDownCreatureFaceUp() {
        DeckSpec deck = new DeckSpec("Expose",
                List.of(card("Mountain", 20), card("Ashcloud Phoenix", 6), card("Expose the Culprit", 8)), List.of());
        MatchView view = engine.start(match("expose", 7, deck, basicDeck("Bot")));
        var transcript = new ArrayList<String>();

        view = drive(view, List.of(new Pick("Cast Ashcloud Phoenix face down")), FaceDownTest::hasFaceDownPermanent, transcript);
        int id = firstFaceDown(human(view).battlefield());
        assertThat(byId(seatOne(view).players().get(0).battlefield(), id).name()).isEqualTo(FACE_DOWN);

        view = drive(view, List.of(new Pick("Cast Expose the Culprit")), state -> notFaceDown(state, id), transcript);
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Choose mode for Expose the Culprit")
                .contains("Turn target face-down creature face up"));
        assertThat(transcript).anySatisfy(line -> assertThat(line)
                .contains("Choose target for Expose the Culprit")
                .contains("Ashcloud Phoenix #"));
        assertThat(byId(human(view).battlefield(), id).faceDown()).isFalse();
        assertThat(byId(seatOne(view).players().get(0).battlefield(), id).name()).isEqualTo("Ashcloud Phoenix");
    }

    // ---- Driving the human seat ----

    /** One option the person wants to take: its label contains the text, and optionally it names the given card. */
    private record Pick(String text, Integer cardId) {
        Pick(String text) {
            this(text, null);
        }

        boolean matches(OptionView option) {
            return option.label().contains(text) && (cardId == null || cardId.equals(option.cardId()));
        }
    }

    /**
     * Plays a land whenever one is offered and takes the preferred options in order as they appear, answering every
     * other question with its first option, until done. Fails when done is reached before a preferred choice was offered.
     */
    private MatchView drive(MatchView start, List<Pick> picks, Predicate<MatchView> done, List<String> transcript) {
        MatchView view = start;
        int next = 0;
        for (int step = 0; step < 300; step++) {
            if (done.test(view)) {
                assertThat(next).as("every preferred choice was offered").isEqualTo(picks.size());
                return view;
            }
            if (view.prompt() == null) {
                break;
            }
            transcript.add(view.prompt().kind() + " | " + view.prompt().title() + " | "
                    + view.prompt().options().stream().map(OptionView::label).toList());
            OptionView answer = choose(view, next < picks.size() ? picks.get(next) : null);
            if (next < picks.size() && picks.get(next).matches(answer)) {
                next++;
            }
            view = engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), answer.id());
        }
        assertThat(done.test(view)).as("the scenario reaches its state").isTrue();
        return view;
    }

    /** The wanted option when it is offered; otherwise a land, so the board grows turn after turn. */
    private static OptionView choose(MatchView view, Pick pick) {
        OptionView land = null;
        for (OptionView option : view.prompt().options()) {
            if (pick != null && pick.matches(option)) {
                return option;
            }
            if (option.label().startsWith("Play ")) {
                land = option;
            }
        }
        return land != null ? land : view.prompt().options().get(0);
    }

    private MatchView seatOne(MatchView view) {
        return engine.view(view.matchId(), 1);
    }

    // ---- Reading the view ----

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    private static PlayerView bot(MatchView view) {
        return view.players().get(1);
    }

    private static boolean hasFaceDownPermanent(MatchView view) {
        return human(view).battlefield().stream().anyMatch(CardView::faceDown);
    }

    private static boolean notFaceDown(MatchView view, int id) {
        return human(view).battlefield().stream().noneMatch(card -> card.id() == id && card.faceDown());
    }

    private static int firstFaceDown(List<CardView> cards) {
        return cards.stream().filter(CardView::faceDown).findFirst()
                .orElseThrow(() -> new AssertionError("No face-down card in " + names(cards))).id();
    }

    private static CardView byId(List<CardView> cards, int id) {
        return cards.stream().filter(card -> card.id() == id).findFirst()
                .orElseThrow(() -> new AssertionError("No card " + id + " in " + names(cards)));
    }

    private static DeckSpec deck(String land, int lands, String spell, int copies) {
        return new DeckSpec("Deck", List.of(card(land, lands), card(spell, copies)), List.of());
    }
}
