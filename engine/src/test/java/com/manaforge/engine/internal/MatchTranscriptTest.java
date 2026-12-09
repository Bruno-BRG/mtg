package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineTypes.LogLine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The full log a finished match keeps for its replay and export, read through MatchEngine. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class MatchTranscriptTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void aMatchStillGoingHasNoLogYet() {
        ForgeMatchEngine engine = engine(journal);
        toPriority(engine, engine.start(match("transcript-open", 21L, basicDeck("Mine"), basicDeck("Bot"))));

        assertThatThrownBy(() -> engine.transcript("transcript-open", 0)).isInstanceOf(EngineUnavailable.class);
    }

    @Test
    void theFullLogEndsWithTheLogTheFinishedViewCarries() {
        ForgeMatchEngine engine = engine(journal);
        toPriority(engine, engine.start(match("transcript-tail", 22L, basicDeck("Mine"), basicDeck("Bot"))));

        var finished = engine.concede("transcript-tail", 0);
        List<LogLine> full = engine.transcript("transcript-tail", 0);

        assertThat(finished.finished()).isTrue();
        assertThat(full).isNotEmpty();
        assertThat(full.subList(full.size() - finished.log().size(), full.size())).isEqualTo(finished.log());
    }

    @Test
    void aMatchRebuiltFromItsJournalHasTheSameLog() {
        ForgeMatchEngine first = engine(journal);
        toPriority(first, first.start(match("transcript-replay", 23L, basicDeck("Mine"), basicDeck("Bot"))));
        first.concede("transcript-replay", 0);
        List<LogLine> original = first.transcript("transcript-replay", 0);

        ForgeMatchEngine restarted = engine(journal);

        assertThat(restarted.transcript("transcript-replay", 0)).isEqualTo(original);
    }
}
