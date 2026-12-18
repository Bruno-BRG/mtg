package com.manaforge.engine.internal;

import static org.assertj.core.api.Assertions.assertThat;

import forge.util.AITimeoutTracker;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/**
 * The backstop that ends an AI decision which runs too long. The backstop is a daemon thread that interrupts the
 * deciding thread; check() turns that interrupt into an {@link AITimeoutTracker.Aborted} error, and end() clears it.
 */
@Timeout(value = 1, unit = TimeUnit.MINUTES)
class AiBackstopTest {

    private static final long KEY = AITimeoutTracker.key(9_001, 0);
    private static final long BACKSTOP_NANOS = TimeUnit.MILLISECONDS.toNanos(200);
    private static final long DECISION_TIMEOUT_NANOS = TimeUnit.MINUTES.toNanos(1);
    /** The shipped default in AITimeoutTracker. */
    private static final long SHIPPED_BACKSTOP_NANOS = TimeUnit.SECONDS.toNanos(30);

    private boolean fixedWorkBefore;

    @BeforeEach
    void fixedWorkWithShortBackstop() {
        fixedWorkBefore = AITimeoutTracker.isFixedWork();
        AITimeoutTracker.setFixedWork(true);
        AITimeoutTracker.setBackstop(BACKSTOP_NANOS);
    }

    @AfterEach
    void restore() {
        AITimeoutTracker.setBackstop(SHIPPED_BACKSTOP_NANOS);
        AITimeoutTracker.setFixedWork(fixedWorkBefore);
    }

    /** A loop that calls check() on every pass is stopped, and the AI code's catch-all does not swallow the stop. */
    @Test
    void backstopStopsALoopThatChecks() {
        boolean swallowedByAiCode = false;
        AITimeoutTracker.Aborted aborted = null;
        AITimeoutTracker.begin(KEY, DECISION_TIMEOUT_NANOS);
        try {
            try {
                while (true) {
                    AITimeoutTracker.check();
                }
            } catch (RuntimeException aiCatchAll) {
                // The AI code catches what it can and carries on with a partial answer. An Error must not get here.
                swallowedByAiCode = true;
            }
        } catch (AITimeoutTracker.Aborted e) {
            aborted = e;
        } finally {
            AITimeoutTracker.end(KEY);
        }
        assertThat(aborted).as("the backstop stopped the loop").isNotNull();
        assertThat(swallowedByAiCode).as("the AI catch-all saw the stop").isFalse();
        assertThat(Thread.currentThread().isInterrupted()).as("no interrupt left behind").isFalse();
    }

    /** A decision that runs past the backstop without calling check() keeps its result and leaves no interrupt. */
    @Test
    void aDecisionThatFinishesAfterTheBackstopKeepsItsResult() {
        boolean interruptedWhileRunning;
        int result;
        AITimeoutTracker.begin(KEY, DECISION_TIMEOUT_NANOS);
        try {
            // Spin until the backstop interrupts, not for a fixed time: on a loaded CI runner the backstop thread can
            // fire well after its 200 ms, and a fixed 600 ms spin then ended first. The deadline only bounds a hang.
            long until = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
            while (!Thread.currentThread().isInterrupted() && System.nanoTime() < until) {
                Thread.onSpinWait();
            }
            interruptedWhileRunning = Thread.currentThread().isInterrupted();
            result = 42;
        } finally {
            AITimeoutTracker.end(KEY);
        }
        assertThat(interruptedWhileRunning).as("the backstop fired during the decision").isTrue();
        assertThat(result).as("the decision's result stands").isEqualTo(42);
        assertThat(Thread.currentThread().isInterrupted()).as("no interrupt left behind").isFalse();
    }
}
