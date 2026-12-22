package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.ClockView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import forge.game.Game;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.lang.reflect.Field;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.bot;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * The optimized seat-view projection must produce exactly what a straightforward recompute produces, for every seat and
 * every published frame: the shared public parts, the per-seat face-down and hand handling, the incremental game log and
 * the cached decklists all have to agree with a projection that rebuilds everything from scratch.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ViewProjectionEquivalenceTest {

    private static final DeckSpec AGGRO = new DeckSpec("Aggro", List.of(
            card("Forest", 10), card("Plains", 6), card("Grizzly Bears", 4), card("Rancor", 2),
            card("Giant Growth", 4)), List.of());

    private static final DeckSpec CONTROL = new DeckSpec("Control", List.of(
            card("Island", 10), card("Plains", 8), card("Merfolk Spy", 4), card("Pacifism", 4)), List.of());

    @Test
    void seededTwoSeatGamesProjectTheSameViewInEveryFrame() throws Exception {
        playAndCompare("equiv-two", 3L, List.of(person("Person", AGGRO), bot(basicDeck("Bot"))));
        playAndCompare("equiv-two-b", 29L, List.of(person("Person", basicDeck("Person")),
                bot(basicDeck("Bot"))));
    }

    @Test
    void aSeededThreeSeatGameProjectsTheSameViewInEveryFrame() throws Exception {
        playAndCompare("equiv-three", 11L, List.of(person("Person", AGGRO),
                bot(CONTROL), bot(basicDeck("Third"))));
    }

    /**
     * Plays one seeded match, answering the person's prompts with the first option, and after every published frame
     * compares the optimized projection with a full recompute for every seat.
     */
    private static void playAndCompare(String matchId, long seed, List<SeatSpec> seats) throws Exception {
        var journal = new EngineTestKit.InMemoryJournal();
        var matchEngine = engine(journal);
        MatchView view = matchEngine.start(matchSeats(matchId, seed, seats));
        MatchRuntime runtime = runtimeOf(matchEngine, matchId);
        ViewProjector projector = projectorOf(runtime);

        int compared = 0;
        for (int step = 0; step < 900 && !view.finished(); step++) {
            compared += compare(matchId, runtime, projector, view);
            if (view.prompt() != null) {
                int seat = view.prompt().seat();
                MatchView owner = seat == view.seat() ? view : matchEngine.view(matchId, seat);
                view = matchEngine.submit(matchId, seat, owner.revision(), owner.prompt().promptId(), 0);
                continue;
            }
            Optional<MatchView> next = matchEngine.awaitChange(matchId, 0, view.frame(), Duration.ofSeconds(30));
            if (next.isEmpty()) {
                break;
            }
            view = next.get();
        }
        compared += compare(matchId, runtime, projector, view);

        // A finished match drops its Forge game, so the last compare may find nothing; the frames before it count.
        assertThat(compared).as("frames compared in %s", matchId).isPositive();
    }

    /** Compares every seat's optimized view with the straightforward recompute at the current, stable game state. */
    private static int compare(String matchId, MatchRuntime runtime, ViewProjector projector, MatchView published) {
        int[] compared = new int[1];
        // Projection reads Forge objects, so it must not race the match thread; the lock also makes the game state stable.
        EngineLock.runExclusive(() -> {
            Game game = runtime.game();
            if (game == null) {
                return;
            }
            ClockView clock = ClockView.disabled();
            MatchView[] optimized = projector.projectAll(game, published.revision(), published.status(),
                    published.prompt(), clock);
            // The last view is the spectator's, which belongs to no seat; MatchBoundaryTest covers what it shows.
            for (int seat = 0; seat < optimized.length - 1; seat++) {
                MatchView reference = projector.reference(game, seat, published.revision(), published.status(),
                        published.prompt(), clock);
                assertThat(optimized[seat]).as("seat %d of %s", seat, matchId).isEqualTo(reference);
                assertThat(projector.fullLog(game, seat)).as("full log of seat %d of %s", seat, matchId)
                        .isEqualTo(projector.referenceFullLog(game, seat));
                compared[0]++;
            }
        });
        return compared[0];
    }

    private static MatchRuntime runtimeOf(ForgeMatchEngine matchEngine, String matchId) throws Exception {
        Field field = ForgeMatchEngine.class.getDeclaredField("matches");
        field.setAccessible(true);
        @SuppressWarnings("unchecked")
        Map<String, MatchRuntime> matches = (Map<String, MatchRuntime>) field.get(matchEngine);
        return matches.get(matchId);
    }

    private static ViewProjector projectorOf(MatchRuntime runtime) throws Exception {
        Field field = MatchRuntime.class.getDeclaredField("projector");
        field.setAccessible(true);
        return (ViewProjector) field.get(runtime);
    }
}
