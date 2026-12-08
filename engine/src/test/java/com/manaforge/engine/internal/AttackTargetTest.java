package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CombatLine;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Whom an attacker attacks: the player or a planeswalker. The view must say which, and the question must offer the player
 * first. A choice that is no choice (a "Chooser" with only yourself in it) must not be asked at all.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class AttackTargetTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();

    @Test
    void aPlaneswalkerAttackNamesTheWalkerAndTheQuestionOffersThePlayerFirst() {
        ForgeMatchEngine engine = engine(journal, new PlaneswalkerAttackFixture());
        DeckSpec deck = basicDeck("Human");
        MatchView view = toPriority(engine, engine.start(match("pw-attack", 14, deck, basicDeck("Bot"))));
        view = pass(engine, view, "attackers");

        view = submit(engine, view, option(view, "attack", "Grizzly Bears"));
        assertThat(view.prompt().kind()).isEqualTo("target");
        assertThat(view.prompt().title()).endsWith(": whom?");
        assertThat(view.prompt().options().get(0).label()).as("the player is the first answer").isEqualTo("Forge bot");
        OptionView walker = view.prompt().options().stream()
                .filter(o -> o.label().startsWith("Jace Beleren")).findFirst().orElseThrow();
        assertThat(walker.cardId()).isNotNull();

        view = submit(engine, view, walker);
        CombatLine line = view.combat().get(0);
        assertThat(line.defenderSeat()).isEqualTo(1);
        assertThat(line.defenderCardId()).as("the line names the planeswalker it attacks").isEqualTo(walker.cardId());
    }

    @Test
    void anAttackOnThePlayerNamesNoPlaneswalker() {
        ForgeMatchEngine engine = engine(journal, new PlaneswalkerAttackFixture());
        DeckSpec deck = basicDeck("Human");
        MatchView view = toPriority(engine, engine.start(match("pw-player", 15, deck, basicDeck("Bot"))));
        view = pass(engine, view, "attackers");

        view = submit(engine, view, option(view, "attack", "Grizzly Bears"));
        view = submit(engine, view, view.prompt().options().get(0));

        assertThat(view.combat()).isNotEmpty();
        assertThat(view.combat().get(0).defenderSeat()).isEqualTo(1);
        assertThat(view.combat().get(0).defenderCardId()).isNull();
    }

    @Test
    void aChooserWithOnlyYourselfInItIsNotAsked() {
        ForgeMatchEngine engine = engine(journal);
        DeckSpec bats = new DeckSpec("Bats", List.of(card("Swamp", 20), card("Deep-Cavern Bat", 20)), List.of());
        DeckSpec other = new DeckSpec("Spells",
                List.of(card("Forest", 20), card("Grizzly Bears", 10), card("Enter the Infinite", 10)), List.of());
        MatchView view = engine.start(matchSeats("chooser", 7, List.of(person("Frykits", bats), person("Sefoda", other))));
        boolean casted = false;
        boolean sawCardChoice = false;
        for (int step = 0; step < 300 && !sawCardChoice; step++) {
            MatchView first = engine.view("chooser", 0);
            view = first.prompt() != null ? first : engine.view("chooser", 1);
            if (view.prompt() == null) {
                break;
            }
            int seat = view.prompt().seat();
            OptionView answer = view.prompt().options().get(0);
            String kind = view.prompt().kind();
            if (seat == 0 && "priority".equals(kind)) {
                for (OptionView option : view.prompt().options()) {
                    if (option.label().startsWith("Play Swamp")) {
                        answer = option;
                    }
                }
                for (OptionView option : view.prompt().options()) {
                    if (!casted && option.label().startsWith("Cast Deep-Cavern Bat")) {
                        answer = option;
                        casted = true;
                        break;
                    }
                }
            } else if (seat == 0 && "target".equals(kind)) {
                answer = view.prompt().options().stream().filter(o -> "Sefoda".equals(o.label())).findFirst().orElse(answer);
            }
            if (casted) {
                assertThat(kind).as("nobody is asked to choose among themselves alone").isNotEqualTo("choose_player");
            }
            sawCardChoice = casted && seat == 0 && "choose_card".equals(kind);
            if (!sawCardChoice) {
                engine.submit(view.matchId(), seat, view.revision(), view.prompt().promptId(), answer.id());
            }
        }
        assertThat(sawCardChoice).as("the hand of the opponent is offered right after the target").isTrue();
    }

    private static MatchView pass(ForgeMatchEngine engine, MatchView start, String untilKind) {
        MatchView view = start;
        for (int step = 0; step < 20 && !untilKind.equals(view.prompt().kind()); step++) {
            OptionView pass = view.prompt().options().stream().filter(o -> "pass".equals(o.kind())).findFirst().orElse(null);
            view = submit(engine, view, pass != null ? pass : view.prompt().options().get(0));
        }
        assertThat(view.prompt().kind()).isEqualTo(untilKind);
        return view;
    }

    private static MatchView submit(ForgeMatchEngine engine, MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static OptionView option(MatchView view, String kind, String labelPart) {
        return view.prompt().options().stream()
                .filter(o -> kind.equals(o.kind()) && o.label().contains(labelPart)).findFirst().orElseThrow();
    }
}
