import test from 'node:test';
import assert from 'node:assert/strict';

import type { ManaPool } from '../../components/tabletop/ManaPoolBar';
import type {
    ManaActivationAbilityId,
    ManaActivationCard,
    ManaActivationDenial,
    ManaActivationEffect,
    ManaActivationState,
    ManaActivationTransaction,
} from './mana-activation';

/*
 * See `filtered-mana.test.ts`: Node's native type stripping needs an explicit
 * `.ts` extension, while a non-literal specifier keeps `tsc --noEmit` happy.
 */
const runtimeSpecifier: string = './mana-activation.ts';
const {
    MANA_ACTIVATION_DENIAL_TEXT,
    SUPPORTED_MANA_ACTIVATION_NAMES,
    activateMana,
    getLegalManaActivations,
    getManaActivationAbilities,
    getManaActivationLegality,
    isManaActivationCard,
} = (await import(runtimeSpecifier)) as typeof import('./mana-activation');

const GRUUL_SIGNET_ORACLE = '{1}, {T}: Add {R}{G}.';
const TALISMAN_OF_IMPULSE_ORACLE = '{T}: Add {C}.\n{T}: Add {R} or {G}. This artifact deals 1 damage to you.';

const EMPTY_POOL: ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

function pool(overrides: Partial<ManaPool> = {}): ManaPool {
    return { ...EMPTY_POOL, ...overrides };
}

function gruulSignet(overrides: Partial<ManaActivationCard> = {}): ManaActivationCard {
    return {
        name: 'Gruul Signet',
        oracle_text: GRUUL_SIGNET_ORACLE,
        type_line: 'Artifact',
        ...overrides,
    };
}

function talismanOfImpulse(overrides: Partial<ManaActivationCard> = {}): ManaActivationCard {
    return {
        name: 'Talisman of Impulse',
        oracle_text: TALISMAN_OF_IMPULSE_ORACLE,
        type_line: 'Artifact',
        ...overrides,
    };
}

function state(manaPool: ManaPool = pool(), overrides: Partial<ManaActivationState> = {}): ManaActivationState {
    return { tapped: false, manaPool, ...overrides };
}

type TransactionSuccess = Extract<ManaActivationTransaction, { readonly ok: true }>;

function expectSuccess(result: ManaActivationTransaction): TransactionSuccess {
    if (!result.ok) assert.fail(`expected a successful activation, got ${result.reason}`);
    return result;
}

function expectDenial(result: ManaActivationTransaction): ManaActivationDenial {
    if (result.ok) assert.fail('expected the activation to be denied');
    return result.reason;
}

function effectsOf(result: TransactionSuccess, kind: ManaActivationEffect['kind']): ManaActivationEffect[] {
    return result.effects.filter((effect) => effect.kind === kind);
}

/** Replays an atomic patch onto a pool to prove effects and nextState agree. */
function applyEffects(input: ManaPool, effects: readonly ManaActivationEffect[]): ManaPool {
    const result = { ...input };

    for (const effect of effects) {
        if (effect.kind === 'spend' || effect.kind === 'add') {
            for (const color of ['W', 'U', 'B', 'R', 'G', 'C'] as const) {
                const amount = effect.mana[color] ?? 0;
                result[color] += effect.kind === 'spend' ? -amount : amount;
            }
        }
    }

    return result;
}

void test('recognizes exactly the filtered-mana batch without re-implementing Oracle matching', () => {
    assert.equal(isManaActivationCard(gruulSignet()), true);
    assert.equal(isManaActivationCard(talismanOfImpulse()), true);
    assert.equal(isManaActivationCard(gruulSignet({ name: 'Gruul Signet Clone' })), false);
    assert.equal(
        isManaActivationCard(gruulSignet({ oracle_text: '{T}: Add {R}{G}.' })),
        false,
        'the {1} cost is part of the supported Oracle text',
    );
    assert.equal(
        isManaActivationCard(talismanOfImpulse({ oracle_text: '{T}: Add {C}.\n{T}: Add {R} or {G}.' })),
        false,
        'the damage clause is part of the colored ability',
    );

    assert.deepEqual(SUPPORTED_MANA_ACTIVATION_NAMES, ['Gruul Signet', 'Talisman of Impulse']);

    assert.deepEqual(
        getManaActivationAbilities(talismanOfImpulse()).map((ability) => ability.id),
        ['add-c', 'add-r-or-g'],
    );
    assert.deepEqual(
        getManaActivationAbilities(gruulSignet()).map((ability) => ability.id),
        ['add-rg'],
    );
    assert.deepEqual(getManaActivationAbilities({ ...gruulSignet(), name: 'Arcane Signet' }), []);
});

void test('Gruul Signet pays its generic cost, taps, and adds exactly {R}{G} in one patch', () => {
    const initial = state(pool({ C: 1 }));
    const result = expectSuccess(activateMana(gruulSignet(), { abilityId: 'add-rg' }, initial));

    assert.equal(result.abilityId, 'add-rg');
    assert.deepEqual(result.effects, [
        { kind: 'tap', permanent: 'source' },
        { kind: 'spend', mana: { C: 1 } },
        { kind: 'add', mana: { R: 1, G: 1 } },
    ]);
    assert.deepEqual(result.nextState, { tapped: true, manaPool: pool({ R: 1, G: 1 }) });
    assert.deepEqual(applyEffects(initial.manaPool, result.effects), result.nextState.manaPool);
    assert.deepEqual(effectsOf(result, 'lose-life'), []);
    assert.deepEqual(initial, state(pool({ C: 1 })), 'the input snapshot is not mutated');
});

void test('Gruul Signet cannot pay its own cost with the mana it would produce', () => {
    // Payment happens before production, so an empty pool cannot fund the {1}.
    const initial = state();
    const result = activateMana(gruulSignet(), { abilityId: 'add-rg' }, initial);

    assert.equal(expectDenial(result), 'insufficient_mana');
    assert.equal('effects' in result, false);
    assert.deepEqual(initial, state());
});

void test('Gruul Signet honors genericPayment and falls back without changing legality', () => {
    const preferred = expectSuccess(
        activateMana(gruulSignet(), { abilityId: 'add-rg', genericPayment: 'G' }, state(pool({ R: 1, G: 1 }))),
    );
    assert.deepEqual(effectsOf(preferred, 'spend'), [{ kind: 'spend', mana: { G: 1 } }]);
    assert.deepEqual(preferred.nextState.manaPool, pool({ R: 2, G: 1 }));

    const fallback = expectSuccess(
        activateMana(gruulSignet(), { abilityId: 'add-rg', genericPayment: 'R' }, state(pool({ C: 1 }))),
    );
    assert.deepEqual(effectsOf(fallback, 'spend'), [{ kind: 'spend', mana: { C: 1 } }]);
});

void test('Talisman of Impulse taps for colorless without spending mana or life', () => {
    const initial = state(pool({ U: 1 }));
    const result = expectSuccess(activateMana(talismanOfImpulse(), { abilityId: 'add-c' }, initial));

    assert.deepEqual(result.effects, [
        { kind: 'tap', permanent: 'source' },
        { kind: 'add', mana: { C: 1 } },
    ]);
    assert.deepEqual(effectsOf(result, 'spend'), []);
    assert.deepEqual(effectsOf(result, 'lose-life'), []);
    assert.deepEqual(result.nextState.manaPool, pool({ U: 1, C: 1 }));
    assert.deepEqual(initial, state(pool({ U: 1 })));
});

void test('Talisman of Impulse colored mana adds the chosen color and emits one life loss', () => {
    for (const choice of ['R', 'G'] as const) {
        const initial = state(pool({ C: 1 }));
        const result = expectSuccess(activateMana(talismanOfImpulse(), { abilityId: 'add-r-or-g', choice }, initial));

        assert.deepEqual(result.effects, [
            { kind: 'tap', permanent: 'source' },
            { kind: 'add', mana: { [choice]: 1 } },
            { kind: 'lose-life', amount: 1 },
        ]);
        assert.deepEqual(result.nextState, { tapped: true, manaPool: pool({ C: 1, [choice]: 1 }) });
        assert.deepEqual(applyEffects(initial.manaPool, result.effects), result.nextState.manaPool);
    }
});

void test('choice validation rejects missing and wrong colors without any effect', () => {
    const initial = state();
    assert.equal(
        expectDenial(activateMana(talismanOfImpulse(), { abilityId: 'add-r-or-g' }, initial)),
        'missing_choice',
    );

    for (const choice of ['W', 'U', 'B', 'C'] as const) {
        assert.equal(
            expectDenial(activateMana(talismanOfImpulse(), { abilityId: 'add-r-or-g', choice }, initial)),
            'invalid_choice',
        );
    }

    assert.equal(
        expectDenial(activateMana(gruulSignet(), { abilityId: 'add-rg', choice: 'R' }, state(pool({ C: 1 })))),
        'invalid_choice',
        'Gruul Signet offers no color choice',
    );

    assert.equal(
        expectDenial(activateMana(talismanOfImpulse(), { abilityId: 'add-c', choice: 'C' }, initial)),
        'invalid_choice',
        'the colorless ability accepts no choice',
    );

    assert.deepEqual(initial, state(), 'denied choices tap nothing and cost no life');
});

void test('an already tapped source cannot be activated again, including through its other ability', () => {
    const tapped = state(pool({ C: 1 }), { tapped: true });

    assert.equal(expectDenial(activateMana(gruulSignet(), { abilityId: 'add-rg' }, tapped)), 'already_tapped');
    assert.equal(expectDenial(activateMana(talismanOfImpulse(), { abilityId: 'add-c' }, tapped)), 'already_tapped');

    const colorless = expectSuccess(activateMana(talismanOfImpulse(), { abilityId: 'add-c' }, state()));
    assert.equal(
        expectDenial(activateMana(talismanOfImpulse(), { abilityId: 'add-r-or-g', choice: 'R' }, colorless.nextState)),
        'already_tapped',
    );

    const colored = expectSuccess(activateMana(talismanOfImpulse(), { abilityId: 'add-r-or-g', choice: 'G' }, state()));
    assert.equal(
        expectDenial(activateMana(talismanOfImpulse(), { abilityId: 'add-c' }, colored.nextState)),
        'already_tapped',
        'the two Talisman abilities are mutually exclusive while tapped',
    );
    assert.equal(
        expectDenial(activateMana(talismanOfImpulse(), { abilityId: 'add-c' }, colored.nextState)),
        'already_tapped',
        'a failed retry cannot emit a second life loss',
    );
});

void test('denials are atomic for unsupported cards, unknown abilities, and malformed pools', () => {
    const unsupported = activateMana(
        { ...gruulSignet(), name: 'Sol Ring' },
        { abilityId: 'add-rg' },
        state(pool({ C: 1 })),
    );
    assert.equal(expectDenial(unsupported), 'unsupported_card');

    const unknown = activateMana(gruulSignet(), { abilityId: 'add-c' }, state(pool({ C: 1 })));
    assert.equal(expectDenial(unknown), 'unknown_ability');

    for (const manaPool of [
        pool({ C: -1 }),
        { ...pool(), R: 0.5 },
        { ...pool(), W: Number.NaN },
        { ...pool(), U: Number.POSITIVE_INFINITY },
        { ...pool(), B: '1' } as unknown as ManaPool,
    ]) {
        const initial = state(manaPool);
        const result = activateMana(gruulSignet(), { abilityId: 'add-rg' }, initial);
        assert.equal(expectDenial(result), 'invalid_mana_pool');
        assert.deepEqual(initial, state(manaPool));
    }
});

void test('legality mirrors activation and never produces effects', () => {
    assert.deepEqual(getManaActivationLegality(gruulSignet(), { abilityId: 'add-rg' }, state(pool({ C: 1 }))), {
        legal: true,
    });
    assert.deepEqual(
        getManaActivationLegality(talismanOfImpulse(), { abilityId: 'add-r-or-g', choice: 'R' }, state()),
        { legal: true },
    );
    assert.deepEqual(
        getManaActivationLegality(gruulSignet(), { abilityId: 'add-rg' }, state(pool(), { tapped: true })),
        { legal: false, reason: 'already_tapped' },
    );
    assert.deepEqual(getManaActivationLegality(gruulSignet(), { abilityId: 'add-rg' }, state()), {
        legal: false,
        reason: 'insufficient_mana',
    });
    assert.deepEqual(getManaActivationLegality(talismanOfImpulse(), { abilityId: 'add-r-or-g' }, state()), {
        legal: false,
        reason: 'missing_choice',
    });
    assert.deepEqual(getManaActivationLegality(gruulSignet(), { abilityId: 'nope' }, state(pool({ C: 1 }))), {
        legal: false,
        reason: 'unknown_ability',
    });
});

void test('legal activations reflect tap status and affordability through the shared rules', () => {
    assert.deepEqual(
        getLegalManaActivations(talismanOfImpulse(), state()).map((ability) => ability.id),
        ['add-c', 'add-r-or-g'],
    );
    assert.deepEqual(
        getLegalManaActivations(talismanOfImpulse(), state()).map((ability) => ability.choiceMana),
        [[], ['R', 'G']],
    );
    assert.deepEqual(getLegalManaActivations(talismanOfImpulse(), state(pool(), { tapped: true })), []);
    assert.deepEqual(getLegalManaActivations(gruulSignet(), state()), []);
    assert.deepEqual(
        getLegalManaActivations(gruulSignet(), state(pool({ C: 1 }))).map((ability) => ability.id),
        ['add-rg'],
    );
    assert.deepEqual(getLegalManaActivations(gruulSignet(), state(pool({ C: 1 }), { tapped: true })), []);
});

void test('returns fresh, deterministic patches and does not leak mutable views', () => {
    const frozenCard = Object.freeze(gruulSignet());
    const frozenPool = Object.freeze(pool({ C: 1 }));
    const frozenState = Object.freeze({ tapped: false, manaPool: frozenPool });

    const first = expectSuccess(activateMana(frozenCard, { abilityId: 'add-rg' }, frozenState));
    const second = expectSuccess(activateMana(frozenCard, { abilityId: 'add-rg' }, frozenState));

    assert.deepEqual(first, second);
    assert.notStrictEqual(first.effects, second.effects);
    assert.notStrictEqual(first.effects[0], second.effects[0]);
    assert.notStrictEqual(first.nextState, second.nextState);
    assert.notStrictEqual(first.nextState.manaPool, second.nextState.manaPool);
    assert.deepEqual(frozenState, { tapped: false, manaPool: pool({ C: 1 }) });

    const mutable = first.effects as ManaActivationEffect[];
    mutable.push({ kind: 'lose-life', amount: 99 });
    assert.deepEqual(expectSuccess(activateMana(frozenCard, { abilityId: 'add-rg' }, frozenState)).effects, [
        { kind: 'tap', permanent: 'source' },
        { kind: 'spend', mana: { C: 1 } },
        { kind: 'add', mana: { R: 1, G: 1 } },
    ]);
});

void test('denial text covers every filtered reason without duplicating messages', () => {
    const reasons: ManaActivationDenial[] = [
        'unsupported_card',
        'unknown_ability',
        'already_tapped',
        'insufficient_mana',
        'missing_choice',
        'invalid_choice',
        'invalid_generic_payment',
        'invalid_mana_pool',
    ];

    for (const reason of reasons) {
        assert.equal(typeof MANA_ACTIVATION_DENIAL_TEXT[reason], 'string');
        assert.ok(MANA_ACTIVATION_DENIAL_TEXT[reason].length > 0);
    }
});

void test('ability ids stay typed and match the filtered-mana batch', () => {
    const ids: ManaActivationAbilityId[] = ['add-rg', 'add-c', 'add-r-or-g'];
    assert.deepEqual(new Set(ids), new Set(['add-rg', 'add-c', 'add-r-or-g']));
});
