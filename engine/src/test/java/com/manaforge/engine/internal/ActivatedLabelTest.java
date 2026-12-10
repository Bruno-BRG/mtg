package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * An activated ability's label names its card. Forge's ability text says CARDNAME, which a seat must not read.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ActivatedLabelTest {

    private static final String LAND = "Play Mutavault";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void anActivatedAbilityNamesItsCardInsteadOfCardname() {
        DeckSpec lands = new DeckSpec("Mutavaults", List.of(card("Mutavault", 40)), List.of());
        MatchView view = engine.start(match("activated-label", 3, lands, basicDeck("Bot")));
        for (int i = 0; i < 10 && view.prompt() != null && !"priority".equals(view.prompt().kind()); i++) {
            view = answerFirst(engine, view);
        }

        // Two untapped Mutavaults let the first one's animate ability be offered next to its mana ability.
        List<String> seen = new ArrayList<>();
        for (int step = 0; step < 300 && !view.finished() && view.turn() <= 4 && view.prompt() != null; step++) {
            boolean myMain = view.activeSeat() == view.seat() && view.phase().startsWith("MAIN")
                    && "priority".equals(view.prompt().kind());
            if (myMain) {
                seen.addAll(labels(view));
                if (labels(view).contains(LAND)) {
                    view = act(engine, view, LAND);
                    continue;
                }
            }
            view = answerFirst(engine, view);
        }

        assertThat(seen).as("the labels seen on the way").anyMatch(label -> label.startsWith("Activate Mutavault · "));
        assertThat(seen).as("no label keeps the placeholder").noneMatch(label -> label.contains("CARDNAME"));
    }
}
