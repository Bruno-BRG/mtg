import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import type { DevotionColor, DevotionPermanent, XenagosPermanent, XenagosTriggerState } from './xenagos';

/*
 * The production module is loaded through a dynamic import with an explicit `.ts` extension.
 * Node strips the types at runtime; keeping the specifier in a variable also keeps
 * `tsc --noEmit` happy because this project does not enable `allowImportingTsExtensions`.
 */
const xenagosModulePath = './xenagos.ts';
const rules = (await import(xenagosModulePath)) as typeof import('./xenagos');

const YOU = 'you';
const OPPONENT = 'opponent';

function permanent(overrides: Partial<XenagosPermanent> & Pick<XenagosPermanent, 'uid'>): XenagosPermanent {
    return {
        controllerId: YOU,
        manaCost: null,
        isCreature: true,
        ...overrides,
    };
}

function xenagosPermanent(overrides: Partial<XenagosPermanent> = {}): XenagosPermanent {
    return permanent({
        uid: 'xenagos',
        manaCost: '{3}{R}{G}',
        isCreature: false,
        power: 6,
        ...overrides,
    });
}

function triggerState(
    permanents: XenagosPermanent[],
    overrides: Partial<XenagosTriggerState> = {},
): XenagosTriggerState {
    return {
        xenagosUid: 'xenagos',
        controllerId: YOU,
        activePlayerId: YOU,
        step: rules.BEGINNING_OF_COMBAT,
        permanents,
        ...overrides,
    };
}

// ---------------------------------------------------------------------------
// Card identity
// ---------------------------------------------------------------------------

void test('only the God of Revels printing counts as Xenagos, God of Revels', () => {
    assert.equal(rules.isXenagosGodOfRevels({ name: 'Xenagos, God of Revels' }), true);
    assert.equal(rules.isXenagosGodOfRevels({ name: '  xenagos, god of revels ' }), true);
    assert.equal(rules.isXenagosGodOfRevels({ name: 'Xenagos, the Reveler' }), false);
    assert.equal(rules.isXenagosGodOfRevels({ name: "Xenagos's Strike" }), false);
    assert.equal(rules.isXenagosGodOfRevels({ name: 'Fanatic of Xenagos' }), false);
    assert.equal(rules.isXenagosGodOfRevels({ name: '' }), false);
});

// ---------------------------------------------------------------------------
// Devotion
// ---------------------------------------------------------------------------

void test('devotion counts only red and green symbols on permanents you control', () => {
    const permanents: DevotionPermanent[] = [
        { controllerId: YOU, manaCost: '{3}{R}{G}' }, // 2
        { controllerId: YOU, manaCost: '{R}{R}{G}' }, // 3
        { controllerId: OPPONENT, manaCost: '{R}{R}{G}{G}{R}' }, // not yours
        { controllerId: YOU, manaCost: null }, // token / land
        { controllerId: YOU, manaCost: '{W}{U}{B}' }, // 0
        { controllerId: YOU, manaCost: '{C}{X}{4}' }, // 0
    ];

    assert.equal(rules.devotionToRedAndGreen(permanents, YOU), 5);
    assert.equal(rules.devotionToRedAndGreen(permanents, OPPONENT), 5);
    assert.equal(rules.devotionToRedAndGreen(permanents, 'nobody'), 0);
});

void test('devotion handles hybrid, phyrexian, colorless-hybrid, and unknown symbols', () => {
    const colors: readonly DevotionColor[] = rules.XENAGOS_DEVOTION_COLORS;

    assert.equal(rules.countDevotionSymbols('{R/G}', colors), 2);
    assert.equal(rules.countDevotionSymbols('{G/R}', colors), 2);
    assert.equal(rules.countDevotionSymbols('{R/G}', ['R']), 1);
    assert.equal(rules.countDevotionSymbols('{R/G}', ['G']), 1);
    assert.equal(rules.countDevotionSymbols('{R/P}', colors), 1);
    assert.equal(rules.countDevotionSymbols('{G/P}', colors), 1);
    assert.equal(rules.countDevotionSymbols('{2/R}', colors), 1);
    assert.equal(rules.countDevotionSymbols('{W/U}', colors), 0);
    assert.equal(rules.countDevotionSymbols('{R}{G}{G}', colors), 3);
    assert.equal(rules.countDevotionSymbols('{C}{S}{X}{10}', colors), 0);
    assert.equal(rules.countDevotionSymbols('{r}{g}', colors), 2);
    assert.equal(rules.countDevotionSymbols('', colors), 0);
    assert.equal(rules.countDevotionSymbols(undefined, colors), 0);
    assert.equal(rules.countDevotionSymbols('{}', colors), 0);
});

void test('devotion reads the front face only for double-faced cards', () => {
    assert.equal(rules.countDevotionSymbols('{R} // {G}', rules.XENAGOS_DEVOTION_COLORS), 1);
    assert.equal(rules.countDevotionSymbols('{G} // {R}{R}', rules.XENAGOS_DEVOTION_COLORS), 1);
});

// ---------------------------------------------------------------------------
// Static creature determination
// ---------------------------------------------------------------------------

void test('Xenagos is a creature only once devotion reaches seven', () => {
    const six = triggerState([
        xenagosPermanent(), // 2
        permanent({ uid: 'pips', isCreature: false, manaCost: '{R}{G}{R}{G}' }), // 4
    ]);
    assert.deepEqual(rules.xenagosCreatureCheck(six), {
        present: true,
        isCreature: false,
        devotion: 6,
        threshold: 7,
    });

    const seven = triggerState([
        xenagosPermanent(), // 2
        permanent({ uid: 'pips', isCreature: false, manaCost: '{R}{G}{R}{G}{R}' }), // 5
    ]);
    assert.deepEqual(rules.xenagosCreatureCheck(seven), {
        present: true,
        isCreature: true,
        devotion: 7,
        threshold: 7,
    });

    const nine = triggerState([
        xenagosPermanent(), // 2
        permanent({ uid: 'pips', isCreature: false, manaCost: '{R}{G}{R}{G}{R}{G}{R}' }), // 7
    ]);
    const nineCheck = rules.xenagosCreatureCheck(nine);
    assert.equal(nineCheck.present, true);
    assert.equal(nineCheck.present && nineCheck.isCreature, true);
});

void test('opponent permanents never feed your devotion', () => {
    const state = triggerState([
        xenagosPermanent(),
        permanent({
            uid: 'opp-pips',
            controllerId: OPPONENT,
            isCreature: false,
            manaCost: '{R}{R}{R}{R}{R}',
        }),
    ]);

    assert.deepEqual(rules.xenagosCreatureCheck(state), {
        present: true,
        isCreature: false,
        devotion: 2,
        threshold: 7,
    });
});

void test("creature check uses the devotion of Xenagos's controller", () => {
    const state = triggerState([
        xenagosPermanent({ controllerId: OPPONENT }),
        permanent({
            uid: 'opp-pips',
            controllerId: OPPONENT,
            isCreature: false,
            manaCost: '{R}{G}{R}{G}{R}',
        }),
        permanent({ uid: 'my-pips', isCreature: false, manaCost: '{R}{G}' }),
    ]);

    assert.deepEqual(rules.xenagosCreatureCheck(state), {
        present: true,
        isCreature: true,
        devotion: 7,
        threshold: 7,
    });
});

void test('creature check reports when Xenagos is absent', () => {
    const state = triggerState([permanent({ uid: 'bear', power: 2 })]);
    assert.deepEqual(rules.xenagosCreatureCheck(state), { present: false });
});

// ---------------------------------------------------------------------------
// Beginning-of-combat trigger
// ---------------------------------------------------------------------------

void test('the trigger requires the beginning-of-combat step on your turn', () => {
    const state = triggerState([xenagosPermanent(), permanent({ uid: 'bear', power: 2 })]);

    assert.deepEqual(rules.checkXenagosCombatTrigger({ ...state, step: 'combat' }), {
        triggers: false,
        reason: 'not_beginning_of_combat',
        legalTargetUids: [],
    });
    assert.deepEqual(rules.checkXenagosCombatTrigger({ ...state, step: 'main1' }), {
        triggers: false,
        reason: 'not_beginning_of_combat',
        legalTargetUids: [],
    });
    assert.deepEqual(rules.checkXenagosCombatTrigger({ ...state, activePlayerId: OPPONENT }), {
        triggers: false,
        reason: 'not_your_turn',
        legalTargetUids: [],
    });
});

void test('the trigger requires Xenagos on the battlefield under your control', () => {
    const missing = triggerState([permanent({ uid: 'bear', power: 2 })]);
    assert.deepEqual(rules.checkXenagosCombatTrigger(missing), {
        triggers: false,
        reason: 'xenagos_not_on_battlefield',
        legalTargetUids: [],
    });

    const hijacked = triggerState([xenagosPermanent({ controllerId: OPPONENT }), permanent({ uid: 'bear', power: 2 })]);
    assert.deepEqual(rules.checkXenagosCombatTrigger(hijacked), {
        triggers: false,
        reason: 'xenagos_not_controlled',
        legalTargetUids: [],
    });
});

void test('the trigger still works while devotion says Xenagos is not a creature', () => {
    const state = triggerState([xenagosPermanent(), permanent({ uid: 'bear', power: 2 })]);

    const creatureCheck = rules.xenagosCreatureCheck(state);
    assert.equal(creatureCheck.present, true);
    assert.equal(creatureCheck.present && creatureCheck.isCreature, false);

    const check = rules.checkXenagosCombatTrigger(state);
    assert.equal(check.triggers, true);
    assert.deepEqual(check.legalTargetUids, ['bear']);
});

void test('legal targets are other creatures you control and can be targeted', () => {
    const state = triggerState([
        // Xenagos is a creature here; "another" still excludes him.
        xenagosPermanent({ isCreature: true }),
        permanent({ uid: 'pips', isCreature: false, manaCost: '{R}{G}{R}{G}{R}' }),
        permanent({ uid: 'mine-bear', power: 2 }),
        permanent({ uid: 'opp-bear', controllerId: OPPONENT, power: 3 }),
        permanent({ uid: 'my-enchantment', isCreature: false }),
        permanent({ uid: 'shrouded', power: 1, isTargetable: false }),
    ]);

    const check = rules.checkXenagosCombatTrigger(state);
    assert.equal(check.triggers, true);
    assert.deepEqual(check.legalTargetUids, ['mine-bear']);
});

void test('the trigger can have no legal target when you control no other creatures', () => {
    const state = triggerState([xenagosPermanent()]);

    const check = rules.checkXenagosCombatTrigger(state);
    assert.equal(check.triggers, true);
    assert.deepEqual(check.legalTargetUids, []);

    assert.deepEqual(rules.resolveXenagosCombatTrigger(state, 'ghost'), {
        ok: false,
        reason: 'no_legal_target',
    });
});

// ---------------------------------------------------------------------------
// Trigger resolution
// ---------------------------------------------------------------------------

void test('a legal target gets haste and +X/+X equal to its current power', () => {
    const state = triggerState([xenagosPermanent(), permanent({ uid: 'bear', power: 4 })]);

    assert.deepEqual(rules.resolveXenagosCombatTrigger(state, 'bear'), {
        ok: true,
        targetUid: 'bear',
        powerBonus: 4,
        toughnessBonus: 4,
        grantsHaste: true,
        alreadyHadHaste: false,
        duration: 'end_of_turn',
    });
});

void test('zero and negative power produce a matching pump', () => {
    const state = triggerState([
        xenagosPermanent(),
        permanent({ uid: 'zero', power: 0 }),
        permanent({ uid: 'negative', power: -2 }),
    ]);

    const zero = rules.resolveXenagosCombatTrigger(state, 'zero');
    assert.equal(zero.ok, true);
    assert.equal(zero.ok && zero.powerBonus, 0);
    assert.equal(zero.ok && zero.toughnessBonus, 0);
    assert.equal(zero.ok && zero.grantsHaste, true);

    const negative = rules.resolveXenagosCombatTrigger(state, 'negative');
    assert.equal(negative.ok, true);
    assert.equal(negative.ok && negative.powerBonus, -2);
    assert.equal(negative.ok && negative.toughnessBonus, -2);
});

void test('an already-hasty target still resolves, reporting the redundant grant', () => {
    const state = triggerState([xenagosPermanent(), permanent({ uid: 'hasty', power: 3, hasHaste: true })]);

    const result = rules.resolveXenagosCombatTrigger(state, 'hasty');
    assert.equal(result.ok, true);
    assert.equal(result.ok && result.powerBonus, 3);
    assert.equal(result.ok && result.alreadyHadHaste, true);
    assert.equal(result.ok && result.grantsHaste, true);
});

void test('illegal targets are rejected with a specific reason', () => {
    const state = triggerState([
        xenagosPermanent({ isCreature: true }),
        permanent({ uid: 'pips', isCreature: false, manaCost: '{R}{G}{R}{G}{R}' }),
        permanent({ uid: 'bear', power: 2 }),
        permanent({ uid: 'opp-bear', controllerId: OPPONENT, power: 3 }),
        permanent({ uid: 'rock', isCreature: false }),
        permanent({ uid: 'shrouded', power: 1, isTargetable: false }),
    ]);

    assert.deepEqual(rules.resolveXenagosCombatTrigger(state, 'xenagos'), {
        ok: false,
        reason: 'target_is_self',
    });
    assert.deepEqual(rules.resolveXenagosCombatTrigger(state, 'opp-bear'), {
        ok: false,
        reason: 'target_not_controlled',
    });
    assert.deepEqual(rules.resolveXenagosCombatTrigger(state, 'rock'), {
        ok: false,
        reason: 'target_not_a_creature',
    });
    assert.deepEqual(rules.resolveXenagosCombatTrigger(state, 'shrouded'), {
        ok: false,
        reason: 'target_untargetable',
    });
    assert.deepEqual(rules.resolveXenagosCombatTrigger(state, 'not-on-battlefield'), {
        ok: false,
        reason: 'target_not_found',
    });
});

void test('resolution re-checks the trigger conditions', () => {
    const state = triggerState([xenagosPermanent(), permanent({ uid: 'bear', power: 2 })]);

    assert.deepEqual(rules.resolveXenagosCombatTrigger({ ...state, step: 'combat' }, 'bear'), {
        ok: false,
        reason: 'not_beginning_of_combat',
    });
    assert.deepEqual(rules.resolveXenagosCombatTrigger({ ...state, activePlayerId: OPPONENT }, 'bear'), {
        ok: false,
        reason: 'not_your_turn',
    });
});

void test('a creature without a usable power value cannot be pumped', () => {
    const missing = triggerState([xenagosPermanent(), permanent({ uid: 'no-power', power: undefined })]);
    const nan = triggerState([xenagosPermanent(), permanent({ uid: 'nan-power', power: Number.NaN })]);
    const infinite = triggerState([
        xenagosPermanent(),
        permanent({ uid: 'infinite-power', power: Number.POSITIVE_INFINITY }),
    ]);

    assert.deepEqual(rules.resolveXenagosCombatTrigger(missing, 'no-power'), {
        ok: false,
        reason: 'target_power_unavailable',
    });
    assert.deepEqual(rules.resolveXenagosCombatTrigger(nan, 'nan-power'), {
        ok: false,
        reason: 'target_power_unavailable',
    });
    assert.deepEqual(rules.resolveXenagosCombatTrigger(infinite, 'infinite-power'), {
        ok: false,
        reason: 'target_power_unavailable',
    });
});

void test('resolution does not mutate the caller snapshot', () => {
    const state = triggerState([xenagosPermanent(), permanent({ uid: 'bear', power: 4 })]);
    const before = structuredClone(state);

    rules.resolveXenagosCombatTrigger(state, 'bear');

    assert.deepEqual(state, before);
});

// ---------------------------------------------------------------------------
// Local catalog (read-only) grounding
// ---------------------------------------------------------------------------

interface CatalogRow {
    name: string;
    mana_cost: string;
    type_line: string;
    oracle_text: string;
    power: string | null;
}

const catalogPath = fileURLToPath(new URL('../../../../storage/app/database.sqlite', import.meta.url));
const catalogAvailable = existsSync(catalogPath);

void test(
    'the local catalog Oracle text matches the implemented Xenagos rules',
    { skip: catalogAvailable ? false : 'local catalog database not found' },
    () => {
        const db = new DatabaseSync(catalogPath, { readOnly: true });
        try {
            const row = db
                .prepare('SELECT name, mana_cost, type_line, oracle_text, power FROM cards WHERE scryfall_id = ?')
                .get('6f1bc3bb-46da-492a-850c-f1f588ad8d18') as unknown as CatalogRow | undefined;

            assert.ok(row, 'Xenagos, God of Revels must be present in the local catalog');
            assert.equal(row.name, rules.XENAGOS_GOD_OF_REVELS_NAME);
            assert.equal(rules.countDevotionSymbols(row.mana_cost, rules.XENAGOS_DEVOTION_COLORS), 2);
            assert.match(row.oracle_text, /devotion to red and green is less than seven/i);
            assert.match(row.oracle_text, /Xenagos isn't a creature/i);
            assert.match(row.oracle_text, /at the beginning of combat on your turn/i);
            assert.match(
                row.oracle_text,
                /another target creature you control gains haste and gets \+X\/\+X until end of turn/i,
            );
            assert.match(row.oracle_text, /where X is that creature's power/i);

            assert.equal(rules.isXenagosGodOfRevels(row as Pick<CatalogRow, 'name'>), true);

            const others = db
                .prepare("SELECT name FROM cards WHERE name LIKE 'Xenagos%' AND scryfall_id <> ? ORDER BY name")
                .all('6f1bc3bb-46da-492a-850c-f1f588ad8d18') as unknown as Array<{ name: string }>;

            assert.ok(others.length > 0, 'catalog should contain other Xenagos cards');
            for (const other of others) {
                assert.equal(rules.isXenagosGodOfRevels(other), false, other.name);
            }
        } finally {
            db.close();
        }
    },
);
