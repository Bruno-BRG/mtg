import test from 'node:test';
import assert from 'node:assert/strict';

import type {
    LandSearchActivation,
    LandSearchCandidate,
    LandSearchCard,
    LandSearchResolution,
    LandSearchSourceState,
} from './land-search';

/*
 * The implementation is imported at runtime with an explicit `.ts` extension
 * (Node's type stripping) while the type-only import above stays extensionless
 * so `tsc --noEmit` accepts this file without changing tsconfig.
 */
const moduleUrl = new URL('./land-search.ts', import.meta.url).href;
const rules = (await import(moduleUrl)) as typeof import('./land-search');

const {
    activateLandSearch,
    checkLandSearchTarget,
    findLandSearchSpec,
    getActivatedLandSearchSpec,
    getEnterLandSearchSpec,
    getLandSearchActivationLegality,
    isBasicLandCard,
    isForestCard,
    isLandCard,
    legalLandSearchChoices,
    resolveLandSearch,
    SUPPORTED_LAND_SEARCH_NAMES,
} = rules;

// Exact Oracle text and type lines read from the local catalog (node:sqlite).
const SAKURA_TRIBE_ELDER: LandSearchCard = {
    name: 'Sakura-Tribe Elder',
    type_line: 'Creature — Snake Shaman',
    oracle_text:
        'Sacrifice this creature: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.',
};

const WOOD_ELVES: LandSearchCard = {
    name: 'Wood Elves',
    type_line: 'Creature — Elf Scout',
    oracle_text:
        'When this creature enters, search your library for a Forest card, put that card onto the battlefield, then shuffle.',
};

const LLANOWAR_ELVES: LandSearchCard = {
    name: 'Llanowar Elves',
    type_line: 'Creature — Elf Druid',
    oracle_text: '{T}: Add {G}.',
};

const FOREST: LandSearchCandidate = { name: 'Forest', type_line: 'Basic Land — Forest' };
const SNOW_FOREST: LandSearchCandidate = {
    name: 'Snow-Covered Forest',
    type_line: 'Basic Snow Land — Forest',
};
const ISLAND: LandSearchCandidate = { name: 'Island', type_line: 'Basic Land — Island' };
const WASTES: LandSearchCandidate = { name: 'Wastes', type_line: 'Basic Land' };
const TROPICAL_ISLAND: LandSearchCandidate = {
    name: 'Tropical Island',
    type_line: 'Land — Forest Island',
};
const BREEDING_POOL: LandSearchCandidate = {
    name: 'Breeding Pool',
    type_line: 'Land — Forest Island',
};
const DRYAD_ARBOR: LandSearchCandidate = {
    name: 'Dryad Arbor',
    type_line: 'Land Creature — Forest Dryad',
};
const RELIQUARY_TOWER: LandSearchCandidate = {
    name: 'Reliquary Tower',
    type_line: 'Land',
};
const SIMIC_GUILDGATE: LandSearchCandidate = {
    name: 'Simic Guildgate',
    type_line: 'Land — Gate',
};
const FOREST_GUIDE: LandSearchCandidate = {
    name: 'Forest Guide',
    type_line: 'Creature — Elf Scout',
};
const BACK_FACE_FOREST: LandSearchCandidate = {
    name: 'Bala Ged Recovery // Bala Ged Sanctuary',
    type_line: 'Sorcery // Land — Forest',
};

const ON_BATTLEFIELD: LandSearchSourceState = {
    zone: 'battlefield',
    controlledByActivator: true,
};

function expectSpec(card: LandSearchCard) {
    const spec = findLandSearchSpec(card);
    if (!spec) assert.fail(`expected a supported spec for ${card.name}`);
    return spec;
}

function expectActivation(result: LandSearchActivation) {
    if (!result.ok) assert.fail(`expected a legal activation, got ${result.reason}`);
    return result;
}

function expectFound(result: LandSearchResolution) {
    if (!result.ok) assert.fail(`expected a resolution, got ${result.reason}`);
    if (!result.found) assert.fail('expected the search to find a card');
    return result;
}

function expectNotFound(result: LandSearchResolution) {
    if (!result.ok) assert.fail(`expected a resolution, got ${result.reason}`);
    if (result.found) assert.fail('expected the search to find no card');
    return result;
}

void test('identifies both catalog cards from Oracle text, not just names', () => {
    assert.deepEqual(SUPPORTED_LAND_SEARCH_NAMES, ['Sakura-Tribe Elder', 'Wood Elves']);

    const sakura = expectSpec(SAKURA_TRIBE_ELDER);
    assert.equal(sakura.key, 'sakura-tribe-elder');
    assert.equal(sakura.trigger, 'activated');
    assert.equal(sakura.target, 'basic_land');
    assert.equal(sakura.destination, 'battlefield');
    assert.equal(sakura.entersTapped, true);
    assert.equal(sakura.shuffle, true);
    assert.deepEqual(sakura.cost, { sacrifice: true });

    const woodElves = expectSpec(WOOD_ELVES);
    assert.equal(woodElves.key, 'wood-elves');
    assert.equal(woodElves.trigger, 'enters_battlefield');
    assert.equal(woodElves.target, 'forest_card');
    assert.equal(woodElves.destination, 'battlefield');
    assert.equal(woodElves.entersTapped, false);
    assert.equal(woodElves.shuffle, true);
    assert.equal(woodElves.cost, null);

    assert.equal(getActivatedLandSearchSpec(WOOD_ELVES), null);
    assert.equal(getEnterLandSearchSpec(SAKURA_TRIBE_ELDER), null);
    assert.equal(getEnterLandSearchSpec(WOOD_ELVES)?.key, 'wood-elves');

    assert.equal(findLandSearchSpec(LLANOWAR_ELVES), null);
});

void test('rejects a supported name when its type or Oracle wording does not match', () => {
    assert.equal(
        findLandSearchSpec({
            ...SAKURA_TRIBE_ELDER,
            oracle_text:
                'Sacrifice this creature: Search your library for a land card, put that card onto the battlefield tapped, then shuffle.',
        }),
        null,
    );

    assert.equal(
        findLandSearchSpec({
            ...SAKURA_TRIBE_ELDER,
            type_line: 'Artifact — Equipment',
        }),
        null,
    );

    assert.equal(
        findLandSearchSpec({
            ...WOOD_ELVES,
            oracle_text:
                'When this creature enters, search your library for a Forest card, put that card into your hand.',
        }),
        null,
    );
});

void test('Sakura-Tribe Elder accepts only basic land cards', () => {
    for (const legal of [FOREST, SNOW_FOREST, ISLAND, WASTES]) {
        assert.deepEqual(checkLandSearchTarget('basic_land', legal), { legal: true });
    }

    assert.deepEqual(checkLandSearchTarget('basic_land', TROPICAL_ISLAND), {
        legal: false,
        reason: 'not_basic_land',
    });
    assert.deepEqual(checkLandSearchTarget('basic_land', RELIQUARY_TOWER), {
        legal: false,
        reason: 'not_basic_land',
    });
    assert.deepEqual(checkLandSearchTarget('basic_land', LLANOWAR_ELVES), {
        legal: false,
        reason: 'not_a_land',
    });
    assert.deepEqual(checkLandSearchTarget('basic_land', DRYAD_ARBOR), {
        legal: false,
        reason: 'not_basic_land',
    });
});

void test('Wood Elves accepts any land card with the Forest subtype', () => {
    for (const legal of [FOREST, SNOW_FOREST, TROPICAL_ISLAND, BREEDING_POOL, DRYAD_ARBOR]) {
        assert.deepEqual(checkLandSearchTarget('forest_card', legal), { legal: true });
    }

    assert.deepEqual(checkLandSearchTarget('forest_card', ISLAND), {
        legal: false,
        reason: 'not_a_forest_card',
    });
    assert.deepEqual(checkLandSearchTarget('forest_card', SIMIC_GUILDGATE), {
        legal: false,
        reason: 'not_a_forest_card',
    });

    // "Forest" in the name or on a back face is not the Forest land subtype.
    assert.deepEqual(checkLandSearchTarget('forest_card', FOREST_GUIDE), {
        legal: false,
        reason: 'not_a_land',
    });
    assert.deepEqual(checkLandSearchTarget('forest_card', BACK_FACE_FOREST), {
        legal: false,
        reason: 'not_a_land',
    });
});

void test('land-type predicates are exact and front-face only', () => {
    assert.equal(isLandCard(FOREST), true);
    assert.equal(isLandCard(BACK_FACE_FOREST), false);
    assert.equal(isBasicLandCard(SNOW_FOREST), true);
    assert.equal(isBasicLandCard(WASTES), true);
    assert.equal(isBasicLandCard(TROPICAL_ISLAND), false);
    assert.equal(isForestCard(TROPICAL_ISLAND), true);
    assert.equal(isForestCard(FOREST_GUIDE), false);
});

void test('sacrifice activation requires a supported, activated, controlled battlefield source', () => {
    const activation = expectActivation(activateLandSearch(SAKURA_TRIBE_ELDER, ON_BATTLEFIELD));
    assert.equal(activation.spec.key, 'sakura-tribe-elder');
    assert.deepEqual(activation.sacrifice.nextState, {
        zone: 'graveyard',
        controlledByActivator: false,
    });

    // The input state is never mutated.
    assert.deepEqual(ON_BATTLEFIELD, {
        zone: 'battlefield',
        controlledByActivator: true,
    });

    const graveyard = { zone: 'graveyard' as const, controlledByActivator: true };
    assert.deepEqual(activateLandSearch(SAKURA_TRIBE_ELDER, graveyard), {
        ok: false,
        reason: 'not_on_battlefield',
    });
    assert.deepEqual(
        activateLandSearch(SAKURA_TRIBE_ELDER, {
            zone: 'battlefield',
            controlledByActivator: false,
        }),
        { ok: false, reason: 'not_controlled_by_activator' },
    );
    assert.deepEqual(activateLandSearch(WOOD_ELVES, ON_BATTLEFIELD), {
        ok: false,
        reason: 'not_activated_ability',
    });
    assert.deepEqual(activateLandSearch(LLANOWAR_ELVES, ON_BATTLEFIELD), {
        ok: false,
        reason: 'unsupported_card',
    });

    assert.deepEqual(getLandSearchActivationLegality(SAKURA_TRIBE_ELDER, ON_BATTLEFIELD), {
        legal: true,
    });
    assert.deepEqual(getLandSearchActivationLegality(WOOD_ELVES, ON_BATTLEFIELD), {
        legal: false,
        reason: 'not_activated_ability',
    });
});

void test('resolving a search returns the chosen card, destination, and remaining library', () => {
    const sakura = expectSpec(SAKURA_TRIBE_ELDER);
    const library = [ISLAND, FOREST, LLANOWAR_ELVES];

    const found = expectFound(resolveLandSearch(sakura, library, 1));
    assert.equal(found.card, FOREST);
    assert.equal(found.entersTapped, true);
    assert.equal(found.shuffled, true);
    assert.deepEqual(found.remainingLibrary, [ISLAND, LLANOWAR_ELVES]);

    // The library array is not mutated.
    assert.equal(library.length, 3);
    assert.equal(library[1], FOREST);

    const woodElves = expectSpec(WOOD_ELVES);
    const woodFound = expectFound(resolveLandSearch(woodElves, [ISLAND, TROPICAL_ISLAND], 1));
    assert.equal(woodFound.card, TROPICAL_ISLAND);
    assert.equal(woodFound.entersTapped, false);
    assert.deepEqual(woodFound.remainingLibrary, [ISLAND]);
});

void test('resolving rejects illegal targets and out-of-range selections', () => {
    const sakura = expectSpec(SAKURA_TRIBE_ELDER);
    assert.deepEqual(resolveLandSearch(sakura, [ISLAND, LLANOWAR_ELVES], 1), {
        ok: false,
        reason: 'illegal_target',
    });

    const woodElves = expectSpec(WOOD_ELVES);
    assert.deepEqual(resolveLandSearch(woodElves, [ISLAND], 0), {
        ok: false,
        reason: 'illegal_target',
    });

    for (const index of [-1, 3, 1.5, Number.NaN]) {
        assert.deepEqual(resolveLandSearch(sakura, [ISLAND], index), {
            ok: false,
            reason: 'invalid_selection',
        });
    }
});

void test('null selection is a legal fail-to-find that still shuffles', () => {
    const sakura = expectSpec(SAKURA_TRIBE_ELDER);
    const library = [ISLAND, FOREST];

    const notFound = expectNotFound(resolveLandSearch(sakura, library, null));
    assert.equal(notFound.entersTapped, false);
    assert.equal(notFound.shuffled, true);
    assert.deepEqual(notFound.remainingLibrary, library);
    assert.notEqual(notFound.remainingLibrary, library);

    const empty = expectNotFound(resolveLandSearch(sakura, [], null));
    assert.deepEqual(empty.remainingLibrary, []);
});

void test('legal choices keep original indexes and filter by the criteria', () => {
    const sakura = expectSpec(SAKURA_TRIBE_ELDER);
    assert.deepEqual(legalLandSearchChoices(sakura, [ISLAND, RELIQUARY_TOWER, FOREST]), [
        { index: 0, card: ISLAND },
        { index: 2, card: FOREST },
    ]);

    const woodElves = expectSpec(WOOD_ELVES);
    assert.deepEqual(legalLandSearchChoices(woodElves, [FOREST, ISLAND, TROPICAL_ISLAND]), [
        { index: 0, card: FOREST },
        { index: 2, card: TROPICAL_ISLAND },
    ]);
});
