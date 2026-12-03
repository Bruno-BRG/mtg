import test from 'node:test';
import assert from 'node:assert/strict';

import {
    applyGreatestPowerCostReduction,
    canPlayCardNow,
    getEffectiveCreaturePower,
    getGreatestCreaturePower,
    getTapAbilityLifeGain,
    getTapAbilityMana,
    hasGreatestPowerCostReduction,
    isTheGreatHenge,
    parseManaCostDetailed,
    shouldTheGreatHengeTrigger,
} from './mtgRules.ts';

function card(overrides = {}) {
    return {
        id: 1,
        scryfall_id: 'test-card',
        name: 'Test Card',
        mana_cost: '',
        cmc: 0,
        type_line: 'Creature — Human',
        oracle_text: '',
        flavor_text: null,
        colors: '',
        color_identity: '',
        power: '2',
        toughness: '2',
        loyalty: null,
        rarity: 'common',
        set_code: 'TST',
        set_name: 'Test',
        collector_number: '1',
        artist: 'Test',
        keywords: '',
        ...overrides,
    };
}

const henge = card({
    id: 9,
    scryfall_id: '6340e0f3-7f9c-4d71-8daf-e1be5505eb5b',
    name: 'The Great Henge',
    mana_cost: '{7}{G}{G}',
    cmc: 9,
    type_line: 'Legendary Artifact',
    power: null,
    toughness: null,
    oracle_text:
        'This spell costs {X} less to cast, where X is the greatest power among creatures you control.\n{T}: Add {G}{G}. You gain 2 life.\nWhenever a nontoken creature you control enters, put a +1/+1 counter on it and draw a card.',
});

test('greatest-power reduction applies only to generic mana', () => {
    const base = parseManaCostDetailed(henge.mana_cost);
    assert.equal(base.generic, 7);
    assert.equal(base.colored.G, 2);

    const reduced = applyGreatestPowerCostReduction(base, 4);
    assert.equal(reduced.generic, 3);
    assert.equal(reduced.colored.G, 2);
    assert.deepEqual(base, parseManaCostDetailed(henge.mana_cost));

    const capped = applyGreatestPowerCostReduction(base, 20);
    assert.equal(capped.generic, 0);
    assert.equal(capped.colored.G, 2);

    const floored = applyGreatestPowerCostReduction(base, -3);
    assert.equal(floored.generic, 7);
});

test('only cards with the greatest-power wording get the reduction', () => {
    assert.equal(hasGreatestPowerCostReduction(henge), true);
    assert.equal(hasGreatestPowerCostReduction(card({ oracle_text: 'Flying' })), false);
});

test('strict casting uses greatest creature power for The Great Henge', () => {
    const manaPool = { W: 0, U: 0, B: 0, R: 0, G: 2, C: 5 };

    const withoutPower = canPlayCardNow({
        card: henge,
        phaseId: 'main1',
        stackLength: 0,
        landsPlayedThisTurn: 0,
        manaPool,
        format: 'casual',
        strictMode: true,
    });
    assert.equal(withoutPower.playable, false);

    const withPower = canPlayCardNow({
        card: henge,
        phaseId: 'main1',
        stackLength: 0,
        landsPlayedThisTurn: 0,
        manaPool,
        format: 'casual',
        strictMode: true,
        greatestCreaturePower: 4,
    });
    assert.equal(withPower.playable, true);
    assert.equal(withPower.cost?.generic, 3);
    assert.equal(withPower.cost?.colored.G, 2);

    const coloredOnly = canPlayCardNow({
        card: henge,
        phaseId: 'main1',
        stackLength: 0,
        landsPlayedThisTurn: 0,
        manaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 },
        format: 'casual',
        strictMode: true,
        greatestCreaturePower: 10,
    });
    assert.equal(coloredOnly.playable, true);
    assert.equal(coloredOnly.cost?.generic, 0);
});

test('creature power includes +1/+1 counters and ignores noncreatures', () => {
    assert.equal(getEffectiveCreaturePower(card({ power: '3' }), 2), 5);
    assert.equal(getEffectiveCreaturePower(henge, 3), 0);
    assert.equal(getEffectiveCreaturePower(card({ power: '*' }), 2), 2);

    assert.equal(
        getGreatestCreaturePower([
            { card: henge },
            { card: card({ power: '2' }) },
            { card: card({ power: '4' }), counters: 2 },
        ]),
        6
    );
});

test('The Great Henge triggers only for nontoken creatures while it is on the battlefield', () => {
    const creature = card({ type_line: 'Creature — Elf', power: '2' });
    const tokenCreature = card({ type_line: 'Token Creature — Spirit', power: '1' });

    assert.equal(isTheGreatHenge(henge), true);
    assert.equal(isTheGreatHenge(creature), false);

    assert.equal(shouldTheGreatHengeTrigger(creature, [{ card: henge }]), true);
    assert.equal(shouldTheGreatHengeTrigger(creature, []), false);
    assert.equal(shouldTheGreatHengeTrigger(tokenCreature, [{ card: henge }]), false);
    assert.equal(shouldTheGreatHengeTrigger(henge, [{ card: henge }]), false);
});

test('The Great Henge tap ability produces GG and gains 2 life', () => {
    assert.deepEqual(getTapAbilityMana(henge), { G: 2 });
    assert.equal(getTapAbilityLifeGain(henge), 2);

    const solRing = card({
        name: 'Sol Ring',
        type_line: 'Artifact',
        oracle_text: '{T}: Add {C}{C}.',
    });
    assert.deepEqual(getTapAbilityMana(solRing), { C: 2 });

    const upkeepLife = card({
        oracle_text: 'At the beginning of your upkeep, you gain 2 life.',
    });
    assert.equal(getTapAbilityLifeGain(upkeepLife), 0);
});
