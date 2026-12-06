package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Divided damage (Fire) cast at one target. Forge resolves it from a share recorded for each target; without the share
 * the damage step unboxes a null and the match stops with an engine error.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class DividedDamageMatchTest {

    private static final String ID = "divided-damage";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal, new DividedDamageFixture());

    @Test
    void fireResolvesItsDamageOnTheOneTargetChosen() {
        MatchView original = engine.start(match(ID, 1, basicDeck("Human"), basicDeck("Bot")));

        MatchView view = act(engine, original, "Cast Fire // Ice → Grizzly Bears");
        view = advanceUntil(view, state -> names(bot(state).graveyard()).contains("Grizzly Bears"));

        assertThat(view.status()).isNotEqualTo("error");
        assertThat(bot(view).life()).isEqualTo(20);
    }

    private MatchView advanceUntil(MatchView start, Predicate<MatchView> done) {
        MatchView view = start;
        for (int i = 0; i < 25 && !done.test(view); i++) {
            view = act(engine, view, "Pass priority");
        }
        assertThat(done.test(view)).as("Fire resolved and the bears died").isTrue();
        return view;
    }

    private static PlayerView bot(MatchView view) {
        return view.players().get(1);
    }
}
