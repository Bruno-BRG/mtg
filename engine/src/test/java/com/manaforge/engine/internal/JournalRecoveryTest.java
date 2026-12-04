package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.EngineUnavailable;
import com.manaforge.engine.api.EngineTypes.JournalEntry;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A match that is not in memory is rebuilt from its journal: the same seed and choices must reach the same state. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class JournalRecoveryTest {

    private static final String ID = "recover";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void aRestartedEngineRebuildsTheSameDecisionFromTheJournal() {
        var first = engine(journal);
        MatchView view = toPriority(first, first.start(match(ID, 99, basicDeck("A"), basicDeck("B"))));
        for (int i = 0; i < 12; i++) {
            view = answerFirst(first, view);
        }

        var restarted = engine(journal);
        MatchView rebuilt = restarted.view(ID, 0);

        assertThat(rebuilt).isEqualTo(view);
        assertThat(journal.entries(ID)).hasSize((int) view.revision());

        MatchView next = answerFirst(restarted, rebuilt);
        assertThat(next.revision()).isEqualTo(view.revision() + 1);
    }

    @Test
    void aJournalEntryThatNoLongerMatchesTheGameStopsTheMatch() {
        var first = engine(journal);
        MatchView view = answerFirst(first, toPriority(first, first.start(match(ID, 99, basicDeck("A"), basicDeck("B")))));
        assertThat(view.revision()).isPositive();

        JournalEntry recorded = journal.entries(ID).get(0);
        journal.replaceEntry(ID, 0, new JournalEntry(recorded.seq(), recorded.seat(), recorded.promptId(),
                recorded.optionId(), "other|tampered|"));

        var restarted = engine(journal);
        assertThatThrownBy(() -> restarted.view(ID, 0)).isInstanceOf(EngineUnavailable.class);
        assertThat(journal.status(ID)).isEqualTo("error");
        assertThatThrownBy(() -> restarted.view(ID, 0)).isInstanceOf(EngineUnavailable.class);
    }
}
