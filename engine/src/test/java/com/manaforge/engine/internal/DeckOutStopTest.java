package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * A player about to draw from an empty library: a seat holding an instant-speed play is asked at that player's upkeep,
 * even while passing the turn, and the prompt says why. With nothing to play, the game goes on to the draw. The bot's
 * deck has seven cards, so its opening hand empties its library.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class DeckOutStopTest {

    private static final String WARNING = "Forge bot's library is empty: they lose when they draw";
    private static final DeckSpec SEVEN = new DeckSpec("Seven", List.of(card("Mountain", 7)), List.of());

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void passingTheTurnStillStopsBeforeAnOpponentDecksOut() {
        DeckSpec opts = new DeckSpec("Opts", List.of(card("Island", 10), card("Opt", 30)), List.of());
        MatchView view = passTurnsUntil(engine.start(match("deck-out", 5, opts, SEVEN)));

        assertThat(view.finished()).as("the bot is still in the game").isFalse();
        assertThat(view.prompt().title()).isEqualTo(WARNING);
        assertThat(view.prompt().options()).extracting(OptionView::label).anyMatch(label -> label.startsWith("Cast Opt"));
        assertThat(view.players().get(1).librarySize()).isZero();

        MatchView rebuilt = engine(journal).view("deck-out", 0);
        assertThat(rebuilt.prompt().promptId()).as("the journal replays to the same stop").isEqualTo(view.prompt().promptId());
        assertThat(rebuilt.prompt().title()).isEqualTo(WARNING);

        MatchView asked = view;
        view = engine.submit("deck-out", 0, view.revision(), view.prompt().promptId(), kind(view, "pass").id());
        assertThatThrownBy(() -> engine.submit("deck-out", 0, asked.revision(), asked.prompt().promptId(), 0))
                .as("the stop was answered already, and the game is over").isInstanceOfAny(StaleChoice.class, IllegalChoice.class);
        assertThat(settle(view).finished()).as("passing lets the draw happen: the bot loses").isTrue();
    }

    @Test
    void withNothingToPlayTheGameGoesOnToTheDraw() {
        DeckSpec islands = new DeckSpec("Islands", List.of(card("Island", 40)), List.of());
        MatchView view = passTurnsUntil(engine.start(match("deck-out-idle", 5, islands, SEVEN)));
        assertThat(view.finished()).as("no stop: the bot draws from an empty library and loses").isTrue();
    }

    /**
     * Keeps the opening hand, plays a land and passes the turn, until seat 0 is asked about a decking player or the game
     * ends.
     */
    private MatchView passTurnsUntil(MatchView start) {
        MatchView view = settle(start);
        for (int step = 0; step < 60; step++) {
            if (view.finished() || WARNING.equals(view.prompt().title())) {
                return view;
            }
            List<OptionView> options = view.prompt().options();
            OptionView answer = options.stream()
                    .filter(o -> o.kind().equals("play_land") || o.kind().equals("keep")).findFirst()
                    .or(() -> options.stream().filter(o -> o.kind().equals("pass_turn")).findFirst())
                    .or(() -> options.stream().filter(o -> o.kind().equals("pass")).findFirst())
                    .orElse(options.get(0));
            view = settle(engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), answer.id()));
        }
        throw new AssertionError("Neither a deck-out stop nor the end of the game");
    }

    /** Seat 0's view once it owes a decision or the game is over. */
    private MatchView settle(MatchView from) {
        MatchView view = from;
        while (view.prompt() == null && !view.finished()) {
            MatchView last = view;
            view = engine.awaitChange(last.matchId(), 0, last.frame(), java.time.Duration.ofMinutes(1))
                    .orElseThrow(() -> new AssertionError("No step after frame " + last.frame()));
        }
        return view;
    }

    private static OptionView kind(MatchView view, String kind) {
        return view.prompt().options().stream().filter(o -> kind.equals(o.kind())).findFirst()
                .orElseThrow(() -> new AssertionError("No " + kind + " in " + view.prompt().options()));
    }
}
