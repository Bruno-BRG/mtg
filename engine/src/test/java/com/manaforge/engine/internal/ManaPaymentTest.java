package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineExceptions.IllegalChoice;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A person pays mana by tapping the sources they pick, by spending floating mana, or by letting Forge auto-pay. */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ManaPaymentTest {

    private static final DeckSpec BEARS =
            new DeckSpec("Bears", List.of(card("Forest", 20), card("Grizzly Bears", 20)), List.of());

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    /** Plays a Forest each turn and passes until Grizzly Bears can be cast, then casts it. */
    private MatchView castBears(String id) {
        MatchView view = toPriority(engine, engine.start(match(id, 11, BEARS, basicDeck("Bot"))));
        for (int i = 0; i < 200 && view.prompt() != null; i++) {
            var cast = find(view, "cast");
            if ("priority".equals(view.prompt().kind()) && cast != null && cast.label().contains("Grizzly Bears")) {
                return submit(view, cast);
            }
            var land = find(view, "play_land");
            view = "priority".equals(view.prompt().kind()) && land != null ? submit(view, land) : answerFirst(engine, view);
        }
        throw new AssertionError("Grizzly Bears was never castable");
    }

    @Test
    void castingAsksHowToPayAndTappingEachForestPaysTheCost() {
        MatchView view = castBears("mana-manual");

        assertThat(view.prompt().kind()).isEqualTo("pay_mana");
        var kinds = view.prompt().options().stream().map(OptionView::kind).toList();
        assertThat(kinds.getFirst()).isEqualTo("auto_pay");
        assertThat(kinds.getLast()).isEqualTo("decline");
        assertThat(kinds).filteredOn("tap_mana"::equals).hasSizeGreaterThanOrEqualTo(2);
        var forests = view.prompt().options().stream().filter(o -> "tap_mana".equals(o.kind())).toList();
        assertThat(forests).allMatch(o -> o.cardId() != null);

        int first = forests.getFirst().cardId();
        view = submit(view, forests.getFirst());
        assertThat(view.prompt().kind()).as("one Forest pays half of {1}{G}").isEqualTo("pay_mana");
        assertThat(view.prompt().options()).filteredOn(o -> "tap_mana".equals(o.kind()))
                .noneMatch(o -> o.cardId() != null && o.cardId() == first);
        assertThat(battlefieldCard(view, first).tapped()).isTrue();

        view = submit(view, find(view, "tap_mana"));
        assertThat(view.stack()).extracting(item -> item.name()).contains("Grizzly Bears");
        assertThat(myBattlefield(view).stream().filter(c -> c.name().equals("Forest") && c.tapped())).hasSize(2);

        // The journal holds each tap, so a restart rebuilds the same game.
        assertThat(engine(journal).view("mana-manual", 0)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    @Test
    void autoPayAndCancelAreTheFirstAndLastOptions() {
        MatchView view = castBears("mana-cancel");
        int untapped = (int) myBattlefield(view).stream().filter(c -> !c.tapped()).count();

        view = submit(view, find(view, "decline"));
        assertThat(view.stack()).isEmpty();
        assertThat(myBattlefield(view).stream().filter(c -> !c.tapped())).hasSize(untapped);
        assertThat(view.players().getFirst().hand()).extracting(CardView::name).contains("Grizzly Bears");

        view = castBears2(view);
        view = submit(view, find(view, "auto_pay"));
        assertThat(view.stack()).extracting(item -> item.name()).contains("Grizzly Bears");
    }

    @Test
    void autoPayNamesTheSourcesItWillTapAndTapsThem() {
        MatchView view = castBears("mana-preview");

        var auto = find(view, "auto_pay");
        assertThat(auto.uses()).as("{1}{G} needs two Forests").hasSize(2);
        assertThat(auto.uses()).allMatch(id -> {
            CardView source = battlefieldCard(view, id);
            return source.name().equals("Forest") && !source.tapped();
        });
        // The preview is advice only: every other option leaves it empty.
        assertThat(view.prompt().options()).filteredOn(o -> !"auto_pay".equals(o.kind())).allMatch(o -> o.uses().isEmpty());

        MatchView paid = submit(view, auto);
        assertThat(paid.stack()).extracting(item -> item.name()).contains("Grizzly Bears");
        assertThat(auto.uses()).allMatch(id -> battlefieldCard(paid, id).tapped());
    }

    @Test
    void undoTakesBackTheLastTapAndTheJournalReplaysIt() {
        MatchView view = castBears("mana-undo");
        String owed = view.prompt().title();
        assertThat(find(view, "undo_mana")).as("nothing to take back yet").isNull();

        var forest = find(view, "tap_mana");
        int first = forest.cardId();
        view = submit(view, forest);
        var undo = find(view, "undo_mana");
        assertThat(undo).isNotNull();
        assertThat(undo.cardId()).isEqualTo(first);
        assertThat(view.prompt().options().getLast()).isEqualTo(undo);

        view = submit(view, undo);
        assertThat(view.prompt().kind()).isEqualTo("pay_mana");
        assertThat(view.prompt().title()).as("the whole cost is owed again").isEqualTo(owed);
        assertThat(battlefieldCard(view, first).tapped()).isFalse();
        assertThat(find(view, "undo_mana")).isNull();
        assertThat(view.players().getFirst().manaPool().values()).as("the Forest's mana went back with it").allMatch(n -> n == 0);

        view = submit(view, find(view, "tap_mana"));
        view = submit(view, find(view, "tap_mana"));
        assertThat(view.stack()).extracting(item -> item.name()).contains("Grizzly Bears");
        assertThat(myBattlefield(view).stream().filter(c -> c.name().equals("Forest") && c.tapped())).hasSize(2);

        // The undo is a journaled choice like any other, so a restart rebuilds the same game.
        assertThat(engine(journal).view("mana-undo", 0)).usingRecursiveComparison().ignoringFields("frame").isEqualTo(view);
    }

    @Test
    void aSourceThatIsNotOfferedIsRefused() {
        MatchView view = castBears("mana-refused");
        int unoffered = view.prompt().options().size();
        assertThatThrownBy(() -> engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), unoffered))
                .isInstanceOf(IllegalChoice.class);
    }

    private MatchView castBears2(MatchView view) {
        var cast = view.prompt().options().stream()
                .filter(o -> "cast".equals(o.kind()) && o.label().contains("Grizzly Bears")).findFirst().orElseThrow();
        return submit(view, cast);
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    private static OptionView find(MatchView view, String kind) {
        return view.prompt() == null ? null
                : view.prompt().options().stream().filter(o -> kind.equals(o.kind())).findFirst().orElse(null);
    }

    private static List<CardView> myBattlefield(MatchView view) {
        return view.players().getFirst().battlefield();
    }

    private static CardView battlefieldCard(MatchView view, int id) {
        return myBattlefield(view).stream().filter(c -> c.id() == id).findFirst().orElseThrow();
    }
}
