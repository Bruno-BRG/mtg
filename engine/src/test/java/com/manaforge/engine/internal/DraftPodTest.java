package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.BoosterSet;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckLines;
import com.manaforge.engine.api.EngineTypes.PackCard;
import com.manaforge.engine.draft.DraftPod;
import com.manaforge.engine.draft.DraftPod.State;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import static com.manaforge.engine.internal.EngineTestKit.card;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Timeout(value = 10, unit = TimeUnit.MINUTES)
class DraftPodTest {

    private static final String SET = "DOM";
    private static final List<Boolean> TWO_PEOPLE = List.of(false, true, false, true);

    private final DeckResolver catalog = new DeckResolver(EngineTestKit.runtime());

    @Test
    void theSetsWithBoostersAreListedNewestFirst() {
        List<BoosterSet> sets = catalog.boosterSets();

        assertThat(sets).extracting(BoosterSet::code).contains("DOM", "M15", "MH2");
        assertThat(sets).extracting(BoosterSet::released).isSortedAccordingTo((a, b) -> b.compareTo(a));
        assertThatThrownBy(() -> catalog.openPack("NOPE")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void everyBoosterSetOpensAPackOfItsOwnThatForgeCanPlay() {
        for (BoosterSet set : catalog.boosterSets()) {
            List<PackCard> pack = catalog.openPack(set.code());
            assertThat(pack).as(set.name()).hasSizeGreaterThanOrEqualTo(5);
            assertThat(pack).as(set.name())
                    .allSatisfy(card -> assertThat(catalog.find(new CardRef(card.name(), card.setCode(), card.collectorNumber(), 1)))
                            .isPresent());
        }
    }

    @Test
    void aDraftPassesThePacksUntilEverySeatHasThreePacksOfCards() {
        State state = DraftPod.open(catalog, DraftPod.DRAFT, SET, TWO_PEOPLE, 0);
        assertThat(state.round()).isEqualTo(1);
        List<PackCard> first = state.seats().get(0).packs().get(0);

        State after = DraftPod.pick(catalog, state, 0, 2, 0);

        assertThat(after.seats().get(0).pool()).containsExactly(first.get(2));
        // The bot at its left has already taken its card, so the pack stands before the other person.
        assertThat(after.seats().get(1).packs()).isEmpty();
        assertThat(after.seats().get(2).packs()).hasSize(3);
        assertThat(first).containsAll(after.seats().get(2).packs().get(2));

        state = after;
        for (int i = 0; i < 200 && !state.over(); i++) {
            for (int seat : List.of(0, 2)) {
                if (!state.seats().get(seat).packs().isEmpty()) {
                    state = DraftPod.pick(catalog, state, seat, 0, 0);
                }
            }
        }

        assertThat(state.over()).isTrue();
        assertThat(state.round()).isEqualTo(DraftPod.ROUNDS);
        assertThat(state.seats()).allSatisfy(seat -> assertThat(seat.pool()).hasSizeBetween(39, 48));
        assertThat(state.seats().get(0).pool()).extracting(PackCard::name)
                .doesNotContain("Plains", "Island", "Swamp", "Mountain", "Forest");
    }

    @Test
    void onlyACardOfTheOwnPackCanBeTaken() {
        State state = DraftPod.open(catalog, DraftPod.DRAFT, SET, TWO_PEOPLE, 0);

        assertThatThrownBy(() -> DraftPod.pick(catalog, state, 0, 99, 0)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void someoneTooSlowGetsACardAndSomeoneWhoLeavesIsPlayedByABot() {
        State state = DraftPod.open(catalog, DraftPod.DRAFT, SET, TWO_PEOPLE, 1_000);

        assertThat(DraftPod.hurry(catalog, state, 60_000, 50_000).seats().get(0).pool()).isEmpty();
        State hurried = DraftPod.hurry(catalog, state, 60_000, 62_000);
        assertThat(hurried.seats().get(0).pool()).hasSize(1);
        assertThat(hurried.seats().get(2).pool()).hasSize(1);

        State left = DraftPod.leave(catalog, DraftPod.leave(catalog, state, 0, 0), 2, 0);
        assertThat(left.over()).isTrue();
    }

    @Test
    void aSealedPoolIsSixPacks() {
        State state = DraftPod.open(catalog, DraftPod.SEALED, SET, TWO_PEOPLE, 0);

        assertThat(state.over()).isTrue();
        assertThat(state.seats()).allSatisfy(seat -> assertThat(seat.pool()).hasSizeBetween(78, 96));
    }

    @Test
    void aBotDraftsAndBuildsALegalDeckOfTwoColorsWithACurve() {
        State state = DraftPod.open(catalog, DraftPod.DRAFT, SET, List.of(true, true, true, true, true, true, true, true), 0);

        for (DraftPod.Seat seat : state.seats()) {
            DeckLines deck = catalog.limitedDeck(seat.pool());
            assertThat(quantity(deck.mainboard())).isEqualTo(LimitedCards.DECK_SIZE);
            assertThat(quantity(deck.sideboard())).isEqualTo(seat.pool().size() - spells(deck));
            assertThat(catalog.formatReport("limited", deck).legal()).isTrue();
            assertThat(quantity(deck.mainboard().stream().filter(DraftPodTest::basic).toList())).isBetween(13, 18);
            assertThat(deck.mainboard().stream().filter(DraftPodTest::basic)).hasSizeLessThanOrEqualTo(3);
        }
    }

    @Test
    void aBotTakesRemovalAndBombsOverFiller() {
        List<PackCard> pack = List.of(pack("Bear Cub"), pack("Doom Blade"), pack("Shivan Dragon"), pack("Lay of the Land"));

        assertThat(pack.get(catalog.draftPick(pack, List.of())).name()).isIn("Doom Blade", "Shivan Dragon");
        // Deep in red and green, the black card is no use.
        List<PackCard> pool = java.util.stream.Stream.of("Shivan Dragon", "Lightning Bolt", "Shock", "Giant Growth",
                "Grizzly Bears", "Llanowar Elves", "Hill Giant", "Raging Goblin", "Craw Wurm", "Fireball", "Naturalize",
                "Elvish Visionary").map(DraftPodTest::pack).toList();
        List<PackCard> late = List.of(pack("Doom Blade"), pack("Centaur Courser"));
        assertThat(late.get(catalog.draftPick(late, pool)).name()).isEqualTo("Centaur Courser");
    }

    @Test
    void aLimitedDeckNeedsFortyCardsAndMayRepeatThem() {
        assertThat(catalog.formatReport("limited", new DeckLines(
                List.of(card("Doom Blade", 7), card("Swamp", 33)), List.of(), List.of())).legal()).isTrue();
        assertThat(catalog.formatReport("limited", new DeckLines(
                List.of(card("Swamp", 39)), List.of(), List.of())).problems())
                .containsExactly("This deck should have at least 40 cards.");
    }

    private static PackCard pack(String name) {
        return new PackCard(name, null, null);
    }

    private static int quantity(List<CardRef> lines) {
        return lines.stream().mapToInt(CardRef::quantity).sum();
    }

    private static int spells(DeckLines deck) {
        return quantity(deck.mainboard().stream().filter(line -> !basic(line)).toList());
    }

    private static boolean basic(CardRef line) {
        return Set.of("Plains", "Island", "Swamp", "Mountain", "Forest").contains(line.name());
    }
}
