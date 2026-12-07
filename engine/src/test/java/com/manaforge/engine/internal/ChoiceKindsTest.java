package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static com.manaforge.engine.internal.EngineTestKit.act;
import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Choices a card asks for while it is cast or resolves: modes, a colour, a card name, a creature type, a number, a
 * vote and a pile. Each one must reach the person as a prompt with readable options, and the answer must take effect.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class ChoiceKindsTest {

    private static final Pattern PILE_SIZE = Pattern.compile("Pile [12] \\((\\d+)\\)");

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    @Test
    void aModalSpellOffersEveryModeAndTheChosenOneResolves() {
        DeckSpec human = deck("Izzet", List.of(card("Island", 10), card("Mountain", 10), card("Izzet Charm", 4)));
        DeckSpec bot = deck("Bot", List.of(card("Forest", 20), card("Grizzly Bears", 4)));
        MatchView view = start("charm", 11, human, bot);
        view = advance(view, v -> promptIs(v, "mode"), v -> {
            if (!promptIs(v, "priority")) {
                return null;
            }
            if (!names(player(v, 1).battlefield()).contains("Grizzly Bears")) {
                OptionView land = firstOfKind(v, "play_land");
                return land == null ? "Pass priority" : land.label();
            }
            return castOnPriority(v, "Izzet Charm");
        });

        assertThat(labels(view)).hasSize(2);
        assertThat(labels(view)).anyMatch(label -> label.contains("deals 2 damage"));
        assertThat(labels(view)).anyMatch(label -> label.contains("Draw two cards"));

        // The modes are chosen while casting, before the cost is paid, so the Charm is still in hand here.
        PlayerView before = player(view, 0);
        String drawTwo = firstStartingWith(view, "Draw two cards");
        view = act(engine, view, drawTwo);
        // The two discards are asked after the two cards are drawn, and before the seat's next draw step.
        view = advance(view, v -> promptIs(v, "choose_card")
                && labels(v).stream().allMatch(label -> label.startsWith("Discard ")), v -> null);

        assertThat(player(view, 0).librarySize()).as("the two cards were drawn").isEqualTo(before.librarySize() - 2);
        assertThat(player(view, 0).handSize()).isEqualTo(before.handSize() + 1);
        view = act(engine, view, labels(view).get(0));
        view = act(engine, view, labels(view).get(0));

        PlayerView after = player(view, 0);
        // the two discarded cards plus the resolved Charm itself
        assertThat(after.graveyard()).hasSize(before.graveyard().size() + 3);
        assertThat(names(after.graveyard())).contains("Izzet Charm");
    }

    @Test
    void aChooseTwoSpellLetsThePersonPickBothModes() {
        DeckSpec human = deck("Cryptic", List.of(card("Island", 20), card("Cryptic Command", 4)));
        MatchView view = start("cryptic", 12, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "mode"), v -> castOnPriority(v, "Cryptic Command"));

        assertThat(labels(view)).anyMatch(label -> label.contains("Return target permanent to its owner's hand"));
        assertThat(labels(view)).anyMatch(label -> label.contains("Tap all creatures your opponents control"));
        assertThat(labels(view)).anyMatch(label -> label.contains("Draw a card"));

        PlayerView before = player(view, 0);
        view = act(engine, view, firstStartingWith(view, "Draw a card"));

        assertThat(promptIs(view, "mode")).as("a second mode is still owed").isTrue();
        view = act(engine, view, firstStartingWith(view, "Tap all creatures your opponents control"));
        // The spell resolves with both modes recorded; the seat's next draw step can land before it is asked again,
        // so the resolution line is the reliable place to read the chosen modes.
        view = advance(view, v -> logContains(v, "Cryptic Command -"), v -> null);

        assertThat(logLines(view)).anyMatch(line -> line.contains("Cryptic Command -")
                && line.contains("Tap all creatures your opponents control")
                && line.contains("Draw a card"));
        assertThat(names(player(view, 0).graveyard())).contains("Cryptic Command");

        PlayerView after = player(view, 0);
        // the Spell's Draw left the library and the seat's own next draw step took another card; the Cryptic itself
        // left hand, so the hand is one larger than it was while the modes were being chosen.
        assertThat(after.handSize()).isEqualTo(before.handSize() + 1);
        assertThat(after.librarySize()).isEqualTo(before.librarySize() - 2);
    }

    @Test
    void anEscalateSpellLetsThePersonChooseOneMode() {
        DeckSpec human = deck("Brutality", List.of(card("Swamp", 20), card("Collective Brutality", 4)));
        DeckSpec bot = deck("Bot", List.of(card("Forest", 20), card("Grizzly Bears", 4)));
        MatchView view = start("brutality", 13, human, bot);
        view = advance(view, v -> promptIs(v, "mode"), v -> {
            if (!promptIs(v, "priority")) {
                return null;
            }
            if (!names(player(v, 1).battlefield()).contains("Grizzly Bears")) {
                OptionView land = firstOfKind(v, "play_land");
                return land == null ? "Pass priority" : land.label();
            }
            return castOnPriority(v, "Collective Brutality");
        });

        assertThat(labels(view)).anyMatch(label -> label.contains("Target opponent reveals their hand"));
        assertThat(labels(view)).anyMatch(label -> label.contains("gets -2/-2"));
        assertThat(labels(view)).anyMatch(label -> label.contains("loses 2 life"));

        int botLife = player(view, 1).life();
        view = act(engine, view, firstStartingWith(view, "Target opponent loses 2 life"));
        // The gain happens as the spell resolves; the bot's next attack can land before the seat is asked again, so
        // read the drain back from the resolution line instead of waiting for a prompt with the raised life total.
        view = advance(view, v -> logContains(v, "You gains 2 life"), v -> null);

        assertThat(logLines(view)).anyMatch(line -> line.contains("Collective Brutality -")
                && line.contains("you gain 2 life") && line.contains("You gains 2 life"));
        assertThat(player(view, 1).life()).isEqualTo(botLife - 2);
    }

    @Test
    void aSpreeSpellOffersItsModesAndTheChosenModeResolves() {
        DeckSpec human = deck("Spree", List.of(card("Mountain", 20), card("Caught in the Crossfire", 4)));
        DeckSpec bot = deck("Bot", List.of(card("Forest", 20), card("Grizzly Bears", 4)));
        MatchView view = start("spree", 23, human, bot);
        view = advance(view, v -> promptIs(v, "mode"), v -> {
            if (!promptIs(v, "priority")) {
                return null;
            }
            if (!names(player(v, 1).battlefield()).contains("Grizzly Bears")) {
                OptionView land = firstOfKind(v, "play_land");
                return land == null ? "Pass priority" : land.label();
            }
            return castOnPriority(v, "Caught in the Crossfire");
        });

        assertThat(labels(view)).anyMatch(label -> label.contains("outlaw creature")
                && !label.contains("non-outlaw"));
        assertThat(labels(view)).anyMatch(label -> label.contains("non-outlaw creature"));

        view = act(engine, view, firstContaining(view, "non-outlaw creature"));
        view = advance(view, v -> !names(player(v, 1).battlefield()).contains("Grizzly Bears"), v -> null);
        assertThat(names(player(view, 1).graveyard())).contains("Grizzly Bears");
    }

    @Test
    void anEntryChoiceOfColorBuffaCreatureOfThatColor() {
        DeckSpec human = deck("Gauntlet",
                List.of(card("Forest", 18), card("Gauntlet of Power", 2), card("Grizzly Bears", 4)));
        MatchView view = start("gauntlet", 14, human, landDeck("Bot"));
        view = advance(view, v -> bearsAt(v, "3/3"), v -> {
            if (promptIs(v, "priority")) {
                return castOnPriority(v, "Gauntlet of Power", "Grizzly Bears");
            }
            return promptIs(v, "other") ? "Green" : null;
        });

        assertThat(bearsAt(view, "3/3")).as("the chosen colour buffs green creatures").isTrue();
    }

    @Test
    void anEntryChoiceOfCreatureTypeAddsTheTypeToThePermanent() {
        DeckSpec human = deck("Automaton", List.of(card("Island", 20), card("Adaptive Automaton", 4)));
        MatchView view = start("automaton", 15, human, landDeck("Bot"));
        view = advance(view, v -> hasType(v, "Adaptive Automaton", "Bear"), v -> {
            if (promptIs(v, "priority")) {
                return castOnPriority(v, "Adaptive Automaton");
            }
            return promptIs(v, "other") ? optionNamed(v, "Bear") : null;
        });

        assertThat(hasType(view, "Adaptive Automaton", "Bear")).isTrue();
    }

    @Test
    void aLandThatChoosesACreatureTypeOffersTheCreatureTypes() {
        DeckSpec human = deck("Cavern", List.of(card("Cavern of Souls", 8), card("Forest", 16)));
        MatchView view = start("cavern", 16, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "other"), v -> {
            if (promptIs(v, "priority")) {
                String cavern = firstStartingWith(v, "Play Cavern of Souls");
                if (cavern != null) {
                    return cavern;
                }
                OptionView land = firstOfKind(v, "play_land");
                return land == null ? "Pass priority" : land.label();
            }
            return null;
        });

        assertThat(labels(view)).contains("Bear", "Human", "Elf");
        view = act(engine, view, "Bear");
        view = advance(view, v -> names(player(v, 0).battlefield()).contains("Cavern of Souls"), v -> null);
        assertThat(names(player(view, 0).battlefield())).contains("Cavern of Souls");
    }

    @Test
    void namingACardOffersTheVisibleNamesAndNeverTheOpponentsHiddenOnes() {
        DeckSpec human = deck("Needle", List.of(card("Plains", 20), card("Pithing Needle", 4)));
        DeckSpec bot = deck("Bot", List.of(card("Forest", 20), card("Grizzly Bears", 2),
                card("Emrakul, the Aeons Torn", 2)));
        MatchView view = start("needle", 17, human, bot);
        view = advance(view, v -> promptIs(v, "other") && optionNamed(v, "Grizzly Bears") != null, v -> {
            if (!promptIs(v, "priority")) {
                return null;
            }
            OptionView land = firstOfKind(v, "play_land");
            if (land != null) {
                return land.label();
            }
            if (names(player(v, 1).battlefield()).contains("Grizzly Bears")
                    && !names(player(v, 0).battlefield()).contains("Pithing Needle")) {
                return castOnPriority(v, "Pithing Needle");
            }
            return "Pass priority";
        });

        assertThat(labels(view)).contains("Grizzly Bears");
        assertThat(labels(view)).doesNotContain("Emrakul, the Aeons Torn");
        // Every card name would make a prompt far over the 300 KB budget, so the fallback offers only the names the
        // seat can see: a legal name that is nowhere on the table ("Lightning Bolt") is not in this prompt.
        assertThat(labels(view).size()).isLessThan(100);
        assertThat(labels(view)).doesNotContain("Lightning Bolt");
        view = act(engine, view, "Grizzly Bears");
        view = advance(view, v -> names(player(v, 0).battlefield()).contains("Pithing Needle"), v -> null);
        assertThat(names(player(view, 0).battlefield())).contains("Pithing Needle");
    }

    @Test
    void namingACardRespectsTheNonlandFilter() {
        DeckSpec human = deck("Mage", List.of(card("Plains", 10), card("Island", 10), card("Meddling Mage", 4)));
        DeckSpec bot = deck("Bot", List.of(card("Forest", 20), card("Grizzly Bears", 4)));
        MatchView view = start("mage", 18, human, bot);
        view = advance(view, v -> promptIs(v, "other"), v -> {
            if (!promptIs(v, "priority")) {
                return null;
            }
            if (!names(player(v, 1).battlefield()).contains("Grizzly Bears")) {
                OptionView land = firstOfKind(v, "play_land");
                return land == null ? "Pass priority" : land.label();
            }
            return castOnPriority(v, "Meddling Mage");
        });

        assertThat(labels(view)).contains("Grizzly Bears");
        assertThat(labels(view)).doesNotContain("Forest", "Plains", "Island");
        view = act(engine, view, "Grizzly Bears");
        view = advance(view, v -> names(player(v, 0).battlefield()).contains("Meddling Mage"), v -> null);
        assertThat(names(player(view, 0).battlefield())).contains("Meddling Mage");
    }

    @Test
    void namingALandSearchesEveryLegalLandNameNotOnlyTheVisibleOnes() {
        // Naming does not depend on what is in the match. The prompt shows a short default list and searches the rest,
        // so a land in neither deck ("Urborg, Tomb of Yawgmoth") is found by name.
        DeckSpec human = deck("Hamlets", List.of(card("Petrified Hamlet", 24)));
        MatchView view = start("hamlet", 33, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "other") && v.prompt().searchable(), v -> {
            if (!promptIs(v, "priority")) {
                return null;
            }
            OptionView land = firstOfKind(v, "play_land");
            return land == null ? "Pass priority" : land.label();
        });

        assertThat(view.prompt().optionCount()).as("the whole land pool, not just the table").isGreaterThan(500);
        assertThat(labels(view)).as("a short default list").hasSizeLessThanOrEqualTo(40);
        assertThat(labels(view)).as("the effect names a land, not any card").doesNotContain("Grizzly Bears");
        OptionView urborg = engine.searchOptions("hamlet", 0, view.prompt().promptId(), "urborg", 50).stream()
                .filter(option -> "Urborg, Tomb of Yawgmoth".equals(option.label())).findFirst().orElseThrow();
        // The name is accepted and logged, which is public information for a naming effect.
        view = engine.submit("hamlet", 0, view.revision(), view.prompt().promptId(), urborg.id());
        assertThat(logContains(view, "Urborg, Tomb of Yawgmoth")).isTrue();
    }

    @Test
    void aSplitIntoPilesShowsThePileSizesAndTheChosenPileGoesToHand() {
        DeckSpec human = deck("Fiction", List.of(card("Island", 20), card("Fact or Fiction", 4)));
        MatchView view = start("fiction", 19, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "confirm") && firstStartingWith(v, "Pile 1") != null,
                v -> castOnPriority(v, "Fact or Fiction"));

        assertThat(view.prompt().options()).hasSize(2);
        assertThat(labels(view)).allMatch(label -> label.startsWith("Pile "));
        Matcher matcher = PILE_SIZE.matcher(labels(view).get(0));
        assertThat(matcher.find()).as("the first pile states its size").isTrue();
        int firstPile = Integer.parseInt(matcher.group(1));
        assertThat(firstPile).isBetween(0, 5);

        PlayerView before = player(view, 0);
        String first = firstStartingWith(view, "Pile 1");
        view = act(engine, view, first);

        PlayerView after = player(view, 0);
        assertThat(after.librarySize()).isEqualTo(before.librarySize() - 5);
        assertThat(after.handSize()).isEqualTo(before.handSize() + firstPile);
        // the unchosen pile plus Fact or Fiction itself, which is on the stack when the pile is chosen
        assertThat(after.graveyard()).hasSize(before.graveyard().size() + 5 - firstPile + 1);
    }

    @Test
    void aVoteOffersTheEligiblePermanentsAndTheVotedOneIsExiled() {
        DeckSpec human = deck("Judgment", List.of(card("Plains", 12), card("Forest", 8),
                card("Runeclaw Bear", 2), card("Council's Judgment", 2)));
        DeckSpec bot = deck("Bot", List.of(card("Forest", 20), card("Wall of Wood", 4)));
        MatchView view = start("judgment", 20, human, bot);
        view = advance(view, v -> promptIs(v, "other"), v -> {
            if (promptIs(v, "attackers")) {
                return "Do not attack";
            }
            if (promptIs(v, "blockers")) {
                return "Do not block";
            }
            if (!promptIs(v, "priority")) {
                return null;
            }
            OptionView land = firstOfKind(v, "play_land");
            if (land != null) {
                return land.label();
            }
            boolean ourBear = names(player(v, 0).battlefield()).contains("Runeclaw Bear");
            boolean botWall = names(player(v, 1).battlefield()).contains("Wall of Wood");
            if (!ourBear) {
                return castOnPriority(v, "Runeclaw Bear");
            }
            if (botWall) {
                return castOnPriority(v, "Council's Judgment");
            }
            return "Pass priority";
        });

        assertThat(labels(view)).anyMatch(label -> label.startsWith("Wall of Wood"));
        assertThat(labels(view)).noneMatch(label -> label.startsWith("Runeclaw Bear"));
        int wallsBefore = countNamed(player(view, 1).battlefield(), "Wall of Wood");

        view = act(engine, view, firstStartingWith(view, "Wall of Wood"));
        view = advance(view, v -> countNamed(player(v, 1).battlefield(), "Wall of Wood") < wallsBefore, v -> null);

        assertThat(countNamed(player(view, 1).battlefield(), "Wall of Wood")).isEqualTo(wallsBefore - 1);
        assertThat(names(player(view, 1).exile())).contains("Wall of Wood");
        assertThat(names(player(view, 0).battlefield())).contains("Runeclaw Bear");
    }

    @Test
    void namingACardExilesEveryCopyFromTheChosenPlayersZones() {
        DeckSpec human = deck("Extraction", List.of(card("Mountain", 10), card("Swamp", 10),
                card("Lightning Bolt", 2), card("Cranial Extraction", 2)));
        MatchView view = start("extraction", 21, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "other") && optionNamed(v, "Lightning Bolt") != null, v -> {
            if (promptIs(v, "target")) {
                return v.prompt().title().contains("Cranial Extraction")
                        ? optionNamed(v, "You")
                        : optionNamed(v, "Forge bot");
            }
            if (!promptIs(v, "priority")) {
                return null;
            }
            OptionView land = firstOfKind(v, "play_land");
            if (land != null) {
                return land.label();
            }
            if (!names(player(v, 0).graveyard()).contains("Lightning Bolt")) {
                return castOnPriority(v, "Lightning Bolt");
            }
            return castOnPriority(v, "Cranial Extraction");
        });

        assertThat(labels(view)).contains("Lightning Bolt");
        PlayerView before = player(view, 0);
        int boltsInHand = countNamed(before.hand(), "Lightning Bolt");

        view = act(engine, view, "Lightning Bolt");
        view = advance(view, v -> names(player(v, 0).exile()).contains("Lightning Bolt"), v -> null);

        PlayerView after = player(view, 0);
        assertThat(names(after.graveyard())).doesNotContain("Lightning Bolt");
        assertThat(names(after.exile())).contains("Lightning Bolt");
        assertThat(countNamed(after.hand(), "Lightning Bolt")).isZero();
        assertThat(after.handSize()).isEqualTo(before.handSize() - boltsInHand);
    }

    @Test
    void aChosenNumberIsOfferedAndItsEffectUsesIt() {
        DeckSpec human = deck("Bomb", List.of(card("Island", 20), card("Mind Bomb", 4)));
        MatchView view = start("bomb", 22, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "other"), v -> castOnPriority(v, "Mind Bomb"));

        assertThat(labels(view)).containsExactly("0", "1", "2", "3");
        assertThat(player(view, 0).life()).isEqualTo(20);
        view = act(engine, view, "0");
        view = advance(view, v -> player(v, 0).life() == 17, v -> null);

        assertThat(player(view, 0).life()).as("three cards not discarded means three damage").isEqualTo(17);
    }

    private MatchView start(String id, long seed, DeckSpec human, DeckSpec bot) {
        return toPriority(engine, engine.start(match(id, seed, human, bot)));
    }

    /** Answers prompts through the policy until done, taking the first option whenever the policy has no answer. */
    private MatchView advance(MatchView view, Predicate<MatchView> done, Function<MatchView, String> policy) {
        MatchView current = view;
        for (int step = 0; step < 600 && current.prompt() != null && !done.test(current); step++) {
            String label = policy.apply(current);
            if ("Pass priority".equals(label) && firstOfKind(current, "pass") != null) {
                // With a spell waiting, the pass button reads "Resolve".
                label = firstOfKind(current, "pass").label();
            }
            current = label == null ? answerFirst(engine, current) : act(engine, current, label);
        }
        return current;
    }

    /** Plays a land first, then casts the first of the named cards that is offered, otherwise passes. */
    private static String castOnPriority(MatchView view, String... cards) {
        if (!promptIs(view, "priority")) {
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

    /** The public game log, as plain lines, for effects whose result is not a pending prompt. */
    private static List<String> logLines(MatchView view) {
        return view.log().stream().map(LogLine::text).toList();
    }

    private static boolean logContains(MatchView view, String fragment) {
        return logLines(view).stream().anyMatch(line -> line.contains(fragment));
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
        for (OptionView option : view.prompt().options()) {
            if (option.label().startsWith(prefix)) {
                return option.label();
            }
        }
        return null;
    }

    private static String firstContaining(MatchView view, String fragment) {
        for (OptionView option : view.prompt().options()) {
            if (option.label().contains(fragment)) {
                return option.label();
            }
        }
        return null;
    }

    private static String optionNamed(MatchView view, String label) {
        return labels(view).contains(label) ? label : null;
    }

    private static int countNamed(List<CardView> cards, String name) {
        int count = 0;
        for (CardView card : cards) {
            if (name.equals(card.name())) {
                count++;
            }
        }
        return count;
    }

    private static boolean bearsAt(MatchView view, String stats) {
        for (CardView card : player(view, 0).battlefield()) {
            if ("Grizzly Bears".equals(card.name()) && stats.equals(card.stats())) {
                return true;
            }
        }
        return false;
    }

    private static boolean hasType(MatchView view, String name, String type) {
        for (CardView card : player(view, 0).battlefield()) {
            if (name.equals(card.name()) && card.typeLine() != null && card.typeLine().contains(type)) {
                return true;
            }
        }
        return false;
    }
}
