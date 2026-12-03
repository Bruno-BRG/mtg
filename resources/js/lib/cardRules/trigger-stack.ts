/**
 * Triggered-ability stack core (rules 603 and 405): events put triggers on a
 * pending list, triggers are put on the stack in APNAP order (the active
 * player's first, so theirs resolve last) and the stack resolves last in,
 * first out. Pure functions only: the engine owns the actual game state and
 * supplies `resolve`.
 *
 * Not modelled: choosing targets, intervening-if rechecks, copies, delayed
 * triggers, replacement effects, and the mana-ability exemption from the stack.
 * Callers that need those layer them on top of `StackEntry.data`.
 */

export interface PendingTrigger<T = unknown> {
    /** Player who controls the trigger. */
    controller: string;
    /** Stable id of the permanent or card that triggered. */
    source: string;
    /** Human-readable ability text for logs and the stack overlay. */
    label: string;
    /** Free-form payload the engine's resolver understands. */
    data: T;
    /**
     * Order the controller picked among their own simultaneous triggers
     * (lower is put on the stack first). Defaults to the order they triggered.
     */
    order?: number;
}

export interface StackEntry<T = unknown> extends PendingTrigger<T> {
    id: number;
}

export interface TriggerStack<T = unknown> {
    readonly entries: readonly StackEntry<T>[];
    readonly nextId: number;
}

export const EMPTY_STACK: TriggerStack = { entries: [], nextId: 1 };

/**
 * Seat order starting from the active player; the first seat is put on the
 * stack first and therefore resolves last.
 */
export function apnapOrder(players: readonly string[], active: string): string[] {
    const start = players.indexOf(active);
    if (new Set(players).size !== players.length) throw new Error('Player seats must be unique.');
    if (start === -1) throw new Error('Active player must be in the turn order.');
    return [...players.slice(start), ...players.slice(0, start)];
}

/** Puts every pending trigger on the stack in APNAP order. */
export function putTriggersOnStack<T>(
    stack: TriggerStack<T>,
    pending: readonly PendingTrigger<T>[],
    players: readonly string[],
    active: string,
): TriggerStack<T> {
    const seats = apnapOrder(players, active);
    const seatIndex = (controller: string) => {
        const index = seats.indexOf(controller);
        if (index === -1) throw new Error(`Trigger controller is not in turn order: ${controller}`);
        return index;
    };
    for (const trigger of pending) seatIndex(trigger.controller);
    const ordered = pending
        .map((trigger, arrival) => ({ trigger, arrival }))
        .sort(
            (a, b) =>
                seatIndex(a.trigger.controller) - seatIndex(b.trigger.controller) ||
                (a.trigger.order ?? a.arrival) - (b.trigger.order ?? b.arrival) ||
                a.arrival - b.arrival,
        );
    let nextId = stack.nextId;
    const added = ordered.map(({ trigger }) => ({ ...trigger, id: nextId++ }));
    return { entries: [...stack.entries, ...added], nextId };
}

/** The entry that resolves next (top of the stack), if any. */
export function topOfStack<T>(stack: TriggerStack<T>): StackEntry<T> | undefined {
    return stack.entries[stack.entries.length - 1];
}

export interface ResolveResult<T, S> {
    state: S;
    /** Triggers caused by this resolution; they go on the stack before the next one resolves. */
    triggered?: readonly PendingTrigger<T>[];
}

/**
 * Resolves the top entry with the engine's resolver. Triggers it causes are put
 * on the stack immediately in APNAP order, so they resolve before older entries.
 */
export function resolveTop<T, S>(
    stack: TriggerStack<T>,
    state: S,
    players: readonly string[],
    active: string,
    resolve: (entry: StackEntry<T>, state: S) => ResolveResult<T, S>,
): { stack: TriggerStack<T>; state: S; resolved: StackEntry<T> } | null {
    const entry = topOfStack(stack);
    if (!entry) return null;
    const result = resolve(entry, state);
    const remaining: TriggerStack<T> = { entries: stack.entries.slice(0, -1), nextId: stack.nextId };
    return {
        stack: putTriggersOnStack(remaining, result.triggered ?? [], players, active),
        state: result.state,
        resolved: entry,
    };
}

/** Resolves until the stack is empty. `limit` stops runaway trigger loops. */
export function resolveAll<T, S>(
    stack: TriggerStack<T>,
    state: S,
    players: readonly string[],
    active: string,
    resolve: (entry: StackEntry<T>, state: S) => ResolveResult<T, S>,
    limit = 1000,
): { stack: TriggerStack<T>; state: S; resolved: StackEntry<T>[]; truncated: boolean } {
    const resolved: StackEntry<T>[] = [];
    let current = { stack, state };
    while (current.stack.entries.length > 0) {
        if (resolved.length >= limit) return { ...current, resolved, truncated: true };
        const step = resolveTop(current.stack, current.state, players, active, resolve);
        if (!step) break;
        resolved.push(step.resolved);
        current = { stack: step.stack, state: step.state };
    }
    return { ...current, resolved, truncated: false };
}
