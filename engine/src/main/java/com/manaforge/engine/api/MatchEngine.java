package com.manaforge.engine.api;

import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * The only way the web layer touches Forge. Implementations own every Forge object and serialize
 * all engine work; callers never block the engine and never receive Forge types.
 */
public interface MatchEngine {

    /**
     * The seat of someone who only watches. Its view holds what every player already knows: no hand, no decklist, no
     * prompt, and a face-down or hidden card only when all of them may look at it. view and awaitChange take it; every
     * call that acts or reads for a seat refuses it with MatchNotFound.
     */
    int SPECTATOR = -1;

    /** Starts the match, runs it to the first human decision (or to game over), and returns seat 0's view. */
    MatchView start(MatchSpec spec);

    /**
     * Seat-scoped view. If the match is not in memory (after a restart), it is rebuilt from the journal
     * first. A normal poll or reconnect never replays.
     */
    MatchView view(String matchId, int seat);

    /**
     * Accepts one choice. Rejects it with StaleChoice unless revision and promptId match the pending prompt,
     * and with IllegalChoice unless optionId was offered and the seat owes that decision. On acceptance the
     * choice is journaled first, then the engine advances (the bot plays on the same thread). Returns the
     * seat's view at its next decision or at game over.
     */
    MatchView submit(String matchId, int seat, long revision, long promptId, int optionId);

    /**
     * Accepts one choice exactly as submit does, but answers at the engine's next step instead of its next decision:
     * the first view published after the choice (a step of the bot's turn, or a decision), or the end of the match.
     * The rest of the turn reaches the seat through awaitChange. Used by the table, so a bot's turn does not hold the
     * request until it finishes.
     */
    MatchView submitStep(String matchId, int seat, long revision, long promptId, int optionId);

    /**
     * The options of the pending prompt whose label matches query, case-insensitively, with names that start with the
     * query first. Only for a searchable prompt: rejects a stale promptId with StaleChoice and a seat that does not owe
     * the decision with IllegalChoice. Every returned option may be submitted as its id. Empty query returns the first
     * options of the prompt. limit caps the answer; zero or less means 50, and no answer exceeds 100.
     */
    List<OptionView> searchOptions(String matchId, int seat, long promptId, String query, int limit);

    /**
     * The seat gives up the match. Forge then removes the seat from the game: in a two-seat match the other seat wins
     * at once, and in a larger one the rest of the game goes on. Answers the seat's view once the engine settles again.
     * Only a person's seat may concede, and a seat that already conceded changes nothing.
     */
    MatchView concede(String matchId, int seat);

    /**
     * The full public log of a finished match as the seat sees it, oldest first: the lines of the view's log without its
     * last-lines limit. A match that is still going, or stopped by an error, has none and answers EngineUnavailable.
     */
    List<LogLine> transcript(String matchId, int seat);

    /**
     * Plays a finished match again from its journal, in a game of its own, and hands every step to the listener. Returns
     * once the game is over. The engine is given up between decisions, so live matches keep playing meanwhile. Answers
     * EngineUnavailable for a match that is not finished, or whose record no longer leads through the same game; the
     * match itself is never changed.
     */
    void replay(String matchId, ReplayListener listener);

    /**
     * Waits for the seat's first view published after the frame sinceFrame (a settled view or a step of the engine's
     * work), or until timeout. Empty on timeout. Used by the event stream; it never advances the engine.
     */
    Optional<MatchView> awaitChange(String matchId, int seat, long sinceFrame, Duration timeout);

    /**
     * Frees a match nobody holds any more, such as one abandoned with its table. A match still waiting on a person has
     * its prompt closed, so its thread ends and its Forge game is dropped; the runtime is removed from memory. A match
     * that is not in memory is ignored. A finished match answers its later views and log from memory or, once released,
     * is rebuilt from its journal like any match after a restart.
     */
    void release(String matchId);
}
