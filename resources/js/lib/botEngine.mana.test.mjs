import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
        return nextResolve(
            ['./cardRules/fixed-mana', './cardRules/chosen-mana', './cardRules/mana-activation', './mtgRules'].includes(
                specifier,
            )
                ? `${specifier}.ts`
                : specifier,
            context,
        );
    },
});
const { availableMana, createInitialOpponents, runBotStep } = await import('./botEngine.ts');
hooks.deregister();

const human = { name: 'Player', life: 40, alive: true, creatures: [] };
const rules = { commanderTaxStep: 2, commanderDamageLethal: 21 };
const ref = (key, uid = key) => ({ key, uid });
const permanent = (key, sick = false) => ({ ...ref(key), sick, tapped: false, counters: 0 });
function bot(overrides) {
    return {
        ...createInitialOpponents('commander', 40, 'mana-test')[0],
        landPlayed: true,
        battlefield: [],
        hand: [],
        command: [],
        ...overrides,
    };
}

const step = (opponent) => runBotStep([opponent], opponent.id, 'main1', human, rules, 2);

test('a bot preserves unused Sol Ring mana for the rest of its main phase', () => {
    const initial = bot({ battlefield: [permanent('Sol Ring')], hand: [ref('Sol Ring', 'second-ring')] });
    const first = step(initial);
    const afterCast = first.opponents[0];
    assert.equal(first.next, 'main1');
    assert.equal(afterCast.battlefield.find((p) => p.uid === 'Sol Ring').tapped, true);
    assert.equal(afterCast.floatingMana.C, 1);
    const pass = step(afterCast);
    assert.equal(pass.next, 'combat');
    assert.equal(pass.opponents[0].floatingMana.C, 0);
});

test('a sick Llanowar Elves does not contribute mana until it next untaps', () => {
    const initial = bot({ battlefield: [permanent('Llanowar Elves', true)] });
    assert.equal(availableMana(initial), 0);
    const untap = runBotStep([initial], initial.id, 'untap', human, rules, 3);
    assert.equal(availableMana(untap.opponents[0]), 1);
});

test('Sol Ring cannot pay for a blue spell and stays untapped', () => {
    const initial = bot({ battlefield: [permanent('Sol Ring')], hand: [ref('Brainstorm')] });
    const result = step(initial);
    assert.equal(result.next, 'combat');
    assert.equal(result.opponents[0].battlefield[0].tapped, false);
    assert.deepEqual(result.opponents[0].hand, initial.hand);
});

test('a bot uses Command Tower for blue rather than consuming colorless mana', () => {
    const initial = bot({
        battlefield: [permanent('Sol Ring'), permanent('Command Tower')],
        hand: [ref('Brainstorm')],
    });
    const result = step(initial);
    assert.equal(result.next, 'main1');
    assert.equal(result.opponents[0].graveyard[0].key, 'Brainstorm');
    assert.equal(result.opponents[0].battlefield.find((p) => p.key === 'Command Tower').tapped, true);
    assert.equal(result.opponents[0].battlefield.find((p) => p.key === 'Sol Ring').tapped, false);
});

test('a two-color land cannot pay both colored symbols of one spell', () => {
    const initial = bot({
        battlefield: [permanent('Sol Ring'), permanent('Steam Vents')],
        hand: [ref('Expressive Iteration')],
    });
    const result = step(initial);
    assert.equal(result.next, 'combat');
    assert.deepEqual(result.opponents[0].battlefield, initial.battlefield);
    assert.deepEqual(result.opponents[0].hand, initial.hand);
});

test('Arcane Signet chooses from its bot commander identity only', () => {
    const canCast = bot({ battlefield: [permanent('Arcane Signet')], hand: [ref('Brainstorm')] });
    assert.equal(step(canCast).opponents[0].graveyard[0].key, 'Brainstorm');
    const cannotCast = { ...canCast, commanderKey: 'Selvala, Heart of the Wilds' };
    assert.equal(step(cannotCast).next, 'combat');
    assert.equal(step(cannotCast).opponents[0].battlefield[0].tapped, false);
});

test('bots decline to pay life for a shock land rather than playing it untapped for free', () => {
    const initial = bot({ landPlayed: false, hand: [ref('Steam Vents'), ref('Brainstorm')] });
    const landDrop = step(initial).opponents[0];
    assert.equal(landDrop.battlefield[0].tapped, true);
    assert.equal(landDrop.life, initial.life);
    assert.equal(step(landDrop).next, 'combat');
});

test('Talisman of Impulse pays red for the bot and deals 1 damage to it', () => {
    const initial = bot({
        battlefield: [permanent('Command Tower'), permanent('Talisman of Impulse')],
        hand: [ref('Expressive Iteration')],
    });
    const result = step(initial).opponents[0];
    assert.equal(result.graveyard[0].key, 'Expressive Iteration');
    assert.equal(result.battlefield.find((p) => p.key === 'Talisman of Impulse').tapped, true);
    assert.equal(result.life, initial.life - 1);
});

test('a bot at 2 life will not pay Talisman damage and cannot cast the spell', () => {
    const initial = bot({
        life: 2,
        battlefield: [permanent('Command Tower'), permanent('Talisman of Impulse')],
        hand: [ref('Expressive Iteration')],
    });
    const result = step(initial);
    assert.equal(result.next, 'combat');
    assert.equal(result.opponents[0].life, 2);
    assert.deepEqual(result.opponents[0].battlefield, initial.battlefield);
});

test('Gruul Signet spends colorless mana first and keeps the leftover mana floating', () => {
    const initial = bot({
        battlefield: [permanent('Sol Ring'), permanent('Gruul Signet'), permanent('Command Tower')],
        hand: [ref('Expressive Iteration')],
    });
    const result = step(initial).opponents[0];
    assert.equal(result.graveyard[0].key, 'Expressive Iteration');
    for (const key of ['Sol Ring', 'Gruul Signet', 'Command Tower'])
        assert.equal(result.battlefield.find((p) => p.key === key).tapped, true, key);
    assert.deepEqual(result.floatingMana, { W: 0, U: 0, B: 0, R: 0, G: 1, C: 1 });
});

test('Gruul Signet cannot fund its own activation', () => {
    const initial = bot({ battlefield: [permanent('Gruul Signet')], hand: [ref('Expressive Iteration')] });
    const result = step(initial);
    assert.equal(result.next, 'combat');
    assert.deepEqual(result.opponents[0].battlefield, initial.battlefield);
});
