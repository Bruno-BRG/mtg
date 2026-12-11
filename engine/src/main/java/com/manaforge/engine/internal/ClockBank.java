package com.manaforge.engine.internal;

/** Pure arithmetic for one seat's chess-style time bank, so tests need no sleeping. All values are nanoseconds. */
final class ClockBank {

    static final long GRACE_NANOS = 3_000_000_000L;

    private ClockBank() {}

    /** Time this answer consumes beyond grace, never more than the bank holds. */
    static long debit(long elapsedNanos, long bankNanos) {
        return debit(elapsedNanos, bankNanos, GRACE_NANOS);
    }

    static long debit(long elapsedNanos, long bankNanos, long graceNanos) {
        long beyond = Math.max(0L, elapsedNanos - Math.max(0L, graceNanos));
        return Math.min(Math.max(0L, bankNanos), beyond);
    }

    /** How long the current prompt may still wait before the seat flags: grace plus what is left of the bank. */
    static long waitNanos(long elapsedNanos, long bankNanos) {
        return waitNanos(elapsedNanos, bankNanos, GRACE_NANOS);
    }

    static long waitNanos(long elapsedNanos, long bankNanos, long graceNanos) {
        return Math.max(0L, Math.max(0L, graceNanos) + Math.max(0L, bankNanos) - Math.max(0L, elapsedNanos));
    }

    /** What remains of the bank after elapsed prompt time, never below zero. */
    static long remaining(long elapsedNanos, long bankNanos) {
        return remaining(elapsedNanos, bankNanos, GRACE_NANOS);
    }

    static long remaining(long elapsedNanos, long bankNanos, long graceNanos) {
        return Math.max(0L, bankNanos - debit(elapsedNanos, bankNanos, graceNanos));
    }
}
