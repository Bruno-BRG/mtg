package com.manaforge.support;

import com.manaforge.engine.api.EngineExceptions.MatchNotFound;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.MatchEngine;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Stands in for Forge: records starts, serves canned views, and can be told to fail a submit. */
public class FakeMatchEngine implements MatchEngine {

    public final List<MatchSpec> started = new ArrayList<>();
    public RuntimeException submitFailure;
    public Optional<MatchView> changeOnWait = Optional.empty();
    private final Map<String, MatchView> views = new HashMap<>();

    public static MatchView sample(String matchId, long revision, String status, boolean finished) {
        return new MatchView(
                matchId, revision, 1, "MAIN1", 0, finished, null, status,
                List.of(), List.of(), null, "test");
    }

    @Override
    public MatchView start(MatchSpec spec) {
        started.add(spec);
        MatchView view = sample(spec.matchId(), 1, "waiting", false);
        views.put(spec.matchId(), view);
        return view;
    }

    @Override
    public MatchView view(String matchId, int seat) {
        MatchView view = views.get(matchId);
        if (view == null) {
            throw new MatchNotFound(matchId);
        }
        return view;
    }

    @Override
    public MatchView submit(String matchId, int seat, long revision, long promptId, int optionId) {
        if (submitFailure != null) {
            throw submitFailure;
        }
        MatchView current = view(matchId, seat);
        MatchView next = sample(matchId, current.revision() + 1, current.status(), current.finished());
        views.put(matchId, next);
        return next;
    }

    @Override
    public Optional<MatchView> awaitChange(String matchId, int seat, long sinceRevision, Duration timeout) {
        return changeOnWait;
    }

    public void reset() {
        started.clear();
        submitFailure = null;
        changeOnWait = Optional.empty();
        views.clear();
    }
}
