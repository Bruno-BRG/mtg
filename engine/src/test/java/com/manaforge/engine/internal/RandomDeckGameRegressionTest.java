package com.manaforge.engine.internal;

import static org.assertj.core.api.Assertions.assertThat;

import forge.deck.Deck;
import forge.item.PaperCard;
import forge.model.FModel;
import forge.util.AITimeoutTracker;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/**
 * Games between generated decks that once spun forever. Seed 1171 hung in Forge's EffectAi, in a loop that skipped its
 * own advance. The game must now end on its own: it runs on its own thread with a hard limit, so a hang fails this
 * test instead of blocking the suite.
 */
class RandomDeckGameRegressionTest {

    @Test
    @Timeout(value = 5, unit = TimeUnit.MINUTES, threadMode = Timeout.ThreadMode.SEPARATE_THREAD)
    void seed1171EndsOnItsOwnWithoutTheBackstop() {
        EngineTestKit.runtime();
        AITimeoutTracker.setFixedWork(true);
        Predicate<PaperCard> modern = FModel.getFormats().get("Modern").getFilterPrinted();
        Deck[] decks = PositionRecorder.randomDecks(1171, modern);

        int winner = BotArena.play(1171, BotSettings.BASIC, decks[0], BotSettings.BASIC, decks[1], null);

        assertThat(winner).as("winning seat, or -1 for a draw at the end").isBetween(-1, 1);
    }
}
