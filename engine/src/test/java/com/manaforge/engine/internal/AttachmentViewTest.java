package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * What the table needs to draw an Equipment on its creature: the Equipment names the permanent it is attached to, and
 * the creature reports the keywords it has now, the granted ones included. Both are public, so every seat sees them.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class AttachmentViewTest {

    private static final int MAX_STEPS = 400;

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void anEquipmentNamesItsCreatureAndTheCreatureShowsTheTrampleItGives() {
        // Samurai's Katana: job select makes a 1/1 Hero token and attaches to it; the Hero gets +2/+2, trample and haste.
        DeckSpec mine = new DeckSpec("Katana", List.of(card("Mountain", 22), card("Samurai's Katana", 4)), List.of());
        MatchView view = toPriority(engine, engine.start(match("attachment-view", 5, mine, basicDeck("Bot"))));

        // The token and the attachment come from one trigger, but a view can fall between them (a prompt mid-resolution).
        view = answerUntil(view, state -> find(state, "Hero Token") != null && find(state, "Samurai's Katana") != null
                && find(state, "Samurai's Katana").attachedTo() != null);

        for (MatchView seen : List.of(view, engine.view(view.matchId(), 1))) {
            CardView katana = find(seen, "Samurai's Katana");
            CardView hero = find(seen, "Hero Token");
            assertThat(katana.attachedTo()).as("the Equipment names the creature it is on").isEqualTo(hero.id());
            assertThat(hero.attachedTo()).as("a creature is attached to nothing").isNull();
            assertThat(hero.keywords()).as("the keywords the Equipment grants").contains("trample", "haste");
            assertThat(hero.oracleText()).as("none of it is printed on the token").isNullOrEmpty();
            assertThat(hero.stats()).isEqualTo("3/3");
        }
        assertThat(view.players().get(0).hand()).allMatch(card -> card.attachedTo() == null);
    }

    /** Plays lands and casts the Katana, passing priority otherwise, until done holds. */
    private MatchView answerUntil(MatchView start, Predicate<MatchView> done) {
        MatchView view = start;
        for (int step = 0; step < MAX_STEPS && view.prompt() != null && !done.test(view); step++) {
            view = engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), answer(view).id());
        }
        assertThat(done.test(view)).as("the Katana and its Hero reached the battlefield").isTrue();
        return view;
    }

    private static OptionView answer(MatchView view) {
        return view.prompt().options().stream()
                .filter(option -> option.label().startsWith("Cast "))
                .findFirst()
                .or(() -> view.prompt().options().stream()
                        .filter(option -> "play_land".equals(option.kind())).findFirst())
                .or(() -> view.prompt().options().stream()
                        .filter(option -> "Pass priority".equals(option.label())).findFirst())
                .orElseGet(() -> view.prompt().options().get(0));
    }

    private static CardView find(MatchView view, String name) {
        return view.players().get(0).battlefield().stream()
                .filter(card -> card.name().equals(name))
                .findFirst()
                .orElse(null);
    }
}
