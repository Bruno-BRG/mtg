package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.EngineTypes.PromptView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Commander and table-wide mechanics driven through MatchEngine: the command zone and commander tax, partner
 * commanders, the monarch, the initiative and dungeons, day/night, emblems and goad. Every test uses a real
 * two-seat Commander match with a person on seat 0 and the Forge bot on seat 1.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class TableMechanicsTest {

    private static final int MAX_STEPS = 300;

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);
    private final List<PromptView> seen = new ArrayList<>();

    // --- the command zone -------------------------------------------------------------------------------------

    @Test
    void commanderTaxAsksWhereItGoesAndCostsTwoMoreToRecast() {
        DeckSpec mine = deck("Tax",
                List.of(card("Plains", 16), card("Island", 12), card("Forest", 12), card("Wrath of God", 4)),
                "Thrasios, Triton Hero");
        MatchView view = start("commander-tax", 7L, mine);

        // Cast the commander, wait for it to be on the battlefield, then Wrath it away.
        view = drive(view, state -> names(human(state).battlefield()).contains("Thrasios, Triton Hero"),
                playFor(List.of("Thrasios, Triton Hero", "Wrath of God"), List.of()));
        assertThat(names(human(view).battlefield())).contains("Thrasios, Triton Hero");

        view = drive(view, state -> state.prompt() != null && "confirm".equals(state.prompt().kind()),
                playFor(List.of("Wrath of God"), List.of()));

        // The rules give the owner the choice; the person must be asked. The general confirm question labels its
        // buttons with Forge's own answer words.
        assertThat(view.prompt()).isNotNull();
        assertThat(view.prompt().kind()).isEqualTo("confirm");
        assertThat(view.prompt().title()).contains("command zone");
        assertThat(view.prompt().options()).extracting(OptionView::kind).containsExactly("confirm", "decline");

        view = act(engine, view, "Yes");
        assertThat(names(human(view).command())).contains("Thrasios, Triton Hero");
        assertThat(names(human(view).graveyard())).doesNotContain("Thrasios, Triton Hero");

        // The next offer to cast it shows the two extra mana.
        MatchView recast = drive(view, state -> state.prompt() != null && state.prompt().kind().equals("priority")
                        && labels(state).stream().anyMatch(label -> label.startsWith("Cast Thrasios")),
                playFor(List.of("Thrasios, Triton Hero"), List.of()));
        String offer = labels(recast).stream().filter(label -> label.startsWith("Cast Thrasios")).findFirst().orElseThrow();
        assertThat(offer).contains("{2}");
        assertThat(bot(recast).hand()).isEmpty();
    }

    @Test
    void partnerCommandersBothWaitInTheCommandZone() {
        DeckSpec mine = deck("Partners",
                List.of(card("Plains", 10), card("Island", 8), card("Forest", 8), card("Swamp", 8)),
                "Tymna the Weaver", "Thrasios, Triton Hero");
        MatchView view = start("partners", 11L, mine);

        assertThat(names(human(view).command())).contains("Tymna the Weaver", "Thrasios, Triton Hero");
        assertThat(bot(view).hand()).isEmpty();
        assertThat(labels(view)).filteredOn(label -> label.startsWith("Cast Tymna")
                || label.startsWith("Cast Thrasios")).isEmpty();

        // With the lands deployed both partners are offered as the person's own spells.
        view = drive(view, state -> state.prompt() != null && state.prompt().kind().equals("priority")
                        && labels(state).stream().anyMatch(label -> label.startsWith("Cast Tymna")),
                playFor(List.of(), List.of()));
        assertThat(labels(view)).anyMatch(label -> label.startsWith("Cast Tymna"));
        assertThat(labels(view)).anyMatch(label -> label.startsWith("Cast Thrasios"));
    }

    @Test
    void aCompanionCanBePutIntoHandForThree() {
        // The companion lives outside the game in the sideboard (CR 702.139), not in the starting deck, so it does not
        // break Lurrus's "each permanent has mana value 2 or less" condition.
        DeckSpec mine = new DeckSpec("Companion",
                List.of(card("Plains", 20), card("Swamp", 12)),
                List.of(card("Grizzly Bears", 1)),
                card("Lurrus of the Dream-Den", 1));
        MatchView view = engine.start(match("companion", 3L, mine, botDeck()));

        // At the start of the game Forge reveals the companion and asks the person to choose it.
        MatchView offered = drive(view,
                state -> state.prompt() != null && "priority".equals(state.prompt().kind())
                        && labels(state).stream().anyMatch(label -> label.startsWith("Put Lurrus of the Dream-Den into your hand")),
                state -> {
                    PromptView prompt = state.prompt();
                    if (prompt != null && "choose_card".equals(prompt.kind())
                            && optionLabels(prompt).contains("Lurrus of the Dream-Den")) {
                        return "Lurrus of the Dream-Den";
                    }
                    return playFor(List.of(), List.of()).label(state);
                });

        assertThat(seen).anyMatch(prompt -> prompt != null && "choose_card".equals(prompt.kind())
                && prompt.title().toLowerCase().contains("companion")
                && optionLabels(prompt).contains("Lurrus of the Dream-Den"));
        // The companion is public, so the opponent sees it in this seat's command zone; the effect card behind the {3}
        // action is engine machinery and stays out of the view.
        assertThat(names(human(offered).command())).contains("Lurrus of the Dream-Den");
        assertThat(names(engine.view(offered.matchId(), 1).players().get(0).command()))
                .contains("Lurrus of the Dream-Den");
        assertThat(names(human(offered).command())).doesNotContain("Lurrus of the Dream-Den's Companion Effect");
        assertThat(bot(offered).hand()).isEmpty();

        OptionView offer = offered.prompt().options().stream()
                .filter(option -> option.label().startsWith("Put Lurrus of the Dream-Den into your hand"))
                .findFirst().orElseThrow();
        assertThat(offer.kind()).isEqualTo("activate");
        assertThat(offer.label()).contains("{3}");
        MatchView activated = act(engine, offered, offer.label());
        MatchView inHand = drive(activated,
                state -> names(human(state).hand()).contains("Lurrus of the Dream-Den"),
                playFor(List.of(), List.of()));

        assertThat(names(human(inHand).hand())).contains("Lurrus of the Dream-Den");
        assertThat(names(human(inHand).command())).doesNotContain("Lurrus of the Dream-Den");
    }

    @Test
    void aCompanionTheDeckDoesNotAllowIsNotOffered() {
        // Hill Giant is a permanent with mana value 4, so Lurrus's condition ("each permanent card has mana value 2 or
        // less") fails and the sideboard card is never revealed as the companion.
        DeckSpec mine = new DeckSpec("No companion",
                List.of(card("Plains", 20), card("Swamp", 12), card("Hill Giant", 1)),
                List.of(card("Grizzly Bears", 1)),
                card("Lurrus of the Dream-Den", 1));
        MatchView view = engine.start(match("companion-illegal", 4L, mine, botDeck()));

        MatchView priority = drive(view,
                state -> state.prompt() != null && "priority".equals(state.prompt().kind()),
                state -> {
                    if (state.prompt() != null && "choose_card".equals(state.prompt().kind())) {
                        return null;
                    }
                    return playFor(List.of(), List.of()).label(state);
                });

        assertThat(seen).noneMatch(prompt -> prompt != null && "choose_card".equals(prompt.kind())
                && prompt.title().toLowerCase().contains("companion"));
        assertThat(names(human(priority).command())).doesNotContain("Lurrus of the Dream-Den");
    }

    // --- table-wide states ------------------------------------------------------------------------------------

    @Test
    void palaceJailerMakesThePersonTheMonarch() {
        DeckSpec mine = deck("Monarch",
                List.of(card("Plains", 20), card("Forest", 12), card("Palace Jailer", 4)),
                "Grizzly Bears");
        MatchView view = start("monarch", 5L, mine);
        assertThat(view.table().monarchSeat()).isNull();

        view = drive(view, state -> state.table().monarchSeat() != null,
                playFor(List.of("Palace Jailer"), List.of()));

        assertThat(names(human(view).battlefield())).contains("Palace Jailer");
        assertThat(view.table().monarchSeat()).isEqualTo(0);
        assertThat(view.table().initiativeSeat()).isNull();
        assertThat(bot(view).hand()).isEmpty();
    }

    @Test
    void seasonedDungeoneerTakesTheInitiativeIntoUndercity() {
        DeckSpec mine = deck("Initiative",
                List.of(card("Plains", 12), card("Island", 6), card("Seasoned Dungeoneer", 12)),
                "Grizzly Bears");
        MatchView view = start("initiative", 13L, mine);

        view = drive(view, state -> "Secret Entrance".equals(human(state).dungeonRoom()),
                playFor(List.of("Seasoned Dungeoneer"), List.of()));

        assertThat(view.table().initiativeSeat()).isEqualTo(0);
        assertThat(human(view).dungeon()).isEqualTo("Undercity");
        assertThat(human(view).dungeonRoom()).isEqualTo("Secret Entrance");
        assertThat(bot(view).dungeon()).isNull();
        assertThat(bot(view).hand()).isEmpty();
    }

    @Test
    void dungeonMapLetsThePersonChooseTheDungeonAndTheRoom() {
        DeckSpec mine = deck("Dungeon",
                List.of(card("Plains", 16), card("Island", 12), card("Forest", 12), card("Dungeon Map", 4)),
                "Grizzly Bears");
        MatchView view = start("dungeon-map", 17L, mine);

        Answer answer = state -> {
            PromptView prompt = state.prompt();
            if (prompt != null && "choose_card".equals(prompt.kind())
                    && prompt.title().toLowerCase().contains("dungeon")) {
                return "Lost Mine of Phandelver";
            }
            if (prompt != null && "mode".equals(prompt.kind()) && prompt.title().toLowerCase().contains("room")) {
                return "Mine Tunnels";
            }
            return playFor(List.of("Dungeon Map"), List.of("Venture")).label(state);
        };

        view = drive(view, state -> "Mine Tunnels".equals(human(state).dungeonRoom()), answer, MAX_STEPS);

        assertThat(human(view).dungeon()).isEqualTo("Lost Mine of Phandelver");
        assertThat(human(view).dungeonRoom()).isEqualTo("Mine Tunnels");
        assertThat(seen).anyMatch(prompt -> prompt != null && prompt.kind().equals("choose_card")
                && optionLabels(prompt).containsAll(List.of("Lost Mine of Phandelver", "Dungeon of the Mad Mage")));
        assertThat(seen).anyMatch(prompt -> prompt != null && prompt.kind().equals("mode")
                && optionLabels(prompt).containsAll(List.of("Goblin Lair", "Mine Tunnels")));
        assertThat(bot(view).hand()).isEmpty();
    }

    @Test
    void aDayboundCreatureStartsTheDay() {
        DeckSpec mine = deck("Day",
                List.of(card("Plains", 20), card("Forest", 12), card("Brutal Cathar", 4)),
                "Grizzly Bears");
        MatchView view = start("day-night", 23L, mine);
        assertThat(view.table().dayTime()).isNull();

        view = drive(view, state -> names(human(state).battlefield()).contains("Brutal Cathar"),
                playFor(List.of("Brutal Cathar"), List.of()));

        assertThat(view.table().dayTime()).isEqualTo("day");
        assertThat(bot(view).hand()).isEmpty();
    }

    @Test
    void aPlaneswalkerUltimateLeavesAnEmblemInTheCommandZone() {
        DeckSpec mine = deck("Emblem",
                List.of(card("Plains", 20), card("Island", 12), card("Gideon, Ally of Zendikar", 4)),
                "Grizzly Bears");
        MatchView view = start("emblem", 29L, mine);

        view = drive(view, state -> names(human(state).command()).stream().anyMatch(name -> name.contains("Emblem")),
                playFor(List.of("Gideon, Ally of Zendikar"), List.of("emblem")));

        assertThat(names(human(view).command())).contains("Emblem — Gideon, Ally of Zendikar");
        assertThat(names(human(view).battlefield())).doesNotContain("Gideon, Ally of Zendikar");
        // The emblem is public; the opponent's hand stays hidden.
        assertThat(bot(view).hand()).isEmpty();
    }

    @Test
    void disruptDecorumGoadsTheBotsCreatures() {
        DeckSpec mine = deck("Goad",
                List.of(card("Mountain", 20), card("Forest", 12), card("Disrupt Decorum", 4)),
                "Grizzly Bears");
        MatchView view = start("goad", 31L, mine);

        Answer answer = state -> {
            PromptView prompt = state.prompt();
            if (prompt != null && "priority".equals(prompt.kind()) && botCreature(state)) {
                String cast = labelStartingWith(state, "Cast Disrupt Decorum");
                if (cast != null) {
                    return cast;
                }
            }
            return playFor(List.of(), List.of()).label(state);
        };

        view = drive(view, state -> bot(state).battlefield().stream().anyMatch(CardView::goaded), answer, MAX_STEPS);

        assertThat(bot(view).battlefield()).anyMatch(CardView::goaded);
        assertThat(human(view).battlefield()).noneMatch(CardView::goaded);
        assertThat(bot(view).hand()).isEmpty();
    }

    @Test
    void theRingTemptsThePersonAndMarksTheRingBearer() {
        DeckSpec mine = deck("Ring",
                List.of(card("Island", 12), card("Forest", 12), card("Birthday Escape", 8), card("Grizzly Bears", 4)),
                "Grizzly Bears");
        MatchView view = start("ring", 37L, mine);
        assertThat(human(view).ringLevel()).isZero();

        Answer answer = state -> {
            PromptView prompt = state.prompt();
            if (prompt != null && "priority".equals(prompt.kind())
                    && human(state).battlefield().stream().anyMatch(card -> card.stats() != null)) {
                String tempt = labelStartingWith(state, "Cast Birthday Escape");
                if (tempt != null) {
                    return tempt;
                }
            }
            return playFor(List.of("Grizzly Bears"), List.of()).label(state);
        };
        view = drive(view, state -> human(state).ringLevel() > 0
                && human(state).battlefield().stream().anyMatch(CardView::ringBearer), answer);

        assertThat(human(view).ringLevel()).isEqualTo(1);
        assertThat(human(view).battlefield()).anyMatch(CardView::ringBearer);
        assertThat(seen).anyMatch(prompt -> prompt.title().contains("Ring-bearer"));
        assertThat(names(human(view).command())).contains("The Ring");
        CardView ring = human(view).command().stream().filter(card -> "The Ring".equals(card.name())).findFirst()
                .orElseThrow();
        assertThat(ring.oracleText()).as("The Ring shows the abilities it has given").contains("legendary");
        assertThat(bot(view).ringLevel()).isZero();
        assertThat(bot(view).hand()).isEmpty();
    }

    @Test
    void callOfTheRingAsksBeforeTakingLifeEachTime() {
        DeckSpec mine = deck("Call",
                List.of(card("Swamp", 16), card("Call of the Ring", 8), card("Grizzly Bears", 8), card("Forest", 8)),
                "Grizzly Bears");
        MatchView view = start("call-ring", 41L, mine);
        List<String> lifeQuestions = new ArrayList<>();
        Answer answer = state -> {
            PromptView prompt = state.prompt();
            if (prompt != null && prompt.title().toLowerCase().contains("2 life")) {
                lifeQuestions.add(prompt.title() + " " + optionLabels(prompt));
                return labelContaining(state, "no") != null ? labelContaining(state, "no") : labelContaining(state, "don't");
            }
            return playFor(List.of("Call of the Ring", "Grizzly Bears"), List.of()).label(state);
        };
        view = drive(view, state -> lifeQuestions.size() >= 2 || human(state).ringLevel() >= 5, answer);

        // Choosing the same Ring-bearer again still triggers it (the card's ruling), so the question comes every time.
        assertThat(lifeQuestions).as("each Ring-bearer choice asks before paying 2 life").hasSizeGreaterThanOrEqualTo(2);
        assertThat(view.log()).noneMatch(line -> line.text().contains("You paid 2 life"));
    }

    // --- driving the match ------------------------------------------------------------------------------------

    /** What to answer at a prompt: an option label, or null for the first option. */
    @FunctionalInterface
    private interface Answer {
        String label(MatchView view);
    }

    private MatchView start(String id, long seed, DeckSpec mine) {
        MatchView view = engine.start(match(id, seed, mine, botDeck()));
        return toPriority(engine, view);
    }

    /** Answers prompts until done is true, the match ends, or the step budget runs out. */
    private MatchView drive(MatchView start, Predicate<MatchView> done, Answer answer) {
        return drive(start, done, answer, MAX_STEPS);
    }

    private MatchView drive(MatchView start, Predicate<MatchView> done, Answer answer, int maxSteps) {
        MatchView view = start;
        for (int step = 0; step < maxSteps && view.prompt() != null && !done.test(view); step++) {
            seen.add(view.prompt());
            OptionView option = null;
            String label = answer.label(view);
            if (label != null) {
                option = EngineTestKit.option(view, label).orElse(null);
            }
            if (option == null) {
                option = view.prompt().options().get(0);
            }
            view = engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
        }
        assertThat(view.status()).as("the match is still running").isNotEqualTo("error");
        return view;
    }

    /** Casts the named cards when offered, activates the named abilities, otherwise plays a land and passes. */
    private static Answer playFor(List<String> cast, List<String> activate) {
        return state -> {
            PromptView prompt = state.prompt();
            if (prompt == null || !"priority".equals(prompt.kind())) {
                return null;
            }
            for (String ability : activate) {
                String label = labelContaining(state, ability);
                if (label != null) {
                    return label;
                }
            }
            for (String spell : cast) {
                String label = labelStartingWith(state, "Cast " + spell);
                if (label != null) {
                    return label;
                }
            }
            String land = labelStartingWith(state, "Play ");
            return land != null ? land : "Pass priority";
        };
    }

    private static String labelStartingWith(MatchView view, String prefix) {
        return view.prompt().options().stream().map(OptionView::label)
                .filter(label -> label.startsWith(prefix)).findFirst().orElse(null);
    }

    private static String labelContaining(MatchView view, String text) {
        return view.prompt().options().stream().map(OptionView::label)
                .filter(label -> label.toLowerCase().contains(text.toLowerCase())).findFirst().orElse(null);
    }

    private static boolean botCreature(MatchView view) {
        return bot(view).battlefield().stream().anyMatch(card -> card.stats() != null);
    }

    private static List<String> optionLabels(PromptView prompt) {
        var labels = new ArrayList<String>();
        prompt.options().forEach(option -> labels.add(option.label()));
        return labels;
    }

    // --- decks and views --------------------------------------------------------------------------------------

    private static DeckSpec deck(String name, List<CardRef> mainboard, String... commanders) {
        var command = new ArrayList<CardRef>();
        for (String commander : commanders) {
            command.add(card(commander, 1));
        }
        return new DeckSpec(name, mainboard, command);
    }

    private static DeckSpec botDeck() {
        return deck("Forge bot", List.of(card("Forest", 24), card("Grizzly Bears", 8), card("Runeclaw Bear", 4)),
                "Grizzly Bears");
    }

    private static PlayerView human(MatchView view) {
        return view.players().get(0);
    }

    private static PlayerView bot(MatchView view) {
        return view.players().get(1);
    }
}
