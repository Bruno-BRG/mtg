package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The prototype's scripted game, driven only through MatchEngine: a targeted spell, a death replaced by exile, a bot
 * turn, and the same state again after a restart.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class RestInPeaceMatchTest {

    private static final String ID = "rest-in-peace";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal, new RestInPeaceFixture());

    @Test
    void playsTheScriptedGameAndResumesItAfterRestart() {
        MatchView original = engine.start(match(ID, 1, basicDeck("Human"), basicDeck("Bot")));
        long promptId = original.prompt().promptId();

        assertThat(original.revision()).isZero();
        assertThat(original.status()).isEqualTo("waiting");
        assertThat(names(human(original).hand())).containsExactly("Rest in Peace", "Lightning Bolt");
        assertThat(bot(original).handSize()).isEqualTo(2);
        assertThat(bot(original).hand()).isEmpty();
        assertThat(original.toString()).doesNotContain("Runeclaw Bear");

        assertThatThrownBy(() -> engine.submit(ID, 0, 1, promptId, 0)).isInstanceOf(StaleChoice.class);
        assertThatThrownBy(() -> engine.submit(ID, 0, 0, promptId, 999)).isInstanceOf(IllegalChoice.class);
        assertThat(engine.view(ID, 0)).isEqualTo(original);

        MatchView cast = act(engine, original, "Cast Rest in Peace");
        assertThat(cast.revision()).isEqualTo(1);
        assertThatThrownBy(() -> engine.submit(ID, 0, original.revision(), promptId, 0)).isInstanceOf(StaleChoice.class);

        MatchView view = advanceUntil(cast, state -> exiled(state, 1).contains("Elvish Mystic"));
        assertThat(names(human(view).battlefield())).contains("Rest in Peace");
        assertThat(bot(view).graveyard()).isEmpty();
        assertThat(labels(view)).contains("Cast Lightning Bolt → Forge bot");

        view = act(engine, view, "Cast Lightning Bolt → Grizzly Bears");
        view = advanceUntil(view, state -> exiled(state, 1).contains("Grizzly Bears"));
        assertThat(bot(view).graveyard()).isEmpty();
        assertThat(bot(view).life()).isEqualTo(20);
        assertThat(exiled(view, 0)).contains("Lightning Bolt");

        view = advanceUntil(view, state -> names(bot(state).battlefield()).contains("Runeclaw Bear"));
        assertThat(bot(view).hand()).isEmpty();

        var restarted = engine(journal, new RestInPeaceFixture());
        assertThat(restarted.view(ID, 0)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);

        MatchView next = act(restarted, view, "Pass priority");
        assertThat(next.revision()).isEqualTo(view.revision() + 1);
    }

    private MatchView advanceUntil(MatchView start, Predicate<MatchView> done) {
        MatchView view = start;
        for (int i = 0; i < 25 && !done.test(view); i++) {
            view = act(engine, view, "Pass priority");
        }
        assertThat(done.test(view)).as("the scripted state was reached").isTrue();
        return view;
    }

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    private static PlayerView bot(MatchView view) {
        return view.players().get(1);
    }

    private static List<String> exiled(MatchView view, int seat) {
        return names(view.players().get(seat).exile());
    }
}
