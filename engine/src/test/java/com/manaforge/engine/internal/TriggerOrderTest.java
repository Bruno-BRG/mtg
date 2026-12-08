package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Two of the person's triggers at once: with two Soul Wardens in play, a third creature entering triggers both. The
 * person picks which resolves first, as in Arena, both resolve, and a restart replays the same game.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class TriggerOrderTest {

    private static final String ID = "trigger-order";
    private static final DeckSpec WARDENS =
            new DeckSpec("Wardens", List.of(card("Plains", 20), card("Soul Warden", 20)), List.of());

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void thePersonOrdersTwoTriggersThatGoOnTheStackTogether() {
        MatchView view = toPriority(engine, engine.start(match(ID, 7, WARDENS, basicDeck("Bot"))));
        int me = view.seat();
        for (int i = 0; i < 600 && view.prompt() != null && !ordering(view); i++) {
            view = submit(view, nextPlay(view));
        }

        assertThat(ordering(view)).as("asked which trigger resolves first").isTrue();
        assertThat(view.prompt().seat()).isEqualTo(me);
        List<OptionView> options = view.prompt().options();
        assertThat(options).hasSizeGreaterThanOrEqualTo(2).allMatch(o -> o.label().startsWith("Soul Warden: "));
        assertThat(options.stream().map(OptionView::cardId).distinct()).hasSameSizeAs(options);

        int life = life(view, me);
        view = submit(view, options.get(1));
        for (int i = 0; i < 30 && life(view, me) < life + options.size(); i++) {
            view = ordering(view) ? submit(view, view.prompt().options().getFirst()) : submit(view, pass(view));
        }
        assertThat(life(view, me)).as("every ordered trigger resolved").isGreaterThanOrEqualTo(life + options.size());

        var restarted = engine(journal);
        assertThat(restarted.view(ID, me)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    private static int life(MatchView view, int seat) {
        return view.players().stream().filter(p -> p.seat() == seat).findFirst().orElseThrow().life();
    }

    private static boolean ordering(MatchView view) {
        return view.prompt() != null && view.prompt().title().contains("resolves first");
    }

    /** Plays a land, then casts Soul Wardens, auto-pays mana, and passes otherwise. */
    private static OptionView nextPlay(MatchView view) {
        var options = view.prompt().options();
        return kind(options, "auto_pay")
                .or(() -> kind(options, "play_land"))
                .or(() -> options.stream().filter(o -> o.label().startsWith("Cast Soul Warden")).findFirst())
                .orElseGet(() -> pass(view));
    }

    private static OptionView pass(MatchView view) {
        var options = view.prompt().options();
        return kind(options, "pass").orElse(options.getFirst());
    }

    private static Optional<OptionView> kind(List<OptionView> options, String kind) {
        return options.stream().filter(o -> kind.equals(o.kind())).findFirst();
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(ID, view.seat(), view.revision(), view.prompt().promptId(), option.id());
    }
}
