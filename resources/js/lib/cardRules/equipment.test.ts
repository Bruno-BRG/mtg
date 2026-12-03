import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import type {
    EquipCheckInput,
    EquipCost,
    EquipDecision,
    EquipDenial,
    EquipTiming,
    EquipmentCard,
    EquipmentPermanent,
    PermanentState,
    TargetDenial,
    TargetLegality,
} from './equipment';

/*
 * Node strips TypeScript natively, so runtime imports need the explicit `.ts`
 * extension. `tsc --noEmit` rejects that extension while
 * `allowImportingTsExtensions` is off, so the value import stays dynamic while
 * the type is taken from the extensionless specifier above.
 */
const equipmentModulePath = './equipment.ts';
const rules = (await import(equipmentModulePath)) as typeof import('./equipment');

const YOU = 'you';
const OPPONENT = 'opponent';

const CATALOG_PATH = fileURLToPath(new URL('../../../../storage/app/database.sqlite', import.meta.url));

function card(overrides: Partial<EquipmentCard> = {}): EquipmentCard {
    return {
        name: '',
        type_line: '',
        oracle_text: '',
        keywords: '',
        ...overrides,
    };
}

let permanentCounter = 0;

function permanent(source: EquipmentCard, overrides: Partial<Omit<PermanentState, 'card'>> = {}): PermanentState {
    return {
        uid: overrides.uid ?? `p-${++permanentCounter}`,
        card: source,
        ownerId: overrides.ownerId ?? YOU,
        controllerId: overrides.controllerId ?? YOU,
    };
}

function equipment(
    source: EquipmentCard,
    overrides: Partial<Omit<EquipmentPermanent, 'card'>> = {},
): EquipmentPermanent {
    return {
        uid: overrides.uid ?? `p-${++permanentCounter}`,
        card: source,
        ownerId: overrides.ownerId ?? YOU,
        controllerId: overrides.controllerId ?? YOU,
        attachedTo: overrides.attachedTo ?? null,
    };
}

function mana(overrides: Partial<Record<'W' | 'U' | 'B' | 'R' | 'G' | 'C', number>> = {}) {
    return { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...overrides };
}

function timing(overrides: Partial<EquipTiming> = {}): EquipTiming {
    return { activePlayerId: YOU, phase: 'main1', stackEmpty: true, ...overrides };
}

function equipInput(overrides: Partial<EquipCheckInput> = {}): EquipCheckInput {
    return {
        playerId: YOU,
        equipment: equipment(GREAVES, { uid: 'greaves' }),
        target: permanent(BEAR, { uid: 'wearer' }),
        equipmentOnBattlefield: [],
        timing: timing(),
        mana: mana(),
        ...overrides,
    };
}

function expectLegal(result: EquipDecision): asserts result is Extract<EquipDecision, { legal: true }> {
    if (!result.legal) {
        assert.fail(`expected a legal equip, got ${result.reason}`);
    }
}

function expectDenied(result: EquipDecision, reason: EquipDenial): void {
    if (result.legal) {
        assert.fail(`expected ${reason}, but the equip was legal`);
    }
    assert.equal(result.reason, reason);
}

function expectTargetLegal(result: TargetLegality): void {
    assert.equal(result.legal, true, result.reason);
}

function expectTargetDenied(result: TargetLegality, reason: TargetDenial): void {
    if (result.legal) {
        assert.fail(`expected ${reason}, but the target was legal`);
    }
    assert.equal(result.reason, reason);
}

const BEAR = card({ name: 'Grizzly Bears', type_line: 'Creature — Bear' });

const GREAVES = card({
    name: 'Lightning Greaves',
    type_line: 'Artifact — Equipment',
    oracle_text: "Equipped creature has haste and shroud. (It can't be the target of spells or abilities.)\nEquip {0}",
    keywords: 'Equip',
});

const BOOTS = card({
    name: 'Swiftfoot Boots',
    type_line: 'Artifact — Equipment',
    oracle_text:
        "Equipped creature has hexproof and haste. (It can't be the target of spells or abilities your " +
        'opponents control. It can attack and {T} no matter when it came under your control.)\n' +
        'Equip {1} ({1}: Attach to target creature you control. Equip only as a sorcery.)',
    keywords: 'Equip',
});

const ZERO_COLORED = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

test(
    'the local catalog Oracle matches the embedded equipment rules',
    { skip: existsSync(CATALOG_PATH) ? false : 'local catalog database not found' },
    () => {
        const expected: Record<
            string,
            { generic: number; raw: string; grants: { haste: boolean; shroud: boolean; hexproof: boolean } }
        > = {
            'Lightning Greaves': {
                generic: 0,
                raw: '{0}',
                grants: { haste: true, shroud: true, hexproof: false },
            },
            'Swiftfoot Boots': {
                generic: 1,
                raw: '{1}',
                grants: { haste: true, shroud: false, hexproof: true },
            },
        };

        const db = new DatabaseSync(CATALOG_PATH, { readOnly: true });
        try {
            for (const name of Object.keys(expected)) {
                const row = db
                    .prepare(
                        'SELECT name, type_line, oracle_text, keywords FROM cards WHERE name = ? ORDER BY id LIMIT 1',
                    )
                    .get(name) as unknown as EquipmentCard | undefined;

                assert.ok(row, `catalog should contain ${name}`);
                assert.match(row.type_line, /Equipment/i);
                assert.equal(rules.isEquipmentCard(row), true);
                assert.equal(rules.isCreatureCard(row), false);

                const profile = rules.getEquipmentProfile(row);
                assert.equal(profile.isEquipment, true);
                assert.deepEqual(profile.grants, expected[name].grants);
                assert.ok(profile.cost, `${name} catalog Oracle should expose an Equip cost`);
                assert.equal(profile.cost.generic, expected[name].generic);
                assert.equal(profile.cost.raw, expected[name].raw);
                assert.deepEqual(profile.cost.colored, ZERO_COLORED);
                assert.deepEqual(rules.parseEquipCost(row.oracle_text), profile.cost);
            }
        } finally {
            db.close();
        }
    },
);

test('equipment profiles expose equip costs and only the granted keywords', () => {
    assert.deepEqual(rules.getEquipmentProfile(GREAVES), {
        isEquipment: true,
        grants: { haste: true, shroud: true, hexproof: false },
        cost: { generic: 0, colored: ZERO_COLORED, raw: '{0}' },
    });

    assert.deepEqual(rules.getEquipmentProfile(BOOTS), {
        isEquipment: true,
        grants: { haste: true, shroud: false, hexproof: true },
        cost: { generic: 1, colored: ZERO_COLORED, raw: '{1}' },
    });

    const coloredEquip = card({
        name: 'Colored Blade',
        type_line: 'Artifact — Equipment',
        oracle_text: 'Equipped creature has haste.\nEquip {1}{G}',
    });
    assert.deepEqual(rules.parseEquipCost(coloredEquip.oracle_text), {
        generic: 1,
        colored: { ...ZERO_COLORED, G: 1 },
        raw: '{1}{G}',
    });

    // The grant text on an Equipment is not the Equipment's own Haste keyword.
    assert.equal(rules.hasEffectiveHaste(permanent(GREAVES, { uid: 'greaves-itself' }), []), false);
});

test('non-equipment, missing Equip, and unsupported costs are rejected', () => {
    const bearProfile = rules.getEquipmentProfile(BEAR);
    assert.equal(bearProfile.isEquipment, false);
    assert.deepEqual(bearProfile.grants, { haste: false, shroud: false, hexproof: false });
    assert.equal(bearProfile.cost, null);

    const noEquip = card({
        name: 'Dull Blade',
        type_line: 'Artifact — Equipment',
        oracle_text: 'Equipped creature gets +2/+2.',
    });
    assert.equal(rules.getEquipmentProfile(noEquip).cost, null);
    assert.deepEqual(rules.getEquipmentProfile(noEquip).grants, {
        haste: false,
        shroud: false,
        hexproof: false,
    });

    const hybrid = card({
        name: 'Hybrid Blade',
        type_line: 'Artifact — Equipment',
        oracle_text: 'Equip {W/U}',
    });
    assert.equal(rules.parseEquipCost(hybrid.oracle_text), null);

    expectDenied(
        rules.getEquipLegality(equipInput({ equipment: equipment(noEquip, { uid: 'dull' }) })),
        'no_equip_ability',
    );
    expectDenied(
        rules.getEquipLegality(equipInput({ equipment: equipment(hybrid, { uid: 'hybrid' }) })),
        'unsupported_equip_cost',
    );
    expectDenied(
        rules.getEquipLegality(equipInput({ equipment: equipment(BEAR, { uid: 'not-equipment' }) })),
        'not_an_equipment',
    );
});

test('Lightning Greaves equips for {0}; Swiftfoot Boots needs one mana', () => {
    const greaves = rules.getEquipLegality(equipInput());
    expectLegal(greaves);
    assert.equal(greaves.cost.generic, 0);
    assert.equal(greaves.cost.raw, '{0}');

    const bootsInput = equipInput({ equipment: equipment(BOOTS, { uid: 'boots' }) });
    expectDenied(rules.getEquipLegality(bootsInput), 'insufficient_mana');
    expectLegal(rules.getEquipLegality({ ...bootsInput, mana: mana({ C: 1 }) }));
    expectLegal(rules.getEquipLegality({ ...bootsInput, mana: mana({ G: 1 }) }));
});

test('equip is legal only at sorcery timing on the activator turn', () => {
    const forbidden: EquipTiming[] = [
        timing({ phase: 'untap' }),
        timing({ phase: 'upkeep' }),
        timing({ phase: 'combat' }),
        timing({ phase: 'end' }),
        timing({ stackEmpty: false }),
        timing({ activePlayerId: OPPONENT }),
    ];

    for (const blocked of forbidden) {
        expectDenied(rules.getEquipLegality(equipInput({ timing: blocked })), 'not_sorcery_timing');
    }

    expectLegal(rules.getEquipLegality(equipInput({ timing: timing({ phase: 'main2' }) })));
});

test('equip requires the activator to control the Equipment and their own creature', () => {
    expectDenied(rules.getEquipLegality(equipInput({ playerId: OPPONENT })), 'equipment_not_controlled');
    expectDenied(
        rules.getEquipLegality(equipInput({ target: permanent(BEAR, { uid: 'their-bear', controllerId: OPPONENT }) })),
        'target_not_controlled',
    );

    const relic = permanent(card({ name: 'Relic', type_line: 'Artifact' }), { uid: 'relic' });
    expectDenied(rules.getEquipLegality(equipInput({ target: relic })), 'target_not_a_creature');
});

test('ownership does not override control for equip or hexproof', () => {
    const stolenWearer = permanent(BEAR, {
        uid: 'stolen-bear',
        ownerId: OPPONENT,
        controllerId: YOU,
    });
    const boots = equipment(BOOTS, { uid: 'boots-on-stolen', attachedTo: stolenWearer.uid });
    const onField = [boots];

    // You control a creature owned by an opponent, so you may re-equip your own Boots to it.
    expectLegal(
        rules.getEquipLegality(
            equipInput({
                equipment: boots,
                target: stolenWearer,
                equipmentOnBattlefield: onField,
                mana: mana({ C: 1 }),
            }),
        ),
    );

    // Hexproof compares the targeting player with the controller, not the owner.
    expectTargetLegal(rules.getTargetLegality({ target: stolenWearer, equipment: onField, targetingPlayerId: YOU }));
    expectTargetDenied(
        rules.getTargetLegality({ target: stolenWearer, equipment: onField, targetingPlayerId: OPPONENT }),
        'hexproof',
    );
});

test('shroud blocks its own controller, so Greaves cannot re-target its wearer', () => {
    const wearer = permanent(BEAR, { uid: 'greaves-wearer' });
    const other = permanent(BEAR, { uid: 'other-bear' });
    const greaves = equipment(GREAVES, { uid: 'greaves', attachedTo: wearer.uid });
    const onField = [greaves];

    expectDenied(
        rules.getEquipLegality(equipInput({ equipment: greaves, target: wearer, equipmentOnBattlefield: onField })),
        'target_has_shroud',
    );

    // Moving Greaves targets the new creature, which carries no shroud.
    expectLegal(
        rules.getEquipLegality(equipInput({ equipment: greaves, target: other, equipmentOnBattlefield: onField })),
    );

    for (const who of [YOU, OPPONENT]) {
        expectTargetDenied(
            rules.getTargetLegality({ target: wearer, equipment: onField, targetingPlayerId: who }),
            'shroud',
        );
    }
});

test('hexproof stops opponents but lets the controller re-equip the wearer', () => {
    const wearer = permanent(BEAR, { uid: 'boots-wearer' });
    const boots = equipment(BOOTS, { uid: 'boots', attachedTo: wearer.uid });
    const onField = [boots];

    expectTargetLegal(rules.getTargetLegality({ target: wearer, equipment: onField, targetingPlayerId: YOU }));
    expectTargetDenied(
        rules.getTargetLegality({ target: wearer, equipment: onField, targetingPlayerId: OPPONENT }),
        'hexproof',
    );

    expectLegal(
        rules.getEquipLegality(
            equipInput({
                equipment: boots,
                target: wearer,
                equipmentOnBattlefield: onField,
                mana: mana({ C: 1 }),
            }),
        ),
    );
});

test('shroud takes precedence when both protections are attached', () => {
    const wearer = permanent(BEAR, { uid: 'double-protected' });
    const greaves = equipment(GREAVES, { uid: 'g', attachedTo: wearer.uid });
    const boots = equipment(BOOTS, { uid: 'b', attachedTo: wearer.uid });
    const onField = [greaves, boots];

    for (const who of [YOU, OPPONENT]) {
        expectTargetDenied(
            rules.getTargetLegality({ target: wearer, equipment: onField, targetingPlayerId: who }),
            'shroud',
        );
    }
});

test('grants come only from Equipment attached to the target', () => {
    const wearer = permanent(BEAR, { uid: 'wearer' });
    const bystander = permanent(BEAR, { uid: 'bystander' });
    const greaves = equipment(GREAVES, { uid: 'g', attachedTo: wearer.uid });
    const boots = equipment(BOOTS, { uid: 'b', attachedTo: bystander.uid });
    const onField = [greaves, boots];

    assert.deepEqual(
        rules.getAttachedEquipment(wearer.uid, onField).map((item) => item.uid),
        ['g'],
    );
    assert.deepEqual(rules.getGrantsForCreature(wearer.uid, onField), {
        haste: true,
        shroud: true,
        hexproof: false,
    });
    assert.deepEqual(rules.getGrantsForCreature(bystander.uid, onField), {
        haste: true,
        shroud: false,
        hexproof: true,
    });

    const relic = permanent(card({ name: 'Relic', type_line: 'Artifact' }), { uid: 'relic' });
    const bogus = equipment(GREAVES, { uid: 'bogus', attachedTo: relic.uid });
    expectTargetLegal(rules.getTargetLegality({ target: relic, equipment: [bogus], targetingPlayerId: OPPONENT }));
});

test('equipment haste removes summoning sickness for attacks and {T} abilities', () => {
    const sick = permanent(BEAR, { uid: 'sick-bear' });

    assert.equal(rules.hasEffectiveHaste(sick, []), false);
    assert.equal(rules.isSummoningSick({ creature: sick, equipment: [], enteredTurn: 4, currentTurn: 4 }), true);

    for (const sourceCard of [GREAVES, BOOTS]) {
        const source = equipment(sourceCard, { uid: `source-${sourceCard.name}`, attachedTo: sick.uid });
        assert.equal(rules.hasEffectiveHaste(sick, [source]), true);
        assert.equal(
            rules.isSummoningSick({ creature: sick, equipment: [source], enteredTurn: 4, currentTurn: 4 }),
            false,
        );
    }

    // Equipment attached elsewhere grants nothing.
    const other = permanent(BEAR, { uid: 'other' });
    const misplaced = equipment(GREAVES, { uid: 'misplaced', attachedTo: other.uid });
    assert.equal(rules.hasEffectiveHaste(sick, [misplaced]), false);
    assert.equal(
        rules.isSummoningSick({ creature: sick, equipment: [misplaced], enteredTurn: 4, currentTurn: 4 }),
        true,
    );

    // Older creatures and noncreatures are never summoning sick.
    assert.equal(rules.isSummoningSick({ creature: sick, equipment: [], enteredTurn: 3, currentTurn: 4 }), false);
    const relic = permanent(card({ name: 'Relic', type_line: 'Artifact' }), { uid: 'relic' });
    assert.equal(rules.isSummoningSick({ creature: relic, equipment: [], enteredTurn: 4, currentTurn: 4 }), false);
});

test('native Haste still counts without Equipment', () => {
    const hastyKeyword = permanent(card({ name: 'Hasty Bear', type_line: 'Creature — Bear', keywords: 'Haste' }), {
        uid: 'hasty-keyword',
    });
    const hastyOracle = permanent(card({ ...BEAR, oracle_text: 'Haste\nTrample', keywords: '' }), {
        uid: 'hasty-oracle',
    });

    for (const hasty of [hastyKeyword, hastyOracle]) {
        assert.equal(rules.hasEffectiveHaste(hasty, []), true);
        assert.equal(rules.isSummoningSick({ creature: hasty, equipment: [], enteredTurn: 4, currentTurn: 4 }), false);
    }
});

test('colored and colorless equip costs draw from the correct mana', () => {
    const genericOnly: EquipCost = {
        generic: 2,
        colored: ZERO_COLORED,
        raw: '{2}',
    };
    assert.equal(rules.canPayEquipCost(genericOnly, mana()), false);
    assert.equal(rules.canPayEquipCost(genericOnly, mana({ G: 1, C: 1 })), true);
    assert.equal(rules.canPayEquipCost(genericOnly, mana({ R: 2 })), true);

    const colored: EquipCost = {
        generic: 1,
        colored: { ...ZERO_COLORED, G: 1 },
        raw: '{1}{G}',
    };
    assert.equal(rules.canPayEquipCost(colored, mana({ G: 1 })), false);
    assert.equal(rules.canPayEquipCost(colored, mana({ W: 1, C: 1 })), false);
    assert.equal(rules.canPayEquipCost(colored, mana({ G: 1, C: 1 })), true);
    assert.equal(rules.canPayEquipCost(colored, mana({ G: 2 })), true);

    const colorless: EquipCost = {
        generic: 0,
        colored: { ...ZERO_COLORED, C: 1 },
        raw: '{C}',
    };
    assert.equal(rules.canPayEquipCost(colorless, mana({ W: 1 })), false);
    assert.equal(rules.canPayEquipCost(colorless, mana({ C: 1 })), true);

    expectLegal(rules.getEquipLegality(equipInput({ mana: mana() })));
});

test('checks do not mutate the caller state', () => {
    const wearer = permanent(BEAR, { uid: 'immutable-wearer' });
    const greaves = equipment(GREAVES, { uid: 'immutable-greaves', attachedTo: wearer.uid });
    const onField = [greaves];
    const input = equipInput({
        equipment: greaves,
        target: wearer,
        equipmentOnBattlefield: onField,
    });

    rules.getEquipLegality(input);
    rules.getTargetLegality({ target: wearer, equipment: onField, targetingPlayerId: OPPONENT });
    rules.isSummoningSick({ creature: wearer, equipment: onField, enteredTurn: 4, currentTurn: 4 });

    assert.equal(greaves.attachedTo, wearer.uid);
    assert.equal(wearer.controllerId, YOU);
    assert.deepEqual(onField, [greaves]);
});
