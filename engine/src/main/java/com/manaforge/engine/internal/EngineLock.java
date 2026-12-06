package com.manaforge.engine.internal;

import forge.util.AITimeoutTracker;
import forge.util.MyRandom;

import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;

/**
 * The one lock for all Forge work in this JVM. Forge keeps process-wide state, so every engine step runs
 * under it. The lock is fair, so matches take turns. Each step makes its own match's random stream current.
 * <p>
 * Time budget: a step runs from the start of a match, or from a human's answer, to the next wait for a human or to
 * the end. No step may last longer than {@link #STEP_NANOS}, and one match may hold the lock for {@link #MATCH_NANOS}
 * in all. Time spent waiting for a human does not count. When a bot finds the budget spent, its match stops
 * ({@link #checkBudget}), so one slow match cannot hold the engine for everyone else.
 */
final class EngineLock {

    /** The longest one step may hold the lock. A step covers all bot play up to the next human decision. */
    static final long STEP_NANOS = TimeUnit.MINUTES.toNanos(2);

    /** The most engine time one match may use, across all its steps. */
    static final long MATCH_NANOS = TimeUnit.MINUTES.toNanos(10);

    private static final ReentrantLock LOCK = new ReentrantLock(true);
    private static volatile long stepLimit = STEP_NANOS;
    private static volatile long matchLimit = MATCH_NANOS;

    // Read and written only by the thread that holds LOCK: the match whose step runs now, and when that step began.
    private static MatchRuntime stepMatch;
    private static long stepStart;

    private EngineLock() {}

    /** The match whose step runs now, or null outside a match step. Only the thread holding the lock may call this. */
    static MatchRuntime current() {
        return stepMatch;
    }

    /** Tests use smaller budgets to reach the limits quickly. Production keeps the defaults. */
    static void setLimits(long stepNanos, long matchNanos) {
        stepLimit = stepNanos;
        matchLimit = matchNanos;
    }

    /** Takes the lock for one step of a match and selects that match's random stream. */
    static void enter(MatchRuntime match) {
        LOCK.lock();
        MyRandom.setRandom(match.random());
        startStep(match);
    }

    static void leave() {
        endStep();
        LOCK.unlock();
    }

    /** Runs work that is not tied to a match, such as loading the card database. */
    static void runExclusive(Runnable work) {
        LOCK.lock();
        try {
            work.run();
        } finally {
            LOCK.unlock();
        }
    }

    /** Gives the lock up while a human decides. Returns the hold count that resume must restore. */
    static int suspend() {
        endStep();
        int holds = LOCK.getHoldCount();
        for (int i = 0; i < holds; i++) {
            LOCK.unlock();
        }
        return holds;
    }

    static void resume(MatchRuntime match, int holds) {
        for (int i = 0; i < holds; i++) {
            LOCK.lock();
        }
        MyRandom.setRandom(match.random());
        startStep(match);
    }

    private static void startStep(MatchRuntime match) {
        stepMatch = match;
        stepStart = System.nanoTime();
    }

    private static void endStep() {
        if (stepMatch != null) {
            stepMatch.addEngineNanos(System.nanoTime() - stepStart);
            stepMatch = null;
        }
    }

    /**
     * Called by a bot before each decision, under the lock. When the step or the match has used its budget, the match
     * stops the way a stuck AI decision does: the interrupt makes the next AI check throw AITimeoutTracker.Aborted, which
     * the AI code does not catch. Outside a match step (card loading, arena runs) there is no budget.
     */
    static void checkBudget() {
        MatchRuntime match = stepMatch;
        if (match == null) {
            return;
        }
        long step = System.nanoTime() - stepStart;
        String reason = null;
        if (step > stepLimit) {
            reason = "A step used more than " + seconds(stepLimit) + " s of engine time, so the match was stopped.";
        } else if (match.engineNanos() + step > matchLimit) {
            reason = "The match used more than " + seconds(matchLimit) + " s of engine time, so it was stopped.";
        }
        if (reason == null) {
            return;
        }
        match.stoppedForBudget(reason);
        Thread.currentThread().interrupt();
        AITimeoutTracker.check(); // throws Aborted: fixed-work mode is always on in the engine
        throw new IllegalStateException(reason);
    }

    private static String seconds(long nanos) {
        return String.format(Locale.ROOT, "%.1f", nanos / 1e9);
    }
}
