package com.manaforge.engine.internal;

import forge.game.player.PlayerController;
import forge.game.player.PlayerController.BinaryChoiceType;
import forge.game.spellability.SpellAbility;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Every decision Forge asks a player controller for is either answered by HumanController (so a person is asked) or named
 * here as automatic on purpose. A decision added by a Forge update, or forgotten, fails this test instead of silently being
 * made by the AI for a person.
 */
class ControllerCoverageTest {

    /** Not a decision, or one the engine takes for a person on purpose (see docs/API.md). */
    private static final Set<String> AUTOMATIC = Set.of(
            // Not decisions: identity, lifecycle, display and bookkeeping.
            "awaitNextInput", "cancelAwaitNextInput", "autoPassCancel", "canPlayUnlimitedLands", "complainCardsCantPlayWell",
            "endTempShowCards", "getAnteResult", "getFullControl", "getGame", "getLobbyPlayer", "getMatch", "getPlayer",
            "getSideboardingReport", "isAI", "isFullControl", "isGuiPlayer", "isOrderedZone", "notifyOfValue",
            "resetAtEndOfTurn", "revealAISkipCards", "revealAnte", "revealUnsupported", "reveal", "sideboard",
            "sideboardsByItself", "tempShowCards", "cheatShuffle",
            // Paying mana and the order costs are paid in: the engine taps lands itself.
            "applyManaToCost", "payManaCost", "orderCosts", "addKeywordCost", "chooseManaFromPool",
            "chooseCardsForConvokeOrImprovise",
            // Rare effects a match cannot reach: stickers and contraptions need a deck section the match spec does not
            // carry, a planar game cannot be started from it (and Forge's planar roll does nothing outside one), and an
            // extra starting hand needs a Backup Plan effect.
            "chooseCardToKeepStickers", "chooseCardsYouWonToAddToDeck", "chooseContraptionsToCrank",
            "choosePDRollToIgnore", "chooseSprocket", "chooseStickerNamePosition",
            "chooseSticker", "chooseStartingHand", "chooseNewTargetsFor");

    @Test
    void everyDecisionIsAskedOrAutomaticOnPurpose() {
        var own = new TreeSet<String>();
        Arrays.stream(HumanController.class.getDeclaredMethods()).forEach(method -> own.add(method.getName()));

        var missing = new TreeSet<String>();
        for (Method method : PlayerController.class.getDeclaredMethods()) {
            if (!Modifier.isPublic(method.getModifiers()) || Modifier.isStatic(method.getModifiers())) {
                continue;
            }
            if (!own.contains(method.getName()) && !AUTOMATIC.contains(method.getName())) {
                missing.add(method.getName());
            }
        }
        assertThat(missing).as("decisions the AI would make for a person").isEmpty();
    }

    /**
     * Forge's AI overrides some overloads of a decision separately (the versions that carry the effect's params), so a
     * name-only check would miss a person's question being answered by the AI. These are the overloads that were silent.
     */
    @Test
    void overloadedDecisionsAreAnsweredToo() throws NoSuchMethodException {
        assertThat(HumanController.class.getDeclaredMethod("chooseNumber", SpellAbility.class, String.class,
                int.class, int.class, Map.class)).isNotNull();
        assertThat(HumanController.class.getDeclaredMethod("chooseBinary", SpellAbility.class, String.class,
                BinaryChoiceType.class, Map.class)).isNotNull();
    }
}
