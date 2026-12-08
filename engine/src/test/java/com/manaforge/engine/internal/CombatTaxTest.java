package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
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
 * A tax on attacking (Sphere of Safety) is paid by the attacker's controller or the creature stays home. The prompt must say
 * which card asks for the payment, and a tax that cannot be paid must be refusable.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class CombatTaxTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal, new SphereOfSafetyFixture());

    @Test
    void anUnpayableAttackTaxNamesItsSourceAndCanBeRefused() {
        DeckSpec deck = basicDeck("Human");
        MatchView view = toPriority(engine, engine.start(match("sphere-tax", 14, deck, basicDeck("Bot"))));

        for (int step = 0; step < 20 && !"attackers".equals(view.prompt().kind()); step++) {
            OptionView pass = find(view, "pass");
            view = submit(view, pass != null ? pass : view.prompt().options().getFirst());
        }
        assertThat(view.prompt().kind()).isEqualTo("attackers");
        view = submit(view, find(view, "attack", "Grizzly Bears"));
        assertThat(view.prompt().kind()).isEqualTo("attackers");
        view = submit(view, find(view, "attack", "Attack with 1 creature"));

        assertThat(view.prompt().kind()).isEqualTo("pay_mana");
        assertThat(view.prompt().title()).contains("Sphere of Safety").contains("Grizzly Bears");
        assertThat(view.prompt().options()).extracting(OptionView::kind)
                .doesNotContain("tap_mana", "auto_pay")
                .contains("decline");
        OptionView refuse = find(view, "decline");
        assertThat(refuse.label()).contains("Grizzly Bears");

        view = submit(view, refuse);
        assertThat(view.prompt()).as("the game goes on after the tax is refused").isNotNull();
        assertThat(view.prompt().kind()).isNotEqualTo("pay_mana");

        for (int step = 0; step < 40 && view.prompt() != null; step++) {
            OptionView done = find(view, "no_attack");
            if (done == null) {
                done = find(view, "pass");
            }
            view = submit(view, done != null ? done : view.prompt().options().getFirst());
        }
        assertThat(view.players().get(1).life()).as("refusing the tax keeps the creature home").isEqualTo(20);
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static OptionView find(MatchView view, String kind) {
        return view.prompt() == null ? null
                : view.prompt().options().stream().filter(o -> kind.equals(o.kind())).findFirst().orElse(null);
    }

    private static OptionView find(MatchView view, String kind, String labelPart) {
        return view.prompt().options().stream()
                .filter(o -> kind.equals(o.kind()) && o.label().contains(labelPart)).findFirst().orElseThrow();
    }
}
