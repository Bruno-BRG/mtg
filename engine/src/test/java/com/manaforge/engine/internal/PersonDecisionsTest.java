package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.CardView;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.labels;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.names;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static com.manaforge.engine.internal.EngineTestKit.toPriority;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Decisions that Forge used to answer for a person. Each test drives a real match and shows that the seat is asked and
 * that the answer reaches the game: a counter count, a fate, a life total or a creature's stats.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class PersonDecisionsTest {

    private static final Pattern CURRENT_BID = Pattern.compile("Current Bid\\s*=\\s*(\\d+)");

    private final EngineTestKit.InMemoryJournal journal = new EngineTestKit.InMemoryJournal();
    private final ForgeMatchEngine engine = engine(journal);

    // ---- A number with an effect's context (remove up to N counters) ----

    @Test
    void removingCountersAsksForTheNumber() {
        DeckSpec human = deck("Counters", List.of(card("Swamp", 12), card("Forest", 8),
                card("Barkhide Troll", 3), card("Heartless Act", 3)));
        MatchView view = start("number", 41, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "other") && v.prompt().title().contains("number of +1/+1 counters to remove"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        if (!onBattlefield(v, 0, "Barkhide Troll")) {
                            return firstStartingWith(v, "Cast Barkhide Troll");
                        }
                        return firstStartingWith(v, "Cast Heartless Act");
                    }
                    if (promptIs(v, "mode")) {
                        return firstContaining(v, "Remove up to three counters");
                    }
                    if (promptIs(v, "target")) {
                        return firstStartingWith(v, "Barkhide Troll");
                    }
                    return null;
                });

        CardView troll = cardNamed(player(view, 0).battlefield(), "Barkhide Troll");
        assertThat(troll).as("the creature with the counter is on the battlefield").isNotNull();
        assertThat(troll.counters()).contains("+1/+1 x1");
        assertThat(labels(view)).as("the seat may choose 0 or 1 counters").contains("0", "1");

        view = choose(view, "1");
        view = advance(view, v -> {
            CardView current = cardNamed(player(v, 0).battlefield(), "Barkhide Troll");
            return current != null && current.counters().isEmpty();
        }, v -> null);

        CardView after = cardNamed(player(view, 0).battlefield(), "Barkhide Troll");
        assertThat(after).as("the counter was removed and the 2/2 stayed").isNotNull();
        assertThat(after.counters()).isEmpty();
        assertThat(after.stats()).isEqualTo("2/2");
    }

    // ---- A two-way question with an effect's context (put or remove a counter) ----

    @Test
    void puttingOrRemovingACounterAsksWhich() {
        DeckSpec human = deck("Clock", List.of(card("Island", 10), card("Forest", 12),
                card("Barkhide Troll", 3), card("Clockspinning", 3)));
        MatchView view = start("binary", 42, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "confirm") && v.prompt().title().contains("what to do with"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        if (!onBattlefield(v, 0, "Barkhide Troll")) {
                            return firstStartingWith(v, "Cast Barkhide Troll");
                        }
                        return firstStartingWith(v, "Cast Clockspinning");
                    }
                    if (promptIs(v, "target")) {
                        return firstStartingWith(v, "Barkhide Troll");
                    }
                    return null;
                });

        assertThat(labels(view)).contains("Add a counter", "Remove a counter");
        assertThat(cardNamed(player(view, 0).battlefield(), "Barkhide Troll").counters()).contains("+1/+1 x1");

        view = choose(view, "Remove a counter");
        view = advance(view, v -> {
            CardView troll = cardNamed(player(v, 0).battlefield(), "Barkhide Troll");
            return troll != null && troll.counters().isEmpty();
        }, v -> null);

        CardView after = cardNamed(player(view, 0).battlefield(), "Barkhide Troll");
        assertThat(after).as("removing the counter leaves the 2/2 alive").isNotNull();
        assertThat(after.stats()).isEqualTo("2/2");
    }

    // ---- Assist: who helps pay ----

    @Test
    void castingAnAssistSpellAsksWhoHelpsPay() {
        DeckSpec human = deck("Assist", List.of(card("Plains", 18), card("Bring Down", 3)));
        DeckSpec bot = deck("Bot", List.of(card("Forest", 20), card("Craw Wurm", 4)));
        MatchView view = start("assist", 43, human, bot);
        view = advance(view, v -> promptIs(v, "choose_player") && v.prompt().title().contains("assist"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        if (onBattlefield(v, 1, "Craw Wurm")) {
                            return firstStartingWith(v, "Cast Bring Down");
                        }
                        return null;
                    }
                    if (promptIs(v, "target")) {
                        return firstStartingWith(v, "Craw Wurm");
                    }
                    if (promptIs(v, "pay_mana")) {
                        return "Auto pay";
                    }
                    return null;
                });

        assertThat(labels(view)).as("the other seat is offered, and the caster may choose none").contains("Forge bot");
        assertThat(labels(view)).anyMatch(label -> label.startsWith("None of these"));

        view = choose(view, "Forge bot");
        view = advance(view, v -> names(player(v, 1).graveyard()).contains("Craw Wurm"), v -> {
            if (promptIs(v, "pay_mana")) {
                return "Auto pay";
            }
            return null;
        });

        assertThat(names(player(view, 1).graveyard())).contains("Craw Wurm");
    }

    // ---- Assist: the helper's share is its own choice ----

    @Test
    void anAssistantsContributionIsThePersonsChoice() {
        String id = "assist-two";
        DeckSpec caster = deck("Caster", List.of(card("Plains", 18), card("Bring Down", 3)));
        DeckSpec helper = deck("Helper", List.of(card("Forest", 20), card("Steel Leaf Champion", 4)));
        engine.start(matchSeats(id, 44, List.of(person("Caster", caster), person("Helper", helper))));

        MatchView owing = owed(id, 2);
        MatchView assist = null;
        for (int step = 0; step < 2000 && owing != null; step++) {
            int seat = owing.prompt().seat();
            MatchView owner = engine.view(id, seat);
            if (seat == 1 && owner.prompt().kind().equals("other") && owner.prompt().title().contains("Assist Bring Down")) {
                assist = owner;
                break;
            }
            choose(owner, decide(owner, seat));
            owing = owed(id, 2);
        }

        assertThat(assist).as("the helper is asked for a share").isNotNull();
        assertThat(labels(assist)).contains("0", "1", "2", "3");
        int tappedBefore = tappedForests(assist, 1);
        choose(assist, "2");
        int tappedAfterShare = tappedForests(engine.view(id, 1), 1);

        MatchView view = engine.view(id, 1);
        view = advanceSeat(id, view, 1, v -> names(player(v, 1).graveyard()).contains("Steel Leaf Champion"), v -> {
            if (promptIs(v, "pay_mana")) {
                return "Auto pay";
            }
            if (promptIs(v, "priority") || promptIs(v, "choose_player") || promptIs(v, "target")) {
                return null;
            }
            return null;
        });

        assertThat(names(player(view, 1).graveyard())).contains("Steel Leaf Champion");
        assertThat(tappedAfterShare).as("the helper's two Forests paid its share").isGreaterThan(tappedBefore);
    }

    // ---- Bidding life ----

    @Test
    void biddingLifeAsksWhetherToTopTheBid() {
        DeckSpec human = deck("Bid", List.of(card("Swamp", 20), card("Pain's Reward", 3)));
        MatchView view = start("bid", 45, human, landDeck("Bot"));
        view = advance(view, v -> promptIs(v, "confirm") && v.prompt().title().contains("Current Bid"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        return firstStartingWith(v, "Cast Pain's Reward");
                    }
                    if (promptIs(v, "other") && v.prompt().title().contains("starting bid")) {
                        return "0";
                    }
                    return null;
                });

        assertThat(labels(view)).containsExactly("Yes", "No");
        view = choose(view, "Yes");
        view = advance(view, v -> promptIs(v, "other") && v.prompt().title().contains("higher bid"), v -> null);
        assertThat(labels(view)).as("bids are made in life from 1 to 9").contains("5");
        view = choose(view, "5");

        view = advance(view, v -> promptIs(v, "confirm") && v.prompt().title().contains("Current Bid"), v -> null);
        int winningBid = bidOf(view);
        assertThat(winningBid).as("the person's bid was registered and the bot topped it").isGreaterThan(5);

        PlayerView botBefore = player(view, 1);
        view = choose(view, "No");
        view = advance(view, v -> player(v, 1).life() < botBefore.life(), v -> {
            if (promptIs(v, "confirm") && v.prompt().title().contains("Current Bid")) {
                return "No";
            }
            return null;
        });

        assertThat(player(view, 1).life()).as("declining ended the auction and the bidder paid its bid")
                .isEqualTo(botBefore.life() - winningBid);
    }

    // ---- A prevention shield divided over several targets ----

    @Test
    void dividingAPreventionShieldIsThePersonsChoice() {
        DeckSpec human = deck("Shield", List.of(card("Swamp", 12), card("Plains", 10),
                card("Typhoid Rats", 3), card("Pestilence", 2), card("Harm's Way", 3)));
        MatchView view = start("shield", 46, human, landDeck("Bot"));
        boolean[] harmCast = {false};
        boolean[] shieldReady = {false};
        view = advance(view, v -> promptIs(v, "other") && v.prompt().title().contains("Prevent damage"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        if (countNamed(player(v, 0).battlefield(), "Typhoid Rats") < 2) {
                            return firstStartingWith(v, "Cast Typhoid Rats");
                        }
                        if (!onBattlefield(v, 0, "Pestilence")) {
                            return firstStartingWith(v, "Cast Pestilence");
                        }
                        if (!harmCast[0]) {
                            String harm = firstStartingWith(v, "Cast Harm's Way");
                            if (harm != null) {
                                harmCast[0] = true;
                            }
                            return harm;
                        }
                        // Let Harm's Way resolve and record its source before activating Pestilence.
                        return shieldReady[0] ? firstStartingWith(v, "Activate Pestilence") : null;
                    }
                    if (promptIs(v, "choose_card") && v.prompt().title().toLowerCase().contains("source")) {
                        shieldReady[0] = true;
                        return firstStartingWith(v, "Pestilence");
                    }
                    if (promptIs(v, "target")) {
                        return firstStartingWith(v, "Forge bot");
                    }
                    return null;
                });

        assertThat(view.prompt().options()).as("the shield is offered to each damaged target").isNotEmpty();
        assertThat(view.prompt().title()).contains("Prevent damage");
        // Take a point for the person when it is offered, and leave the rest for the 1/1s. The rules force the
        // remaining points where they still fit, so this split is the same whatever order the engine lists targets.
        boolean[] youServed = {false};
        while (promptIs(view, "other") && view.prompt().title().contains("Prevent damage")) {
            String forYou = firstStartingWith(view, "1 to You");
            String noneForYou = firstStartingWith(view, "0 to ");
            String choice;
            if (forYou != null) {
                youServed[0] = true;
                choice = forYou;
            } else if (!youServed[0] && noneForYou != null) {
                choice = noneForYou;
            } else {
                choice = view.prompt().options().get(0).label();
            }
            view = choose(view, choice);
        }
        view = advance(view, v -> promptIs(v, "priority"), v -> null);

        assertThat(player(view, 0).life()).as("the point taken for the person prevented the damage to it").isEqualTo(20);
        assertThat(countNamed(player(view, 0).battlefield(), "Typhoid Rats"))
                .as("the one point left over saved exactly one 1/1").isEqualTo(1);
        assertThat(names(player(view, 0).graveyard())).as("the other 1/1 took its damage").contains("Typhoid Rats");
    }

    // ---- Which rolled die to ignore ----

    @Test
    void choosingARollToIgnoreChangesTheStoredResult() {
        DeckSpec human = deck("Dice", List.of(card("Island", 10), card("Forest", 12),
                card("Bamboozling Beeble", 3), card("Centaur of Attention", 3)));
        MatchView view = start("ignore", 47, human, landDeck("Bot"));
        boolean[] rigged = {false};
        view = advance(view, v -> promptIs(v, "other") && v.prompt().title().contains("roll to ignore"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        if (!onBattlefield(v, 0, "Bamboozling Beeble")) {
                            return firstStartingWith(v, "Cast Bamboozling Beeble");
                        }
                        if (rigged[0]) {
                            return firstStartingWith(v, "Cast Centaur of Attention");
                        }
                        String activate = firstStartingWith(v, "Activate Bamboozling Beeble");
                        if (activate != null && untappedLands(v, 0) >= 7) {
                            rigged[0] = true;
                            return activate;
                        }
                        return null;
                    }
                    if (promptIs(v, "target")) {
                        return firstStartingWith(v, "You");
                    }
                    return null;
                });

        List<String> rolls = labels(view);
        assertThat(rolls).as("the extra die makes at least two rolls").hasSizeGreaterThanOrEqualTo(2);
        assertThat(rolls).allMatch(label -> label.matches("\\d+"));
        int ignored = Integer.parseInt(rolls.get(0));
        view = choose(view, rolls.get(0));

        int expected = 3 + maxFrequencyWithout(rolls, ignored);
        view = advance(view, v -> onBattlefield(v, 0, "Centaur of Attention"), v -> null);
        CardView centaur = cardNamed(player(view, 0).battlefield(), "Centaur of Attention");
        assertThat(centaur).as("the Centaur entered").isNotNull();
        assertThat(centaur.stats()).as("its power is the base 3/3 plus the largest group of equal stored rolls")
                .isEqualTo(expected + "/" + expected);
    }

    // ---- Which rolled die to exchange ----

    @Test
    void exchangingARollIsThePersonsChoice() {
        DeckSpec human = diceWhackerDeck();
        MatchView view = start("swap", 48, human, landDeck("Bot"));
        boolean[] spurt = {false};
        view = advance(view, v -> spurt[0] && promptIs(v, "other")
                        && v.prompt().title().contains("Exchange one of these rolls"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        if (!onBattlefield(v, 0, "Grizzly Bears")) {
                            return firstStartingWith(v, "Cast Grizzly Bears");
                        }
                        if (!onBattlefield(v, 0, "Vedalken Squirrel-Whacker")) {
                            return firstStartingWith(v, "Cast Vedalken Squirrel-Whacker");
                        }
                        String growth = firstStartingWith(v, "Cast Growth Spurt");
                        if (growth != null) {
                            spurt[0] = true;
                        }
                        return growth;
                    }
                    if (promptIs(v, "target")) {
                        return firstStartingWith(v, "Grizzly Bears");
                    }
                    return null;
                });

        assertThat(labels(view)).as("the exchange is optional").contains("Keep the roll");
        assertThat(labels(view)).anyMatch(label -> label.startsWith("Exchange the roll of "));
        CardView before = cardNamed(player(view, 0).battlefield(), "Vedalken Squirrel-Whacker");
        assertThat(before).isNotNull();
        String statsBefore = before.stats();
        view = choose(view, "Keep the roll");

        view = advance(view, v -> names(player(v, 0).graveyard()).contains("Growth Spurt"), v -> null);
        CardView after = cardNamed(player(view, 0).battlefield(), "Vedalken Squirrel-Whacker");
        assertThat(after).isNotNull();
        assertThat(after.stats()).as("declining keeps the whacker's stats").isEqualTo(statsBefore);
    }

    @Test
    void exchangingARollWithAStatUsesTheChosenValue() {
        DeckSpec human = diceWhackerDeck();
        MatchView view = start("swap-value", 49, human, landDeck("Bot"));
        boolean[] spurt = {false};
        view = advance(view, v -> spurt[0] && promptIs(v, "other")
                        && v.prompt().title().contains("Exchange one of these rolls"),
                v -> {
                    if (promptIs(v, "priority")) {
                        OptionView land = firstOfKind(v, "play_land");
                        if (land != null) {
                            return land.label();
                        }
                        if (!onBattlefield(v, 0, "Grizzly Bears")) {
                            return firstStartingWith(v, "Cast Grizzly Bears");
                        }
                        if (!onBattlefield(v, 0, "Vedalken Squirrel-Whacker")) {
                            return firstStartingWith(v, "Cast Vedalken Squirrel-Whacker");
                        }
                        String growth = firstStartingWith(v, "Cast Growth Spurt");
                        if (growth != null) {
                            spurt[0] = true;
                        }
                        return growth;
                    }
                    if (promptIs(v, "target")) {
                        return firstStartingWith(v, "Grizzly Bears");
                    }
                    return null;
                });

        String exchange = firstStartingWith(view, "Exchange the roll of ");
        assertThat(exchange).isNotNull();
        int roll = Integer.parseInt(exchange.replaceAll("\\D+(\\d+)$", "$1"));
        view = choose(view, exchange);

        view = advance(view, v -> promptIs(v, "other") && v.prompt().title().contains("which stat"), v -> {
            if (promptIs(v, "choose_card")) {
                return firstStartingWith(v, "Vedalken Squirrel-Whacker");
            }
            return null;
        });
        assertThat(labels(view)).anyMatch(label -> label.startsWith("Power"));
        view = choose(view, firstStartingWith(view, "Power"));

        view = advance(view, v -> names(player(v, 0).graveyard()).contains("Growth Spurt"), v -> null);
        CardView whacker = cardNamed(player(view, 0).battlefield(), "Vedalken Squirrel-Whacker");
        assertThat(whacker).isNotNull();
        assertThat(whacker.stats()).as("the chosen roll became its power").startsWith(roll + "/");
    }

    // ---- Setup and helpers ----

    private static DeckSpec diceWhackerDeck() {
        return deck("Swap", List.of(card("Island", 10), card("Forest", 12),
                card("Grizzly Bears", 3), card("Vedalken Squirrel-Whacker", 3), card("Growth Spurt", 3)));
    }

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

    /** The same, for a seat other than seat 0 in a multi-seat match. */
    private MatchView advanceSeat(String id, MatchView view, int seat, Predicate<MatchView> done,
            Function<MatchView, String> policy) {
        MatchView current = engine.view(id, seat);
        for (int step = 0; step < 800; step++) {
            MatchView owing = owed(id, 2);
            if (owing == null || done.test(owing)) {
                return owing == null ? engine.view(id, seat) : owing;
            }
            if (owing.prompt().seat() != seat) {
                // Another seat owes the decision; answer it with that seat's own plan so the game can move on.
                choose(owing, decide(owing, owing.prompt().seat()));
                continue;
            }
            current = choose(owing, policy.apply(owing));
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

    private static String decide(MatchView view, int seat) {
        if ("priority".equals(view.prompt().kind())) {
            OptionView land = firstOfKind(view, "play_land");
            if (land != null) {
                return land.label();
            }
            if (seat == 1) {
                return firstStartingWith(view, "Cast Steel Leaf Champion");
            }
            if (onBattlefield(view, 1, "Steel Leaf Champion")) {
                return firstStartingWith(view, "Cast Bring Down");
            }
            return null;
        }
        if ("target".equals(view.prompt().kind())) {
            return firstStartingWith(view, "Steel Leaf Champion");
        }
        if ("choose_player".equals(view.prompt().kind())) {
            return firstStartingWith(view, "Helper");
        }
        if ("pay_mana".equals(view.prompt().kind())) {
            return "Auto pay";
        }
        return null;
    }

    /** The view of the first seat that owes a decision, or null when no seat does. */
    private MatchView owed(String id, int seats) {
        for (int seat = 0; seat < seats; seat++) {
            MatchView view = engine.view(id, seat);
            if (view.prompt() != null) {
                return view;
            }
        }
        return null;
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

    private static int countNamed(List<CardView> cards, String name) {
        int count = 0;
        for (CardView card : cards) {
            if (name.equals(card.name())) {
                count++;
            }
        }
        return count;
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

    private static int tappedForests(MatchView view, int seat) {
        int count = 0;
        for (CardView card : player(view, seat).battlefield()) {
            if (card.tapped() && "Forest".equals(card.name())) {
                count++;
            }
        }
        return count;
    }

    private static int bidOf(MatchView view) {
        Matcher matcher = CURRENT_BID.matcher(view.prompt().title());
        assertThat(matcher.find()).as("the prompt names the current bid: " + view.prompt().title()).isTrue();
        return Integer.parseInt(matcher.group(1));
    }

    /** The largest group of equal roll values once one occurrence of the ignored value is taken out. */
    private static int maxFrequencyWithout(List<String> labels, int ignored) {
        var counts = new ArrayList<Integer>();
        boolean removed = false;
        for (String label : labels) {
            int value = Integer.parseInt(label);
            boolean skip = !removed && value == ignored;
            if (skip) {
                removed = true;
                continue;
            }
            counts.add(value);
        }
        int best = 1;
        for (int i = 0; i < counts.size(); i++) {
            int same = 0;
            for (int j = 0; j < counts.size(); j++) {
                if (counts.get(i).equals(counts.get(j))) {
                    same++;
                }
            }
            best = Math.max(best, same);
        }
        return best;
    }
}
