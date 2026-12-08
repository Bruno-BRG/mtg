package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Naming a card searches the whole card database. The prompt's default list holds only names the seat can see and its
 * own deck's; a searched name is answerable even when it was not in the list, and the named card's ability is stopped.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class CardNameSearchTest {

    private static final String ID = "name-search";
    private static final String LOOTER = "Merfolk Looter";
    private static final String ACTIVATE_LOOTER = "Activate " + LOOTER;

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aNamePromptSearchesTheWholeCardPoolAndTheNamedAbilityIsStopped() {
        DeckSpec human = deck("Search",
                List.of(card("Island", 20), card("Pithing Needle", 4), card(LOOTER, 4)));
        DeckSpec bot = deck("Lands", List.of(card("Forest", 20), card("Emrakul, the Aeons Torn", 1)));
        MatchView view = toPriority(engine, engine.start(match(ID, 23, human, bot)));

        // Cast the Looter first, then the first Needle; wait at its name prompt.
        view = advance(view, this::searchable, v -> hasLooter(v)
                ? castOnPriority(v, "Pithing Needle")
                : castOnPriority(v, LOOTER));
        assertThat(view.prompt()).isNotNull();
        assertThat(view.prompt().searchable()).isTrue();
        assertThat(view.prompt().optionCount()).as("the whole card database").isGreaterThan(10_000);
        assertThat(labels(view)).as("a short default list").hasSizeLessThanOrEqualTo(40);
        assertThat(labels(view)).as("names this seat can see").contains(LOOTER);
        assertThat(labels(view)).as("an opponent's hidden card").doesNotContain("Emrakul, the Aeons Torn");

        long promptId = view.prompt().promptId();
        assertThatThrownBy(() -> engine.searchOptions(ID, 0, promptId + 1, "lightning", 50))
                .isInstanceOf(StaleChoice.class);
        assertThatThrownBy(() -> engine.searchOptions(ID, 1, promptId, "lightning", 50))
                .isInstanceOf(IllegalChoice.class);

        // A card in neither deck is in the pool, and a name prefix ranks first.
        List<OptionView> found = engine.searchOptions(ID, 0, promptId, "lightning bolt", 50);
        OptionView bolt = found.stream().filter(option -> "Lightning Bolt".equals(option.label())).findFirst()
                .orElseThrow(() -> new AssertionError("Lightning Bolt was not found: " + found));
        assertThat(found.getFirst().label()).startsWith("Lightning Bolt");

        long revision = view.revision();
        view = engine.submit(ID, 0, revision, promptId, bolt.id());
        view = advance(view, v -> firstStartingWith(v, ACTIVATE_LOOTER) != null, v -> castOnPriority(v));
        assertThat(firstStartingWith(view, ACTIVATE_LOOTER)).as("the Looter can be activated before it is named")
                .isNotNull();

        // Name the Looter with a second Needle, found through the search.
        view = advance(view, this::searchable, v -> castOnPriority(v, "Pithing Needle"));
        assertThat(view.prompt().searchable()).isTrue();
        long secondPrompt = view.prompt().promptId();
        long secondRevision = view.revision();
        OptionView named = engine.searchOptions(ID, 0, secondPrompt, "merfolk looter", 50).stream()
                .filter(option -> LOOTER.equals(option.label())).findFirst()
                .orElseThrow(() -> new AssertionError("Merfolk Looter was not found"));
        view = engine.submit(ID, 0, secondRevision, secondPrompt, named.id());

        view = advance(view, v -> "priority".equals(v.prompt() == null ? null : v.prompt().kind())
                && v.activeSeat() == 0 && v.phase().startsWith("MAIN"), v -> castOnPriority(v));
        assertThat(labels(view)).as("the named card's ability is stopped")
                .noneMatch(label -> label.startsWith(ACTIVATE_LOOTER));

        // Both searched names are journaled by the full-list option key, so a restart replays the same decision.
        assertThat(engine(journal).view(ID, 0)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    private boolean searchable(MatchView view) {
        return view.prompt() != null && view.prompt().searchable();
    }

    private static boolean hasLooter(MatchView view) {
        return view.players().get(0).battlefield().stream().anyMatch(card -> LOOTER.equals(card.name()));
    }

    /** Answers prompts through the policy until done, taking the first option whenever the policy has no answer. */
    private MatchView advance(MatchView view, Predicate<MatchView> done, Function<MatchView, String> policy) {
        MatchView current = view;
        for (int step = 0; step < 600 && current.prompt() != null && !done.test(current); step++) {
            String label = policy.apply(current);
            if ("Pass priority".equals(label) && firstOfKind(current, "pass") != null) {
                label = firstOfKind(current, "pass").label();
            }
            current = label == null ? answerFirst(engine, current) : act(engine, current, label);
        }
        if (current.prompt() == null) {
            throw new AssertionError("The match ended before the expected prompt: " + current.status());
        }
        return current;
    }

    /** Plays a land first, then casts the first of the named cards that is offered, otherwise passes. */
    private static String castOnPriority(MatchView view, String... cards) {
        if (view.prompt() == null || !"priority".equals(view.prompt().kind())) {
            return null;
        }
        OptionView land = firstOfKind(view, "play_land");
        if (land != null) {
            return land.label();
        }
        for (String name : cards) {
            String cast = firstStartingWith(view, "Cast " + name + " ·");
            if (cast != null) {
                return cast;
            }
        }
        return "Pass priority";
    }

    private static OptionView firstOfKind(MatchView view, String kind) {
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

    private static DeckSpec deck(String name, List<CardRef> cards) {
        return new DeckSpec(name, cards, List.of());
    }
}
