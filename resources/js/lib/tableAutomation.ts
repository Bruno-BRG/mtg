import type { StackItem } from '../types/match';

/**
 * The phase stops a person chose, kept on this device per account so every new match starts with them. Null when the
 * person never set one: the table then keeps the engine's own stops. The engine still holds the stops of a running
 * match; the page only asks it to match these through the set_stop options it offers.
 */
export function readSavedStops(userId: number | null): Set<string> | null {
    try {
        const raw = localStorage.getItem(stopsKey(userId));
        if (raw === null) return null;
        const ids: unknown = JSON.parse(raw);
        return Array.isArray(ids) ? new Set(ids.filter((id): id is string => typeof id === 'string')) : null;
    } catch {
        return null;
    }
}

export function saveStops(userId: number | null, stops: Set<string>): void {
    try {
        localStorage.setItem(stopsKey(userId), JSON.stringify([...stops]));
    } catch {
        // Private browsing may refuse storage; the stops then last for this page only.
    }
}

function stopsKey(userId: number | null): string {
    return `manaforge.stops.${userId ?? 'guest'}`;
}

/**
 * What an "always resolve" covers: one seat's ability or trigger from one card. The view names no ability apart from
 * its card, so a card with two triggers is covered by one yield.
 */
export function stackYieldKey(item: StackItem): string | null {
    return item.kind === 'spell' ? null : `${item.controller_seat}|${item.kind}|${item.name}`;
}
