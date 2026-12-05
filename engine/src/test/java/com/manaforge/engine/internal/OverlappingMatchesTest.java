package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/** Matches share one engine and one Forge runtime. Their random streams must stay their own, even when interleaved. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class OverlappingMatchesTest {

    @Test
    void sameSeedMatchesOpenWithTheSameHandWhileOverlapping() {
        var engine = engine(new EngineTestKit.InMemoryJournal());
        var red = basicDeck("Red");
        var green = basicDeck("Green");

        List<String> solo = names(human(toPriority(engine, engine.start(match("solo", 42, red, green)))).hand());

        MatchView[] views = {
                engine.start(match("first", 42, red, green)),
                engine.start(match("second", 42, red, green)),
                engine.start(match("other", 7, red, green)),
        };
        int[] answered = new int[views.length];
        for (int round = 0; round < 10 && anyNotAtPriority(views); round++) {
            for (int i = 0; i < views.length; i++) {
                if (!atPriority(views[i])) {
                    views[i] = answerFirst(engine, views[i]);
                    answered[i]++;
                }
            }
        }

        assertThat(atPriority(views[0])).isTrue();
        assertThat(atPriority(views[1])).isTrue();
        assertThat(atPriority(views[2])).isTrue();
        // Seats with nothing to do pass by themselves, so the first stop may come after the draw: compare with the solo run.
        assertThat(solo).hasSizeGreaterThanOrEqualTo(7);
        assertThat(names(human(views[0]).hand())).hasSize(solo.size()).isEqualTo(solo);
        assertThat(names(human(views[1]).hand())).isEqualTo(solo);
        assertThat(names(human(views[2]).hand())).isNotEqualTo(solo);
        assertThat(human(views[0]).handSize()).isEqualTo(solo.size());
        assertThat(bot(views[0]).hand()).isEmpty();

        for (int i = 0; i < views.length; i++) {
            assertThat(views[i].revision()).as("choices journaled for match %d", i).isEqualTo(answered[i]);
        }
    }

    private static boolean atPriority(MatchView view) {
        return view.prompt() != null && "priority".equals(view.prompt().kind());
    }

    private static boolean anyNotAtPriority(MatchView[] views) {
        for (MatchView view : views) {
            if (!atPriority(view)) {
                return true;
            }
        }
        return false;
    }

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    private static PlayerView bot(MatchView view) {
        return view.players().get(1);
    }
}
