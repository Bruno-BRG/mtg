package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.PlayerView;
import com.manaforge.engine.api.EngineTypes.PromptView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.MatchEngine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.bot;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.fail;

/**
 * Fuzzes the human seat against the Forge bot through the public engine API. At every prompt the person picks a seeded
 * random option, favouring choices that move the game on, across decks built from cards that stretch the controller:
 * split, modal double-faced and adventure cards, flashback, kicker, X spells, sagas, planeswalkers, equipment and auras,
 * tokens, counters, mutate, foretell and morph, dungeons, the monarch, Commander (two and four seats) and Standard.
 *
 * <p>A match fails on an exception, a match recorded as error, a prompt with no options, an engine rejecting an option
 * it offered, a match that settles without a prompt and never finishes, a seat view that names an opponent's hidden
 * hand or library top, and a revision going backwards. A match that reaches the step or turn cap without finishing is
 * abandoned: that is a slow game, not a failure.
 */
@Timeout(value = 4, unit = TimeUnit.MINUTES, threadMode = Timeout.ThreadMode.SEPARATE_THREAD)
class RandomPlayFuzzTest {

    /** Most matches end before this many prompts; a longer one is left where it stands. */
    private static final int MAX_STEPS = 400;
    /** A game still running after this many turns is abandoned rather than played to a decking. */
    private static final int MAX_TURNS = 20;
    /** A single answer may take a while when the bot searches, but never this long: that is a stuck match. */
    private static final long STUCK_MILLIS = 30_000;
    /** How many identical prompts in a row before the fuzzer stops pressing the same button. */
    private static final int REPEAT_LIMIT = 6;
    /** Matches per scenario, each on its own pair of seeds. */
    private static final int VARIANTS = 9;

    @Test
    void randomPlaysThroughExoticDecksFindNoEngineFailures() {
        List<Scenario> scenarios = scenarios();
        var resolver = new DeckResolver(EngineTestKit.runtime());
        for (Scenario scenario : scenarios) {
            for (DeckSpec deck : scenario.decks()) {
                List<String> missing = resolver.unresolved(deck);
                if (!missing.isEmpty()) {
                    fail("Deck '" + deck.name() + "' in " + scenario.name() + " has cards Forge cannot resolve: "
                            + missing);
                }
            }
        }

        var journal = new EngineTestKit.InMemoryJournal();
        var totals = new Stats();
        for (Scenario scenario : scenarios) {
            var scenarioStats = new Stats();
            for (int variant = 0; variant < VARIANTS; variant++) {
                // One engine per match, so an abandoned match's game is reachable only by its own thread once done.
                scenarioStats.add(playMatch(engine(journal), scenario, variant));
            }
            if (scenarioStats.steps == 0) {
                fail("Scenario '" + scenario.name() + "' never reached a prompt; the fuzzer would test nothing.");
            }
            totals.add(scenarioStats);
        }
        // The test is only meaningful if the decks actually drove the person through the choices it exists to fuzz.
        assertThat(totals.matches).isEqualTo(scenarios.size() * VARIANTS);
        assertThat(totals.steps).as("prompts answered").isGreaterThan(5_000);
        assertThat(totals.finished).as("matches that reached a natural end").isGreaterThan(50);
        assertThat(totals.kinds.keySet()).contains("priority", "mulligan", "play_or_draw", "pay_mana", "target",
                "choose_card", "attackers", "blockers", "confirm", "mode", "choose_player", "other");
    }

    private static final class Stats {
        int matches;
        int steps;
        int finished;
        final java.util.TreeMap<String, Integer> kinds = new java.util.TreeMap<>();

        void add(Stats other) {
            matches += other.matches;
            steps += other.steps;
            finished += other.finished;
            other.kinds.forEach((kind, count) -> kinds.merge(kind, count, Integer::sum));
        }
    }

    /** One match shape: its name, the seeds its variants derive from, and its seats. */
    private record Scenario(String name, long matchSeed, long playSeed, List<SeatSpec> seats) {

        String matchId(int variant) {
            return "fuzz-" + name.toLowerCase(java.util.Locale.ROOT).replace(' ', '-') + "-" + variant;
        }

        long matchSeed(int variant) {
            return matchSeed + variant * 104_729L;
        }

        long playSeed(int variant) {
            return playSeed + variant * 7_919L;
        }

        List<DeckSpec> decks() {
            return seats.stream().map(SeatSpec::deck).toList();
        }
    }

    private Stats playMatch(MatchEngine engine, Scenario scenario, int variant) {
        Stats stats = new Stats();
        stats.matches = 1;
        String matchId = scenario.matchId(variant);
        MatchSpec spec = matchSeats(matchId, scenario.matchSeed(variant), scenario.seats());
        Random rng = new Random(scenario.playSeed(variant));
        MatchView view;
        try {
            view = engine.start(spec);
            // start returns seat 0's view, which carries the prompt only when seat 0 owes the first decision.
            if (view.waitingSeat() != null && view.waitingSeat() != view.seat()) {
                view = engine.view(matchId, view.waitingSeat());
            }
        } catch (RuntimeException start) {
            throw failure(scenario, -1, null, "The engine threw while starting", start);
        }
        long highestRevision = view.revision();
        String lastSignature = null;
        int repeats = 0;
        int steps = 0;
        while (steps < MAX_STEPS) {
            inspect(engine, scenario, matchId, steps, view);
            if (view.revision() < highestRevision) {
                fail(scenario.name() + ": revision went backwards, from " + highestRevision + " to "
                        + view.revision() + " at step " + steps + ".");
            }
            highestRevision = Math.max(highestRevision, view.revision());
            if (view.finished()) {
                stats.steps = steps;
                stats.finished = 1;
                return stats;
            }
            if ("error".equals(view.status())) {
                fail(scenario.name() + ": the match was recorded as error at step " + steps + ".");
            }
            if (view.turn() > MAX_TURNS) {
                stats.steps = steps;
                abandon(engine, scenario, matchId);
                return stats;
            }
            PromptView prompt = view.prompt();
            if (prompt == null) {
                fail(scenario.name() + ": settled with status '" + view.status()
                        + "' but no prompt, not finished, at step " + steps + ".");
            }
            if (prompt.options().isEmpty()) {
                fail(scenario.name() + ": prompt '" + prompt.kind() + "' / '" + prompt.title()
                        + "' offered no options at step " + steps + ".");
            }
            if (prompt.seat() < 0 || prompt.seat() >= scenario.seats().size()
                    || !scenario.seats().get(prompt.seat()).human()) {
                fail(scenario.name() + ": decision offered to seat " + prompt.seat() + ", which is not a person.");
            }

            stats.kinds.merge(prompt.kind(), 1, Integer::sum);
            String signature = signature(prompt);
            repeats = signature.equals(lastSignature) ? repeats + 1 : 0;
            lastSignature = signature;
            int choice = choose(rng, prompt, repeats >= REPEAT_LIMIT);
            OptionView option = prompt.options().get(choice);

            long started = System.nanoTime();
            MatchView next;
            try {
                next = engine.submit(matchId, prompt.seat(), view.revision(), prompt.promptId(),
                        option.id());
            } catch (RuntimeException rejected) {
                throw failure(scenario, steps, prompt, "The engine rejected option '" + option.label()
                        + "' (id " + option.id() + ")", rejected);
            }
            long elapsed = (System.nanoTime() - started) / 1_000_000;
            if (elapsed > STUCK_MILLIS) {
                fail(scenario.name() + ": the match took " + elapsed + " ms to answer '" + prompt.kind()
                        + "' at step " + steps + "; treating it as stuck.");
            }
            view = next;
            // A prompt is attached only to the seat that owes it, so walk to whoever owes the next one.
            if (view.waitingSeat() != null && view.waitingSeat() != view.seat()) {
                view = engine.view(matchId, view.waitingSeat());
            }
            steps++;
        }
        stats.steps = steps;
        abandon(engine, scenario, matchId);
        return stats;
    }

    /**
     * Ends a two-seat match left at the cap so its match thread does not stay parked for the rest of the suite. A
     * four-seat game is left where it stands: conceding every person would let the bots play on with no one to ask.
     */
    private static void abandon(MatchEngine engine, Scenario scenario, String matchId) {
        if (scenario.seats().size() != 2) {
            return;
        }
        for (int seat = 0; seat < 2; seat++) {
            if (!scenario.seats().get(seat).human()) {
                continue;
            }
            try {
                engine.concede(matchId, seat);
            } catch (RuntimeException alreadyOver) {
                // Cleanup only: the fuzz checks above are what the test is about.
            }
        }
    }

    /**
     * Checks every seat's view before the prompt is answered: a hidden hand or library top must not appear in another
     * seat's view, and a prompt belongs only to the seat the engine says owes it.
     */
    private static void inspect(MatchEngine engine, Scenario scenario, String matchId, int step, MatchView owed) {
        for (int seat = 0; seat < scenario.seats().size(); seat++) {
            MatchView view = seat == owed.seat() ? owed : engine.view(matchId, seat);
            for (PlayerView player : view.players()) {
                if (player.seat() == view.seat()) {
                    continue;
                }
                if (!player.hand().isEmpty()) {
                    fail(scenario.name() + ": seat " + view.seat() + " could see seat " + player.seat()
                            + "'s hand at step " + step + ": " + names(player.hand()));
                }
                if (player.libraryTop() != null) {
                    fail(scenario.name() + ": seat " + view.seat() + " could see the top of seat " + player.seat()
                            + "'s library at step " + step + ": " + player.libraryTop().name());
                }
            }
            boolean ownsPrompt = view.waitingSeat() != null && view.waitingSeat() == seat;
            if (ownsPrompt != (view.prompt() != null)) {
                fail(scenario.name() + ": seat " + seat + "'s view at step " + step
                        + (view.prompt() == null ? " has no prompt but is" : " has a prompt but is not")
                        + " the waiting seat (" + view.waitingSeat() + ").");
            }
            if (view.prompt() != null && view.prompt().seat() != seat) {
                fail(scenario.name() + ": seat " + seat + "'s view carries a prompt owed by seat "
                        + view.prompt().seat() + " at step " + step + ".");
            }
        }
    }

    private static List<String> names(List<com.manaforge.engine.api.EngineTypes.CardView> cards) {
        return cards.stream().map(card -> card.name()).toList();
    }

    private static String signature(PromptView prompt) {
        var labels = new ArrayList<String>();
        prompt.options().forEach(option -> labels.add(option.id() + ":" + option.label()));
        return prompt.seat() + "|" + prompt.kind() + "|" + prompt.title() + "|" + String.join(";", labels);
    }

    /**
     * Picks an index into the prompt's options. A choice that declines or does nothing (cancel, pass, "do not attack",
     * "mulligan", the full-control and stop toggles) is avoided most of the time, so the game moves. After a run of
     * identical prompts the fuzzer picks a passing answer, so a loop cannot spin forever.
     */
    private static int choose(Random rng, PromptView prompt, boolean breakRepeat) {
        List<OptionView> options = prompt.options();
        var usable = new ArrayList<Integer>();
        var active = new ArrayList<Integer>();
        for (int index = 0; index < options.size(); index++) {
            OptionView option = options.get(index);
            if (isToggle(option)) {
                continue;
            }
            usable.add(index);
            if (!declines(option)) {
                active.add(index);
            }
        }
        if (usable.isEmpty()) {
            usable.add(0);
        }
        if (breakRepeat) {
            return progressOption(options, usable);
        }
        if (!active.isEmpty() && rng.nextDouble() < 0.85) {
            return active.get(rng.nextInt(active.size()));
        }
        return usable.get(rng.nextInt(usable.size()));
    }

    /** The answer that moves the game on: a pass, a keep, or the first offered option. */
    private static int progressOption(List<OptionView> options, List<Integer> usable) {
        for (int index : usable) {
            String label = options.get(index).label();
            if (label.startsWith("Pass") || label.startsWith("Resolve") || label.startsWith("Keep")
                    || label.startsWith("Confirm") || label.startsWith("Done") || label.startsWith("Do not")
                    || label.startsWith("No")) {
                return index;
            }
        }
        return usable.get(0);
    }

    /** The engine settings the browser toggles from a priority prompt: not an answer to the game. */
    private static boolean isToggle(OptionView option) {
        return "full_control".equals(option.kind()) || "set_stop".equals(option.kind());
    }

    /** An option that gives up the decision: cancelling, passing, declining, mulliganing or not attacking/blocking. */
    private static boolean declines(OptionView option) {
        String kind = option.kind();
        String label = option.label();
        return "decline".equals(kind) || "no_attack".equals(kind) || "no_block".equals(kind)
                || "pass".equals(kind) || "pass_turn".equals(kind) || "mulligan".equals(kind)
                || label.startsWith("Cancel") || label.startsWith("Decline") || label.startsWith("Do not")
                || label.startsWith("Pass ") || label.startsWith("Resolve") || label.startsWith("Choose none")
                || label.equals("No");
    }

    private static AssertionError failure(Scenario scenario, int step, PromptView prompt, String what,
            Throwable cause) {
        var message = new StringBuilder(scenario.name()).append(": ").append(what).append(" at step ")
                .append(step).append('.');
        if (prompt != null) {
            message.append(" Prompt '").append(prompt.kind()).append("' / '").append(prompt.title()).append("'.");
            prompt.options().forEach(option -> message.append("\n  [").append(option.id()).append("] ")
                    .append(option.kind()).append(": ").append(option.label()));
        }
        var error = new AssertionError(message.toString());
        error.initCause(cause);
        return error;
    }

    // ---- The decks ------------------------------------------------------------------------------------------

    private static List<Scenario> scenarios() {
        return List.of(
                new Scenario("Split modal MDFC adventure", 31L, 101L, List.of(
                        person("A", faces()), bot(faces()))),
                new Scenario("Kicker X flashback", 37L, 103L, List.of(
                        person("A", kicker()), bot(kicker()))),
                new Scenario("Saga planeswalker equipment", 41L, 107L, List.of(
                        person("A", story()), bot(botBears()))),
                new Scenario("Tokens counters mutate", 43L, 109L, List.of(
                        person("A", swarm()), bot(botBears()))),
                new Scenario("Foretell morph", 47L, 113L, List.of(
                        person("A", tricks()), bot(botBears()))),
                new Scenario("Dungeon monarch", 53L, 127L, List.of(
                        person("A", court()), bot(botBears()))),
                new Scenario("Commander duel", 59L, 131L, List.of(
                        person("A", commanderTokens("Krenko, Mob Boss")),
                        bot(commanderTokens("Krenko, Mob Boss")))),
                new Scenario("Commander four seats", 61L, 137L, List.of(
                        person("Ana", commanderCourt()),
                        person("Bia", commanderTokens("Krenko, Mob Boss")),
                        bot(commanderTokens("Krenko, Mob Boss")),
                        bot(commanderCourt()))),
                new Scenario("Standard", 67L, 139L, List.of(
                        person("A", standardControl()), bot(standardMidrange()))),
                new Scenario("Copy new targets", 71L, 149L, List.of(
                        person("A", copies()), bot(botBears()))),
                new Scenario("Library piles", 73L, 151L, List.of(
                        person("A", library()), bot(botBears()))),
                new Scenario("Delve convoke improvise", 79L, 157L, List.of(
                        person("A", costs()), bot(botBears()))),
                new Scenario("Names colors types", 83L, 163L, List.of(
                        person("A", names()), bot(botBears()))),
                new Scenario("Coin clash vote", 89L, 167L, List.of(
                        person("A", chance()), bot(botBears()))),
                new Scenario("Splice arcane", 97L, 173L, List.of(
                        person("A", arcane()), bot(botBears()))),
                new Scenario("Leylines opening", 101L, 179L, List.of(
                        person("A", leylines()), bot(botBears()))),
                new Scenario("Cheap story", 103L, 181L, List.of(
                        person("A", cheapStory()), bot(botWall()))),
                new Scenario("Companion Lurrus", 107L, 191L, List.of(
                        person("A", lurrusDeck()), bot(botBears()))),
                new Scenario("Counters unless", 109L, 193L, List.of(
                        person("A", expensive()), bot(counterBot()))),
                new Scenario("Reveal and discard", 113L, 197L, List.of(
                        person("A", handAttack()), bot(botSpells()))),
                new Scenario("Exert enlist", 127L, 199L, List.of(
                        person("A", exertEnlist()), bot(botBears()))),
                new Scenario("Dig multiple", 131L, 211L, List.of(
                        person("A", digMultiple()), bot(botBears()))),
                new Scenario("Commands modal", 137L, 223L, List.of(
                        person("A", commands()), bot(botBears()))),
                new Scenario("Additional costs", 139L, 227L, List.of(
                        person("A", additionalCosts()), bot(botBears()))));
    }

    private static DeckSpec deck(String name, List<CardRef> mainboard, CardRef... commanders) {
        return new DeckSpec(name, mainboard, List.of(commanders));
    }

    private static DeckSpec faces() {
        return deck("Faces", List.of(
                card("Mountain", 12), card("Island", 12),
                card("Fire // Ice", 4), card("Bonecrusher Giant", 3), card("Lovestruck Beast", 3),
                card("Beck // Call", 2), card("Sea Gate Restoration", 1), card("Shatterskull Smashing", 1),
                card("Agadeem's Awakening", 1), card("Bala Ged Recovery", 1)));
    }

    private static DeckSpec kicker() {
        return deck("Kicker", List.of(
                card("Forest", 12), card("Swamp", 12),
                card("Wolfbriar Elemental", 3), card("Into the Roil", 2), card("Fireball", 3),
                card("Genesis Wave", 2), card("Hydroid Krasis", 2), card("Walking Ballista", 2),
                card("Faithless Looting", 1), card("Think Twice", 1), card("Lingering Souls", 1)));
    }

    private static DeckSpec story() {
        return deck("Story", List.of(
                card("Plains", 10), card("Island", 8), card("Swamp", 6),
                card("Elspeth Conquers Death", 2), card("History of Benalia", 2),
                card("The Binding of the Titans", 1), card("Kiora Bests the Sea God", 1),
                card("Liliana of the Veil", 2), card("Teferi, Hero of Dominaria", 1),
                card("Nissa, Who Shakes the World", 1), card("Jace, the Mind Sculptor", 1),
                card("Rancor", 2), card("Bonesplitter", 1), card("Lightning Greaves", 1),
                card("Pacifism", 1)));
    }

    private static DeckSpec swarm() {
        return deck("Swarm", List.of(
                card("Forest", 14), card("Plains", 10),
                card("Raise the Alarm", 3), card("Saproling Migration", 3), card("Dragon Fodder", 2),
                card("Krenko, Mob Boss", 2), card("Hardened Scales", 2), card("Doubling Season", 1),
                card("Winding Constrictor", 1), card("Gemrazer", 2), card("Migratory Greathorn", 1),
                card("Sea-Dasher Octopus", 1), card("Pollywog Symbiote", 1)));
    }

    private static DeckSpec tricks() {
        return deck("Tricks", List.of(
                card("Island", 14), card("Mountain", 10),
                card("Doomskar", 2), card("Behold the Multiverse", 2), card("Saw It Coming", 2),
                card("Willbender", 2), card("Exalted Angel", 2), card("Brine Elemental", 1),
                card("Faithless Looting", 2), card("Think Twice", 2), card("Lingering Souls", 1),
                card("Ashcloud Phoenix", 1), card("Expose the Culprit", 1)));
    }

    private static DeckSpec court() {
        return deck("Court", List.of(
                card("Plains", 14), card("Island", 6), card("Swamp", 4),
                card("Acererak the Archlich", 2), card("Precipitous Drop", 2), card("Palace Jailer", 2),
                card("Crimson Honor Guard", 1), card("Queen Marchesa", 1), card("Court of Grace", 1),
                card("Throne of the High City", 2), card("Seasoned Dungeoneer", 2), card("Dungeon Map", 2),
                card("Birthday Escape", 2)));
    }

    private static DeckSpec commanderTokens(String commander) {
        return deck("Commander tokens", List.of(
                card("Mountain", 20), card("Forest", 4),
                card("Dragon Fodder", 4), card("Saproling Migration", 4), card("Raise the Alarm", 4),
                card("Hardened Scales", 2), card("Winding Constrictor", 2), card("Grizzly Bears", 2)),
                card(commander, 1));
    }

    private static DeckSpec commanderCourt() {
        return deck("Commander court", List.of(
                card("Plains", 20), card("Swamp", 4),
                card("Palace Jailer", 2), card("Court of Grace", 2), card("Dragon Fodder", 4),
                card("Raise the Alarm", 4), card("Saproling Migration", 3), card("Grizzly Bears", 2)),
                card("Queen Marchesa", 1));
    }

    private static DeckSpec standardControl() {
        return deck("Standard control", List.of(
                card("Plains", 12), card("Island", 12),
                card("Doomskar", 4), card("Behold the Multiverse", 4), card("Saw It Coming", 4),
                card("Elspeth Conquers Death", 2), card("Gideon, Ally of Zendikar", 2)));
    }

    private static DeckSpec standardMidrange() {
        return deck("Standard midrange", List.of(
                card("Mountain", 12), card("Forest", 12),
                card("Bonecrusher Giant", 4), card("Lovestruck Beast", 4),
                card("Wolfbriar Elemental", 4), card("Genesis Wave", 2)));
    }

    private static DeckSpec copies() {
        return deck("Copies", List.of(
                card("Mountain", 12), card("Island", 12),
                card("Lightning Bolt", 4), card("Fork", 2), card("Twincast", 2), card("Reverberate", 2),
                card("Redirect", 2), card("Wild Ricochet", 2), card("Counterspell", 2), card("Negate", 2),
                card("Bolt Bend", 1), card("Misdirection", 1)));
    }

    private static DeckSpec library() {
        return deck("Library", List.of(
                card("Island", 18), card("Swamp", 6),
                card("Preordain", 2), card("Ponder", 2), card("Brainstorm", 2), card("Opt", 2),
                card("Serum Visions", 2), card("Sleight of Hand", 2), card("Impulse", 2), card("Anticipate", 2),
                card("Fact or Fiction", 2), card("Dig Through Time", 2), card("Consider", 2),
                card("Thought Scour", 2), card("Demonic Tutor", 1), card("Eternal Witness", 1)));
    }

    private static DeckSpec costs() {
        return deck("Costs", List.of(
                card("Plains", 8), card("Island", 10), card("Swamp", 6),
                card("Venerated Loxodon", 3), card("Gurmag Angler", 3), card("Treasure Cruise", 2),
                card("Dig Through Time", 2), card("Inspiring Statuary", 2), card("Whir of Invention", 2),
                card("Thought Scour", 2), card("Opt", 2), card("Solemn Simulacrum", 2), card("Mulldrifter", 2),
                card("Shriekmaw", 2)));
    }

    private static DeckSpec names() {
        return deck("Names", List.of(
                card("Plains", 12), card("Island", 8), card("Swamp", 4),
                card("Pithing Needle", 2), card("Meddling Mage", 2), card("Iona, Shield of Emeria", 1),
                card("Shared Triumph", 2), card("Call to the Kindred", 1), card("Mother of Runes", 2),
                card("Eight-and-a-Half-Tails", 1), card("Auriok Champion", 1), card("Pacifism", 2),
                card("Dismember", 2), card("Swords to Plowshares", 2), card("Day of Judgment", 1),
                card("Bathe in Light", 1), card("Story Circle", 1)));
    }

    private static DeckSpec chance() {
        return deck("Chance", List.of(
                card("Mountain", 9), card("Island", 5), card("Swamp", 4), card("Plains", 4), card("Stuffy Doll", 2),
                card("Mana Crypt", 1), card("Goblin Bomb", 1), card("Chance Encounter", 1),
                card("Mana Clash", 2), card("Lash Out", 2), card("Broken Ambitions", 2),
                card("Council's Judgment", 2), card("Tyrant's Choice", 2), card("Expropriate", 1),
                card("Lightning Bolt", 2), card("Counterspell", 1), card("Dismember", 1)));
    }

    private static DeckSpec arcane() {
        return deck("Arcane", List.of(
                card("Island", 12), card("Forest", 8), card("Mountain", 4),
                card("Glacial Ray", 4), card("Dampen Thought", 4), card("Reach Through Mists", 3),
                card("Peer Through Depths", 3), card("Sift Through Sands", 3), card("Soulless Revival", 2),
                card("Kodama's Reach", 2), card("Lightning Bolt", 2)));
    }

    private static DeckSpec leylines() {
        return deck("Leylines", List.of(
                card("Plains", 8), card("Swamp", 8), card("Forest", 8),
                card("Leyline of Sanctity", 4), card("Leyline of the Void", 4),
                card("Leyline of Anticipation", 4), card("Grizzly Bears", 4), card("Runeclaw Bear", 4)));
    }

    private static DeckSpec cheapStory() {
        return deck("Cheap story", List.of(
                card("Plains", 10), card("Forest", 10), card("Island", 4),
                card("Rancor", 4), card("Bonesplitter", 4), card("Pacifism", 4),
                card("History of Benalia", 4), card("The Binding of the Titans", 2),
                card("Gideon, Ally of Zendikar", 2), card("Liliana of the Veil", 2), card("Grizzly Bears", 4)));
    }

    private static DeckSpec botWall() {
        return deck("Bot wall", List.of(card("Plains", 40)));
    }

    /** Every nonland permanent costs two or less, so Lurrus may be the companion (CR 702.139). */
    private static DeckSpec lurrusDeck() {
        return new DeckSpec("Lurrus", List.of(
                card("Plains", 8), card("Swamp", 8), card("Forest", 8),
                card("Ornithopter", 2), card("Bonesplitter", 2), card("Rancor", 2), card("Hardened Scales", 2),
                card("Viscera Seer", 2), card("Skullclamp", 1), card("Grizzly Bears", 3), card("Runeclaw Bear", 2)),
                List.of(), card("Lurrus of the Dream-Den", 1));
    }

    private static DeckSpec expensive() {
        return deck("Expensive", List.of(
                card("Plains", 10), card("Island", 10), card("Forest", 4),
                card("Wrath of God", 3), card("Day of Judgment", 2), card("Thragtusk", 3),
                card("Mulldrifter", 3), card("Solemn Simulacrum", 2), card("Genesis Wave", 2),
                card("Elspeth Conquers Death", 2), card("Kiora Bests the Sea God", 1)));
    }

    private static DeckSpec counterBot() {
        return deck("Counter bot", List.of(
                card("Island", 20),
                card("Counterspell", 4), card("Mana Leak", 4), card("Negate", 4),
                card("Remove Soul", 3), card("Daze", 3), card("Force Spike", 2)));
    }

    private static DeckSpec handAttack() {
        return deck("Hand attack", List.of(
                card("Swamp", 10), card("Island", 6), card("Plains", 8),
                card("Duress", 3), card("Thoughtseize", 2), card("Inquisition of Kozilek", 2),
                card("Despise", 2), card("Agonizing Remorse", 2), card("Cabal Therapy", 2),
                card("Kitesail Freebooter", 3), card("Grizzly Bears", 2), card("Pacifism", 2)));
    }

    private static DeckSpec botSpells() {
        return deck("Bot spells", List.of(
                card("Island", 12), card("Mountain", 12),
                card("Lightning Bolt", 4), card("Counterspell", 3), card("Wrath of God", 2),
                card("Grizzly Bears", 4), card("Runeclaw Bear", 3)));
    }

    /** Green "reveal until you find a creature and/or land" effects choose one card from each group. */
    private static DeckSpec digMultiple() {
        return deck("Dig multiple", List.of(
                card("Forest", 20),
                card("Benefaction of Rhonas", 2), card("Gift of the Gargantuan", 2),
                card("Green Sun's Twilight", 2), card("In the Presence of Ages", 2),
                card("Relentless Pursuit", 2), card("Grizzly Bears", 4), card("Runeclaw Bear", 4),
                card("Bonesplitter", 2), card("Dryad Arbor", 2)));
    }

    private static DeckSpec commands() {
        return deck("Commands", List.of(
                card("Island", 5), card("Mountain", 5), card("Plains", 4), card("Forest", 5), card("Swamp", 5),
                card("Izzet Charm", 3), card("Boros Charm", 2), card("Cryptic Command", 2),
                card("Kolaghan's Command", 2), card("Atarka's Command", 1), card("Dromoka's Command", 1),
                card("Silumgar's Command", 1), card("Ojutai's Command", 1), card("Sultai Charm", 2),
                card("Abzan Charm", 1), card("Jund Charm", 1), card("Naya Charm", 1), card("Bant Charm", 1),
                card("Esper Charm", 1), card("Grixis Charm", 1)));
    }

    /** Costs that sacrifice or discard: the person chooses the cards, not Forge's AI. */
    private static DeckSpec additionalCosts() {
        return deck("Additional costs", List.of(
                card("Swamp", 12), card("Forest", 8), card("Island", 4),
                card("Village Rites", 3), card("Bone Shards", 3), card("Deadly Dispute", 2),
                card("Plumb the Forbidden", 2), card("Ashnod's Altar", 1), card("Viscera Seer", 2),
                card("Carrion Feeder", 2), card("Skullclamp", 2), card("Compulsive Research", 2),
                card("Grizzly Bears", 4), card("Runeclaw Bear", 3)));
    }

    private static DeckSpec exertEnlist() {
        return deck("Exert enlist", List.of(
                card("Plains", 12), card("Mountain", 12),
                card("Glory-Bound Initiate", 3), card("Ahn-Crop Crasher", 3), card("Combat Celebrant", 2),
                card("Conscripted Infantry", 3), card("Bomat Courier", 3), card("Grizzly Bears", 3)));
    }

    private static DeckSpec botBears() {
        return deck("Bot bears", List.of(
                card("Forest", 20), card("Grizzly Bears", 4), card("Runeclaw Bear", 4)));
    }
}
