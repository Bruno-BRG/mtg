package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.tutorial.Tutorial;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.untilPrompt;
import static org.assertj.core.api.Assertions.assertThat;

/** The tutorial's fixed deal has what its lessons talk about, and someone who follows them wins. */
@Timeout(value = 5, unit = TimeUnit.MINUTES)
class TutorialTest {

    @Test
    void theDealTeachesEveryLessonAndFollowingThemWins() {
        Played game = play(Tutorial.SEED);

        assertThat(game.openingHand).contains("Forest", "Kalonian Tusker", "Giant Growth");
        assertThat(game.openingHand.stream().filter("Forest"::equals).count()).isBetween(2L, 4L);
        assertThat(game.kinds).contains("mulligan", "priority", "pay_mana", "attackers", "blockers", "target");
        assertThat(game.landTurns).as("a land for each of the first turns").isGreaterThanOrEqualTo(4);
        assertThat(game.last.finished()).isTrue();
        assertThat(game.last.winnerSeat()).isZero();
        assertThat(game.last.turn()).isBetween(8, 24);
    }

    static final class Played {
        List<String> openingHand;
        final List<String> kinds = new ArrayList<>();
        int landTurns;
        MatchView last;
    }

    /** Plays as the lessons say: a land, the creatures the mana pays for, attack with what is ready, one block. */
    static Played play(long seed) {
        var engine = engine(new EngineTestKit.InMemoryJournal());
        String id = "tutorial-" + seed;
        var game = new Played();
        MatchView view = untilPrompt(engine, engine.start(new MatchSpec(id, "table-" + id, seed, Tutorial.seats("You"))));
        for (int i = 0; i < 400 && !view.finished(); i++) {
            String kind = view.prompt().kind();
            if (!game.kinds.contains(kind)) {
                game.kinds.add(kind);
            }
            if (kind.equals("mulligan") && game.openingHand == null) {
                game.openingHand = names(hand(view));
            }
            OptionView option = pick(view);
            if (option.kind().equals("play_land") && view.turn() <= 8) {
                game.landTurns++;
            }
            view = engine.submit(id, 0, view.revision(), view.prompt().promptId(), option.id());
        }
        game.last = view;
        engine.release(id);
        return game;
    }

    private static List<CardView> hand(MatchView view) {
        return view.players().get(0).hand();
    }

    private static OptionView pick(MatchView view) {
        boolean fighting = view.combat().stream().anyMatch(line -> line.defenderSeat() == 1);
        List<OptionView> options = view.prompt().options().stream()
                .filter(option -> fighting || !"Cast Giant Growth".equals(option.label()))
                .toList();
        boolean spellToAnswer = !view.stack().isEmpty();
        List<String> wanted = switch (view.prompt().kind()) {
            case "priority" -> spellToAnswer ? List.of("pass") : List.of("play_land", "cast", "pass");
            case "attackers" -> List.of("attack", "attack_pile", "no_attack");
            case "blockers" -> List.of("block", "block_pile", "no_block");
            case "pay_mana" -> List.of("auto_pay");
            default -> List.of();
        };
        for (String kind : wanted) {
            for (OptionView option : options) {
                if (option.kind().equals(kind)) {
                    return option;
                }
            }
        }
        return options.getFirst();
    }
}
