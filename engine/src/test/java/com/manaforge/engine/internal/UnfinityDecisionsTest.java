package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unfinity/Unstable decisions that Forge used to answer with its AI for a person's seat. Each test drives a real casual
 * match and shows that the seat is asked. Sticker sheets, contraptions, attractions and Planechase are out of scope: the
 * match spec carries none of those deck sections and cannot start a planar game.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class UnfinityDecisionsTest {

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    // ---- Sectors (Space Beleren) ----

    @Test
    void assigningSectorsAndChoosingOneIsThePersonsChoice() {
        DeckSpec human = deck("Sectors", List.of(card("Plains", 11), card("Island", 10),
                card("Space Beleren", 2), card("Savannah Lions", 2), card("Silvercoat Lion", 2)));
        boolean[] activated = {false};
        MatchView view = start("sector", 51, human, landDeck("Bot"));

        view = advance(view, v -> promptIs(v, "other") && "Choose a sector".equals(v.prompt().title()), v -> {
            if (promptIs(v, "priority")) {
                OptionView land = firstOfKind(v, "play_land");
                if (land != null) {
                    return land.label();
                }
                if (!onBattlefield(v, 0, "Savannah Lions")) {
                    return firstStartingWith(v, "Cast Savannah Lions");
                }
                if (!onBattlefield(v, 0, "Silvercoat Lion")) {
                    return firstStartingWith(v, "Cast Silvercoat Lion");
                }
                if (!onBattlefield(v, 0, "Space Beleren")) {
                    return firstStartingWith(v, "Cast Space Beleren");
                }
                if (!activated[0]) {
                    String minus = firstContaining(v, "Put a +1/+1 counter on each creature in the sector");
                    if (minus != null) {
                        activated[0] = true;
                    }
                    return minus;
                }
                return null;
            }
            // The state-based action asks the controller to assign each creature without a sector.
            if (promptIs(v, "other") && v.prompt().title().contains("belong to")) {
                return v.prompt().title().contains("Savannah Lions") ? "Alpha" : "Beta";
            }
            return null;
        });

        assertThat(labels(view)).as("the effect's own sector choice offers all three sectors")
                .contains("Alpha", "Beta", "Gamma");
        view = choose(view, "Beta");
        view = advance(view, v -> v.prompt() == null || promptIs(v, "priority"), v -> null);

        CardView silvercoat = cardNamed(player(view, 0).battlefield(), "Silvercoat Lion");
        assertThat(silvercoat).as("the Lion in the chosen sector").isNotNull();
        assertThat(silvercoat.counters()).as("the chosen sector got the counter").contains("+1/+1 x1");
        CardView savannah = cardNamed(player(view, 0).battlefield(), "Savannah Lions");
        assertThat(savannah).isNotNull();
        assertThat(savannah.counters()).as("the creature in the other sector did not").isEmpty();
    }

    // ---- Rerolling dice (Monitor Monitor) ----

    @Test
    void rerollingDiceIsThePersonsChoice() {
        DeckSpec human = deck("Reroll", List.of(card("Island", 12), card("Forest", 12),
                card("Monitor Monitor", 2), card("Centaur of Attention", 3)));
        MatchView view = start("reroll", 53, human, landDeck("Bot"));

        view = advance(view, v -> promptIs(v, "other") && v.prompt().title().contains("Choose dice to reroll"), v -> {
            if (promptIs(v, "priority")) {
                OptionView land = firstOfKind(v, "play_land");
                if (land != null) {
                    return land.label();
                }
                if (!onBattlefield(v, 0, "Monitor Monitor")) {
                    return firstStartingWith(v, "Cast Monitor Monitor");
                }
                if (!onBattlefield(v, 0, "Centaur of Attention") && untappedLands(v, 0) >= 6) {
                    return firstStartingWith(v, "Cast Centaur of Attention");
                }
                return null;
            }
            return null;
        });

        assertThat(labels(view)).as("the reroll is optional and names the rolled dice")
                .contains("Keep the rolls").anyMatch(label -> label.startsWith("Reroll a "));
        String die = labels(view).stream().filter(label -> label.startsWith("Reroll a ")).findFirst().orElseThrow();
        view = choose(view, die);

        view = advance(view, v -> promptIs(v, "pay_mana"), v -> {
            if (promptIs(v, "other") && v.prompt().title().contains("Choose dice to reroll")) {
                return "Reroll the chosen dice";
            }
            return null;
        });

        assertThat(view.prompt().kind()).as("the reroll costs {1}, so mana is asked before the dice are rolled again")
                .isEqualTo("pay_mana");
        view = choose(view, "Auto pay");
        view = advance(view, v -> v.prompt() == null || promptIs(v, "priority"), v -> null);

        assertThat(journal.entries("reroll"))
                .as("the reroll was the person's answer, not the AI's")
                .anyMatch(entry -> entry.optionKey().equals("confirm|Reroll the chosen dice|"));
        assertThat(view.prompt()).as("the match goes on after the reroll").isNotNull();
    }

    // ---- Modifying a die result (Xenosquirrels) ----

    @Test
    void modifyingADiceRollAsksForTheRollAndTheDirection() {
        DeckSpec human = deck("Modify", List.of(card("Swamp", 12), card("Forest", 12),
                card("Xenosquirrels", 2), card("Centaur of Attention", 3)));
        MatchView view = start("modify", 54, human, landDeck("Bot"));

        view = advance(view, v -> promptIs(v, "other") && v.prompt().title().contains("Choose a roll to modify"), v -> {
            if (promptIs(v, "priority")) {
                OptionView land = firstOfKind(v, "play_land");
                if (land != null) {
                    return land.label();
                }
                if (!onBattlefield(v, 0, "Xenosquirrels")) {
                    return firstStartingWith(v, "Cast Xenosquirrels");
                }
                if (!onBattlefield(v, 0, "Centaur of Attention") && untappedLands(v, 0) >= 5) {
                    return firstStartingWith(v, "Cast Centaur of Attention");
                }
                return null;
            }
            return null;
        });

        assertThat(labels(view)).as("the modification is optional and names the rolled dice")
                .contains("Keep the rolls").anyMatch(label -> label.startsWith("Modify a roll of "));
        String die = labels(view).stream()
                .filter(label -> label.startsWith("Modify a roll of ")).findFirst().orElseThrow();
        view = choose(view, die);

        view = advance(view, v -> promptIs(v, "confirm") && v.prompt().title().contains("Increase or decrease"), v -> {
            if (promptIs(v, "choose_card") && v.prompt().title().contains("modify die result")) {
                return firstStartingWith(v, "Xenosquirrels");
            }
            if (promptIs(v, "confirm")) {
                return "Yes";
            }
            return null;
        });

        assertThat(labels(view)).as("the direction of the change is the person's").contains("Increase", "Decrease");
        view = choose(view, "Increase");
        view = advance(view, v -> v.prompt() == null || promptIs(v, "priority"), v -> {
            if (promptIs(v, "other") && v.prompt().title().contains("Choose a roll to modify")) {
                return "Keep the rolls";
            }
            return null;
        });

        CardView squirrels = cardNamed(player(view, 0).battlefield(), "Xenosquirrels");
        assertThat(squirrels).as("the Xenosquirrels paid a counter to change the roll").isNotNull();
        assertThat(squirrels.counters()).as("one +1/+1 counter was removed as the cost").contains("+1/+1 x1");
        assertThat(squirrels.stats()).isEqualTo("1/1");
    }

    // ---- Setup and helpers ----

    private MatchView start(String id, long seed, DeckSpec human, DeckSpec bot) {
        return toPriority(engine, engine.start(match(id, seed, human, bot)));
    }

    /** Answers prompts through the policy until done, taking the first option whenever the policy has no answer. */
    private MatchView advance(MatchView view, Predicate<MatchView> done, Function<MatchView, String> policy) {
        MatchView current = view;
        for (int step = 0; step < 800 && current.prompt() != null && !done.test(current); step++) {
            current = choose(current, policy.apply(current));
        }
        return current;
    }

    private MatchView choose(MatchView view, String label) {
        if (view.prompt() == null) {
            return view;
        }
        if (label == null) {
            return engine.submit(view.matchId(), view.prompt().seat(), view.revision(), view.prompt().promptId(), 0);
        }
        OptionView option = view.prompt().options().stream()
                .filter(candidate -> label.equals(candidate.label())).findFirst()
                .orElseThrow(() -> new AssertionError("No option '" + label + "' in " + labels(view)));
        return engine.submit(view.matchId(), view.prompt().seat(), view.revision(), view.prompt().promptId(),
                option.id());
    }

    private static DeckSpec deck(String name, List<CardRef> cards) {
        return new DeckSpec(name, cards, List.of());
    }

    private static DeckSpec landDeck(String name) {
        return deck(name, List.of(card("Forest", 24)));
    }

    private static PlayerView player(MatchView view, int seat) {
        return view.players().get(seat);
    }

    private static boolean promptIs(MatchView view, String kind) {
        return view.prompt() != null && kind.equals(view.prompt().kind());
    }

    private static OptionView firstOfKind(MatchView view, String kind) {
        if (view.prompt() == null) {
            return null;
        }
        for (OptionView option : view.prompt().options()) {
            if (kind.equals(option.kind())) {
                return option;
            }
        }
        return null;
    }

    private static String firstStartingWith(MatchView view, String prefix) {
        if (view.prompt() == null) {
            return null;
        }
        for (OptionView option : view.prompt().options()) {
            if (option.label().startsWith(prefix)) {
                return option.label();
            }
        }
        return null;
    }

    private static String firstContaining(MatchView view, String fragment) {
        if (view.prompt() == null) {
            return null;
        }
        for (OptionView option : view.prompt().options()) {
            if (option.label().contains(fragment)) {
                return option.label();
            }
        }
        return null;
    }

    private static boolean onBattlefield(MatchView view, int seat, String name) {
        for (CardView card : player(view, seat).battlefield()) {
            if (name.equals(card.name())) {
                return true;
            }
        }
        return false;
    }

    private static CardView cardNamed(List<CardView> cards, String name) {
        for (CardView card : cards) {
            if (name.equals(card.name())) {
                return card;
            }
        }
        return null;
    }

    private static int untappedLands(MatchView view, int seat) {
        int count = 0;
        for (CardView card : player(view, seat).battlefield()) {
            if (!card.tapped() && card.typeLine().toLowerCase().contains("land")) {
                count++;
            }
        }
        return count;
    }
}
