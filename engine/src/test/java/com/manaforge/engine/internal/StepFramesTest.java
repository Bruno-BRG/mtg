package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.MatchView;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.answerFirst;
import static com.manaforge.engine.internal.EngineTestKit.basicDeck;
import static com.manaforge.engine.internal.EngineTestKit.card;
import static com.manaforge.engine.internal.EngineTestKit.engine;
import static com.manaforge.engine.internal.EngineTestKit.match;
import static com.manaforge.engine.internal.EngineTestKit.toOpeningHand;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * A bot's turn reaches the table step by step: the engine publishes a frame when a turn begins, a land or spell is
 * played, attackers and blockers are declared and combat damage is dealt, not only when it waits for a person.
 */
@Timeout(value = 10, unit = TimeUnit.MINUTES)
class StepFramesTest {

    private final ForgeMatchEngine engine = engine(new EngineTestKit.InMemoryJournal());

    @Test
    void theBotsTurnIsPublishedStepByStepWithoutItsHand() {
        // The person's deck has no land and nothing to cast, so every move between prompts is the bot's.
        DeckSpec idle = new DeckSpec("Thragtusks", List.of(card("Thragtusk", 40)), List.of());
        MatchView view = toOpeningHand(engine, engine.start(match("step-frames", 11, idle, basicDeck("Bot"))));
        // A frame kept only while it is new is read between answers, as a watching client reads it.
        List<MatchView> frames = new ArrayList<>();
        long since = 0;
        for (int i = 0; i < 12 && view.prompt() != null; i++) {
            view = answerFirst(engine, view);
            since = drain(frames, since);
        }
        drain(frames, since);

        assertThat(frames).as("frames were published").isNotEmpty();
        for (int i = 1; i < frames.size(); i++) {
            assertThat(frames.get(i).frame()).as("frames come in order").isGreaterThan(frames.get(i - 1).frame());
        }
        List<MatchView> botSteps = frames.stream()
                .filter(frame -> "running".equals(frame.status()) && frame.activeSeat() == 1)
                .toList();
        assertThat(botSteps).as("the bot's turn showed steps while the engine worked").hasSizeGreaterThan(1);
        assertThat(botSteps).allSatisfy(frame -> {
            assertThat(frame.prompt()).as("a step carries no prompt").isNull();
            assertThat(frame.players().get(1).hand()).as("the bot's hand stays hidden").isEmpty();
        });
    }

    /** Reads every frame the engine published after since, in order, and returns the newest frame number read. */
    private long drain(List<MatchView> frames, long since) {
        long at = since;
        while (true) {
            Optional<MatchView> next = engine.awaitChange("step-frames", 0, at, Duration.ofMillis(200));
            if (next.isEmpty()) {
                return at;
            }
            frames.add(next.get());
            at = next.get().frame();
        }
    }
}
