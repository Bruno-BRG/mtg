package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static com.manaforge.engine.internal.EngineTestKit.untilPrompt;
import static org.assertj.core.api.Assertions.assertThat;

/** "Let the bot play this turn": offered only in a solo playtest, last, and the game replays from the journal. */
@Timeout(value = 5, unit = TimeUnit.MINUTES)
class AutopilotTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    private static Optional<OptionView> autopilot(MatchView view) {
        return view.prompt() == null ? Optional.empty()
                : view.prompt().options().stream().filter(o -> "autopilot".equals(o.kind())).findFirst();
    }

    /** Takes priority answers until one on the seat's own turn offers the autopilot. */
    private MatchView toOffer(ForgeMatchEngine engine, MatchView from) {
        MatchView view = toPriority(engine, from);
        for (int i = 0; i < 60 && autopilot(view).isEmpty(); i++) {
            view = engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), 0);
            if (view.prompt() == null) {
                view = untilPrompt(engine, view);
            }
        }
        return view;
    }

    @Test
    void theBotPlaysTheSeatUntilItsNextTurnAndTheJournalReplaysIt() {
        var engine = engine(journal);
        MatchView view = toOffer(engine, engine.start(match("autopilot", 21, basicDeck("Me"), basicDeck("Bot"))));
        OptionView offer = autopilot(view).orElseThrow();
        assertThat(view.prompt().options().getLast().kind()).as("appended after every other answer")
                .isEqualTo("autopilot");
        assertThat(offer.label()).isEqualTo("Let the bot play this turn");
        int turnBefore = view.turn();

        view = engine.submit("autopilot", 0, view.revision(), view.prompt().promptId(), offer.id());
        if (view.prompt() == null) {
            view = untilPrompt(engine, view);
        }
        assertThat(view.turn()).as("control came back no sooner than the seat's next turn").isGreaterThanOrEqualTo(
                turnBefore + 2);
        assertThat(view.activeSeat()).isZero();

        var restarted = engine(journal);
        MatchView rebuilt = restarted.view("autopilot", 0);
        assertThat(rebuilt).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    @Test
    void aTableWithAnotherPersonNeverOffersIt() {
        var engine = engine(journal);
        engine.start(matchSeats("autopilot-pvp", 22, List.of(person("A", basicDeck("A")), person("B", basicDeck("B")))));
        int seen = 0;
        for (int i = 0; i < 40; i++) {
            MatchView first = engine.view("autopilot-pvp", 0);
            Integer owing = first.waitingSeat();
            if (owing == null) {
                break;
            }
            MatchView view = engine.view("autopilot-pvp", owing);
            assertThat(view.prompt()).isNotNull();
            assertThat(autopilot(view)).as("no bot may play for a seat while another person sits").isEmpty();
            seen++;
            engine.submit("autopilot-pvp", owing, view.revision(), view.prompt().promptId(), 0);
        }
        assertThat(seen).isGreaterThan(3);
    }
}
