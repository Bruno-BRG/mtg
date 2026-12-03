import test from 'node:test';
import assert from 'node:assert/strict';

import type { Card } from '../../types/mtg';
import type {
    ControlledCreature,
    EternalizeInput,
    FanaticManaActivationInput,
    FanaticManaMode,
    RhonasCard,
} from './rhonas';

/*
 * Node's native TypeScript stripping requires the explicit `.ts` extension on
 * a relative runtime import. A non-literal specifier keeps `tsc --noEmit`
 * happy (the project does not enable `allowImportingTsExtensions`), while the
 * type-only imports above and the cast below keep this module typed.
 */
const runtimeSpecifier: string = './rhonas.ts';
const {
    ETERNALIZE_DENIAL_TEXT,
    FANATIC_MANA_DENIAL_TEXT,
    FEROCIOUS_POWER_THRESHOLD,
    activateFanaticMana,
    applyEternalizeCopy,
    canActivateFanaticMana,
    canEternalizeFanatic,
    getControlledPower,
    getEternalizeCost,
    getEternalizeTokenOverrides,
    getFanaticManaOutput,
    getFerociousPowerThreshold,
    getGreatestControlledPower,
    hasEternalizeAbility,
    hasFerociousAbility,
    isEternalizeSorceryTiming,
    isFanaticOfRhonas,
    isFerociousActive,
    isSupportedFanatic,
    payEternalizeCost,
} = (await import(runtimeSpecifier)) as typeof import('./rhonas');

const FANATIC_ORACLE =
    '{T}: Add {G}.\n' +
    'Ferocious — {T}: Add {G}{G}{G}{G}. Activate only if you control a creature with power 4 or greater.\n' +
    "Eternalize {2}{G}{G} ({2}{G}{G}, Exile this card from your graveyard: Create a token that's a copy of it, except it's a 4/4 black Zombie Snake Druid with no mana cost. Eternalize only as a sorcery.)";

function card(overrides: Partial<Card> = {}): Card {
    return {
        id: 15,
        scryfall_id: '1f9fb33a-3b39-4aff-93b8-aedafe0ea694',
        name: 'Fanatic of Rhonas',
        mana_cost: '{1}{G}',
        cmc: 2,
        type_line: 'Creature — Snake Druid',
        oracle_text: FANATIC_ORACLE,
        flavor_text: null,
        colors: 'G',
        color_identity: 'G',
        power: '1',
        toughness: '4',
        loyalty: null,
        rarity: 'rare',
        set_code: 'MH3',
        set_name: 'Modern Horizons 3',
        collector_number: '152',
        artist: 'Scott Murphy',
        keywords: 'Ferocious,Eternalize',
        ...overrides,
    };
}

const fanatic = card();
const emptyPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

function creature(power: string | number, overrides: Partial<ControlledCreature> = {}): ControlledCreature {
    return {
        card: { power: String(power), type_line: 'Creature — Beast' },
        ...overrides,
    };
}

function manaInput(overrides: Partial<FanaticManaActivationInput> = {}): FanaticManaActivationInput {
    return {
        card: fanatic,
        state: { tapped: false, summoningSick: false },
        mode: 'base',
        creatures: [],
        ...overrides,
    };
}

function eternalizeInput(overrides: Partial<EternalizeInput> = {}): EternalizeInput {
    return {
        card: fanatic,
        zone: 'graveyard',
        isYourTurn: true,
        phaseId: 'main1',
        stackLength: 0,
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 2 },
        ...overrides,
    };
}

test('identifies Fanatic of Rhonas and rejects other cards or text', () => {
    assert.equal(isFanaticOfRhonas({ name: 'Fanatic of Rhonas' }), true);
    assert.equal(isFanaticOfRhonas({ name: '  fanatic of rhonas  ' }), true);
    assert.equal(isFanaticOfRhonas({ name: 'Fanatic of Rhonas Token' }), false);
    assert.equal(isFanaticOfRhonas({ name: null }), false);

    assert.equal(hasFerociousAbility(fanatic), true);
    assert.equal(hasEternalizeAbility(fanatic), true);
    assert.equal(isSupportedFanatic(fanatic), true);

    assert.equal(isSupportedFanatic(card({ oracle_text: 'Flying' })), false);
    assert.equal(isSupportedFanatic(card({ type_line: 'Enchantment' })), false);
    assert.equal(
        isSupportedFanatic(card({ name: 'Llanowar Elves', oracle_text: '{T}: Add {G}.' })),
        false
    );

    const wrongPower = card({
        oracle_text: FANATIC_ORACLE.replace('power 4 or greater', 'power 3 or greater'),
    });
    // The wording matches, but the printed threshold is not Fanatic's.
    assert.equal(hasFerociousAbility(wrongPower), true);
    assert.equal(getFerociousPowerThreshold(wrongPower), 3);
    assert.equal(isSupportedFanatic(wrongPower), false);
});

test('fanatic tap abilities produce exactly one or four green mana', () => {
    const base: Partial<{ G: number }> = getFanaticManaOutput('base');
    const ferocious: Partial<{ G: number }> = getFanaticManaOutput('ferocious');

    assert.deepEqual(base, { G: 1 });
    assert.deepEqual(ferocious, { G: 4 });
    assert.equal(getFerociousPowerThreshold(fanatic), FEROCIOUS_POWER_THRESHOLD);
    assert.equal(
        getFerociousPowerThreshold(
            card({ name: 'Llanowar Elves', oracle_text: '{T}: Add {G}.' })
        ),
        null
    );
});

test('ferocious uses effective creature power, counters and the exact threshold', () => {
    assert.equal(isFerociousActive([]), false);
    assert.equal(isFerociousActive([creature(3)]), false);
    assert.equal(isFerociousActive([creature(4)]), true);
    assert.equal(isFerociousActive([creature(3), creature(4)]), true);
    assert.equal(isFerociousActive([creature(2, { counters: 2 })]), true);
    assert.equal(isFerociousActive([creature(2, { counters: 1 })]), false);
    assert.equal(isFerociousActive([creature(0, { effectivePower: 7 })]), true);

    // Noncreatures never count, even with a numeric power or an override.
    const artifact = { card: { power: '9', type_line: 'Artifact' }, effectivePower: 9 };
    assert.equal(getControlledPower(artifact), 0);
    assert.equal(isFerociousActive([artifact]), false);

    assert.equal(getGreatestControlledPower([creature(2), creature(5)]), 5);
});

test('the base ability is always available; ferocious is gated by power', () => {
    const base = canActivateFanaticMana(manaInput({ mode: 'base', creatures: [] }));
    assert.equal(base.legal, true);
    assert.deepEqual(base.mana, { G: 1 });

    const locked = canActivateFanaticMana(
        manaInput({ mode: 'ferocious', creatures: [creature(3)] })
    );
    assert.equal(locked.legal, false);
    assert.equal(locked.reason, 'ferocious_not_active');
    assert.match(FANATIC_MANA_DENIAL_TEXT[locked.reason!], /power 4/);

    const unlocked = canActivateFanaticMana(
        manaInput({ mode: 'ferocious', creatures: [creature(4)] })
    );
    assert.equal(unlocked.legal, true);
    assert.deepEqual(unlocked.mana, { G: 4 });
});

test('illegal fanatic activations are rejected with distinct reasons', () => {
    assert.equal(
        canActivateFanaticMana(
            manaInput({ card: card({ name: 'Llanowar Elves', oracle_text: '{T}: Add {G}.' }) })
        ).reason,
        'unsupported_card'
    );

    assert.equal(
        canActivateFanaticMana(manaInput({ state: { tapped: true } })).reason,
        'already_tapped'
    );

    assert.equal(
        canActivateFanaticMana(manaInput({ state: { tapped: false, summoningSick: true } }))
            .reason,
        'summoning_sickness'
    );

    assert.equal(
        canActivateFanaticMana(manaInput({ mode: 'bogus' as FanaticManaMode })).reason,
        'unsupported_mode'
    );
});

test('activation returns produced mana and a tapped state without mutating input', () => {
    const state = Object.freeze({ tapped: false, summoningSick: false });
    const input = manaInput({
        mode: 'ferocious',
        state,
        creatures: [creature(4)],
    });

    const activation = activateFanaticMana(input);
    if (!activation.ok) return assert.fail(FANATIC_MANA_DENIAL_TEXT[activation.reason]);

    assert.equal(activation.mode, 'ferocious');
    assert.deepEqual(activation.mana, { G: 4 });
    assert.deepEqual(activation.nextState, { tapped: true, summoningSick: false });
    assert.notEqual(activation.nextState, state);
    assert.deepEqual(state, { tapped: false, summoningSick: false });
});

test('eternalize cost is parsed as {2}{G}{G}', () => {
    const cost = getEternalizeCost(fanatic);
    assert.ok(cost);
    assert.equal(cost.raw, '{2}{G}{G}');
    assert.equal(cost.generic, 2);
    assert.equal(cost.total, 4);
    assert.deepEqual(cost.colored, { G: 2 });

    assert.equal(getEternalizeCost(card({ oracle_text: '{T}: Add {G}.' })), null);
    assert.equal(
        getEternalizeCost(
            card({ oracle_text: 'Eternalize {X}{G} (Exile this card from your graveyard.)' })
        ),
        null
    );
});

test('sorcery timing requires your turn, a main phase and an empty stack', () => {
    assert.equal(isEternalizeSorceryTiming({ isYourTurn: true, phaseId: 'main1', stackLength: 0 }), true);
    assert.equal(isEternalizeSorceryTiming({ isYourTurn: true, phaseId: 'main2', stackLength: 0 }), true);
    assert.equal(isEternalizeSorceryTiming({ isYourTurn: false, phaseId: 'main1', stackLength: 0 }), false);
    assert.equal(isEternalizeSorceryTiming({ isYourTurn: true, phaseId: 'upkeep', stackLength: 0 }), false);
    assert.equal(isEternalizeSorceryTiming({ isYourTurn: true, phaseId: 'main1', stackLength: 1 }), false);
});

test('a graveyard Fanatic with mana and sorcery timing is eligible', () => {
    for (const phaseId of ['main1', 'main2']) {
        const result = canEternalizeFanatic(eternalizeInput({ phaseId }));
        assert.equal(result.legal, true);
        assert.ok(result.cost);
        assert.deepEqual(result.cost.colored, { G: 2 });
    }
});

test('eternalize is rejected outside the graveyard', () => {
    for (const zone of ['hand', 'battlefield', 'exile', 'library', 'command']) {
        const result = canEternalizeFanatic(eternalizeInput({ zone }));
        assert.equal(result.legal, false);
        assert.equal(result.reason, 'not_in_graveyard');
    }
});

test('a token copy cannot be eternalized even with Eternalize text', () => {
    assert.equal(canEternalizeFanatic(eternalizeInput({ isToken: true })).reason, 'token');

    const tokenCard = card({ type_line: 'Token Creature — Zombie Snake Druid' });
    const result = canEternalizeFanatic(eternalizeInput({ card: tokenCard }));
    assert.equal(result.legal, false);
    assert.equal(result.reason, 'token');
    assert.match(ETERNALIZE_DENIAL_TEXT.token, /not a card/i);
});

test('eternalize rejects non-sorcery timing', () => {
    assert.equal(
        canEternalizeFanatic(eternalizeInput({ isYourTurn: false })).reason,
        'not_sorcery_timing'
    );
    assert.equal(
        canEternalizeFanatic(eternalizeInput({ phaseId: 'combat' })).reason,
        'not_sorcery_timing'
    );
    assert.equal(
        canEternalizeFanatic(eternalizeInput({ stackLength: 1 })).reason,
        'not_sorcery_timing'
    );
});

test('eternalize requires both the green and the generic mana', () => {
    const notEnoughGreen = canEternalizeFanatic(
        eternalizeInput({ manaPool: { ...emptyPool, G: 1, C: 3 } })
    );
    assert.equal(notEnoughGreen.legal, false);
    assert.equal(notEnoughGreen.reason, 'insufficient_mana');

    const notEnoughGeneric = canEternalizeFanatic(
        eternalizeInput({ manaPool: { ...emptyPool, G: 2, C: 1 } })
    );
    assert.equal(notEnoughGeneric.legal, false);
    assert.equal(notEnoughGeneric.reason, 'insufficient_mana');

    const empty = canEternalizeFanatic(eternalizeInput({ manaPool: emptyPool }));
    assert.equal(empty.reason, 'insufficient_mana');

    // Colored mana may pay the generic part.
    const coloredGeneric = canEternalizeFanatic(
        eternalizeInput({ manaPool: { ...emptyPool, G: 2, W: 2 } })
    );
    assert.equal(coloredGeneric.legal, true);
});

test('paying the eternalize cost spends colored first, then colorless, without mutating', () => {
    const cost = getEternalizeCost(fanatic);
    assert.ok(cost);

    const pool = { W: 0, U: 0, B: 0, R: 1, G: 2, C: 2 };
    const remaining = payEternalizeCost(pool, cost);
    assert.deepEqual(remaining, { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 });
    assert.deepEqual(pool, { W: 0, U: 0, B: 0, R: 1, G: 2, C: 2 });

    assert.equal(payEternalizeCost({ ...emptyPool, G: 1, C: 3 }, cost), null);
    assert.equal(payEternalizeCost({ ...emptyPool, G: 2, C: 1 }, cost), null);
});

test('unsupported cards are rejected for eternalize', () => {
    const result = canEternalizeFanatic(
        eternalizeInput({
            card: card({ name: 'Llanowar Elves', oracle_text: '{T}: Add {G}.' }),
        })
    );
    assert.equal(result.legal, false);
    assert.equal(result.reason, 'unsupported_card');
    assert.match(ETERNALIZE_DENIAL_TEXT.unsupported_card, /Fanatic of Rhonas/);
});

test('the eternalized copy is a 4/4 black Zombie Snake Druid with no mana cost', () => {
    const overrides = getEternalizeTokenOverrides(fanatic);

    assert.deepEqual(overrides, {
        isToken: true,
        name: 'Fanatic of Rhonas',
        type_line: 'Token Creature — Zombie Snake Druid',
        mana_cost: '',
        cmc: 0,
        colors: 'B',
        color_identity: 'B',
        power: '4',
        toughness: '4',
    });
});

test('applyEternalizeCopy returns a new token view and preserves copied abilities', () => {
    const copy = applyEternalizeCopy(fanatic);

    assert.notEqual(copy, fanatic);
    assert.equal(copy.name, 'Fanatic of Rhonas');
    assert.equal(copy.mana_cost, '');
    assert.equal(copy.cmc, 0);
    assert.equal(copy.type_line, 'Token Creature — Zombie Snake Druid');
    assert.equal(copy.colors, 'B');
    assert.equal(copy.color_identity, 'B');
    assert.equal(copy.power, '4');
    assert.equal(copy.toughness, '4');
    // A copy keeps the printed rules text and keywords.
    assert.equal(copy.oracle_text, fanatic.oracle_text);
    assert.equal(copy.keywords, 'Ferocious,Eternalize');

    // The source card is untouched.
    assert.equal(fanatic.type_line, 'Creature — Snake Druid');
    assert.equal(fanatic.colors, 'G');
    assert.equal(fanatic.power, '1');
    assert.equal(fanatic.mana_cost, '{1}{G}');
});

test('a card copy is deterministic and safe for frozen inputs', () => {
    const frozen: RhonasCard = Object.freeze({
        name: fanatic.name,
        type_line: fanatic.type_line,
        oracle_text: fanatic.oracle_text,
    });

    assert.equal(isSupportedFanatic(frozen), true);
    assert.deepEqual(getFanaticManaOutput('base'), { G: 1 });
    assert.deepEqual(getFanaticManaOutput('base'), { G: 1 });
    assert.deepEqual(
        getEternalizeTokenOverrides({ name: frozen.name, type_line: frozen.type_line }),
        getEternalizeTokenOverrides({ name: frozen.name, type_line: frozen.type_line })
    );
});
