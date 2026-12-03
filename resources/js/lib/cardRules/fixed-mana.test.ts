import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import type { FixedManaActivation, FixedManaCard, FixedManaPermanentState } from './fixed-mana';

// The project enables native TypeScript stripping, so runtime imports need the
// explicit `.ts` extension. TypeScript itself rejects that extension while
// `allowImportingTsExtensions` is off, so the value import stays dynamic while
// the type comes from the extensionless specifier above.
type FixedManaModule = typeof import('./fixed-mana');

const fixedMana: FixedManaModule = await import(new URL('./fixed-mana.ts', import.meta.url).href);

const {
    FIXED_MANA_DENIAL_TEXT,
    SUPPORTED_FIXED_MANA_NAMES,
    activateFixedMana,
    findFixedManaSource,
    getFixedManaLegality,
    getFixedManaOutput,
} = fixedMana;

const CATALOG_PATH = fileURLToPath(new URL('../../../../storage/app/database.sqlite', import.meta.url));

function card(overrides: Partial<FixedManaCard> = {}): FixedManaCard {
    return {
        name: '',
        oracle_text: '',
        type_line: '',
        keywords: '',
        ...overrides,
    };
}

function state(overrides: Partial<FixedManaPermanentState> = {}): FixedManaPermanentState {
    return { tapped: false, enteredTurn: 1, currentTurn: 3, ...overrides };
}

function expectOk(result: FixedManaActivation): Extract<FixedManaActivation, { ok: true }> {
    assert.equal(result.ok, true, 'activation should succeed');
    if (!result.ok) throw new Error('activation unexpectedly denied');
    return result;
}

const SOL_RING = card({
    name: 'Sol Ring',
    oracle_text: '{T}: Add {C}{C}.',
    type_line: 'Artifact',
});

const LLANOWAR_ELVES = card({
    name: 'Llanowar Elves',
    oracle_text: '{T}: Add {G}.',
    type_line: 'Creature — Elf Druid',
});

const ELVISH_MYSTIC = card({
    name: 'Elvish Mystic',
    oracle_text: '{T}: Add {G}.',
    type_line: 'Creature — Elf Druid',
});

const FYNDHORN_ELVES = card({
    name: 'Fyndhorn Elves',
    oracle_text: '{T}: Add {G}.',
    type_line: 'Creature — Elf Druid',
});

const ELVES = [LLANOWAR_ELVES, ELVISH_MYSTIC, FYNDHORN_ELVES];

void test('Sol Ring produces two colorless mana', () => {
    const source = findFixedManaSource(SOL_RING);
    assert.ok(source);
    assert.equal(source.key, 'sol-ring');
    assert.equal(source.kind, 'artifact');
    assert.deepEqual(source.mana, { C: 2 });
    assert.deepEqual(getFixedManaOutput(SOL_RING), { C: 2 });
});

void test('each Elf produces one green mana', () => {
    const keys = new Map([
        [LLANOWAR_ELVES.name, 'llanowar-elves'],
        [ELVISH_MYSTIC.name, 'elvish-mystic'],
        [FYNDHORN_ELVES.name, 'fyndhorn-elves'],
    ]);

    for (const elf of ELVES) {
        const source = findFixedManaSource(elf);
        assert.ok(source);
        assert.equal(source.key, keys.get(elf.name));
        assert.equal(source.kind, 'creature');
        assert.deepEqual(source.mana, { G: 1 });
        assert.deepEqual(getFixedManaOutput(elf), { G: 1 });
    }
});

void test('Sol Ring is unaffected by summoning sickness and taps for mana', () => {
    const enteredThisTurn = state({ enteredTurn: 5, currentTurn: 5 });
    assert.deepEqual(getFixedManaLegality(SOL_RING, enteredThisTurn), {
        legal: true,
    });

    const result = expectOk(activateFixedMana(SOL_RING, enteredThisTurn));
    assert.deepEqual(result.mana, { C: 2 });
    assert.deepEqual(result.nextState, {
        tapped: true,
        enteredTurn: 5,
        currentTurn: 5,
    });
    assert.equal(enteredThisTurn.tapped, false, 'input state must not mutate');
});

void test('Elves cannot activate the turn they enter without Haste', () => {
    const sick = state({ enteredTurn: 4, currentTurn: 4 });

    for (const elf of ELVES) {
        assert.deepEqual(getFixedManaLegality(elf, sick), {
            legal: false,
            reason: 'summoning_sickness',
        });
        assert.deepEqual(activateFixedMana(elf, sick), {
            ok: false,
            reason: 'summoning_sickness',
        });
    }
});

void test('Elves can activate from the next turn onward', () => {
    const ready = state({ enteredTurn: 4, currentTurn: 5 });

    for (const elf of ELVES) {
        assert.deepEqual(getFixedManaLegality(elf, ready), { legal: true });
        const result = expectOk(activateFixedMana(elf, ready));
        assert.deepEqual(result.mana, { G: 1 });
        assert.equal(result.nextState.tapped, true);
    }
});

void test('Haste exempts a creature that entered this turn', () => {
    const hastyByKeyword = card({ ...LLANOWAR_ELVES, keywords: 'Haste' });
    const hastyByOracle = card({
        name: 'Elvish Mystic',
        oracle_text: 'Haste\n{T}: Add {G}.',
        type_line: 'Creature — Elf Druid',
    });
    const sick = state({ enteredTurn: 2, currentTurn: 2 });

    assert.deepEqual(getFixedManaLegality(hastyByKeyword, sick), { legal: true });
    assert.deepEqual(getFixedManaLegality(hastyByOracle, sick), { legal: true });
});

void test('a tapped permanent is illegal; already_tapped outranks summoning sickness', () => {
    const tappedAndSick = state({ tapped: true, enteredTurn: 2, currentTurn: 2 });

    assert.deepEqual(getFixedManaLegality(LLANOWAR_ELVES, tappedAndSick), {
        legal: false,
        reason: 'already_tapped',
    });
    assert.deepEqual(activateFixedMana(SOL_RING, { ...state(), tapped: true }), {
        ok: false,
        reason: 'already_tapped',
    });
});

void test('activating twice fails on the returned state', () => {
    const first = expectOk(activateFixedMana(LLANOWAR_ELVES, state({ enteredTurn: 1, currentTurn: 2 })));
    assert.deepEqual(activateFixedMana(LLANOWAR_ELVES, first.nextState), {
        ok: false,
        reason: 'already_tapped',
    });
});

void test('unsupported cards produce no output and are illegal', () => {
    const birds = card({
        name: 'Birds of Paradise',
        oracle_text: 'Flying\n{T}: Add one mana of any color.',
        type_line: 'Creature — Bird',
    });

    assert.equal(findFixedManaSource(birds), null);
    assert.equal(getFixedManaOutput(birds), null);
    assert.deepEqual(getFixedManaLegality(birds, state()), {
        legal: false,
        reason: 'unsupported_card',
    });
    assert.deepEqual(activateFixedMana(birds, state()), {
        ok: false,
        reason: 'unsupported_card',
    });
});

void test('supported names with changed Oracle text are rejected', () => {
    const anyColorSolRing = card({
        name: 'Sol Ring',
        oracle_text: '{T}: Add one mana of any color.',
        type_line: 'Artifact',
    });
    const choiceElf = card({
        name: 'Llanowar Elves',
        oracle_text: '{T}: Add {G} or {W}.',
        type_line: 'Creature — Elf Druid',
    });

    assert.equal(findFixedManaSource(anyColorSolRing), null);
    assert.deepEqual(activateFixedMana(anyColorSolRing, state()), {
        ok: false,
        reason: 'unsupported_card',
    });
    assert.equal(getFixedManaOutput(choiceElf), null);
});

void test('a type mismatch is rejected even with a matching name and text', () => {
    const notAnArtifact = card({
        name: 'Sol Ring',
        oracle_text: '{T}: Add {C}{C}.',
        type_line: 'Creature — Construct',
    });

    assert.equal(findFixedManaSource(notAnArtifact), null);
});

void test('returned mana objects are fresh copies', () => {
    const first = getFixedManaOutput(SOL_RING);
    assert.ok(first);
    first.C = 99;
    assert.deepEqual(getFixedManaOutput(SOL_RING), { C: 2 });

    const activation = expectOk(activateFixedMana(SOL_RING, state()));
    activation.mana.C = 7;
    assert.deepEqual(getFixedManaOutput(SOL_RING), { C: 2 });

    assert.equal(FIXED_MANA_DENIAL_TEXT.already_tapped, 'This permanent is already tapped.');
});

void test('the local catalog Oracle matches the embedded fixed-mana rules', { skip: !existsSync(CATALOG_PATH) }, () => {
    const expected: Record<string, { kind: 'artifact' | 'creature'; mana: Record<string, number> }> = {
        'Sol Ring': { kind: 'artifact', mana: { C: 2 } },
        'Llanowar Elves': { kind: 'creature', mana: { G: 1 } },
        'Elvish Mystic': { kind: 'creature', mana: { G: 1 } },
        'Fyndhorn Elves': { kind: 'creature', mana: { G: 1 } },
    };

    const db = new DatabaseSync(CATALOG_PATH, { readOnly: true });
    try {
        for (const name of SUPPORTED_FIXED_MANA_NAMES) {
            const row = db
                .prepare('SELECT name, oracle_text, type_line, keywords FROM cards WHERE name = ? ORDER BY id LIMIT 1')
                .get(name) as unknown as FixedManaCard | undefined;

            assert.ok(row, `catalog should contain ${name}`);
            const source = findFixedManaSource(row);
            assert.ok(source, `${name} catalog Oracle should parse`);
            assert.equal(source.kind, expected[name].kind);
            assert.deepEqual(source.mana, expected[name].mana);
        }
    } finally {
        db.close();
    }
});
