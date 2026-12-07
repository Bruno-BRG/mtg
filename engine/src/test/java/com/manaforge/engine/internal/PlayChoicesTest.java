package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.option;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/** Choices a person makes while playing: cancelling a target, and holding priority with full control. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class PlayChoicesTest {

    private static final DeckSpec BOLTS =
            new DeckSpec("Bolts", List.of(card("Mountain", 20), card("Lightning Bolt", 20)), List.of());

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    /** Plays a Mountain each turn and passes until Lightning Bolt is cast, so the target prompt is what comes back. */
    private MatchView castBolt(String id) {
        MatchView view = toPriority(engine, engine.start(match(id, 5, BOLTS, basicDeck("Bot"))));
        for (int i = 0; i < 200 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind())) {
                var cast = view.prompt().options().stream()
                        .filter(o -> "cast".equals(o.kind()) && o.label().startsWith("Cast Lightning Bolt")).findFirst();
                if (cast.isPresent()) {
                    return submit(view, cast.get());
                }
                var land = view.prompt().options().stream().filter(o -> "play_land".equals(o.kind())).findFirst();
                if (land.isPresent()) {
                    view = submit(view, land.get());
                    continue;
                }
            }
            view = answerFirst(engine, view);
        }
        throw new AssertionError("Lightning Bolt was never cast");
    }

    @Test
    void cancellingTheTargetCastsNothingAndTheCardStaysInHand() {
        MatchView view = castBolt("cancel-target");
        assertThat(view.prompt().kind()).isEqualTo("target");

        view = submit(view, option(view, "Cancel").orElseThrow());

        assertThat(view.prompt().kind()).isEqualTo("priority");
        assertThat(view.stack()).isEmpty();
        var me = view.players().getFirst();
        assertThat(me.hand()).extracting(CardView::name).contains("Lightning Bolt");
        assertThat(me.battlefield().stream().filter(c -> c.name().equals("Mountain")).filter(CardView::tapped)).isEmpty();
    }

    @Test
    void fullControlAsksTheSeatAtEveryStepItHoldsPriority() {
        DeckSpec forests = new DeckSpec("Forests", List.of(card("Forest", 40)), List.of());
        MatchView view = toPriority(engine, engine.start(match("full-control", 7, forests, basicDeck("Bot"))));
        assertThat(labels(view)).contains("Full control: off");

        view = submit(view, option(view, "Full control: off").orElseThrow());
        assertThat(view.prompt().kind()).isEqualTo("priority");
        assertThat(labels(view)).contains("Full control: on");

        Set<String> phases = new HashSet<>();
        for (int i = 0; i < 40 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind())) {
                phases.add(view.phase());
            }
            view = answerFirst(engine, view);
        }
        assertThat(phases).as("steps where the seat was asked with full control on").hasSizeGreaterThanOrEqualTo(4);
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }
}
