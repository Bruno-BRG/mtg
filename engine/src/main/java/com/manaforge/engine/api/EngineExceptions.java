package com.manaforge.engine.api;

import java.util.List;

/**
 * Engine failures. Each maps to one HTTP status in the web layer (noted on each type).
 * Messages are safe to show the player.
 */
public final class EngineExceptions {

    private EngineExceptions() {}

    /** 404: no match with that id, or the seat is not part of it. */
    public static final class MatchNotFound extends RuntimeException {
        public MatchNotFound(String matchId) {
            super("Match " + matchId + " was not found.");
        }
    }

    /** 409: revision or promptId no longer matches the pending prompt. The client should refresh. */
    public static final class StaleChoice extends RuntimeException {
        public StaleChoice() {
            super("The match moved on. Refresh before choosing again.");
        }
    }

    /** 422: the option was not offered, or the seat does not owe a decision. */
    public static final class IllegalChoice extends RuntimeException {
        public IllegalChoice(String message) {
            super(message);
        }
    }

    /** 422: the decks cannot be played by the engine. unresolved lists card names Forge does not know. */
    public static final class UnsupportedDeck extends RuntimeException {
        private final List<String> unresolved;

        public UnsupportedDeck(String message, List<String> unresolved) {
            super(message);
            this.unresolved = List.copyOf(unresolved);
        }

        public List<String> unresolved() {
            return unresolved;
        }
    }

    /** 503: the card database is still loading, or the engine stopped and cannot advance. */
    public static final class EngineUnavailable extends RuntimeException {
        public EngineUnavailable(String message) {
            super(message);
        }
    }
}
