package com.manaforge.engine.api;

import com.manaforge.engine.api.EngineTypes.MatchView;

import java.util.List;

/** Receives the steps of a finished match as {@link MatchEngine#replay} plays it again. */
@FunctionalInterface
public interface ReplayListener {

    /**
     * The table after one step, oldest first: one view per seat in seat order, then the spectator's, none with a prompt
     * or a clock. played of the match's total recorded choices have been played by then. Called without the engine
     * lock, and the next steps wait for it to return.
     */
    void step(List<MatchView> views, int played, int total);

    /**
     * A turn reached its end step. chances holds, for each seat, how that seat's player could judge the match from what
     * they saw: percent to win per seat, adding up to 100. A bot's own entry, and that of a player who has left, is
     * empty. Called in order with the steps, after the ones the turn had so far.
     */
    default void turnEnded(int turn, List<List<Integer>> chances) {}
}
