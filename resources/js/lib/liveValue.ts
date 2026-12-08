import { useSyncExternalStore } from 'react';

/** A value that changes many times a second, read by one small component instead of the page that sets it. */
export interface LiveValue<T> {
    set: (next: T | ((previous: T) => T)) => void;
    use: () => T;
}

/**
 * Keeps a fast-moving value (the pointer's aiming arrow, the card under the pointer) out of React state on the
 * table page. Setting it from a page's state would render the whole table on every pointer event; here only the
 * components that call `use` render, and at most once per frame.
 */
export function createLiveValue<T>(initial: T): LiveValue<T> {
    let current = initial;
    let frame = 0;
    const listeners = new Set<() => void>();

    const subscribe = (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };

    return {
        set(next) {
            const value = typeof next === 'function' ? (next as (previous: T) => T)(current) : next;
            if (Object.is(value, current)) return;
            current = value;
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                listeners.forEach((listener) => listener());
            });
        },
        use: () =>
            useSyncExternalStore(
                subscribe,
                () => current,
                () => initial,
            ),
    };
}
