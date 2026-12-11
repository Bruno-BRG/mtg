package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.AmountBounds;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.CombatLine;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Predicate;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unusual combat for a person at the table: declaring attackers and blockers and the combat field of the seat view,
 * first strike and double strike, forced blocks (Lure), deathtouch and trample damage assignment, menace, ninjutsu,
 * "attacks each combat if able", exalted, myriad in a two-player game, extra combat, and creatures attacking a
 * planeswalker. The person is the attacker in some tests and the defender in others; the bot never answers a prompt here.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class CombatEffectsTest {

    private static final int MAX_STEPS = 500;

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);
    /** Every view the person had to answer, oldest first, so a test can assert on the prompts it saw. */
    private final List<MatchView> stops = new ArrayList<>();
    private final java.util.Set<String> aurasCast = new java.util.HashSet<>();
    private int attacksThisTurn;
    private boolean attackedThisTurn;
    private int lastTurn = -1;

    @Test
    void theAttackerViewShowsTheAttackerItsDefenderAndAnEmptyBlockList() {
        DeckSpec human = deck("Bears", List.of("Forest", "Grizzly Bears"));
        MatchView view = engine.start(match("attack-view", 11, human, lands("Bot")));

        view = drive(view, state -> state.players().get(1).life() == 18,
                state -> priority(state, List.of("Grizzly Bears"), attackWith("Grizzly Bears")));

        assertThat(stops).anySatisfy(stop -> {
            CombatLine line = combatLineFor(stop, "Grizzly Bears");
            assertThat(line).as("the attacking creature is in the combat field").isNotNull();
            assertThat(line.defenderSeat()).isEqualTo(1);
            assertThat(line.blockerIds()).as("the bot had nothing to block with").isEmpty();
        });
        assertThat(stops).anySatisfy(stop -> {
            assertThat(stop.prompt().kind()).isEqualTo("attackers");
            assertThat(labels(stop)).contains("Do not attack").contains("Attack with Grizzly Bears");
        });
        assertThat(view.players().get(1).life()).isEqualTo(18);
    }

    @Test
    void aCreatureThatMustAttackRefusesAnEmptyDeclaration() {
        DeckSpec human = deck("Juggernauts", List.of("Mountain", "Juggernaut"));
        MatchView view = engine.start(match("must-attack", 23, human, lands("Bot")));

        // Stop at the first declare-attackers step where the Juggernaut can attack.
        view = drive(view, state -> attacksWith(state, "Juggernaut"),
                state -> priority(state, List.of("Juggernaut"), CombatEffectsTest::firstOption));
        assertThat(labels(view)).as("Juggernaut must attack, so the declaration is not legal yet")
                .contains("Attack as the rules require");

        view = submit(view, firstOption(view));
        assertThat(view.prompt().kind()).isEqualTo("attackers");
        assertThat(view.prompt().title()).as("the person is told why the declaration is refused")
                .contains("a creature must attack");
        assertThat(labels(view)).contains("Attack as the rules require");

        view = submit(view, optionStartingWith(view, "Attack as the rules require"));
        assertThat(combatLineFor(view, "Juggernaut")).isNotNull();
        assertThat(combatLineFor(view, "Juggernaut").defenderSeat()).isEqualTo(1);
        assertThat(combatLineFor(view, "Juggernaut").blockerIds()).isEmpty();
    }

    @Test
    void exaltedPumpsACreatureThatAttacksAlone() {
        DeckSpec human = deck("Squires", List.of("Plains", "Akrasan Squire"));
        MatchView view = engine.start(match("exalted-alone", 31, human, lands("Bot")));

        view = drive(view, state -> loneAttacker(state, "Akrasan Squire", "2/2") != null,
                state -> priority(state, List.of("Akrasan Squire"), oneAttackerThenConfirm("Akrasan Squire")));

        CardView attacker = loneAttacker(view, "Akrasan Squire", "2/2");
        assertThat(attacker).as("the lone attacker is pumped by its own exalted trigger").isNotNull();
        assertThat(attacker.stats()).isEqualTo("2/2");
    }

    @Test
    void exaltedDoesNotPumpCreaturesWhenTwoAttack() {
        DeckSpec human = deck("Squires", List.of("Plains", "Akrasan Squire"));
        MatchView view = engine.start(match("exalted-pair", 37, human, lands("Bot")));

        view = drive(view, state -> combatAttackers(state).size() == 2,
                state -> priority(state, List.of("Akrasan Squire"), twoAttackersThenConfirm("Akrasan Squire")));

        List<CardView> attackers = combatAttackers(view);
        assertThat(attackers).hasSize(2);
        assertThat(attackers).allSatisfy(attacker -> assertThat(attacker.stats()).isEqualTo("1/1"));
    }

    @Test
    void doubleStrikeDealsDamageInTwoSteps() {
        DeckSpec human = deck("Aces", List.of("Plains", "Fencing Ace"));
        MatchView view = engine.start(match("double-strike", 41, human, lands("Bot")));

        view = drive(view, state -> state.players().get(1).life() == 18,
                state -> priority(state, List.of("Fencing Ace"), attackWith("Fencing Ace")));

        assertThat(stops).anySatisfy(stop -> assertThat(combatLineFor(stop, "Fencing Ace")).isNotNull());
        assertThat(view.players().get(1).life()).as("1+1 damage from the two damage steps").isEqualTo(18);
        assertThat(view.log().stream().map(line -> line.text()).filter(this::isFencingAceDamage).toList())
                .as("the double striker logs damage in both steps").hasSizeGreaterThanOrEqualTo(2);
    }

    @Test
    void lureForcesBlocksAndFirstStrikeKillsThemBeforeTheyDealDamage() {
        DeckSpec human = deckOf("Lured Knights", "10:Plains", "10:Forest", "4:Knight of Meadowgrain",
                "4:Lure", "4:Rancor");
        DeckSpec bot = deckOf("Bot Memnites", "20:Forest", "4:Memnite");
        MatchView view = engine.start(match("first-strike", 53, human, bot));

        // Knight of Meadowgrain with Rancor is a 4/2 first striker with trample; Lure forces every able blocker.
        view = drive(view, state -> combatLineWithBlocker(state, "Knight of Meadowgrain") != null,
                enchantThen("Knight of Meadowgrain", List.of("Rancor", "Lure"),
                        attackWhenArmed("Knight of Meadowgrain", "4/2", 1, 4)));

        CombatLine line = combatLineWithBlocker(view, "Knight of Meadowgrain");
        assertThat(line).as("Lure forces the defender's creatures to block").isNotNull();
        List<Integer> blockerIds = List.copyOf(line.blockerIds());
        assertThat(blockerIds).isNotEmpty();

        // The first strike damage kills every blocker, so none deals damage back and the Knight survives.
        view = drive(view, state -> state.players().get(1).graveyard().stream()
                        .map(CardView::id).toList().containsAll(blockerIds),
                enchantThen("Knight of Meadowgrain", List.of("Rancor", "Lure"), CombatEffectsTest::firstOption));
        assertThat(stops).anySatisfy(stop -> assertThat(stop.prompt().title())
                .as("the first damage step lets the person assign the trampling damage")
                .startsWith("Assign 4 damage from Knight of Meadowgrain"));
        assertThat(names(view.players().get(0).battlefield())).contains("Knight of Meadowgrain");
        assertThat(names(view.players().get(0).graveyard())).doesNotContain("Knight of Meadowgrain");

        // Where the person ordered the blockers, identical copies were told apart by their card id, and the
        // answered choice replays from the journal under the same label.
        assertThat(stops).anySatisfy(stop -> {
            if (stop.prompt() == null || !stop.prompt().title().startsWith("Order the blockers for")) {
                return;
            }
            List<OptionView> ordering = stop.prompt().options();
            assertThat(ordering.stream().map(OptionView::label).distinct().count())
                    .as("every ordering answer names a different copy").isEqualTo(ordering.size());
            if (ordering.size() > 1) {
                assertThat(ordering).allSatisfy(option -> assertThat(option.label())
                        .as("a repeated name carries its card id").endsWith(" #" + option.cardId()));
            }
        });
    }

    @Test
    void deathtouchAndTrampleLetThePersonAssignDamageToEachBlocker() {
        DeckSpec human = deck("Aetherborn", List.of("Swamp", "Forest", "Gifted Aetherborn", "Rancor", "Lure"));
        DeckSpec bot = deck("Bot Walls", List.of("Forest", "Wall of Wood"));
        MatchView view = engine.start(match("trample-deathtouch", 67, human, bot));

        // Aetherborn is 2/3; Rancor makes it a 4/3 trampling deathtoucher. Lure makes every able blocker block.
        view = drive(view, state -> assignmentPrompt(state) != null,
                enchantThen("Gifted Aetherborn", List.of("Rancor", "Lure"),
                        attackWhenArmed("Gifted Aetherborn", "4/3", 2, 3)));

        assertThat(view.prompt().kind()).isEqualTo("other");
        assertThat(view.prompt().title()).startsWith("Assign 4 damage from Gifted Aetherborn");
        assertThat(view.prompt().options().get(0).label())
                .as("deathtouch makes a single point of damage lethal, so no larger amount is forced")
                .startsWith("1 to ");
        // The typed-amount range is display metadata only: the offered answers are unchanged, and the prompt
        // names the attacker the seat may see (its source card), never a face-down front.
        AmountBounds bounds = view.prompt().amountBounds();
        assertThat(bounds).as("damage assignment carries its amount range").isNotNull();
        assertThat(bounds.min()).isEqualTo(1);
        assertThat(bounds.max()).isEqualTo(4);
        assertThat(bounds.step()).isEqualTo(1);
        assertThat(view.prompt().options()).extracting(OptionView::label)
                .containsExactly("1 to Wall of Wood", "2 to Wall of Wood", "3 to Wall of Wood", "4 to Wall of Wood");
        assertThat(view.prompt().sourceCard()).as("the attacker is the prompt's card").isNotNull();
        assertThat(view.prompt().sourceCard().name()).isEqualTo("Gifted Aetherborn");

        List<MatchView> assignments = stops.stream().filter(stop -> assignmentPrompt(stop) != null).toList();
        MatchView before = stops.get(stops.size() - 1);
        int lifeBefore = before.players().get(1).life();
        view = drive(view, state -> state.players().get(1).life() < lifeBefore,
                enchantThen("Gifted Aetherborn", List.of("Rancor", "Lure"), CombatEffectsTest::firstOption));
        assignments = stops.stream().filter(stop -> assignmentPrompt(stop) != null).toList();

        assertThat(graveyard(view, 1)).as("every blocker took a lethal point from deathtouch").contains("Wall of Wood");
        assertThat(view.players().get(1).life()).as("the excess damage tramples over").isLessThan(lifeBefore);
        assertThat(assignments).hasSizeBetween(2, 3);
    }

    @Test
    void aMenaceAttackerRefusesASingleBlocker() {
        DeckSpec human = deckOf("Blockers", "20:Forest", "4:Grizzly Bears");
        DeckSpec bot = deckOf("Bot Whelps", "12:Mountain", "4:Deranged Whelp");
        MatchView view = engine.start(match("menace", 71, human, bot));

        // Cast one Bear and never attack with it, so it is the person's only untapped creature.
        view = drive(view, state -> blockPromptForWhelp(state),
                state -> priority(state, List.of("Grizzly Bears"), menacedBlocker("Grizzly Bears")));
        assertThat(labels(view)).contains("Block with Grizzly Bears");

        view = submit(view, optionStartingWith(view, "Block with Grizzly Bears"));
        assertThat(labels(view)).contains("Do not block with Grizzly Bears");
        view = submit(view, optionStartingWith(view, "Done blocking"));

        assertThat(view.prompt().kind()).isEqualTo("blockers");
        assertThat(view.prompt().title()).as("a single creature cannot block a menace attacker")
                .startsWith("Declare blockers · ");
    }

    @Test
    void theBlockPromptOmitsACreatureTheRulesForbidAsABlocker() {
        DeckSpec human = deckOf("Walls", "8:Forest", "8:Wall of Wood", "8:Grizzly Bears");
        DeckSpec bot = deck("Bot Juggernauts", List.of("Mountain", "Juggernaut"));
        MatchView view = engine.start(match("wall-block", 79, human, bot));

        // Stop at a Juggernaut attack while both the Wall and the Bear are ready to block.
        view = drive(view, state -> blockPromptFor(state, "Juggernaut") != null,
                state -> priority(state, List.of("Wall of Wood", "Grizzly Bears"), doNotBlock()));

        List<String> offered = labels(view);
        assertThat(offered).as("Juggernaut cannot be blocked by Walls").doesNotContain("Block with Wall of Wood");
        assertThat(offered).contains("Block with Grizzly Bears");
        assertThat(offered).contains("Do not block");
    }

    @Test
    void ninjutsuIsOfferedWithAnUnblockedAttackerAndSwapsItForTheNinja() {
        DeckSpec human = deck("Ninja", List.of("Island", "Ninja of the Deep Hours", "Flying Men"));
        MatchView view = engine.start(match("ninjutsu", 83, human, lands("Bot")));

        // A flier attacks; the Ninja stays in hand. Main-phase priority must not offer the combat-only ninjutsu.
        view = drive(view, state -> ninjutsuOption(state) != null,
                state -> priority(state, List.of("Flying Men"), attackWith("Flying Men")));
        assertThat(stops).filteredOn(stop -> stop.prompt() != null && stop.phase().startsWith("MAIN"))
                .allSatisfy(stop -> assertThat(ninjutsuOption(stop)).isNull());

        OptionView ninjutsu = ninjutsuOption(view);
        assertThat(ninjutsu.card()).as("the Ninja in hand travels with the option").isNotNull();
        assertThat(ninjutsu.card().name()).isEqualTo("Ninja of the Deep Hours");
        assertThat(ninjutsu.label()).contains("Ninja of the Deep Hours");

        view = submit(view, ninjutsu);
        view = drive(view, state -> combatLineFor(state, "Ninja of the Deep Hours") != null,
                CombatEffectsTest::firstOption);

        CombatLine line = combatLineFor(view, "Ninja of the Deep Hours");
        assertThat(line).as("the Ninja enters the combat as an attacker").isNotNull();
        assertThat(line.defenderSeat()).isEqualTo(1);
        assertThat(names(view.players().get(0).battlefield())).contains("Ninja of the Deep Hours");
        assertThat(names(view.players().get(0).hand())).as("the returned attacker is back in hand").contains("Flying Men");
        assertThat(cardView(view, line.attackerId()).tapped()).isTrue();
    }

    @Test
    void myriadMakesNoExtraTokensWithOneOpponent() {
        DeckSpec human = deck("Heralds", List.of("Plains", "Herald of the Host"));
        MatchView view = engine.start(match("myriad", 89, human, lands("Bot")));

        view = drive(view, state -> state.players().get(1).life() == 16,
                castOnceThenAttack("Herald of the Host"));

        assertThat(stops).anySatisfy(stop -> assertThat(combatLineFor(stop, "Herald of the Host")).isNotNull());
        assertThat(view.players().get(0).battlefield()).filteredOn(card -> "Herald of the Host".equals(card.name()))
                .as("no token copies with only one opponent").hasSize(1);
        assertThat(view.players().get(1).life()).isEqualTo(16);
    }

    @Test
    void relentlessAssaultGivesASecondCombatPhaseInTheSameTurn() {
        DeckSpec human = deck("Goblins", List.of("Mountain", "Raging Goblin", "Relentless Assault"));
        MatchView view = engine.start(match("extra-combat", 97, human, lands("Bot")));
        view = drive(view, state -> attacksThisTurn >= 2, state -> {
            if (state.turn() != lastTurn) {
                lastTurn = state.turn();
                attackedThisTurn = false;
                attacksThisTurn = 0;
            }
            if (state.prompt() != null && "priority".equals(state.prompt().kind())) {
                if ("MAIN2".equals(state.phase()) && attackedThisTurn) {
                    OptionView relentless = optionStartingWith(state, "Cast Relentless Assault");
                    if (relentless != null) {
                        return relentless;
                    }
                }
                boolean goblinOut = state.players().get(0).battlefield().stream()
                        .anyMatch(card -> "Raging Goblin".equals(card.name()));
                if (!goblinOut) {
                    OptionView goblin = optionStartingWith(state, "Cast Raging Goblin");
                    if (goblin != null) {
                        return goblin;
                    }
                }
                OptionView land = optionStartingWith(state, "Play ");
                if (land != null) {
                    return land;
                }
                OptionView pass = optionStartingWith(state, "Pass priority");
                if (pass != null) {
                    return pass;
                }
                OptionView resolve = optionStartingWith(state, "Resolve");
                return resolve != null ? resolve : firstOption(state);
            }
            if ("attackers".equals(state.prompt().kind())) {
                OptionView add = optionStartingWith(state, "Attack with Raging Goblin");
                if (add != null) {
                    attackedThisTurn = true;
                    attacksThisTurn++;
                    return add;
                }
                OptionView done = attackDone(state);
                return done != null ? done : firstOption(state);
            }
            return firstOption(state);
        });

        MatchView finalView = view;
        List<MatchView> attacks = stops.stream()
                .filter(stop -> stop.prompt() != null && "attackers".equals(stop.prompt().kind())
                        && attacksWith(stop, "Raging Goblin") && stop.turn() == finalView.turn())
                .toList();
        assertThat(attacks).as("a second declare-attackers step in the same turn").hasSizeGreaterThanOrEqualTo(2);
        assertThat(view.players().get(1).life()).isLessThan(20);
    }

    @Test
    void aCreatureCanAttackAPlaneswalkerAndDamageGoesToIt() {
        DeckSpec human = deck("Bears", List.of("Forest", "Grizzly Bears"));
        DeckSpec bot = deck("Jaces", List.of("Island", "Jace Beleren"));
        MatchView view = engine.start(match("planeswalker", 101, human, bot));

        // Stop at the "whom?" question, answer it with the planeswalker, and remember its loyalty.
        view = drive(view, state -> planeswalkerAttack(state),
                state -> priority(state, List.of("Grizzly Bears"), attackPlaneswalker("Grizzly Bears")));
        assertThat(labels(view)).anyMatch(label -> label.startsWith("Jace Beleren #"));

        view = submit(view, optionStartingWith(view, "Jace Beleren"));
        view = drive(view, state -> combatLineFor(state, "Grizzly Bears") != null,
                state -> priority(state, List.of(), CombatEffectsTest::firstOption));
        CombatLine line = combatLineFor(view, "Grizzly Bears");
        assertThat(line.defenderSeat()).as("the planeswalker's controller is the defender seat").isEqualTo(1);
        int loyaltyBefore = planeswalkerLoyalty(view, "Jace Beleren");
        assertThat(loyaltyBefore).isPositive();

        view = drive(view, state -> planeswalkerLoyalty(state, "Jace Beleren") < loyaltyBefore,
                state -> priority(state, List.of(), CombatEffectsTest::firstOption));
        assertThat(view.players().get(1).life()).as("the damage went to the planeswalker, not the player").isEqualTo(20);
    }

    @Test
    void provokeLetsThePersonChooseWhichDefenderMustBlock() {
        DeckSpec human = deckOf("Vorines", "16:Forest", "4:Krosan Vorine");
        DeckSpec bot = deckOf("Bot Walls", "16:Forest", "8:Wall of Wood");
        MatchView view = engine.start(match("provoke", 107, human, bot));

        view = drive(view, state -> provokeTarget(state) != null, state -> {
            if (state.prompt() != null && "priority".equals(state.prompt().kind())) {
                OptionView vorine = optionStartingWith(state, "Cast Krosan Vorine");
                if (vorine != null) {
                    return vorine;
                }
                OptionView land = optionStartingWith(state, "Play ");
                if (land != null) {
                    return land;
                }
                OptionView pass = optionStartingWith(state, "Pass priority");
                if (pass != null) {
                    return pass;
                }
                OptionView resolve = optionStartingWith(state, "Resolve");
                return resolve != null ? resolve : firstOption(state);
            }
            if ("attackers".equals(state.prompt().kind())) {
                OptionView add = optionStartingWith(state, "Attack with Krosan Vorine");
                if (add != null) {
                    return untappedCreatures(state, 1) >= 1 ? add : optionStartingWith(state, "Do not attack");
                }
                OptionView done = attackDone(state);
                return done != null ? done : firstOption(state);
            }
            return firstOption(state);
        });

        assertThat(view.prompt().kind()).isEqualTo("target");
        assertThat(view.prompt().title()).as("the provoke trigger asks the person for its target").contains("Krosan Vorine");
        assertThat(labels(view)).as("the provoked creature is the person's choice").anyMatch(label -> label.startsWith("Wall of Wood"));
        OptionView wall = optionStartingWith(view, "Wall of Wood");
        assertThat(wall.card()).isNotNull();
        assertThat(wall.card().name()).isEqualTo("Wall of Wood");

        view = submit(view, wall);
        view = drive(view, state -> graveyard(state, 1).contains("Wall of Wood"), CombatEffectsTest::firstOption);

        assertThat(graveyard(view, 1)).as("the provoked creature had to block and died to the Vorine").contains("Wall of Wood");
        assertThat(view.log().stream().map(line -> line.text()).toList())
                .as("the game log records the forced block").anyMatch(text -> text.contains("block Krosan Vorine"));
    }

    @Test
    void provokeIsOptionalSoThePersonCanDeclineIt() {
        DeckSpec human = deckOf("Vorines", "16:Forest", "4:Krosan Vorine");
        DeckSpec bot = deckOf("Bot Walls", "16:Forest", "8:Wall of Wood");
        MatchView view = engine.start(match("provoke-decline", 113, human, bot));

        view = drive(view, state -> state.prompt() != null && "confirm".equals(state.prompt().kind())
                && state.prompt().title().contains("Krosan Vorine"), state -> {
            if (state.prompt() != null && "priority".equals(state.prompt().kind())) {
                OptionView vorine = optionStartingWith(state, "Cast Krosan Vorine");
                if (vorine != null) {
                    return vorine;
                }
                OptionView land = optionStartingWith(state, "Play ");
                if (land != null) {
                    return land;
                }
                OptionView pass = optionStartingWith(state, "Pass priority");
                if (pass != null) {
                    return pass;
                }
                OptionView resolve = optionStartingWith(state, "Resolve");
                return resolve != null ? resolve : firstOption(state);
            }
            if ("attackers".equals(state.prompt().kind())) {
                OptionView add = optionStartingWith(state, "Attack with Krosan Vorine");
                if (add != null) {
                    return untappedCreatures(state, 1) >= 1 ? add : optionStartingWith(state, "Do not attack");
                }
                OptionView done = attackDone(state);
                return done != null ? done : firstOption(state);
            }
            return firstOption(state);
        });

        // Provoke is "you may": after the target is chosen the person can still say no. Forge confirms an optional
        // trigger when it resolves, so the target prompt came first (the person saw it in the drive above).
        assertThat(view.prompt().kind()).as("the provoke trigger asks whether to use it").isEqualTo("confirm");
        assertThat(labels(view)).contains("Yes", "No");
        int turn = view.turn();
        view = submit(view, view.prompt().options().stream()
                .filter(option -> "No".equals(option.label())).findFirst().orElseThrow());
        view = drive(view, state -> state.prompt() == null || state.turn() > turn, CombatEffectsTest::firstOption);

        assertThat(view.log()).as("no creature was forced to block").noneMatch(line -> line.text().contains("blocks Krosan Vorine"));
        assertThat(names(view.players().get(1).battlefield())).as("the Wall was not forced to block").contains("Wall of Wood");
    }

    @Test
    void aCreatureCanAttackABattle() {
        DeckSpec human = deckOf("Battles", "16:Plains", "4:Invasion of Gobakhan", "4:Silvercoat Lion");
        MatchView view = engine.start(match("battle", 109, human, lands("Bot")));

        view = drive(view, state -> battleAttack(state) != null, state -> {
            if (state.prompt() != null && "priority".equals(state.prompt().kind())) {
                OptionView lion = optionStartingWith(state, "Cast Silvercoat Lion");
                if (lion != null) {
                    return lion;
                }
                OptionView invasion = optionStartingWith(state, "Cast Invasion of Gobakhan");
                if (invasion != null) {
                    return invasion;
                }
                OptionView land = optionStartingWith(state, "Play ");
                if (land != null) {
                    return land;
                }
                OptionView pass = optionStartingWith(state, "Pass priority");
                if (pass != null) {
                    return pass;
                }
                OptionView resolve = optionStartingWith(state, "Resolve");
                return resolve != null ? resolve : firstOption(state);
            }
            if ("target".equals(state.prompt().kind())) {
                OptionView battle = optionStartingWith(state, "Invasion of Gobakhan");
                if (battle != null) {
                    return battle;
                }
            }
            if ("attackers".equals(state.prompt().kind())) {
                boolean battleOut = state.players().get(0).battlefield().stream()
                        .anyMatch(card -> "Invasion of Gobakhan".equals(card.name()));
                OptionView add = optionStartingWith(state, "Attack with Silvercoat Lion");
                if (add != null && battleOut) {
                    return add;
                }
                OptionView done = attackDone(state);
                return done != null ? done : optionStartingWith(state, "Do not attack");
            }
            return firstOption(state);
        });

        assertThat(labels(view)).anyMatch(label -> label.startsWith("Invasion of Gobakhan #"));
        view = submit(view, optionStartingWith(view, "Invasion of Gobakhan"));
        view = drive(view, state -> combatLineFor(state, "Silvercoat Lion") != null,
                state -> priority(state, List.of(), CombatEffectsTest::firstOption));

        CombatLine line = combatLineFor(view, "Silvercoat Lion");
        assertThat(line).as("the battle is the defender").isNotNull();
        assertThat(line.defenderSeat()).as("the battle is controlled by its caster").isZero();
    }

    // ---- The person's choices ----

    /** Plays the creature, then each aura still in hand (one of each), while answering the aura target prompts. */
    private Function<MatchView, OptionView> enchantThen(String creature, List<String> auras,
            Function<MatchView, OptionView> combat) {
        return view -> {
            OptionView priority = enchantPriority(view, creature, auras);
            if (priority != null) {
                return priority;
            }
            if (view.prompt() != null && "target".equals(view.prompt().kind())) {
                OptionView target = optionStartingWith(view, creature);
                if (target != null) {
                    return target;
                }
            }
            return combat.apply(view);
        };
    }

    private OptionView enchantPriority(MatchView view, String creature, List<String> auras) {
        if (view.prompt() == null || !"priority".equals(view.prompt().kind())) {
            return null;
        }
        boolean out = view.players().get(0).battlefield().stream().anyMatch(card -> creature.equals(card.name()));
        if (out) {
            for (String aura : auras) {
                if (!aurasCast.contains(aura) && names(view.players().get(0).hand()).contains(aura)) {
                    OptionView cast = optionStartingWith(view, "Cast " + aura);
                    if (cast != null) {
                        aurasCast.add(aura);
                        return cast;
                    }
                }
            }
        }
        OptionView cast = optionStartingWith(view, "Cast " + creature);
        if (cast != null) {
            return cast;
        }
        OptionView land = optionStartingWith(view, "Play ");
        if (land != null) {
            return land;
        }
        OptionView pass = optionStartingWith(view, "Pass priority");
        if (pass != null) {
            return pass;
        }
        return optionStartingWith(view, "Resolve");
    }

    /** Returns the option that plays the named cards in order, a land, or passes. Null for a non-priority prompt. */
    private static OptionView priority(MatchView view, List<String> castOrder, Function<MatchView, OptionView> combat) {
        if (view.prompt() == null || !"priority".equals(view.prompt().kind())) {
            return combat.apply(view);
        }
        for (String name : castOrder) {
            OptionView cast = optionStartingWith(view, "Cast " + name);
            if (cast != null) {
                return cast;
            }
        }
        OptionView land = optionStartingWith(view, "Play ");
        if (land != null) {
            return land;
        }
        OptionView pass = optionStartingWith(view, "Pass priority");
        if (pass != null) {
            return pass;
        }
        OptionView resolve = optionStartingWith(view, "Resolve");
        return resolve != null ? resolve : combat.apply(view);
    }

    /** Declares the named attacker, then confirms the declaration. */
    private static Function<MatchView, OptionView> attackWith(String name) {
        return view -> {
            if (!"attackers".equals(view.prompt().kind())) {
                return firstOption(view);
            }
            OptionView add = optionStartingWith(view, "Attack with " + name);
            if (add != null) {
                return add;
            }
            OptionView done = attackDone(view);
            return done != null ? done : optionStartingWith(view, "Do not attack");
        };
    }

    /** Adds n creatures with the same name, one per prompt, then confirms. */
    private static Function<MatchView, OptionView> manyAttackersThenConfirm(String name, int count) {
        return view -> {
            if (!"attackers".equals(view.prompt().kind())) {
                return firstOption(view);
            }
            OptionView add = optionStartingWith(view, "Attack with " + name);
            if (add != null && view.combat().size() < count) {
                return add;
            }
            OptionView done = attackDone(view);
            return done != null ? done : firstOption(view);
        };
    }

    private static Function<MatchView, OptionView> oneAttackerThenConfirm(String name) {
        return manyAttackersThenConfirm(name, 1);
    }

    private static Function<MatchView, OptionView> twoAttackersThenConfirm(String name) {
        return manyAttackersThenConfirm(name, 2);
    }

    private static Function<MatchView, OptionView> doNotBlock() {
        return view -> {
            if ("blockers".equals(view.prompt().kind())) {
                OptionView done = blockDone(view);
                if (done != null) {
                    return done;
                }
            }
            return firstOption(view);
        };
    }

    /** Attacks with the named creature when it has the expected stats and the opponent has the expected blockers. */
    private static Function<MatchView, OptionView> attackWhenArmed(String name, String stats, int min, int max) {
        return view -> {
            if (!"attackers".equals(view.prompt().kind())) {
                return firstOption(view);
            }
            boolean armed = view.players().get(0).battlefield().stream()
                    .anyMatch(card -> name.equals(card.name()) && stats.equals(card.stats()));
            long blockers = untappedCreatures(view, 1);
            boolean ready = armed && blockers >= min && blockers <= max;
            OptionView add = optionStartingWith(view, "Attack with " + name);
            if (add != null) {
                return ready ? add : optionStartingWith(view, "Do not attack");
            }
            OptionView done = attackDone(view);
            return done != null && ready ? done : optionStartingWith(view, "Do not attack");
        };
    }

    /** Plays the named card only while none is on the battlefield, then attacks with it. */
    private static Function<MatchView, OptionView> castOnceThenAttack(String name) {
        return view -> {
            if (view.prompt() != null && "priority".equals(view.prompt().kind())) {
                boolean alreadyOut = view.players().get(0).battlefield().stream()
                        .anyMatch(card -> name.equals(card.name()));
                OptionView cast = alreadyOut ? null : optionStartingWith(view, "Cast " + name);
                if (cast != null) {
                    return cast;
                }
                OptionView land = optionStartingWith(view, "Play ");
                if (land != null) {
                    return land;
                }
                OptionView pass = optionStartingWith(view, "Pass priority");
                if (pass != null) {
                    return pass;
                }
                OptionView resolve = optionStartingWith(view, "Resolve");
                return resolve != null ? resolve : firstOption(view);
            }
            if ("attackers".equals(view.prompt().kind())) {
                OptionView add = optionStartingWith(view, "Attack with " + name);
                if (add != null) {
                    return add;
                }
                OptionView done = attackDone(view);
                return done != null ? done : optionStartingWith(view, "Do not attack");
            }
            return firstOption(view);
        };
    }

    /** A chooser for the person's turn while the bot attacks with a menace attacker: cast one Bear, never attack. */
    private static Function<MatchView, OptionView> menacedBlocker(String name) {
        return view -> {
            if (view.prompt() != null && "priority".equals(view.prompt().kind())) {
                boolean out = view.players().get(0).battlefield().stream().anyMatch(card -> name.equals(card.name()));
                if (!out) {
                    OptionView cast = optionStartingWith(view, "Cast " + name);
                    if (cast != null) {
                        return cast;
                    }
                }
                OptionView land = optionStartingWith(view, "Play ");
                if (land != null) {
                    return land;
                }
                OptionView pass = optionStartingWith(view, "Pass priority");
                if (pass != null) {
                    return pass;
                }
                OptionView resolve = optionStartingWith(view, "Resolve");
                return resolve != null ? resolve : firstOption(view);
            }
            OptionView done = blockDone(view);
            if (done != null) {
                return done;
            }
            OptionView noAttack = optionStartingWith(view, "Do not attack");
            return noAttack != null ? noAttack : firstOption(view);
        };
    }

    private static Function<MatchView, OptionView> attackPlaneswalker(String name) {
        return view -> {
            if (!"attackers".equals(view.prompt().kind())) {
                return firstOption(view);
            }
            boolean planeswalkerOut = view.players().get(1).battlefield().stream()
                    .anyMatch(card -> "Jace Beleren".equals(card.name()));
            OptionView add = optionStartingWith(view, "Attack with " + name);
            if (add != null && planeswalkerOut) {
                return add;
            }
            if (add == null) {
                OptionView done = attackDone(view);
                if (done != null) {
                    return done;
                }
            }
            OptionView no = optionStartingWith(view, "Do not attack");
            return no != null ? no : firstOption(view);
        };
    }

    // ---- The driver ----

    private MatchView drive(MatchView start, Predicate<MatchView> done, Function<MatchView, OptionView> choose) {
        MatchView view = start;
        for (int step = 0; step < MAX_STEPS; step++) {
            if (done.test(view)) {
                return view;
            }
            if (view.prompt() == null) {
                throw new AssertionError("The match settled without a prompt before the scenario: status " + view.status()
                        + ", life " + view.players().get(0).life() + "/" + view.players().get(1).life()
                        + ", turn " + view.turn() + ", winner " + view.winnerSeat()
                        + ", last " + (stops.isEmpty() ? "no stops" : stops.get(stops.size() - 1).prompt())
                        + ", log " + view.log().stream().map(line -> line.text()).toList());
            }
            stops.add(view);
            view = submit(view, choose.apply(view));
        }
        throw new AssertionError("The scenario was not reached in " + MAX_STEPS + " choices: status " + view.status()
                + ", life " + view.players().get(0).life() + "/" + view.players().get(1).life()
                + ", turn " + view.turn() + ", winner " + view.winnerSeat()
                + ", last " + (stops.isEmpty() ? "no stops" : stops.get(stops.size() - 1).prompt())
                + ", log " + view.log().stream().map(line -> line.text()).toList());
    }

    private MatchView submit(MatchView view, OptionView option) {
        return engine.submit(view.matchId(), 0, view.revision(), view.prompt().promptId(), option.id());
    }

    // ---- Decks ----

    /**
     * Twelve of each named basic land and four of every other card, so a test reaches its cards quickly. Use deckOf
     * when the counts matter.
     */
    private static DeckSpec deck(String name, List<String> cardNames) {
        var cards = new ArrayList<com.manaforge.engine.api.EngineTypes.CardRef>();
        var seen = new LinkedHashSet<String>();
        for (String cardName : cardNames) {
            if (isBasicLand(cardName)) {
                cards.add(card(cardName, 12));
            } else if (seen.add(cardName.toLowerCase(Locale.ROOT))) {
                cards.add(card(cardName, 4));
            }
        }
        return new DeckSpec(name, List.copyOf(cards), List.of());
    }

    /** A deck from "quantity:card name" entries. */
    private static DeckSpec deckOf(String name, String... entries) {
        var cards = new ArrayList<com.manaforge.engine.api.EngineTypes.CardRef>();
        for (String entry : entries) {
            int colon = entry.indexOf(':');
            cards.add(card(entry.substring(colon + 1), Integer.parseInt(entry.substring(0, colon))));
        }
        return new DeckSpec(name, List.copyOf(cards), List.of());
    }

    private static boolean isBasicLand(String name) {
        return switch (name.toLowerCase(Locale.ROOT)) {
            case "plains", "island", "forest", "swamp", "mountain" -> true;
            default -> false;
        };
    }

    /** A bot that can do nothing but play lands, so it never blocks and never attacks. */
    private static DeckSpec lands(String name) {
        return new DeckSpec(name, List.of(card("Forest", 24)), List.of());
    }

    // ---- View helpers ----

    private static boolean attacksWith(MatchView view, String name) {
        return view.prompt() != null && optionStartingWith(view, "Attack with " + name) != null;
    }

    private static CombatLine combatLineFor(MatchView view, String name) {
        for (CombatLine line : view.combat()) {
            if (name.equals(cardName(view, line.attackerId()))) {
                return line;
            }
        }
        return null;
    }

    private static CombatLine combatLineWithBlocker(MatchView view, String name) {
        CombatLine line = combatLineFor(view, name);
        return line != null && !line.blockerIds().isEmpty() ? line : null;
    }

    private static CardView loneAttacker(MatchView view, String name, String stats) {
        List<CardView> attackers = combatAttackers(view);
        if (attackers.size() != 1) {
            return null;
        }
        CardView attacker = attackers.get(0);
        return name.equals(attacker.name()) && stats.equals(attacker.stats()) ? attacker : null;
    }

    private static List<CardView> combatAttackers(MatchView view) {
        var attackers = new ArrayList<CardView>();
        for (CombatLine line : view.combat()) {
            CardView card = cardView(view, line.attackerId());
            if (card != null) {
                attackers.add(card);
            }
        }
        return attackers;
    }

    private static CardView cardView(MatchView view, int id) {
        for (PlayerView player : view.players()) {
            for (CardView card : player.battlefield()) {
                if (card.id() == id) {
                    return card;
                }
            }
        }
        return null;
    }

    private static String cardName(MatchView view, int id) {
        CardView card = cardView(view, id);
        return card == null ? null : card.name();
    }

    private static long untappedCreatures(MatchView view, int seat) {
        return view.players().get(seat).battlefield().stream()
                .filter(card -> !card.tapped() && card.stats() != null)
                .count();
    }

    private static List<String> names(List<CardView> cards) {
        return cards.stream().map(CardView::name).toList();
    }

    private static List<String> graveyard(MatchView view, int seat) {
        return names(view.players().get(seat).graveyard());
    }

    private static OptionView ninjutsuOption(MatchView view) {
        return optionStartingWith(view, "Activate Ninja of the Deep Hours");
    }

    private static OptionView assignmentPrompt(MatchView view) {
        return view.prompt() != null && "other".equals(view.prompt().kind())
                && view.prompt().title().startsWith("Assign ") ? view.prompt().options().get(0) : null;
    }

    private static boolean planeswalkerAttack(MatchView view) {
        return view.prompt() != null && "target".equals(view.prompt().kind())
                && optionStartingWith(view, "Jace Beleren") != null;
    }

    private static int planeswalkerLoyalty(MatchView view, String name) {
        for (PlayerView player : view.players()) {
            for (CardView card : player.battlefield()) {
                if (name.equals(card.name())) {
                    for (String counter : card.counters()) {
                        if (counter.startsWith("Loyalty x")) {
                            return Integer.parseInt(counter.substring("Loyalty x".length()));
                        }
                    }
                }
            }
        }
        return 0;
    }

    /** A blockers prompt where the bot's menace attacker is attacking and the person has exactly one untapped creature. */
    private static OptionView provokeTarget(MatchView view) {
        if (view.prompt() == null || !"target".equals(view.prompt().kind())
                || !view.prompt().title().contains("Krosan Vorine")) {
            return null;
        }
        return optionStartingWith(view, "Wall of Wood");
    }

    private static OptionView battleAttack(MatchView view) {
        if (view.prompt() == null || !"target".equals(view.prompt().kind())
                || !view.prompt().title().contains("Silvercoat Lion")) {
            return null;
        }
        return optionStartingWith(view, "Invasion of Gobakhan");
    }

    private static boolean blockPromptForWhelp(MatchView view) {        if (view.prompt() == null || !"blockers".equals(view.prompt().kind())) {
            return false;
        }
        return view.combat().stream().anyMatch(line -> "Deranged Whelp".equals(cardName(view, line.attackerId())))
                && untappedCreatures(view, 0) == 1;
    }

    private static OptionView blockPromptFor(MatchView view, String attackerName) {
        if (view.prompt() == null || !"blockers".equals(view.prompt().kind()) || combatLineFor(view, attackerName) == null) {
            return null;
        }
        boolean wallReady = view.players().get(0).battlefield().stream()
                .anyMatch(card -> "Wall of Wood".equals(card.name()) && !card.tapped());
        boolean bearReady = view.players().get(0).battlefield().stream()
                .anyMatch(card -> "Grizzly Bears".equals(card.name()) && !card.tapped());
        return wallReady && bearReady ? optionStartingWith(view, "Block with Grizzly Bears") : null;
    }

    private boolean isFencingAceDamage(String text) {
        return text.contains("Fencing Ace") && text.toLowerCase(Locale.ROOT).contains("damage");
    }

    // ---- Option helpers ----

    private static OptionView firstOption(MatchView view) {
        return view.prompt() == null || view.prompt().options().isEmpty() ? null : view.prompt().options().get(0);
    }

    private static OptionView optionStartingWith(MatchView view, String prefix) {
        if (view.prompt() == null) {
            return null;
        }
        return view.prompt().options().stream().filter(option -> option.label().startsWith(prefix)).findFirst().orElse(null);
    }

    /** The option naming one particular copy, when several answers share a card name. */
    private static OptionView optionForCard(MatchView view, int cardId) {
        if (view.prompt() == null) {
            return null;
        }
        return view.prompt().options().stream()
                .filter(option -> option.cardId() != null && option.cardId() == cardId).findFirst().orElse(null);
    }

    private static OptionView attackDone(MatchView view) {
        if (view.prompt() == null) {
            return null;
        }
        return view.prompt().options().stream()
                .filter(option -> option.label().startsWith("Attack with ")
                        && (option.label().endsWith("creature") || option.label().endsWith("creatures")))
                .findFirst().orElse(null);
    }

    private static OptionView blockDone(MatchView view) {
        if (view.prompt() == null) {
            return null;
        }
        return view.prompt().options().stream()
                .filter(option -> option.label().startsWith("Done blocking") || option.label().equals("Do not block"))
                .findFirst().orElse(null);
    }

    private static List<String> labels(MatchView view) {
        return view.prompt() == null ? List.of() : view.prompt().options().stream().map(OptionView::label).toList();
    }
}
