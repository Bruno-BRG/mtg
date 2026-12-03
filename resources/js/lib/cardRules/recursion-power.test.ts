import test from 'node:test';
import assert from 'node:assert/strict';

import type { Card } from '../../types/mtg';
import type {
    EternalWitnessEnterState,
    GoreclawAttackState,
    GoreclawBattlefieldPermanent,
    GoreclawCostFailureReason,
    GoreclawCostState,
    GraveyardCard,
} from './recursion-power';

/*
 * Node's native TypeScript stripping requires the explicit `.ts` extension on
 * a relative runtime import. A non-literal specifier keeps `tsc --noEmit`
 * happy (the project does not enable `allowImportingTsExtensions`), while the
 * type-only imports above and the cast below keep this module typed.
 */
const runtimeSpecifier: string = './recursion-power.ts';
const {
    ETERNAL_WITNESS_NAME,
    GORECLAW_COST_REDUCTION,
    GORECLAW_NAME,
    GORECLAW_POWER_THRESHOLD,
    applyGoreclawCostReduction,
    checkEternalWitnessEnterTrigger,
    checkGoreclawCostReduction,
    getGoreclawCostReduction,
    hasEternalWitnessReturn,
    hasGoreclawAttackTrigger,
    hasGoreclawCostReduction,
    isEternalWitness,
    isGoreclaw,
    isSupportedEternalWitness,
    isSupportedGoreclaw,
    parsePowerValue,
    resolveEternalWitnessReturn,
    resolveGoreclawAttackTrigger,
} = (await import(runtimeSpecifier)) as typeof import('./recursion-power');

function card(overrides: Partial<Card> = {}): Card {
    return {
        id: 19,
        scryfall_id: '39704000-65d3-4d39-849e-a3b617376bbc',
        name: 'Eternal Witness',
        mana_cost: '{1}{G}{G}',
        cmc: 3,
        type_line: 'Creature — Human Shaman',
        oracle_text:
            'When this creature enters, you may return target card from your graveyard to your hand.',
        flavor_text: null,
        colors: 'G',
        color_identity: 'G',
        power: '2',
        toughness: '1',
        loyalty: null,
        rarity: 'uncommon',
        set_code: 'CMM',
        set_name: 'Commander Masters',
        collector_number: '286',
        artist: 'Chris Rahn',
        keywords: '',
        ...overrides,
    };
}

const eternalWitness = card();

const goreclaw = card({
    id: 20,
    scryfall_id: 'ee47f23a-3ba9-4615-b170-c89d8ab99d78',
    name: 'Goreclaw, Terror of Qal Sisma',
    mana_cost: '{3}{G}',
    cmc: 4,
    type_line: 'Legendary Creature — Bear',
    oracle_text:
        'Creature spells you cast with power 4 or greater cost {2} less to cast.\n' +
        'Whenever Goreclaw attacks, each creature you control with power 4 or greater gets +1/+1 and gains trample until end of turn.',
    power: '4',
    toughness: '3',
    collector_number: '293',
});

interface Payload {
    name: string;
}

function graveyardCard(
    id: string,
    ownerId = 'p1',
    name = id,
): GraveyardCard<string, Payload> {
    return { id, ownerId, card: { name } };
}

function witnessEnter(
    graveyard: GraveyardCard<string, Payload>[],
    overrides: Partial<EternalWitnessEnterState<string, Payload>> = {},
): EternalWitnessEnterState<string, Payload> {
    return {
        sourceUid: 'witness-1',
        source: eternalWitness,
        controllerId: 'p1',
        graveyard,
        ...overrides,
    };
}

test('identifies both cards by exact name and their printed Oracle clauses', () => {
    assert.equal(ETERNAL_WITNESS_NAME, 'Eternal Witness');
    assert.equal(GORECLAW_NAME, 'Goreclaw, Terror of Qal Sisma');
    assert.equal(GORECLAW_COST_REDUCTION, 2);
    assert.equal(GORECLAW_POWER_THRESHOLD, 4);

    assert.equal(isEternalWitness({ name: '  eternal witness  ' }), true);
    assert.equal(isEternalWitness({ name: 'Eternal Witness Clone' }), false);
    assert.equal(isEternalWitness({ name: null }), false);
    assert.equal(hasEternalWitnessReturn(eternalWitness), true);
    assert.equal(hasEternalWitnessReturn({ oracle_text: 'Flying' }), false);

    assert.equal(isGoreclaw({ name: GORECLAW_NAME.toUpperCase() }), true);
    assert.equal(isGoreclaw({ name: 'Surrak and Goreclaw' }), false);
    assert.equal(hasGoreclawCostReduction(goreclaw), true);
    assert.equal(hasGoreclawAttackTrigger(goreclaw), true);
    assert.equal(hasGoreclawCostReduction({ oracle_text: 'Trample' }), false);

    assert.equal(isSupportedEternalWitness(eternalWitness), true);
    assert.equal(isSupportedEternalWitness(card({ type_line: 'Instant' })), false);
    assert.equal(isSupportedGoreclaw(goreclaw), true);
    assert.equal(
        isSupportedGoreclaw(card({ name: GORECLAW_NAME, oracle_text: 'Flying' })),
        false,
    );
});

test('Eternal Witness offers every card its controller owns, including lands', () => {
    const graveyard = [
        graveyardCard('forest'),
        graveyardCard('bear'),
        graveyardCard('their-spell', 'p2'),
    ];

    const check = checkEternalWitnessEnterTrigger(witnessEnter(graveyard));
    if (!check.triggers) assert.fail(`expected trigger, got ${check.reason}`);

    assert.deepEqual(check.legalTargetIds, ['forest', 'bear']);
    assert.equal(check.sourceUid, 'witness-1');
    assert.equal(check.controllerId, 'p1');
});

test('Eternal Witness never triggers with no card its controller owns in the graveyard', () => {
    const empty = checkEternalWitnessEnterTrigger(witnessEnter([]));
    if (empty.triggers) assert.fail('empty graveyard must not trigger');
    assert.equal(empty.reason, 'no_legal_target');
    assert.deepEqual(empty.legalTargetIds, []);

    const opponentOnly = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('their-card', 'p2')]),
    );
    if (opponentOnly.triggers) assert.fail('opponent-owned cards are not legal targets');
    assert.equal(opponentOnly.reason, 'no_legal_target');

    const selfEntry = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('witness-1')]),
    );
    if (selfEntry.triggers) assert.fail('the entering source is not in the graveyard');
    assert.equal(selfEntry.reason, 'no_legal_target');
});

test('Eternal Witness rejects the wrong card and a missing return clause', () => {
    const wrongName = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('forest')], {
            source: card({ name: 'Eternal Witnesses' }),
        }),
    );
    if (wrongName.triggers) assert.fail('wrong card must not trigger');
    assert.equal(wrongName.reason, 'unsupported_card');

    const nonCreature = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('forest')], {
            source: card({ type_line: 'Instant' }),
        }),
    );
    if (nonCreature.triggers) assert.fail('noncreature must not trigger');
    assert.equal(nonCreature.reason, 'unsupported_card');

    const wrongText = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('forest')], {
            source: card({ oracle_text: 'Flying' }),
        }),
    );
    if (wrongText.triggers) assert.fail('missing return clause must not trigger');
    assert.equal(wrongText.reason, 'missing_return_ability');
});

test('Eternal Witness may decline and then leaves both zones untouched', () => {
    const graveyard = [graveyardCard('forest'), graveyardCard('bear')];
    const hand = [graveyardCard('hand-card')];
    const trigger = checkEternalWitnessEnterTrigger(witnessEnter(graveyard));
    if (!trigger.triggers) assert.fail('expected trigger');

    const result = resolveEternalWitnessReturn({
        trigger,
        graveyard,
        hand,
        targetId: null,
    });
    if (!result.ok) assert.fail(`decline must be legal, got ${result.reason}`);

    assert.equal(result.returned, null);
    assert.equal(result.graveyard, graveyard);
    assert.equal(result.hand, hand);
    assert.equal(graveyard.length, 2);
});

test('Eternal Witness returns the chosen card, including a land, without mutating input', () => {
    const graveyard = [graveyardCard('forest'), graveyardCard('bear')];
    const hand = [graveyardCard('hand-card')];
    const trigger = checkEternalWitnessEnterTrigger(witnessEnter(graveyard));
    if (!trigger.triggers) assert.fail('expected trigger');

    const result = resolveEternalWitnessReturn({
        trigger,
        graveyard,
        hand,
        targetId: 'forest',
    });
    if (!result.ok) assert.fail(`expected return, got ${result.reason}`);

    assert.equal(result.returned?.id, 'forest');
    assert.equal(result.returned?.card.name, 'forest');
    assert.deepEqual(
        result.graveyard.map((entry) => entry.id),
        ['bear'],
    );
    assert.deepEqual(
        result.hand.map((entry) => entry.id),
        ['hand-card', 'forest'],
    );

    assert.equal(graveyard.length, 2);
    assert.equal(hand.length, 1);
});

test('Eternal Witness refuses an untriggered ability and an illegal target', () => {
    const noTrigger = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('forest')], {
            source: card({ oracle_text: 'Flying' }),
        }),
    );
    const untriggered = resolveEternalWitnessReturn({
        trigger: noTrigger,
        graveyard: [graveyardCard('forest')],
        hand: [],
        targetId: 'forest',
    });
    if (untriggered.ok) assert.fail('untriggered ability must not resolve');
    assert.equal(untriggered.reason, 'missing_return_ability');

    const graveyard = [graveyardCard('mine'), graveyardCard('theirs', 'p2')];
    const trigger = checkEternalWitnessEnterTrigger(witnessEnter(graveyard));
    if (!trigger.triggers) assert.fail('expected trigger');

    const opponentTarget = resolveEternalWitnessReturn({
        trigger,
        graveyard,
        hand: [],
        targetId: 'theirs',
    });
    if (opponentTarget.ok) assert.fail('opponent-owned card must be illegal');
    assert.equal(opponentTarget.reason, 'target_not_legal');
});

test('Eternal Witness fizzles when the chosen target leaves the graveyard', () => {
    const trigger = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('forest')]),
    );
    if (!trigger.triggers) assert.fail('expected trigger');

    const result = resolveEternalWitnessReturn({
        trigger,
        graveyard: [graveyardCard('bear')],
        hand: [],
        targetId: 'forest',
    });
    if (result.ok) assert.fail('a target that left must not be returned');
    assert.equal(result.reason, 'target_left_graveyard');
});

test('Eternal Witness refuses an owner mismatch at resolution', () => {
    const trigger = checkEternalWitnessEnterTrigger(
        witnessEnter([graveyardCard('contested', 'p1')]),
    );
    if (!trigger.triggers) assert.fail('expected trigger');

    const result = resolveEternalWitnessReturn({
        trigger,
        graveyard: [graveyardCard('contested', 'p2')],
        hand: [],
        targetId: 'contested',
    });
    if (result.ok) assert.fail('owner mismatch must be illegal');
    assert.equal(result.reason, 'target_not_legal');
});

function costState(overrides: Partial<GoreclawCostState> = {}): GoreclawCostState {
    return {
        source: { card: goreclaw, controllerId: 'p1', onBattlefield: true },
        spell: { type_line: 'Creature — Beast', power: 4 },
        spellControllerId: 'p1',
        ...overrides,
    };
}

test('Goreclaw reduces its controller creature spells with power 4 or greater', () => {
    for (const power of [4, '4', 10, '10', '+4']) {
        assert.equal(
            getGoreclawCostReduction(
                costState({ spell: { type_line: 'Creature — Beast', power } }),
            ),
            GORECLAW_COST_REDUCTION,
            `power ${String(power)}`,
        );
    }

    assert.deepEqual(checkGoreclawCostReduction(costState()), {
        applies: true,
        reduction: 2,
    });
});

test('Goreclaw cost reduction rejects every inapplicable state', () => {
    const failures: ReadonlyArray<
        readonly [string, GoreclawCostState, GoreclawCostFailureReason]
    > = [
        ['no source', costState({ source: null }), 'source_missing'],
        [
            'not on battlefield',
            costState({
                source: { card: goreclaw, controllerId: 'p1', onBattlefield: false },
            }),
            'source_not_on_battlefield',
        ],
        [
            'not Goreclaw',
            costState({
                source: {
                    card: card({ name: 'Grizzly Bears' }),
                    controllerId: 'p1',
                    onBattlefield: true,
                },
            }),
            'not_goreclaw',
        ],
        [
            'missing cost text',
            costState({
                source: {
                    card: card({ name: GORECLAW_NAME, oracle_text: 'Trample' }),
                    controllerId: 'p1',
                    onBattlefield: true,
                },
            }),
            'missing_cost_ability',
        ],
        ['different caster', costState({ spellControllerId: 'p2' }), 'different_controller'],
        [
            'noncreature spell',
            costState({ spell: { type_line: 'Artifact', power: 9 } }),
            'not_a_creature_spell',
        ],
        [
            'power 3',
            costState({ spell: { type_line: 'Creature — Beast', power: 3 } }),
            'power_below_threshold',
        ],
        [
            'characteristic-defining star',
            costState({ spell: { type_line: 'Creature — Beast', power: '*' } }),
            'power_unavailable',
        ],
        [
            'missing power',
            costState({ spell: { type_line: 'Creature — Beast', power: null } }),
            'power_unavailable',
        ],
        [
            'NaN power',
            costState({ spell: { type_line: 'Creature — Beast', power: Number.NaN } }),
            'power_unavailable',
        ],
    ];

    for (const [label, state, reason] of failures) {
        const check = checkGoreclawCostReduction(state);
        assert.equal(check.applies, false, label);
        if (check.applies) assert.fail(`${label} must not apply`);
        assert.equal(check.reason, reason, label);
        assert.equal(getGoreclawCostReduction(state), 0, label);
    }
});

test('cost reduction touches generic mana only and never mutates the input', () => {
    const cost = {
        generic: 3,
        colored: { W: 0, U: 0, B: 0, R: 0, G: 1, C: 0 },
        hybrid: [] as Array<['G', 'G']>,
        hasX: false,
    };

    const reduced = applyGoreclawCostReduction(cost, 2);
    assert.equal(reduced.generic, 1);
    assert.deepEqual(reduced.colored, cost.colored);
    assert.deepEqual(reduced.hybrid, []);
    assert.equal(reduced.hasX, false);
    assert.equal(cost.generic, 3);
    assert.notEqual(reduced, cost);

    const floored = applyGoreclawCostReduction({ ...cost, generic: 1 }, 2);
    assert.equal(floored.generic, 0);
    assert.equal(floored.colored.G, 1);

    const coloredOnly = applyGoreclawCostReduction(
        { generic: 0, colored: { G: 2 } },
        2,
    );
    assert.equal(coloredOnly.generic, 0);
    assert.deepEqual(coloredOnly.colored, { G: 2 });

    assert.equal(applyGoreclawCostReduction(cost, -3).generic, 3);
    assert.equal(applyGoreclawCostReduction(cost, Number.NaN).generic, 3);
    assert.equal(
        applyGoreclawCostReduction({ ...cost, generic: Number.NaN }, 2).generic,
        0,
    );
});

test('the Goreclaw reduction maps its printed {3}{G} cost to {1}{G}', () => {
    const reduction = getGoreclawCostReduction(
        costState({
            spell: { type_line: 'Legendary Creature — Bear', power: 4 },
        }),
    );
    const goreclawCost = {
        generic: 3,
        colored: { W: 0, U: 0, B: 0, R: 0, G: 1, C: 0 },
        hybrid: [] as Array<['G', 'G']>,
        hasX: false,
    };
    const reduced = applyGoreclawCostReduction(goreclawCost, reduction);

    assert.equal(reduced.generic, 1);
    assert.equal(reduced.colored.G, 1);
    assert.equal(reduced.colored.W, 0);
    assert.equal(goreclawCost.generic, 3);
});

test('power parsing accepts plain integers and rejects defining values', () => {
    assert.equal(parsePowerValue('4'), 4);
    assert.equal(parsePowerValue(' 10 '), 10);
    assert.equal(parsePowerValue('+2'), 2);
    assert.equal(parsePowerValue(5), 5);
    assert.equal(parsePowerValue(-2), -2);

    assert.equal(parsePowerValue('*'), null);
    assert.equal(parsePowerValue('1+*'), null);
    assert.equal(parsePowerValue('2/*'), null);
    assert.equal(parsePowerValue('4.5'), null);
    assert.equal(parsePowerValue(''), null);
    assert.equal(parsePowerValue(null), null);
    assert.equal(parsePowerValue(undefined), null);
    assert.equal(parsePowerValue(Number.NaN), null);
    assert.equal(parsePowerValue(Number.POSITIVE_INFINITY), null);
});

function permanent(
    uid: string,
    power: number | null,
    overrides: Partial<GoreclawBattlefieldPermanent> = {},
): GoreclawBattlefieldPermanent {
    return { uid, controllerId: 'p1', isCreature: true, power, ...overrides };
}

function attackState(
    battlefield: GoreclawBattlefieldPermanent[],
    overrides: Partial<GoreclawAttackState> = {},
): GoreclawAttackState {
    return {
        source: {
            uid: 'goreclaw',
            card: goreclaw,
            controllerId: 'p1',
            attacking: true,
        },
        battlefield,
        ...overrides,
    };
}

test('Goreclaw attack buffs its controller creatures with power 4 or greater', () => {
    const battlefield = [
        permanent('goreclaw', 4),
        permanent('small', 3),
        permanent('big', 5),
        permanent('token', 4),
        permanent('their-big', 7, { controllerId: 'p2' }),
        permanent('vehicle', 6, { isCreature: false }),
        permanent('unknown', null),
        permanent('not-a-number', Number.NaN),
    ];

    const result = resolveGoreclawAttackTrigger(attackState(battlefield));
    if (!result.triggers) assert.fail(`expected trigger, got ${result.reason}`);

    assert.equal(result.duration, 'end_of_turn');
    assert.deepEqual(result.bonuses, [
        { uid: 'goreclaw', powerBonus: 1, toughnessBonus: 1, keyword: 'trample' },
        { uid: 'big', powerBonus: 1, toughnessBonus: 1, keyword: 'trample' },
        { uid: 'token', powerBonus: 1, toughnessBonus: 1, keyword: 'trample' },
    ]);

    assert.equal(battlefield.length, 8);
    assert.equal(battlefield[0].power, 4);
});

test('the attack trigger still resolves after Goreclaw has left the battlefield', () => {
    const result = resolveGoreclawAttackTrigger(
        attackState([permanent('big', 4)]),
    );
    if (!result.triggers) assert.fail(`expected trigger, got ${result.reason}`);

    assert.deepEqual(result.bonuses, [
        { uid: 'big', powerBonus: 1, toughnessBonus: 1, keyword: 'trample' },
    ]);
});

test('Goreclaw rejects attack triggers it did not have', () => {
    const notAttacking = resolveGoreclawAttackTrigger(
        attackState([permanent('goreclaw', 4)], {
            source: {
                uid: 'goreclaw',
                card: goreclaw,
                controllerId: 'p1',
                attacking: false,
            },
        }),
    );
    if (notAttacking.triggers) assert.fail('not attacking must not trigger');
    assert.equal(notAttacking.reason, 'not_attacking');
    assert.deepEqual(notAttacking.bonuses, []);

    const wrongCard = resolveGoreclawAttackTrigger(
        attackState([permanent('goreclaw', 4)], {
            source: {
                uid: 'goreclaw',
                card: card({ name: 'Grizzly Bears' }),
                controllerId: 'p1',
                attacking: true,
            },
        }),
    );
    if (wrongCard.triggers) assert.fail('wrong card must not trigger');
    assert.equal(wrongCard.reason, 'not_goreclaw');

    const wrongText = resolveGoreclawAttackTrigger(
        attackState([permanent('goreclaw', 4)], {
            source: {
                uid: 'goreclaw',
                card: card({ name: GORECLAW_NAME, oracle_text: 'Trample' }),
                controllerId: 'p1',
                attacking: true,
            },
        }),
    );
    if (wrongText.triggers) assert.fail('missing attack clause must not trigger');
    assert.equal(wrongText.reason, 'missing_attack_ability');
});

test('a Goreclaw attack with no qualifying creature resolves with no bonuses', () => {
    const result = resolveGoreclawAttackTrigger(
        attackState([
            permanent('small', 3),
            permanent('vehicle', 8, { isCreature: false }),
            permanent('unknown', null),
        ]),
    );
    if (!result.triggers) assert.fail(`expected trigger, got ${result.reason}`);

    assert.deepEqual(result.bonuses, []);
    assert.equal(result.duration, 'end_of_turn');
});
