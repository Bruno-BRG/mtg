package com.manaforge.engine.internal;

import org.junit.jupiter.api.Test;

import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.assertThat;

/** The bank arithmetic alone: grace is free, the debit never exceeds the bank, and seats run independently. */
class ClockBankTest {

    @Test
    void graceIsFreeAndDebitsCapAtTheBank() {
        long bank = SECONDS.toNanos(10);
        assertThat(ClockBank.debit(0, bank)).isZero();
        assertThat(ClockBank.debit(SECONDS.toNanos(3), bank)).as("inside grace").isZero();
        assertThat(ClockBank.debit(SECONDS.toNanos(5), bank)).isEqualTo(SECONDS.toNanos(2));
        assertThat(ClockBank.debit(SECONDS.toNanos(999), bank)).isEqualTo(bank);
        assertThat(ClockBank.remaining(SECONDS.toNanos(999), bank)).isZero();
        assertThat(ClockBank.waitNanos(SECONDS.toNanos(3), bank)).isEqualTo(bank);
        assertThat(ClockBank.waitNanos(SECONDS.toNanos(13), bank)).isZero();
    }

    @Test
    void aCustomGraceIsHonoured() {
        long bank = SECONDS.toNanos(2);
        assertThat(ClockBank.debit(0, bank, 0)).isZero();
        assertThat(ClockBank.debit(SECONDS.toNanos(1), bank, 0)).isEqualTo(SECONDS.toNanos(1));
        assertThat(ClockBank.remaining(SECONDS.toNanos(1), bank, 0)).isEqualTo(SECONDS.toNanos(1));
        assertThat(ClockBank.waitNanos(SECONDS.toNanos(2), bank, 0)).isZero();
    }
}
