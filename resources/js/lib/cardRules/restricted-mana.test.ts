import assert from 'node:assert/strict';
import test from 'node:test';

/*
 * Node strips the TypeScript in this file at run time. TypeScript is still
 * checked by `npm run types:check`, where `allowImportingTsExtensions` is off,
 * so the explicit `.ts` specifier is computed instead of written as a literal.
 */
const rules = (await import(
    new URL('./restricted-mana.ts', import.meta.url).href
)) as typeof import('./restricted-mana');

const {
    ANY_COLOR_CHOICES,
    activateForAnyColor,
    activateForColorless,
    canActivateDelightedHalfling,
    canSpendMana,
    isLegendarySpell,
    isManaColorChoice,
    resolveCounterAttempt,
    resolveSpellPayment,
    spellCannotBeCountered,
} = rules;

const ready = { tapped: false };

const legendary = { type_line: 'Legendary Creature — Goblin Warrior' };
const ordinary = { type_line: 'Creature — Halfling Citizen' };

const colorless = { color: 'C', restriction: 'none' } as const;
const restricted = (color: 'W' | 'U' | 'B' | 'R' | 'G' = 'G') =>
    ({ color, restriction: 'legendary-spell-only' }) as const;

void test('the any-color ability offers exactly the five colors', () => {
    assert.deepEqual([...ANY_COLOR_CHOICES], ['W', 'U', 'B', 'R', 'G']);
    assert.equal(isManaColorChoice('C'), false);

    for (const color of ANY_COLOR_CHOICES) {
        assert.equal(isManaColorChoice(color), true);

        const result = activateForAnyColor(ready, color);
        assert.equal(result.ok, true);
        if (!result.ok) return;

        assert.equal(result.mana.color, color);
        assert.equal(result.mana.restriction, 'legendary-spell-only');
        assert.equal(result.state.tapped, true);
    }
});

void test('the any-color ability rejects colorless and malformed choices', () => {
    for (const choice of ['C', 'X', '', 'WU', 'g', 'colorless']) {
        assert.deepEqual(activateForAnyColor(ready, choice), {
            ok: false,
            reason: 'invalid-color',
        });
    }

    assert.deepEqual(ready, { tapped: false });
});

void test('tap abilities cannot run twice and respect summoning sickness', () => {
    const first = activateForAnyColor(ready, 'U');
    assert.equal(first.ok, true);
    if (!first.ok) return;

    assert.deepEqual(activateForAnyColor(first.state, 'U'), {
        ok: false,
        reason: 'already-tapped',
    });
    assert.deepEqual(activateForColorless(first.state), {
        ok: false,
        reason: 'already-tapped',
    });

    assert.deepEqual(activateForColorless({ tapped: false, summoningSick: true }), {
        ok: false,
        reason: 'summoning-sick',
    });
    assert.deepEqual(activateForAnyColor({ tapped: false, summoningSick: true }, 'W'), {
        ok: false,
        reason: 'summoning-sick',
    });

    assert.equal(canActivateDelightedHalfling(ready), true);
    assert.equal(canActivateDelightedHalfling({ tapped: false, summoningSick: true }), false);
    assert.equal(canActivateDelightedHalfling({ tapped: true }), false);
});

void test('the colorless ability produces unrestricted {C}', () => {
    const result = activateForColorless(ready);
    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.deepEqual(result.mana, { color: 'C', restriction: 'none' });
    assert.equal(result.state.tapped, true);
});

void test('legendary detection uses the front-face supertype, not subtitles', () => {
    assert.equal(isLegendarySpell({ type_line: 'Legendary Creature — Human' }), true);
    assert.equal(isLegendarySpell({ type_line: 'Legendary Artifact' }), true);
    assert.equal(isLegendarySpell({ type_line: 'legendary sorcery' }), true);
    assert.equal(isLegendarySpell({ type_line: 'Legendary Creature — Human // Land' }), true);
    assert.equal(isLegendarySpell({ type_line: 'Creature — Human // Legendary Creature — God' }), false);
    assert.equal(isLegendarySpell({ type_line: 'Creature — Legendary Hero' }), false);
    assert.equal(isLegendarySpell({ type_line: 'Artifact Creature — Golem' }), false);
    assert.equal(isLegendarySpell({ type_line: '' }), false);
});

void test('restricted mana may pay only for legendary spells', () => {
    assert.equal(canSpendMana(restricted('G'), { kind: 'cast-spell', spell: legendary }), true);
    assert.equal(canSpendMana(restricted('G'), { kind: 'cast-spell', spell: ordinary }), false);
    assert.equal(canSpendMana(restricted('G'), { kind: 'activated-ability' }), false);
    assert.equal(canSpendMana(restricted('G'), { kind: 'other' }), false);

    assert.equal(canSpendMana(colorless, { kind: 'cast-spell', spell: ordinary }), true);
    assert.equal(canSpendMana(colorless, { kind: 'activated-ability' }), true);
    assert.equal(canSpendMana(colorless, { kind: 'other' }), true);
});

void test('payment reports illegal mana and the uncounterable rider', () => {
    assert.deepEqual(resolveSpellPayment(legendary, [restricted('U'), colorless]), {
        paymentLegal: true,
        illegalMana: [],
        cannotBeCountered: true,
    });

    const colorlessOnly = resolveSpellPayment(legendary, [colorless]);
    assert.equal(colorlessOnly.paymentLegal, true);
    assert.equal(colorlessOnly.cannotBeCountered, false);

    const restrictedOnOrdinary = resolveSpellPayment(ordinary, [restricted('U')]);
    assert.equal(restrictedOnOrdinary.paymentLegal, false);
    assert.deepEqual(restrictedOnOrdinary.illegalMana, [restricted('U')]);
    assert.equal(restrictedOnOrdinary.cannotBeCountered, false);

    assert.equal(spellCannotBeCountered([colorless]), false);
    assert.equal(spellCannotBeCountered([restricted('R')]), true);

    // Amounts and colors are outside this module, so an empty payment is legal.
    const empty = resolveSpellPayment(legendary, []);
    assert.equal(empty.paymentLegal, true);
    assert.equal(empty.cannotBeCountered, false);
});

void test('a legendary spell paid with restricted mana cannot be countered', () => {
    assert.deepEqual(resolveCounterAttempt(resolveSpellPayment(legendary, [restricted('G')])), {
        countered: false,
        reason: 'cannot-be-countered',
    });

    assert.deepEqual(resolveCounterAttempt(resolveSpellPayment(legendary, [colorless])), {
        countered: true,
        reason: 'countered',
    });

    assert.deepEqual(resolveCounterAttempt(resolveSpellPayment(ordinary, [restricted('G')])), {
        countered: false,
        reason: 'payment-illegal',
    });
});
