package com.manaforge.engine.internal;

import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.matchSeats;
import static com.manaforge.engine.internal.EngineTestKit.person;
import static org.assertj.core.api.Assertions.assertThat;

import com.manaforge.engine.api.AiLevel;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

/**
 * Bot difficulty: each level is a profile Forge ships, a bot seat plays with the profile it was given, and matches
 * of two to four seats, constructed or Commander, start with bots at any mix of levels.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class BotLevelTest {

    private static final String ID = "table-levels";
    private static final String COMMANDER_ID = "table-levels-commander";

    @Test
    void everyLevelIsAShippedForgeProfileAndItsKeyComesBack() {
        for (AiLevel level : AiLevel.values()) {
            assertThat(Path.of(EngineTestKit.RES_DIR, "res", "ai", level.profile() + ".ai"))
                    .as("profile of %s", level)
                    .exists();
            assertThat(AiLevel.fromKey(level.key())).contains(level);
        }
        assertThat(AiLevel.fromKey("professional")).isEmpty();
    }

    @Test
    void aLeveledBotSeatTakesItsProfileAndAnUnleveledOneKeepsForgesDefaults() {
        assertThat(MatchRuntime.bot(new SeatSpec("Forge bot", false, basicDeck("B"), AiLevel.EXPERT)).getAiProfile())
                .isEqualTo("Hardest");
        assertThat(MatchRuntime.bot(new SeatSpec("Forge bot", false, basicDeck("B"), null)).getAiProfile())
                .isEmpty();
    }

    @Test
    void aTwoSeatMatchAgainstAnExpertBotStartsWithThePersonAsked() {
        var engine = engine(new EngineTestKit.InMemoryJournal());
        engine.start(matchSeats(ID, 3, List.of(
                person("Ana", basicDeck("A")),
                leveled("Bia", AiLevel.EXPERT, basicDeck("B")))));

        assertAskedFirst(engine.view(ID, 0));
    }

    @Test
    void botsAtEveryLevelShareAConstructedMatchWithThePerson() {
        var engine = engine(new EngineTestKit.InMemoryJournal());
        engine.start(matchSeats(ID, 9, List.of(
                person("Ana", basicDeck("A")),
                leveled("Bia", AiLevel.BEGINNER, basicDeck("B")),
                leveled("Caio", AiLevel.ADVANCED, basicDeck("C")),
                leveled("Dan", AiLevel.EXPERT, basicDeck("D")))));

        assertAskedFirst(engine.view(ID, 0));
    }

    @Test
    void botsAtMixedLevelsShareACommanderMatchWithThePerson() {
        var commander = new DeckSpec("Krenko",
                List.of(card("Mountain", 30), card("Plains", 30), card("Grizzly Bears", 4)),
                List.of(card("Krenko, Mob Boss", 1)));
        var engine = engine(new EngineTestKit.InMemoryJournal());
        engine.start(matchSeats(COMMANDER_ID, 5, List.of(
                person("Ana", commander),
                leveled("Bia", AiLevel.CASUAL, commander),
                leveled("Caio", AiLevel.STANDARD, commander))));

        assertAskedFirst(engine.view(COMMANDER_ID, 0));
    }

    private static void assertAskedFirst(MatchView view) {
        assertThat(view.prompt()).isNotNull();
        assertThat(view.prompt().seat()).isZero();
    }

    private static SeatSpec leveled(String name, AiLevel level, DeckSpec deck) {
        return new SeatSpec(name, false, deck, level);
    }
}
