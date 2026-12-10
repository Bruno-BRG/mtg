package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.DungeonRoom;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Venturing into a dungeon: every seat sees the dungeon's whole map and the room its explorer is in, and the person picks
 * the next room from the rooms the current one leads to.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class DungeonTest {

    private static final String MINE = "Lost Mine of Phandelver";

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void theMapIsPublicAndThePersonChoosesTheNextRoom() {
        DeckSpec deck = new DeckSpec("Fates", List.of(card("Swamp", 18), card("Fates' Reversal", 22)), List.of());
        MatchView view = play(engine.start(match("dungeon", 4, deck, basicDeck("Bot"))),
                state -> state.prompt() != null && "room".equals(state.prompt().kind()));

        assertThat(view.prompt().title()).isEqualTo("Venture into " + MINE + ": choose the next room");
        assertThat(view.prompt().options()).extracting(OptionView::kind).containsOnly("room");
        assertThat(view.prompt().options()).extracting(OptionView::label).containsExactly("Goblin Lair", "Mine Tunnels");

        var explorer = view.players().get(0);
        assertThat(explorer.dungeon()).isEqualTo(MINE);
        assertThat(explorer.dungeonRoom()).isEqualTo("Cave Entrance");
        assertThat(explorer.dungeonRooms()).hasSize(7);
        DungeonRoom entrance = explorer.dungeonRooms().get(0);
        assertThat(entrance.name()).isEqualTo("Cave Entrance");
        assertThat(entrance.text()).isEqualTo("Scry 1.");
        assertThat(entrance.next()).containsExactly("Goblin Lair", "Mine Tunnels");
        assertThat(explorer.dungeonRooms().get(6).next()).as("the last room leads nowhere").isEmpty();

        var seenByBot = engine.view("dungeon", 1).players().get(0);
        assertThat(seenByBot.dungeonRoom()).as("the room is public").isEqualTo("Cave Entrance");
        assertThat(seenByBot.dungeonRooms()).isEqualTo(explorer.dungeonRooms());

        MatchView asked = view;
        assertThatThrownBy(() -> engine.submit("dungeon", 0, asked.revision(), asked.prompt().promptId(), 7))
                .as("no such room was offered").isInstanceOf(IllegalChoice.class);
        OptionView tunnels = view.prompt().options().get(1);
        view = engine.submit("dungeon", 0, view.revision(), view.prompt().promptId(), tunnels.id());
        assertThatThrownBy(() -> engine.submit("dungeon", 0, asked.revision(), asked.prompt().promptId(), 0))
                .as("the room was chosen already").isInstanceOf(StaleChoice.class);

        view = settle(view);
        assertThat(view.players().get(0).dungeonRoom()).isEqualTo("Mine Tunnels");
        assertThat(view.stack()).as("the room's ability waits on the stack")
                .anySatisfy(item -> {
                    assertThat(item.name()).isEqualTo(MINE);
                    assertThat(item.description()).contains("Treasure");
                });
        for (int step = 0; step < 10 && !view.stack().isEmpty(); step++) {
            view = settle(engine.submit("dungeon", 0, view.revision(), view.prompt().promptId(), 0));
        }
        assertThat(view.players().get(0).battlefield()).as("Mine Tunnels makes a Treasure")
                .anySatisfy(card -> assertThat(card.name()).startsWith("Treasure"));
        assertThat(engine(journal).view("dungeon", 0).players().get(0).dungeonRoom())
                .as("the journal replays the room chosen").isEqualTo("Mine Tunnels");
    }

    /**
     * Plays a land each turn, casts Fates' Reversal whenever it can, picks the Lost Mine when asked for a dungeon and
     * answers anything else with its first option, until the view satisfies done.
     */
    private MatchView play(MatchView start, Predicate<MatchView> done) {
        MatchView view = settle(start);
        for (int step = 0; step < 400; step++) {
            if (done.test(view)) {
                return view;
            }
            List<OptionView> options = view.prompt().options();
            boolean priority = "priority".equals(view.prompt().kind());
            OptionView answer = options.stream().filter(o -> o.label().equals(MINE)).findFirst()
                    .or(() -> options.stream().filter(o -> o.kind().equals("keep") || o.kind().equals("play_land")
                            || o.kind().equals("auto_pay") || o.label().startsWith("Cast Fates' Reversal")).findFirst())
                    .or(() -> priority
                            ? options.stream().filter(o -> o.kind().equals("pass")).findFirst()
                            : java.util.Optional.empty())
                    .orElse(options.get(0));
            view = settle(engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), answer.id()));
        }
        throw new AssertionError("The scenario did not reach the expected prompt");
    }

    private MatchView settle(MatchView from) {
        MatchView view = from;
        while (view.prompt() == null && !view.finished()) {
            MatchView last = view;
            view = engine.awaitChange(last.matchId(), 0, last.frame(), Duration.ofMinutes(1))
                    .orElseThrow(() -> new AssertionError("No step after frame " + last.frame()));
        }
        return view;
    }
}
