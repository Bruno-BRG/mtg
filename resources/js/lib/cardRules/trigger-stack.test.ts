import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-ignore -- the explicit .ts extension is required at runtime under node --test.
import { EMPTY_STACK, apnapOrder, putTriggersOnStack, resolveAll, resolveTop } from './trigger-stack.ts';

const players = ['you', 'bot-1', 'bot-2'];
const trig = (controller: string, label: string, extra = {}) => ({
    controller,
    source: label,
    label,
    data: label,
    ...extra,
});

test('APNAP order starts with the active player and wraps around the table', () => {
    assert.deepEqual(apnapOrder(players, 'bot-1'), ['bot-1', 'bot-2', 'you']);
    assert.deepEqual(apnapOrder(players, 'you'), players);
});

test('rejects invalid turn orders and unknown trigger controllers', () => {
    assert.throws(() => apnapOrder(players, 'missing'), /Active player/);
    assert.throws(() => apnapOrder(['you', 'you'], 'you'), /unique/);
    assert.throws(() => putTriggersOnStack(EMPTY_STACK, [trig('missing', 'a')], players, 'you'), /controller/);
});

test('the active player puts triggers on the stack first, so they resolve last', () => {
    const stack = putTriggersOnStack(
        EMPTY_STACK,
        [trig('bot-2', 'c'), trig('you', 'a'), trig('bot-1', 'b')],
        players,
        'you',
    );
    assert.deepEqual(
        stack.entries.map((e: { label: string }) => e.label),
        ['a', 'b', 'c'],
    );
    const order: string[] = [];
    resolveAll(stack, null, players, 'you', (entry: { label: string }, state: null) => {
        order.push(entry.label);
        return { state };
    });
    assert.deepEqual(order, ['c', 'b', 'a']);
});

test('a controller can order their own simultaneous triggers', () => {
    const stack = putTriggersOnStack(
        EMPTY_STACK,
        [trig('you', 'first', { order: 2 }), trig('you', 'second', { order: 1 })],
        players,
        'you',
    );
    assert.deepEqual(
        stack.entries.map((e: { label: string }) => e.label),
        ['second', 'first'],
    );
});

test('triggers caused by a resolution resolve before older stack entries', () => {
    const stack = putTriggersOnStack(EMPTY_STACK, [trig('you', 'old')], players, 'you');
    const withNew = putTriggersOnStack(stack, [trig('you', 'parent')], players, 'you');
    const order: string[] = [];
    resolveAll(withNew, 0, players, 'you', (entry: { label: string }, state: number) => {
        order.push(entry.label);
        return entry.label === 'parent' ? { state: state + 1, triggered: [trig('you', 'child')] } : { state };
    });
    assert.deepEqual(order, ['parent', 'child', 'old']);
});

test('resolving an empty stack does nothing and a runaway loop is cut off', () => {
    assert.equal(
        resolveTop(EMPTY_STACK, 0, players, 'you', (_e: unknown, state: number) => ({ state })),
        null,
    );
    const loop = putTriggersOnStack(EMPTY_STACK, [trig('you', 'loop')], players, 'you');
    const result = resolveAll(
        loop,
        0,
        players,
        'you',
        (_e: unknown, state: number) => ({ state, triggered: [trig('you', 'loop')] }),
        5,
    );
    assert.equal(result.truncated, true);
    assert.equal(result.resolved.length, 5);
});

test('the input stack is never mutated', () => {
    const stack = putTriggersOnStack(EMPTY_STACK, [trig('you', 'a')], players, 'you');
    const snapshot = JSON.stringify(stack);
    resolveTop(stack, 0, players, 'you', (_e: unknown, state: number) => ({ state }));
    assert.equal(JSON.stringify(stack), snapshot);
});
