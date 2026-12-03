import test from 'node:test';
import assert from 'node:assert/strict';

import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';
import type {
    FilteredManaActivation,
    FilteredManaActivationState,
    FilteredManaCard,
    FilteredManaDenial,
    FilteredManaLegality,
    FilteredManaOptions,
} from './filtered-mana';

/*
 * The test runs under Node's native TypeScript type stripping, which requires
 * an explicit `.ts` extension on the relative import. A non-literal specifier
 * keeps `tsc --noEmit` happy (the project does not enable
 * `allowImportingTsExtensions`), while the type-only imports above and the
 * cast below keep the module typed.
 */
const runtimeSpecifier: string = './filtered-mana.ts';
const {
    FILTERED_MANA_DENIAL_TEXT,
    SUPPORTED_FILTERED_MANA_NAMES,
    activateFilteredMana,
    findFilteredManaSource,
    getFilteredManaAbilities,
    getFilteredManaLegality,
    getLegalFilteredManaAbilities,
    isFilteredManaCard,
} = (await import(runtimeSpecifier)) as typeof import('./filtered-mana');

const GRUUL_SIGNET_ORACLE = '{1}, {T}: Add {R}{G}.';
const TALISMAN_OF_IMPULSE_ORACLE =
    '{T}: Add {C}.\n{T}: Add {R} or {G}. This artifact deals 1 damage to you.';

const EMPTY_POOL: ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

function pool(overrides: Partial<ManaPool> = {}): ManaPool {
    return { ...EMPTY_POOL, ...overrides };
}

function gruulSignet(overrides: Partial<FilteredManaCard> = {}): FilteredManaCard {
    return {
        name: 'Gruul Signet',
        oracle_text: GRUUL_SIGNET_ORACLE,
        type_line: 'Artifact',
        ...overrides,
    };
}

function talismanOfImpulse(overrides: Partial<FilteredManaCard> = {}): FilteredManaCard {
    return {
        name: 'Talisman of Impulse',
        oracle_text: TALISMAN_OF_IMPULSE_ORACLE,
        type_line: 'Artifact',
        ...overrides,
    };
}

function state(
    manaPool: ManaPool = pool(),
    overrides: Partial<FilteredManaActivationState> = {}
): FilteredManaActivationState {
    return { tapped: false, manaPool, ...overrides };
}

type ActivationSuccess = Extract<FilteredManaActivation, { readonly ok: true }>;

function expectSuccess(result: FilteredManaActivation): ActivationSuccess {
    if (!result.ok) assert.fail(`expected a successful activation, got ${result.reason}`);
    return result;
}

function expectActivationDenial(result: FilteredManaActivation): FilteredManaDenial {
    if (result.ok) assert.fail('expected the activation to be denied');
    return result.reason;
}

function expectLegalityDenial(result: FilteredManaLegality): FilteredManaDenial {
    if (result.legal) assert.fail('expected the activation to be illegal');
    assert.ok(result.reason);
    return result.reason;
}

void test('identifies only the supported artifact printings by name and Oracle text', () => {
    assert.equal(isFilteredManaCard(gruulSignet()), true);
    assert.equal(isFilteredManaCard(gruulSignet({ name: '  gruul signet  ' })), true);
    assert.equal(isFilteredManaCard(talismanOfImpulse()), true);

    assert.equal(isFilteredManaCard(gruulSignet({ name: 'Gruul Signet Clone' })), false);
    assert.equal(isFilteredManaCard(talismanOfImpulse({ name: 'Sol Ring' })), false);
    assert.equal(
        isFilteredManaCard(gruulSignet({ type_line: 'Creature — Elf Druid' })),
        false,
        'the same name on a non-artifact must not use these artifact rules'
    );
    assert.equal(
        isFilteredManaCard(gruulSignet({ oracle_text: '{T}: Add one mana of any color.' })),
        false,
        'stale or different Oracle text must not be guessed at'
    );

    assert.deepEqual(SUPPORTED_FILTERED_MANA_NAMES, ['Gruul Signet', 'Talisman of Impulse']);
    assert.equal(findFilteredManaSource(gruulSignet())?.key, 'gruul-signet');
    assert.equal(findFilteredManaSource(talismanOfImpulse())?.key, 'talisman-of-impulse');
    assert.equal(findFilteredManaSource({ ...gruulSignet(), name: 'Arcane Signet' }), null);
});

void test('exposes the exact activation costs, outputs, choices, and life loss', () => {
    const signet = findFilteredManaSource(gruulSignet());
    assert.ok(signet);
    assert.equal(signet.abilities.length, 1);
    assert.deepEqual(signet.abilities[0], {
        id: 'add-rg',
        label: 'Add {R}{G}',
        genericCost: 1,
        tapCost: true,
        fixedMana: ['R', 'G'],
        choiceMana: [],
        damageToController: 0,
    });

    const talisman = findFilteredManaSource(talismanOfImpulse());
    assert.ok(talisman);
    assert.deepEqual(
        talisman.abilities.map((ability) => ability.id),
        ['add-c', 'add-r-or-g']
    );
    assert.deepEqual(talisman.abilities[0], {
        id: 'add-c',
        label: 'Add {C}',
        genericCost: 0,
        tapCost: true,
        fixedMana: ['C'],
        choiceMana: [],
        damageToController: 0,
    });
    assert.deepEqual(talisman.abilities[1], {
        id: 'add-r-or-g',
        label: 'Add {R} or {G}',
        genericCost: 0,
        tapCost: true,
        fixedMana: [],
        choiceMana: ['R', 'G'],
        damageToController: 1,
    });
});

void test('rejects changed Oracle text for a supported name instead of inventing abilities', () => {
    assert.equal(
        findFilteredManaSource(gruulSignet({ oracle_text: '{T}: Add {R}{G}.' })),
        null,
        'the {1} activation cost is required'
    );
    assert.equal(
        findFilteredManaSource(gruulSignet({ oracle_text: '{1}, {T}: Add {G}.' })),
        null,
        'the output must be exactly red and green'
    );
    assert.equal(
        findFilteredManaSource(
            talismanOfImpulse({ oracle_text: '{T}: Add {C}.\n{T}: Add {R} or {G}.' })
        ),
        null,
        'the damage clause is part of the colored ability'
    );
    assert.equal(
        findFilteredManaSource(
            talismanOfImpulse({ oracle_text: '{T}: Add {R} or {G}. This artifact deals 1 damage to you.' })
        ),
        null,
        'both printed abilities are required'
    );
});

void test('Gruul Signet pays its generic cost before producing and taps on success', () => {
    const initialState = state(pool({ C: 1 }));
    const result = expectSuccess(activateFilteredMana(gruulSignet(), 'add-rg', initialState));

    assert.deepEqual(result.mana, { R: 1, G: 1 });
    assert.deepEqual(result.paid, { C: 1 });
    assert.deepEqual(result.nextState.manaPool, pool({ R: 1, G: 1 }));
    assert.deepEqual(result.nextState, { tapped: true, manaPool: pool({ R: 1, G: 1 }) });
    assert.equal(result.lifeLost, 0);
    assert.equal(result.abilityId, 'add-rg');
    assert.deepEqual(initialState, state(pool({ C: 1 })), 'input state must not be mutated');
});

void test('Gruul Signet cannot pay its own activation cost with the mana it produces', () => {
    const initialState = state();
    const result = activateFilteredMana(gruulSignet(), 'add-rg', initialState);

    assert.equal(expectActivationDenial(result), 'insufficient_mana');
    assert.equal(
        expectLegalityDenial(getFilteredManaLegality(gruulSignet(), 'add-rg', initialState)),
        'insufficient_mana'
    );
    assert.deepEqual(initialState, state(), 'a denied activation pays nothing and does not tap');
});

void test('any pool color can pay the generic {1}, in the documented order', () => {
    for (const color of ['W', 'U', 'B', 'R', 'G', 'C'] as const) {
        const result = expectSuccess(
            activateFilteredMana(gruulSignet(), 'add-rg', state(pool({ [color]: 1 })))
        );

        assert.deepEqual(result.paid, { [color]: 1 }, `${color} must be able to pay generic mana`);
        assert.deepEqual(result.mana, { R: 1, G: 1 });
        assert.deepEqual(result.nextState.manaPool, pool({ [color]: 0, R: 1, G: 1 }));
        assert.equal(result.nextState.tapped, true);
    }

    const defaultPayment = expectSuccess(
        activateFilteredMana(gruulSignet(), 'add-rg', state(pool({ R: 1, G: 1 })))
    );
    assert.deepEqual(defaultPayment.paid, { R: 1 }, 'colorless first, then W, U, B, R, G');
    assert.deepEqual(
        defaultPayment.nextState.manaPool,
        pool({ R: 1, G: 2 }),
        'the spent red is replaced by the produced red, and the pre-existing green remains'
    );
});

void test('genericPayment honors the caller preference without changing legality', () => {
    const preferred = expectSuccess(
        activateFilteredMana(gruulSignet(), 'add-rg', state(pool({ R: 1, G: 1 })), {
            genericPayment: 'G',
        })
    );
    assert.deepEqual(preferred.paid, { G: 1 });
    assert.deepEqual(
        preferred.nextState.manaPool,
        pool({ R: 2, G: 1 }),
        'the spent green is replaced by the produced green, and the pre-existing red remains'
    );

    // The preferred color is only a preference: another color may cover the cost.
    const fallback = expectSuccess(
        activateFilteredMana(gruulSignet(), 'add-rg', state(pool({ C: 1 })), {
            genericPayment: 'R',
        })
    );
    assert.deepEqual(fallback.paid, { C: 1 });
});

void test('illegal Gruul Signet activations produce nothing, tap nothing, and cost nothing', () => {
    const withMana = state(pool({ C: 1 }));

    assert.equal(
        expectActivationDenial(activateFilteredMana(gruulSignet(), 'add-rg', state(pool({ C: 1 }), { tapped: true }))),
        'already_tapped'
    );
    assert.deepEqual(withMana, state(pool({ C: 1 })));

    assert.equal(
        expectActivationDenial(activateFilteredMana(gruulSignet(), 'add-c', withMana)),
        'unknown_ability'
    );
    assert.equal(
        expectActivationDenial(
            activateFilteredMana(gruulSignet(), 'add-rg', withMana, { choice: 'R' })
        ),
        'invalid_choice',
        'Gruul Signet has no color choice'
    );
    assert.equal(
        expectActivationDenial(
            activateFilteredMana(gruulSignet(), 'add-rg', withMana, {
                genericPayment: 'X' as unknown as ManaColor,
            })
        ),
        'invalid_generic_payment'
    );
    assert.equal(
        expectActivationDenial(
            activateFilteredMana(gruulSignet(), 'add-rg', state(pool({ C: 1 }), { tapped: true }), {
                choice: 'R',
            })
        ),
        'already_tapped',
        'tap status is checked before the caller-error choice'
    );
});

void test('rejects malformed mana pools rather than spending negative or fractional mana', () => {
    const invalidPools: ManaPool[] = [
        pool({ C: -1 }),
        { ...pool(), R: 0.5 },
        { ...pool(), W: Number.NaN },
        { ...pool(), U: Number.POSITIVE_INFINITY },
        { ...pool(), B: '1' } as unknown as ManaPool,
    ];

    for (const manaPool of invalidPools) {
        const initialState = state(manaPool);
        assert.equal(
            expectActivationDenial(activateFilteredMana(gruulSignet(), 'add-rg', initialState)),
            'invalid_mana_pool'
        );
        assert.equal(
            expectLegalityDenial(getFilteredManaLegality(gruulSignet(), 'add-rg', initialState)),
            'invalid_mana_pool'
        );
        assert.deepEqual(getLegalFilteredManaAbilities(gruulSignet(), initialState), []);
        assert.deepEqual(initialState.manaPool, manaPool);
    }
});

void test('Talisman of Impulse taps for a free colorless mana without losing life', () => {
    const initialState = state();
    const result = expectSuccess(activateFilteredMana(talismanOfImpulse(), 'add-c', initialState));

    assert.deepEqual(result.mana, { C: 1 });
    assert.deepEqual(result.paid, {});
    assert.deepEqual(result.nextState, { tapped: true, manaPool: pool({ C: 1 }) });
    assert.equal(result.lifeLost, 0);
    assert.deepEqual(initialState, state());
});

void test('Talisman of Impulse colored mana requires exactly red or green and deals 1 damage', () => {
    for (const choice of ['R', 'G'] as const) {
        const result = expectSuccess(
            activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', state(), { choice })
        );

        assert.deepEqual(result.mana, { [choice]: 1 });
        assert.deepEqual(result.paid, {});
        assert.deepEqual(result.nextState, {
            tapped: true,
            manaPool: pool({ [choice]: 1 }),
        });
        assert.equal(result.lifeLost, 1);
    }

    assert.equal(
        expectActivationDenial(
            activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', state(pool({ C: 1 })))
        ),
        'missing_choice'
    );

    // The colored ability has no mana cost; pre-existing mana stays in the pool.
    const withExistingMana = expectSuccess(
        activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', state(pool({ C: 1 })), {
            choice: 'R',
        })
    );
    assert.deepEqual(withExistingMana.paid, {});
    assert.deepEqual(withExistingMana.nextState.manaPool, pool({ C: 1, R: 1 }));
    assert.equal(withExistingMana.lifeLost, 1);
});

void test('Talisman of Impulse rejects colors it does not produce without charging life', () => {
    for (const choice of ['W', 'U', 'B', 'C', 'r'] as unknown as ManaColor[]) {
        const initialState = state();
        const result = activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', initialState, { choice });

        assert.equal(expectActivationDenial(result), 'invalid_choice');
        assert.deepEqual(initialState, state(), 'a denied choice must not tap or lose life');
    }

    // Colorless is available as a separate ability, not as this ability's choice.
    assert.equal(
        expectLegalityDenial(
            getFilteredManaLegality(talismanOfImpulse(), 'add-r-or-g', state(), { choice: 'C' })
        ),
        'invalid_choice'
    );

    assert.equal(
        expectActivationDenial(
            activateFilteredMana(talismanOfImpulse(), 'add-c', state(), { choice: 'C' })
        ),
        'invalid_choice',
        'the colorless ability accepts no choice at all'
    );
});

void test('illegal Talisman activations never deal damage or produce mana', () => {
    const tapped = state(pool(), { tapped: true });
    assert.equal(
        expectActivationDenial(activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', tapped, { choice: 'R' })),
        'already_tapped'
    );
    assert.deepEqual(tapped, state(pool(), { tapped: true }));
    assert.equal(
        expectActivationDenial(activateFilteredMana(talismanOfImpulse(), 'add-c', tapped)),
        'already_tapped'
    );
    assert.equal(
        expectActivationDenial(activateFilteredMana(talismanOfImpulse(), 'add-rg', state())),
        'unknown_ability'
    );
});

void test('Talisman abilities are mutually exclusive until the source untaps', () => {
    const afterColorless = expectSuccess(activateFilteredMana(talismanOfImpulse(), 'add-c', state()));
    assert.equal(
        expectActivationDenial(
            activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', afterColorless.nextState, { choice: 'G' })
        ),
        'already_tapped'
    );

    const afterColored = expectSuccess(
        activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', state(), { choice: 'G' })
    );
    assert.equal(afterColored.lifeLost, 1);
    const retry = activateFilteredMana(talismanOfImpulse(), 'add-r-or-g', afterColored.nextState, { choice: 'G' });
    assert.equal(expectActivationDenial(retry), 'already_tapped');
    assert.equal(retry.ok, false, 'a failed retry cannot report a second life loss');
});

void test('listing legal abilities reflects tap status, affordability, and available choices', () => {
    assert.deepEqual(
        getLegalFilteredManaAbilities(talismanOfImpulse(), state()).map((ability) => ability.id),
        ['add-c', 'add-r-or-g'],
        'choice abilities are listed before a color is chosen'
    );
    assert.deepEqual(
        getLegalFilteredManaAbilities(talismanOfImpulse(), state()).map((ability) => ability.choiceMana),
        [[], ['R', 'G']]
    );
    assert.deepEqual(getLegalFilteredManaAbilities(talismanOfImpulse(), state(pool(), { tapped: true })), []);
    assert.deepEqual(getLegalFilteredManaAbilities(gruulSignet(), state()), []);
    assert.deepEqual(
        getLegalFilteredManaAbilities(gruulSignet(), state(pool({ C: 1 }))).map((ability) => ability.id),
        ['add-rg']
    );
    assert.deepEqual(getLegalFilteredManaAbilities(gruulSignet(), state(pool({ C: 1 }), { tapped: true })), []);
    assert.deepEqual(getLegalFilteredManaAbilities({ ...gruulSignet(), name: 'Sol Ring' }, state(pool({ C: 1 }))), []);
});

void test('legality mirrors activation and denial text covers every reason', () => {
    assert.deepEqual(getFilteredManaLegality(gruulSignet(), 'add-rg', state(pool({ C: 1 }))), {
        legal: true,
    });
    assert.deepEqual(
        getFilteredManaLegality(talismanOfImpulse(), 'add-r-or-g', state(), { choice: 'R' }),
        { legal: true }
    );
    assert.equal(
        expectLegalityDenial(getFilteredManaLegality(gruulSignet(), 'add-rg', state(pool(), { tapped: true }))),
        'already_tapped'
    );
    assert.equal(
        expectLegalityDenial(getFilteredManaLegality(talismanOfImpulse(), 'add-r-or-g', state())),
        'missing_choice'
    );
    assert.equal(
        expectLegalityDenial(
            getFilteredManaLegality({ ...gruulSignet(), name: 'Fellwar Stone' }, 'add-rg', state(pool({ C: 1 })))
        ),
        'unsupported_card'
    );

    for (const reason of [
        'unsupported_card',
        'unknown_ability',
        'already_tapped',
        'insufficient_mana',
        'missing_choice',
        'invalid_choice',
        'invalid_generic_payment',
        'invalid_mana_pool',
    ] as const) {
        assert.equal(typeof FILTERED_MANA_DENIAL_TEXT[reason], 'string');
        assert.ok(FILTERED_MANA_DENIAL_TEXT[reason].length > 0);
    }
});

void test('is deterministic and returns fresh output objects', () => {
    const frozenCard = Object.freeze(gruulSignet());
    const frozenPool = Object.freeze(pool({ C: 1 }));
    const frozenState = Object.freeze({ tapped: false, manaPool: frozenPool });

    const first = expectSuccess(activateFilteredMana(frozenCard, 'add-rg', frozenState));
    const second = expectSuccess(activateFilteredMana(frozenCard, 'add-rg', frozenState));

    assert.deepEqual(first, second);
    assert.notStrictEqual(first.mana, second.mana);
    assert.notStrictEqual(first.paid, second.paid);
    assert.notStrictEqual(first.nextState, second.nextState);
    assert.deepEqual(frozenState, { tapped: false, manaPool: pool({ C: 1 }) });

    // Registry reads are copies too: mutating one caller's view must not corrupt later reads.
    const abilities = getFilteredManaAbilities(gruulSignet());
    const mutableFixedMana = abilities[0].fixedMana as ManaColor[];
    mutableFixedMana.push('W');
    assert.deepEqual(getFilteredManaAbilities(gruulSignet())[0].fixedMana, ['R', 'G']);
});
