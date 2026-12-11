package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Forge's "choose a source" pool (Reverse Damage, Story Circle) mixes in section headers such as "--PERMANENTS:--" that
 * cannot be chosen. The person is offered only real sources, so the first answer settles the choice. A header answer used
 * to bring the same prompt back, and once the seat had lost, the match thread spun there holding the engine lock.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ChooseSourceTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal, new ReverseDamageFixture());

    @Test
    void aSourceChoiceOffersOnlyRealSourcesAndIsAnsweredOnce() {
        MatchView view = toPriority(engine, engine.start(match("reverse-damage", 15, basicDeck("Human"), basicDeck("Bot"))));

        view = submit(view, find(view, "Reverse Damage"));
        for (int step = 0; step < 10 && !view.prompt().title().startsWith("Choose a source"); step++) {
            OptionView pass = view.prompt().options().stream()
                    .filter(o -> "pass".equals(o.kind())).findFirst().orElse(view.prompt().options().getFirst());
            view = submit(view, pass);
        }

        assertThat(view.prompt().title()).startsWith("Choose a source");
        assertThat(view.prompt().options()).extracting(OptionView::label)
                .noneMatch(label -> label.startsWith("--"))
                .anyMatch(label -> label.contains("Grizzly Bears"));
        long sourcePrompt = view.prompt().promptId();

        view = submit(view, find(view, "Grizzly Bears"));
        assertThat(view.prompt()).isNotNull();
        assertThat(view.prompt().promptId()).isNotEqualTo(sourcePrompt);
        assertThat(view.prompt().title()).as("one answer settles the choice").doesNotStartWith("Choose a source");
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static OptionView find(MatchView view, String labelPart) {
        return view.prompt().options().stream().filter(o -> o.label().contains(labelPart)).findFirst().orElseThrow();
    }
}
