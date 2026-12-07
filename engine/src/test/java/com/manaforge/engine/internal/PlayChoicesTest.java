package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.option;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/** Choices a person makes while playing: cancelling a target, and holding priority with full control. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class PlayChoicesTest {

    private static final DeckSpec BOLTS =
            new DeckSpec("Bolts", List.of(card("Mountain", 20), card("Lightning Bolt", 20)), List.of());

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    /** Plays a Mountain each turn and passes until Lightning Bolt is cast, so the target prompt is what comes back. */
    private MatchView castBolt(String id) {
        MatchView view = toPriority(engine, engine.start(match(id, 5, BOLTS, basicDeck("Bot"))));
        for (int i = 0; i < 200 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind())) {
                var cast = view.prompt().options().stream()
                        .filter(o -> "cast".equals(o.kind()) && o.label().startsWith("Cast Lightning Bolt")).findFirst();
                if (cast.isPresent()) {
                    return submit(view, cast.get());
                }
                var land = view.prompt().options().stream().filter(o -> "play_land".equals(o.kind())).findFirst();
                if (land.isPresent()) {
                    view = submit(view, land.get());
                    continue;
                }
            }
            view = answerFirst(engine, view);
        }
        throw new AssertionError("Lightning Bolt was never cast");
    }

    @Test
    void cancellingTheTargetCastsNothingAndTheCardStaysInHand() {
        MatchView view = castBolt("cancel-target");
        assertThat(view.prompt().kind()).isEqualTo("target");

        view = submit(view, option(view, "Cancel").orElseThrow());

        assertThat(view.prompt().kind()).isEqualTo("priority");
        assertThat(view.stack()).isEmpty();
        var me = view.players().getFirst();
        assertThat(me.hand()).extracting(CardView::name).contains("Lightning Bolt");
        assertThat(me.battlefield().stream().filter(c -> c.name().equals("Mountain")).filter(CardView::tapped)).isEmpty();
    }

    @Test
    void fullControlAsksTheSeatAtEveryStepItHoldsPriority() {
        DeckSpec forests = new DeckSpec("Forests", List.of(card("Forest", 40)), List.of());
        MatchView view = toPriority(engine, engine.start(match("full-control", 7, forests, basicDeck("Bot"))));
        assertThat(labels(view)).contains("Full control: off");

        view = submit(view, option(view, "Full control: off").orElseThrow());
        assertThat(view.prompt().kind()).isEqualTo("priority");
        assertThat(labels(view)).contains("Full control: on");

        Set<String> phases = new HashSet<>();
        for (int i = 0; i < 40 && view.prompt() != null; i++) {
            if ("priority".equals(view.prompt().kind())) {
                phases.add(view.phase());
            }
            view = answerFirst(engine, view);
        }
        assertThat(phases).as("steps where the seat was asked with full control on").hasSizeGreaterThanOrEqualTo(4);
    }

    private static final DeckSpec MOUNTAIN_BOLTS =
            new DeckSpec("Mountain Bolts", List.of(card("Mountain", 20), card("Lightning Bolt", 20)), List.of());
    private static final DeckSpec ISLAND_SLIVERS =
            new DeckSpec("Island Slivers", List.of(card("Island", 39), card("Diffusion Sliver", 1)), List.of());


    /**
     * Casts Lightning Bolt at the bot's Diffusion Sliver. Its trigger counters the Bolt unless its controller pays {2}, so
     * the person pays {R} for the Bolt, then {2} for each Sliver trigger, as the spell's controller. Pays them, or declines
     * the first. Returns the view once the Bolt is in the graveyard.
     */
    private MatchView boltSliverUnlessPaid(String id, boolean pay, int[] sliversBeforeBolt) {
        MatchView view = toPriority(engine, engine.start(match(id, 3, MOUNTAIN_BOLTS, ISLAND_SLIVERS)));
        Integer sliver = null;
        int unlessPayments = 0;
        for (int i = 0; i < 800 && view.prompt() != null; i++) {
            if (view.players().getFirst().graveyard().stream().anyMatch(c -> c.name().equals("Lightning Bolt"))) {
                break;
            }
            var prompt = view.prompt();
            if ("target".equals(prompt.kind()) && sliver != null) {
                int target = sliver;
                sliversBeforeBolt[0] = slivers(view);
                view = submit(view, prompt.options().stream()
                        .filter(o -> Integer.valueOf(target).equals(o.cardId())).findFirst().orElseThrow());
            } else if ("pay_mana".equals(prompt.kind())) {
                // A Sliver's {2} is the person's to pay, and auto pay is offered for it like for any other cost.
                boolean unless = prompt.title().contains("Diffusion Sliver");
                long untappedMountains = view.players().getFirst().battlefield().stream()
                        .filter(c -> c.name().equals("Mountain") && !c.tapped()).count();
                String detail = "no way to pay in " + prompt.title() + ": "
                        + prompt.options().stream().map(o -> o.kind() + ":" + o.label()).toList()
                        + " untapped=" + untappedMountains + " pool=" + view.players().getFirst().manaPool();
                if (unless) {
                    unlessPayments++;
                    assertThat(prompt.options()).as(detail).anyMatch(o -> "auto_pay".equals(o.kind()));
                }
                var choice = unless && !pay
                        ? prompt.options().stream().filter(o -> "decline".equals(o.kind())).findFirst().orElseThrow()
                        : prompt.options().stream().filter(o -> "auto_pay".equals(o.kind())).findFirst()
                                .or(() -> prompt.options().stream().filter(o -> "tap_mana".equals(o.kind())).findFirst())
                                .orElseThrow(() -> new AssertionError(detail));
                view = submit(view, choice);
            } else if ("priority".equals(prompt.kind())) {
                if (sliver == null) {
                    sliver = view.players().get(1).battlefield().stream()
                            .filter(c -> c.name().equals("Diffusion Sliver")).map(CardView::id).findFirst().orElse(null);
                }
                // Bolt costs {R}, and every Sliver's trigger asks for {2} more: wait until all of it is payable.
                long untapped = view.players().getFirst().battlefield().stream()
                        .filter(c -> c.name().equals("Mountain") && !c.tapped()).count();
                var cast = prompt.options().stream()
                        .filter(o -> "cast".equals(o.kind()) && o.label().startsWith("Cast Lightning Bolt")).findFirst();
                var land = prompt.options().stream().filter(o -> "play_land".equals(o.kind())).findFirst();
                if (sliver != null && untapped >= 1 + 2L * slivers(view) && cast.isPresent()) {
                    view = submit(view, cast.get());
                } else if (land.isPresent()) {
                    view = submit(view, land.get());
                } else {
                    view = answerFirst(engine, view);
                }
            } else {
                view = answerFirst(engine, view);
            }
        }
        assertThat(unlessPayments).as("the Slivers' triggers asked for their {2}").isGreaterThanOrEqualTo(1);
        return view;
    }

    @Test
    void payingTheUnlessCostsLetsTheBoltResolveAndKillOneSliver() {
        int[] before = new int[1];
        MatchView view = boltSliverUnlessPaid("unless-pay", true, before);

        assertThat(before[0]).as("the bot had one Sliver when the Bolt was cast").isEqualTo(1);
        assertThat(slivers(view)).isEqualTo(before[0] - 1);
    }

    @Test
    void decliningTheUnlessCostCountersTheBoltAndKeepsTheSliver() {
        int[] before = new int[1];
        MatchView view = boltSliverUnlessPaid("unless-decline", false, before);

        assertThat(slivers(view)).isEqualTo(before[0]);
        assertThat(view.players().getFirst().graveyard()).extracting(CardView::name).contains("Lightning Bolt");
    }

    private static int slivers(MatchView view) {
        return (int) view.players().get(1).battlefield().stream().filter(c -> c.name().equals("Diffusion Sliver")).count();
    }
    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }
}
