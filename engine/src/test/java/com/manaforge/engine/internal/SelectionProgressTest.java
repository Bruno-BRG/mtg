package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.Selection;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** The progress a multi-pick prompt reports: how many are chosen, how many are needed and how many are allowed. */
class SelectionProgressTest {

    @Test
    void discardingTwoReportsOneMoreAfterTheFirst() {
        assertThat(HumanController.selection(0, 2, 2, 5)).isEqualTo(new Selection(0, 2, 2));
        assertThat(HumanController.selection(1, 2, 2, 4)).isEqualTo(new Selection(1, 2, 2));
    }

    @Test
    void theMostIsCappedByWhatIsLeftToPick() {
        // Up to five targets, but only three candidates: at most three can be chosen.
        assertThat(HumanController.selection(0, 1, 5, 3)).isEqualTo(new Selection(0, 1, 3));
        // An unbounded "any number" becomes the number of cards offered.
        assertThat(HumanController.selection(2, 0, Integer.MAX_VALUE, 4)).isEqualTo(new Selection(2, 0, 6));
    }

    @Test
    void aSinglePickHasNoCounter() {
        assertThat(HumanController.selection(0, 1, 1, 7)).isNull();
        assertThat(HumanController.selection(0, 0, 3, 1)).isNull();
    }

    @Test
    void theMinimumNeverExceedsWhatCanBeChosen() {
        assertThat(HumanController.selection(0, 4, 4, 2)).isEqualTo(new Selection(0, 2, 2));
    }
}
