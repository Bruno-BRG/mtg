package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.EngineTypes.TableAnchor;
import com.manaforge.engine.api.EngineTypes.TableLink;
import forge.game.zone.ZoneType;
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
        int bearsId = bot(view).battlefield().stream()
                .filter(card -> card.name().equals("Grizzly Bears")).findFirst().orElseThrow().id();
        var target = new TableLink("target", new TableAnchor("stack", view.stack().getFirst().id()),
                new TableAnchor("card", bearsId));
        assertThat(view.links()).containsExactly(target);
        assertThat(view.stack().getFirst().targets()).containsExactly("Grizzly Bears");

        MatchView botView = engine.view(ID, 1);
        assertThat(botView.links()).containsExactly(target);
        assertThat(botView.stack()).isEqualTo(view.stack());
        assertThat(botView.players().getFirst().hand()).isEmpty();
        assertThat(botView.prompt()).isNull();

        view = advanceUntil(view, state -> names(bot(state).graveyard()).contains("Grizzly Bears"));

        assertThat(view.status()).isNotEqualTo("error");
        assertThat(bot(view).life()).isEqualTo(20);
        assertThat(view.links()).doesNotContain(target);
    }

    @Test
    void aFaceDownTargetUsesThePublicPlaceholder() {
        var faceDownEngine = engine(journal, game -> {
            new DividedDamageFixture().arrange(game);
            game.getPlayers().get(1).getCardsIn(ZoneType.Battlefield).stream()
                    .filter(card -> card.getName().equals("Grizzly Bears")).findFirst().orElseThrow().turnFaceDown(true);
        });
        MatchView original = faceDownEngine.start(match(ID, 1, basicDeck("Human"), basicDeck("Bot")));
        MatchView view = act(faceDownEngine, original, "Cast Fire // Ice → Face-down card");
        CardView placeholder = bot(view).battlefield().stream().filter(CardView::faceDown).findFirst().orElseThrow();
        var target = new TableLink("target", new TableAnchor("stack", view.stack().getFirst().id()),
                new TableAnchor("card", placeholder.id()));
        for (int seat = 0; seat < 2; seat++) {
            MatchView seatView = faceDownEngine.view(ID, seat);
            assertThat(seatView.links()).containsExactly(target);
            assertThat(seatView.stack().getFirst().targets()).containsExactly("Face-down card");
            assertThat(seatView.stack().getFirst().description()).doesNotContain("Grizzly Bears");
            assertThat(bot(seatView).battlefield()).contains(placeholder);
        }
        assertThat(placeholder.name()).isEqualTo("Face-down card");
        assertThat(placeholder.scryfallId()).isNull();
        assertThat(placeholder.oracleText()).isNull();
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
