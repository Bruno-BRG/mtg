import test from 'node:test';
import assert from 'node:assert/strict';

import type { ChosenManaCard, ChosenManaColor, ChosenManaContext, ChosenManaPermanentState } from './chosen-mana';

/*
 * The project typecheck rejects a static `./chosen-mana.ts` specifier, while
 * Node needs the explicit extension to load TypeScript ESM. Importing through a
 * non-literal path keeps `tsc --noEmit` happy and still loads the real .ts file
 * at runtime; the assertion restores the module's types for the test body.
 */
const MODULE_PATH = './chosen-mana.ts';
const chosenMana = (await import(MODULE_PATH)) as typeof import('./chosen-mana');

const {
    activateChosenMana,
    findChosenManaSource,
    getChosenManaLegality,
    getChosenManaOptions,
    parseCommanderColorIdentity,
    SUPPORTED_CHOSEN_MANA_NAMES,
} = chosenMana;

const ARCANE_TEXT = "{T}: Add one mana of any color in your commander's color identity.";
const FELLWAR_TEXT = '{T}: Add one mana of any color that a land an opponent controls could produce.';
const BIRDS_TEXT = 'Flying\n{T}: Add one mana of any color.';

function card(overrides: Partial<ChosenManaCard> = {}): ChosenManaCard {
    return {
        name: 'Arcane Signet',
        oracle_text: ARCANE_TEXT,
        type_line: 'Artifact',
        keywords: '',
        ...overrides,
    };
}

function arcane(): ChosenManaCard {
    return card();
}

function fellwar(): ChosenManaCard {
    return card({ name: 'Fellwar Stone', oracle_text: FELLWAR_TEXT });
}

function birds(): ChosenManaCard {
    return card({
        name: 'Birds of Paradise',
        oracle_text: BIRDS_TEXT,
        type_line: 'Creature — Bird',
        keywords: 'Flying',
    });
}

function ready(overrides: Partial<ChosenManaPermanentState> = {}): ChosenManaPermanentState {
    return { tapped: false, enteredTurn: 1, currentTurn: 5, ...overrides };
}

void test('identifies only the supported first-batch chosen-mana cards', () => {
    assert.deepEqual(SUPPORTED_CHOSEN_MANA_NAMES, ['Arcane Signet', 'Fellwar Stone', 'Birds of Paradise']);

    assert.deepEqual(findChosenManaSource(arcane()), {
        key: 'arcane-signet',
        name: 'Arcane Signet',
        kind: 'artifact',
        mode: 'commander-identity',
    });
    assert.equal(findChosenManaSource(fellwar())?.key, 'fellwar-stone');
    assert.equal(findChosenManaSource(birds())?.key, 'birds-of-paradise');

    const solRing = card({ name: 'Sol Ring', oracle_text: '{T}: Add {C}{C}.' });
    assert.equal(findChosenManaSource(solRing), null);

    const wrongOracle = card({ oracle_text: '{T}: Add one mana of any color.' });
    assert.equal(findChosenManaSource(wrongOracle), null, 'a supported name must still match its own Oracle text');

    const wrongType = card({ type_line: 'Creature — Human' });
    assert.equal(findChosenManaSource(wrongType), null);

    assert.equal(findChosenManaSource({ ...birds(), oracle_text: 'Flying\n{T}: Add one mana of any colours.' }), null);
});

void test('normalizes apostrophes and line endings before matching Oracle text', () => {
    const curly = card({
        oracle_text: '{T}: Add one mana of any color in your commander’s color identity.\r\n',
    });
    assert.equal(findChosenManaSource(curly)?.key, 'arcane-signet');

    const crlfBirds = birds();
    assert.equal(
        findChosenManaSource({
            ...crlfBirds,
            oracle_text: 'Flying\r\n{T}: Add one mana of any color.\r\n',
        })?.key,
        'birds-of-paradise',
    );
});

void test('Arcane Signet offers the commander color identity in canonical order', () => {
    assert.deepEqual(getChosenManaOptions(arcane(), { commanderColorIdentity: 'WUB' }), ['W', 'U', 'B']);
    assert.deepEqual(getChosenManaOptions(arcane(), { commanderColorIdentity: 'G, U, U' }), ['U', 'G']);
    assert.deepEqual(getChosenManaOptions(arcane(), { commanderColorIdentity: 'rgb' }), ['B', 'R', 'G']);

    assert.deepEqual(parseCommanderColorIdentity('W,C,U,C'), ['W', 'U']);
    assert.deepEqual(getChosenManaOptions(arcane(), {}), []);
    assert.deepEqual(getChosenManaOptions(arcane(), { commanderColorIdentity: '' }), []);
    assert.deepEqual(getChosenManaOptions(arcane(), { commanderColorIdentity: 'C' }), []);
    assert.deepEqual(getChosenManaOptions(arcane(), { commanderColorIdentity: null }), []);
});

void test('Arcane Signet produces exactly the chosen color and taps without mutating state', () => {
    const state = ready();
    const result = activateChosenMana(arcane(), state, { commanderColorIdentity: 'UGR' }, 'G');

    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.equal(result.color, 'G');
    assert.deepEqual(result.mana, { G: 1 });
    assert.deepEqual(result.nextState, { tapped: true, enteredTurn: 1, currentTurn: 5 });
    assert.equal(state.tapped, false, 'the input state is never mutated');
    assert.notEqual(result.nextState, state);
});

void test('Arcane Signet rejects a color outside the commander identity', () => {
    const result = activateChosenMana(arcane(), ready(), { commanderColorIdentity: 'WU' }, 'R');

    assert.equal(result.ok, false);
    if (result.ok) return;

    assert.equal(result.reason, 'illegal_color');
    assert.deepEqual(result.legalColors, ['W', 'U']);
});

void test('Arcane Signet denies activation when no color can be chosen', () => {
    assert.deepEqual(getChosenManaLegality(arcane(), ready(), { commanderColorIdentity: '' }), {
        legal: false,
        reason: 'no_legal_color',
    });

    const result = activateChosenMana(arcane(), ready(), { commanderColorIdentity: '' }, 'W');
    assert.equal(result.ok, false);
    if (result.ok) return;

    assert.equal(result.reason, 'no_legal_color');
    assert.deepEqual(result.legalColors, []);
});

void test('shared legality checks deny tapped and unsupported permanents', () => {
    assert.deepEqual(
        getChosenManaLegality(arcane(), ready({ tapped: true }), {
            commanderColorIdentity: 'W',
        }),
        { legal: false, reason: 'already_tapped' },
    );

    const solRing = card({ name: 'Sol Ring', oracle_text: '{T}: Add {C}{C}.' });
    assert.deepEqual(getChosenManaLegality(solRing, ready()), {
        legal: false,
        reason: 'unsupported_card',
    });

    const activation = activateChosenMana(
        fellwar(),
        ready({ tapped: true }),
        { opponentLands: [{ colors: ['U'] }] },
        'U',
    );
    assert.equal(activation.ok, false);
    if (activation.ok) return;

    assert.equal(activation.reason, 'already_tapped');
});

void test('Birds of Paradise offers all five colors regardless of commander or opponent state', () => {
    const context: ChosenManaContext = {
        commanderColorIdentity: 'U',
        opponentLands: [{ colors: ['R'] }],
    };

    assert.deepEqual(getChosenManaOptions(birds(), context), ['W', 'U', 'B', 'R', 'G']);
    assert.deepEqual(getChosenManaOptions(birds()), ['W', 'U', 'B', 'R', 'G']);
});

void test('Birds of Paradise is summoning sick on its entry turn unless it has Haste', () => {
    assert.deepEqual(getChosenManaLegality(birds(), ready({ enteredTurn: 5, currentTurn: 5 })), {
        legal: false,
        reason: 'summoning_sickness',
    });
    assert.deepEqual(getChosenManaLegality(birds(), ready({ enteredTurn: 4, currentTurn: 5 })), { legal: true });

    const hasty = { ...birds(), keywords: 'Flying, Haste' };
    assert.deepEqual(getChosenManaLegality(hasty, ready({ enteredTurn: 5, currentTurn: 5 })), {
        legal: true,
    });
});

void test('Birds of Paradise activates for a legal color and rejects colorless', () => {
    const result = activateChosenMana(birds(), ready(), {}, 'R');
    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.deepEqual(result.mana, { R: 1 });
    assert.deepEqual(result.nextState, { tapped: true, enteredTurn: 1, currentTurn: 5 });

    const colorless = activateChosenMana(birds(), ready(), {}, 'C' as unknown as ChosenManaColor);
    assert.equal(colorless.ok, false);
    if (colorless.ok) return;

    assert.equal(colorless.reason, 'illegal_color');
    assert.deepEqual(colorless.legalColors, ['W', 'U', 'B', 'R', 'G']);
});

void test('Fellwar Stone unions the colors opponent lands could produce', () => {
    const context: ChosenManaContext = {
        opponentLands: [{ colors: ['U', 'R'] }, { colors: ['R', 'G'] }, { colors: ['C'] }],
    };
    assert.deepEqual(getChosenManaOptions(fellwar(), context), ['U', 'R', 'G']);

    const allFive: ChosenManaContext = {
        opponentLands: [{ colors: ['G', 'W'] }, { colors: ['U', 'B', 'R'] }],
    };
    assert.deepEqual(getChosenManaOptions(fellwar(), allFive), ['W', 'U', 'B', 'R', 'G']);
});

void test('Fellwar Stone denies activation when opponents control no colored lands', () => {
    assert.deepEqual(getChosenManaOptions(fellwar(), {}), []);
    assert.deepEqual(getChosenManaLegality(fellwar(), ready(), { opponentLands: [{ colors: ['C'] }] }), {
        legal: false,
        reason: 'no_legal_color',
    });

    const result = activateChosenMana(fellwar(), ready(), { opponentLands: [] }, 'U');
    assert.equal(result.ok, false);
    if (result.ok) return;

    assert.equal(result.reason, 'no_legal_color');
    assert.deepEqual(result.legalColors, []);
});

void test('Fellwar Stone ignores summoning sickness because it is an artifact', () => {
    const state = ready({ enteredTurn: 5, currentTurn: 5 });
    const context: ChosenManaContext = { opponentLands: [{ colors: ['B'] }] };

    assert.deepEqual(getChosenManaLegality(fellwar(), state, context), { legal: true });

    const result = activateChosenMana(fellwar(), state, context, 'B');
    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.deepEqual(result.mana, { B: 1 });
    assert.deepEqual(result.nextState, { tapped: true, enteredTurn: 5, currentTurn: 5 });
});

void test('Fellwar Stone rejects a color no opponent land could produce', () => {
    const context: ChosenManaContext = { opponentLands: [{ colors: ['W'] }] };
    const result = activateChosenMana(fellwar(), ready(), context, 'R');

    assert.equal(result.ok, false);
    if (result.ok) return;

    assert.equal(result.reason, 'illegal_color');
    assert.deepEqual(result.legalColors, ['W']);
});

void test('option lists are freshly allocated on every call', () => {
    const first = getChosenManaOptions(birds());
    first.pop();

    assert.deepEqual(getChosenManaOptions(birds()), ['W', 'U', 'B', 'R', 'G']);

    const fellwarOptions = getChosenManaOptions(fellwar(), {
        opponentLands: [{ colors: ['W'] }],
    });
    fellwarOptions.push('G');
    assert.deepEqual(getChosenManaOptions(fellwar(), { opponentLands: [{ colors: ['W'] }] }), ['W']);
});
