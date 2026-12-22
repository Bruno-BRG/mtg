package com.manaforge.engine.internal;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WinChancesTest {

    @Test
    void thePercentsFollowTheOddsAndAddUpToAHundred() {
        assertThat(WinChances.percents(new double[] {1, 1, 1})).containsExactly(34, 33, 33);
        assertThat(WinChances.percents(new double[] {1, 3})).containsExactly(25, 75);
        assertThat(WinChances.percents(new double[] {1, 0, 1, 0})).containsExactly(50, 0, 50, 0);
        assertThat(WinChances.percents(new double[] {1, 0.0001})).containsExactly(100, 0);
    }
}
