import test from 'node:test';
import assert from 'node:assert/strict';

import type {
    BattlefieldPermanentView,
    EnteringPermanentView,
    GreatHengeEntryCard,
    GreatHengeEntrySource,
    GreatHengeEntryTrigger,
} from './battlefield-entries';

/*
 * Node's native TypeScript stripping requires the explicit `.ts` extension on
 * a relative runtime import. A non-literal specifier keeps `tsc --noEmit`
 * happy (this project does not enable `allowImportingTsExtensions`), while the
 * type-only imports above keep the helpers typed.
 */
const runtimeSpecifier: string = './battlefield-entries.ts';
const rules = (await import(runtimeSpecifier)) as typeof import('./battlefield-entries');

const YOU = 'you';
const OPPONENT = 'opponent';

const CURRENT_ORACLE =
    'Whenever a nontoken creature you control enters, put a +1/+1 counter on it and draw a card.';
const LEGACY_ORACLE =
    'Whenever a nontoken creature enters the battlefield under your control, put a +1/+1 counter on it and draw a card.';

function hengeCard(overrides: Partial<GreatHengeEntryCard> = {}): GreatHengeEntryCard {
    return {
        name: 'The Great Henge',
        type_line: 'Legendary Artifact',
        oracle_text: CURRENT_ORACLE,
        ...overrides,
    };
}

function makeSource(
    sourceId: string,
    overrides: Partial<GreatHengeEntrySource> = {},
): GreatHengeEntrySource {
    return {
        sourceId,
        controllerId: YOU,
        card: hengeCard(),
        ...overrides,
    };
}

function makeEntering(
    overrides: Partial<EnteringPermanentView> = {},
): EnteringPermanentView {
    return {
        permanentId: 'entering-1',
        controllerId: YOU,
        isCreature: true,
        isToken: false,
        ...overrides,
    };
}

function board(...permanentIds: string[]): BattlefieldPermanentView[] {
    return permanentIds.map((permanentId) => ({ permanentId }));
}

function collectTriggers(
    entering: EnteringPermanentView,
    sources: readonly GreatHengeEntrySource[],
    extra: { eventId?: string; triggerIdFor?: (sourceId: string) => string } = {},
): readonly GreatHengeEntryTrigger[] {
    return rules.collectGreatHengeEntryTriggers({
        eventId: extra.eventId ?? 'entry-1',
        entering,
        sources,
        ...(extra.triggerIdFor ? { triggerIdFor: extra.triggerIdFor } : {}),
    });
}

// ---------------------------------------------------------------------------
// Card identity
// ---------------------------------------------------------------------------

void test('only an exact The Great Henge name with the entry wording is supported', () => {
    assert.equal(rules.isTheGreatHenge({ name: 'The Great Henge' }), true);
    assert.equal(rules.isTheGreatHenge({ name: '  the great henge ' }), true);
    assert.equal(rules.isTheGreatHenge({ name: 'The Great Henge Token' }), false);
    assert.equal(rules.isTheGreatHenge({ name: 'Great Henge' }), false);
    assert.equal(rules.isTheGreatHenge({ name: '' }), false);
    assert.equal(rules.isTheGreatHenge({}), false);

    assert.equal(rules.hasTheGreatHengeEntryTrigger({ oracle_text: CURRENT_ORACLE }), true);
    assert.equal(rules.hasTheGreatHengeEntryTrigger({ oracle_text: LEGACY_ORACLE }), true);
    assert.equal(
        rules.hasTheGreatHengeEntryTrigger({
            oracle_text:
                'Whenever a nontoken creature you control enters, put a +1/+1 counter on it and draw a card.\n{T}: Add {G}{G}. You gain 2 life.',
        }),
        true,
    );
    assert.equal(
        rules.hasTheGreatHengeEntryTrigger({
            oracle_text: 'Whenever a creature you control enters, put a +1/+1 counter on it and draw a card.',
        }),
        false,
    );
    assert.equal(
        rules.hasTheGreatHengeEntryTrigger({ oracle_text: '{T}: Add {G}{G}. You gain 2 life.' }),
        false,
    );
    assert.equal(rules.hasTheGreatHengeEntryTrigger({}), false);

    assert.equal(rules.isSupportedTheGreatHenge(hengeCard()), true);
    assert.equal(rules.isSupportedTheGreatHenge(hengeCard({ oracle_text: LEGACY_ORACLE })), true);
    assert.equal(rules.isSupportedTheGreatHenge(hengeCard({ name: 'Henge Mimic' })), false);
    assert.equal(
        rules.isSupportedTheGreatHenge(hengeCard({ oracle_text: 'Flying' })),
        false,
    );
});

// ---------------------------------------------------------------------------
// Trigger condition
// ---------------------------------------------------------------------------

void test('a nontoken creature controlled by the Henge controller triggers it', () => {
    const entering = makeEntering();
    const source = makeSource('henge-1');

    assert.deepEqual(rules.checkGreatHengeEntryTrigger(source, entering), {
        triggers: true,
        sourceId: 'henge-1',
        controllerId: YOU,
    });

    const triggers = collectTriggers(entering, [source]);
    assert.equal(triggers.length, 1);
    assert.deepEqual(triggers[0], {
        kind: 'great_henge_entry',
        triggerId: 'great_henge_entry:entry-1:henge-1',
        sourceId: 'henge-1',
        enteringPermanentId: 'entering-1',
        controllerId: YOU,
    });
});

void test('token identity is explicit and never inferred from card metadata', () => {
    const source = makeSource('henge-1');

    // A token creature never triggers, even when its metadata looks like a normal creature.
    const token = makeEntering({
        isToken: true,
        card: { name: 'Elf', type_line: 'Creature — Elf' },
    });
    assert.deepEqual(rules.checkGreatHengeEntryTrigger(source, token), {
        triggers: false,
        sourceId: 'henge-1',
        reason: 'entering_is_a_token',
    });
    assert.equal(collectTriggers(token, [source]).length, 0);

    // A non-token creature triggers even when its metadata claims it is a token.
    const nontoken = makeEntering({
        isToken: false,
        card: { name: 'Spirit Token', type_line: 'Token Creature — Spirit' },
    });
    assert.equal(rules.checkGreatHengeEntryTrigger(source, nontoken).triggers, true);
    assert.equal(collectTriggers(nontoken, [source]).length, 1);
});

void test('noncreatures and tokens that are not creatures never trigger', () => {
    const source = makeSource('henge-1');

    const artifact = makeEntering({
        isCreature: false,
        card: { name: 'Sol Ring', type_line: 'Artifact' },
    });
    assert.deepEqual(rules.checkGreatHengeEntryTrigger(source, artifact), {
        triggers: false,
        sourceId: 'henge-1',
        reason: 'entering_is_not_a_creature',
    });
    assert.equal(collectTriggers(artifact, [source]).length, 0);

    const noncreatureToken = makeEntering({ isCreature: false, isToken: true });
    assert.deepEqual(rules.checkGreatHengeEntryTrigger(source, noncreatureToken), {
        triggers: false,
        sourceId: 'henge-1',
        reason: 'entering_is_not_a_creature',
    });
});

void test('the trigger is relative to the Henge controller, not the caller', () => {
    // Your Henge does not trigger for an opponent's creature.
    assert.deepEqual(
        rules.checkGreatHengeEntryTrigger(makeSource('mine'), makeEntering({ controllerId: OPPONENT })),
        {
            triggers: false,
            sourceId: 'mine',
            reason: 'entering_not_controlled_by_source_controller',
        },
    );

    // An opponent's Henge still triggers for the opponent's own creature.
    const theirs = makeSource('theirs', { controllerId: OPPONENT });
    assert.deepEqual(
        rules.checkGreatHengeEntryTrigger(theirs, makeEntering({ controllerId: OPPONENT })),
        { triggers: true, sourceId: 'theirs', controllerId: OPPONENT },
    );

    // A mixed board triggers only the Henge that matches the entering creature's controller.
    const yours = makeSource('mine');
    const theirTriggers = collectTriggers(makeEntering({ controllerId: OPPONENT }), [yours, theirs]);
    assert.deepEqual(theirTriggers.map((trigger) => trigger.sourceId), ['theirs']);
    assert.deepEqual(theirTriggers.map((trigger) => trigger.controllerId), [OPPONENT]);
});

void test('unsupported sources are ignored even when other copies trigger', () => {
    const fake = makeSource('fake', {
        card: hengeCard({ name: 'Henge Mimic' }),
    });
    const tapOnly = makeSource('tap-only', {
        card: hengeCard({ oracle_text: '{T}: Add {G}{G}. You gain 2 life.' }),
    });
    const real = makeSource('real');

    assert.deepEqual(rules.checkGreatHengeEntryTrigger(fake, makeEntering()), {
        triggers: false,
        sourceId: 'fake',
        reason: 'unsupported_source',
    });
    assert.deepEqual(rules.checkGreatHengeEntryTrigger(tapOnly, makeEntering()), {
        triggers: false,
        sourceId: 'tap-only',
        reason: 'unsupported_source',
    });

    const triggers = collectTriggers(makeEntering(), [fake, tapOnly, real]);
    assert.deepEqual(triggers.map((trigger) => trigger.sourceId), ['real']);
});

void test('a Henge entering as a noncreature artifact does not trigger itself', () => {
    const source = makeSource('henge-1');
    const entering = makeEntering({ permanentId: 'henge-1', isCreature: false });

    assert.equal(collectTriggers(entering, [source]).length, 0);
});

void test('a stale or empty battlefield has no sources and no triggers', () => {
    assert.deepEqual(collectTriggers(makeEntering(), []), []);
});

// ---------------------------------------------------------------------------
// Multiple copies and identity
// ---------------------------------------------------------------------------

void test('multiple copies each produce an independent trigger', () => {
    const sources = [makeSource('henge-a'), makeSource('henge-b')];
    const triggers = collectTriggers(makeEntering(), sources);

    assert.equal(triggers.length, 2);
    assert.deepEqual(triggers.map((trigger) => trigger.sourceId), ['henge-a', 'henge-b']);
    assert.equal(new Set(triggers.map((trigger) => trigger.triggerId)).size, 2);
    assert.equal(triggers[0].triggerId, 'great_henge_entry:entry-1:henge-a');
    assert.equal(triggers[1].triggerId, 'great_henge_entry:entry-1:henge-b');

    // Two triggers means two separate counter instructions and two draws.
    const resolutions = triggers.map((trigger) =>
        rules.resolveGreatHengeEntryTrigger({
            trigger,
            battlefield: board('entering-1', 'henge-a', 'henge-b'),
        }),
    );
    const counterEffects = resolutions
        .flatMap((resolution) => resolution.effects)
        .filter((effect) => effect.type === 'add_counter');
    const drawEffects = resolutions
        .flatMap((resolution) => resolution.effects)
        .filter((effect) => effect.type === 'draw_cards');

    assert.equal(counterEffects.length, 2);
    assert.equal(drawEffects.length, 2);
    assert.equal(resolutions.reduce((total, resolution) => total + resolution.cardsDrawn, 0), 2);
});

void test('a duplicate source id cannot double-count one permanent', () => {
    const triggers = collectTriggers(makeEntering(), [
        makeSource('henge-a'),
        makeSource('henge-a'),
    ]);

    assert.equal(triggers.length, 1);
    assert.equal(triggers[0].sourceId, 'henge-a');
});

void test('trigger identity is independent from source and entering identity', () => {
    const triggers = collectTriggers(makeEntering(), [makeSource('henge-a')]);
    const trigger = triggers[0];

    assert.notEqual(trigger.triggerId, trigger.sourceId);
    assert.notEqual(trigger.triggerId, trigger.enteringPermanentId);
    assert.notEqual(String(trigger.sourceId), String(trigger.enteringPermanentId));

    // The default id is deterministic, so re-collecting the same event is idempotent.
    const again = collectTriggers(makeEntering(), [makeSource('henge-a')]);
    assert.deepEqual(again, triggers);

    // Different events or sources never share an id.
    const laterEvent = collectTriggers(makeEntering(), [makeSource('henge-a')], {
        eventId: 'entry-2',
    });
    assert.notEqual(laterEvent[0].triggerId, trigger.triggerId);

    // An engine may supply its own stack ids.
    const custom = collectTriggers(makeEntering(), [makeSource('henge-a')], {
        triggerIdFor: (sourceId) => `stack:${sourceId}:42`,
    });
    assert.equal(custom[0].triggerId, 'stack:henge-a:42');
    assert.equal(custom[0].sourceId, 'henge-a');
});

void test('collection does not mutate the entering permanent or sources', () => {
    const entering = makeEntering();
    const sources = [makeSource('henge-a')];
    const snapshot = JSON.stringify({ entering, sources });

    collectTriggers(entering, sources);

    assert.equal(JSON.stringify({ entering, sources }), snapshot);
});

// ---------------------------------------------------------------------------
// Resolution and the source leaving
// ---------------------------------------------------------------------------

void test('effects are exact and ordered as the Oracle text', () => {
    const trigger = collectTriggers(makeEntering(), [makeSource('henge-1')])[0];
    const resolution = rules.resolveGreatHengeEntryTrigger({
        trigger,
        battlefield: board('entering-1', 'henge-1'),
    });

    assert.equal(resolution.triggerId, trigger.triggerId);
    assert.equal(resolution.sourceId, 'henge-1');
    assert.equal(resolution.sourceOnBattlefield, true);
    assert.equal(resolution.counterAdded, true);
    assert.equal(resolution.cardsDrawn, 1);
    assert.deepEqual(resolution.effects, [
        {
            type: 'add_counter',
            permanentId: 'entering-1',
            counterType: 'plus_one_plus_one',
            amount: 1,
        },
        { type: 'draw_cards', playerId: YOU, amount: 1 },
    ]);
});

void test('the ability resolves after its source has left the battlefield', () => {
    const trigger = collectTriggers(makeEntering(), [makeSource('henge-1')])[0];

    // The Henge is gone, the creature remains: counter and draw still happen.
    const sourceGone = rules.resolveGreatHengeEntryTrigger({
        trigger,
        battlefield: board('entering-1'),
    });
    assert.equal(sourceGone.sourceOnBattlefield, false);
    assert.equal(sourceGone.counterAdded, true);
    assert.deepEqual(sourceGone.effects, [
        {
            type: 'add_counter',
            permanentId: 'entering-1',
            counterType: 'plus_one_plus_one',
            amount: 1,
        },
        { type: 'draw_cards', playerId: YOU, amount: 1 },
    ]);

    // A different Henge on the battlefield is not this trigger's source.
    const otherHenge = rules.resolveGreatHengeEntryTrigger({
        trigger,
        battlefield: board('entering-1', 'henge-2'),
    });
    assert.equal(otherHenge.sourceOnBattlefield, false);
    assert.equal(otherHenge.counterAdded, true);

    // Source gone and the entering permanent gone: only the draw remains.
    const bothGone = rules.resolveGreatHengeEntryTrigger({
        trigger,
        battlefield: board(),
    });
    assert.equal(bothGone.sourceOnBattlefield, false);
    assert.equal(bothGone.counterAdded, false);
    assert.equal(bothGone.cardsDrawn, 1);
    assert.deepEqual(bothGone.effects, [{ type: 'draw_cards', playerId: YOU, amount: 1 }]);
});

void test('the counter instruction follows the captured permanent identity only', () => {
    const trigger = collectTriggers(
        makeEntering({ permanentId: 'entering-1' }),
        [makeSource('henge-1')],
    )[0];

    const resolution = rules.resolveGreatHengeEntryTrigger({
        trigger,
        battlefield: board('henge-1', 'other-creature', 'entering-1'),
    });

    assert.equal(resolution.counterAdded, true);
    assert.equal(resolution.effects[0].type, 'add_counter');
    if (resolution.effects[0].type === 'add_counter') {
        assert.equal(resolution.effects[0].permanentId, 'entering-1');
    }
});

void test('resolution returns fresh effect arrays on every call', () => {
    const trigger = collectTriggers(makeEntering(), [makeSource('henge-1')])[0];
    const input = {
        trigger,
        battlefield: board('entering-1', 'henge-1'),
    };

    const first = rules.resolveGreatHengeEntryTrigger(input);
    const second = rules.resolveGreatHengeEntryTrigger(input);

    assert.notEqual(first.effects, second.effects);
    assert.deepEqual(first, second);
    assert.deepEqual(input.trigger, trigger);
});
