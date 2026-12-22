package com.manaforge.support;

import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.TableState;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.ReplayListener;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Stands in for Forge: records starts and the seat of every submit, serves canned views, and can be told to fail a submit. */
public class FakeMatchEngine implements MatchEngine {

    public final List<MatchSpec> started = new ArrayList<>();
    public final List<Integer> submittedSeats = new ArrayList<>();
    public RuntimeException submitFailure;
    public final List<Integer> conceded = new ArrayList<>();
    public RuntimeException concedeFailure;
    public final List<Search> searches = new ArrayList<>();
    public List<OptionView> searchResults = List.of();
    public RuntimeException searchFailure;

    /** One search the web layer asked the engine for, for the endpoint tests. */
    public record Search(String matchId, int seat, long promptId, String query, int limit) {}
    public Optional<MatchView> changeOnWait = Optional.empty();
    public List<LogLine> transcript = List.of();
    /** The views each step of a replay carries, seats first and the spectator last. */
    public List<List<MatchView>> replaySteps = List.of();
    public RuntimeException replayFailure;
    private final Map<String, MatchView> views = new HashMap<>();

    public static MatchView sample(String matchId, long revision, String status, boolean finished) {
        return new MatchView(
                matchId, 0, revision, 1, "MAIN1", 0, finished, null, status,
                List.of(), List.of(), null, "test", null, List.of(), List.of(), null, new TableState(null, null, null), List.of(), List.of(), revision);
    }

    @Override
    public MatchView start(MatchSpec spec) {
        started.add(spec);
        MatchView view = sample(spec.matchId(), 1, "waiting", false);
        views.put(spec.matchId(), view);
        return view;
    }

    @Override
    public void replay(String matchId, ReplayListener listener) {
        if (replayFailure != null) {
            throw replayFailure;
        }
        for (int i = 0; i < replaySteps.size(); i++) {
            listener.step(replaySteps.get(i), i, replaySteps.size());
            listener.turnEnded(i + 1, List.of(List.of(60, 40), List.of()));
        }
    }

    /** The stored view, as seen from the given seat. */
    @Override
    public MatchView view(String matchId, int seat) {
        MatchView view = views.get(matchId);
        if (view == null) {
            throw new MatchNotFound(matchId);
        }
        return withSeat(view, seat);
    }

    @Override
    public MatchView submit(String matchId, int seat, long revision, long promptId, int optionId) {
        submittedSeats.add(seat);
        if (submitFailure != null) {
            throw submitFailure;
        }
        MatchView current = views.get(matchId);
        if (current == null) {
            throw new MatchNotFound(matchId);
        }
        MatchView next = sample(matchId, current.revision() + 1, current.status(), current.finished());
        views.put(matchId, next);
        return withSeat(next, seat);
    }

    @Override
    public MatchView submitStep(String matchId, int seat, long revision, long promptId, int optionId) {
        return submit(matchId, seat, revision, promptId, optionId);
    }

    @Override
    public List<OptionView> searchOptions(String matchId, int seat, long promptId, String query, int limit) {
        searches.add(new Search(matchId, seat, promptId, query, limit));
        if (searchFailure != null) {
            throw searchFailure;
        }
        if (!views.containsKey(matchId)) {
            throw new MatchNotFound(matchId);
        }
        return searchResults;
    }

    @Override
    public MatchView concede(String matchId, int seat) {
        conceded.add(seat);
        if (concedeFailure != null) {
            throw concedeFailure;
        }
        MatchView current = views.get(matchId);
        if (current == null) {
            throw new MatchNotFound(matchId);
        }
        MatchView next = sample(matchId, current.revision() + 1, "finished", true);
        views.put(matchId, next);
        return withSeat(next, seat);
    }

    /** The log every finished match answers with, whichever seat asks. */
    @Override
    public List<LogLine> transcript(String matchId, int seat) {
        if (!views.containsKey(matchId)) {
            throw new MatchNotFound(matchId);
        }
        return transcript;
    }

    @Override
    public Optional<MatchView> awaitChange(String matchId, int seat, long sinceRevision, Duration timeout) {
        if (changeOnWait.isEmpty()) {
            // Waits a little, as the real engine waits for a change, so an open stream in a test does not spin.
            try {
                Thread.sleep(Math.min(20, timeout.toMillis()));
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
            }
        }
        return changeOnWait.map(view -> withSeat(view, seat));
    }

    @Override
    public void release(String matchId) {
        views.remove(matchId);
    }

    public void reset() {
        started.clear();
        submittedSeats.clear();
        submitFailure = null;
        conceded.clear();
        concedeFailure = null;
        searches.clear();
        searchResults = List.of();
        searchFailure = null;
        changeOnWait = Optional.empty();
        transcript = List.of();
        views.clear();
    }

    private static MatchView withSeat(MatchView view, int seat) {
        return new MatchView(
                view.matchId(), seat, view.revision(), view.turn(), view.phase(), view.activeSeat(),
                view.finished(), view.winnerSeat(), view.status(), view.players(), view.stack(), view.prompt(),
                view.forgeRevision(), view.waitingSeat(), view.combat(), view.log(), view.opening(), view.table(),
                view.effects(), view.decklist(), view.clock(), view.frame());
    }
}
