package com.manaforge.engine.internal;

import forge.util.MyRandom;

import java.util.concurrent.locks.ReentrantLock;

/**
 * The one lock for all Forge work in this JVM. Forge keeps process-wide state, so every engine step runs
 * under it. The lock is fair, so matches take turns. Each step makes its own match's random stream current.
 */
final class EngineLock {

    private static final ReentrantLock LOCK = new ReentrantLock(true);

    private EngineLock() {}

    /** Takes the lock for one step of a match and selects that match's random stream. */
    static void enter(MatchRuntime match) {
        LOCK.lock();
        MyRandom.setRandom(match.random());
    }

    static void leave() {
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
    }
}
