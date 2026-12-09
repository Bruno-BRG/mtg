import { useEffect, useRef } from 'react';

const MAX_BACKOFF_MS = 15000;
const CHANNEL = 'manaforge-table-events';
const LOCK = 'manaforge-table-events-stream';

type Listener = (code: string | null) => void;

const listeners = new Set<Listener>();
let started = false;

function dispatch(code: string | null): void {
    listeners.forEach((listener) => listener(code));
}

/**
 * A browser lets a site hold only a handful of open connections (six over HTTP/1.1), and a stream never closes. If
 * every open tab held its own, a few tabs would use them all and ordinary requests, such as starting a match, would
 * wait forever. So one tab at a time holds the stream and hands each event to the others over a BroadcastChannel;
 * when that tab closes, the lock passes to another. A browser without Web Locks gives each tab its own stream.
 */
function start(): void {
    if (started) return;
    started = true;
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
    channel?.addEventListener('message', (event: MessageEvent<{ code: string | null }>) => {
        dispatch(event.data.code);
    });
    const publish = (code: string | null) => {
        dispatch(code);
        channel?.postMessage({ code });
    };

    if (channel && 'locks' in navigator) {
        // The tab that gets the lock holds the stream until it closes. A tab that takes over may have missed changes.
        let first = true;
        void navigator.locks.request(LOCK, () => {
            if (!first) publish(null);
            first = false;
            return new Promise<void>(() => hold(publish));
        });
        // The tab that waits for the lock learns of a takeover from the new holder's broadcast.
        return;
    }
    hold(dispatch);
}

/** Holds the stream open, reconnecting with a growing delay, and passes on each table code it hears. */
function hold(publish: Listener): void {
    let attempt = 0;
    let dropped = false;
    const connect = () => {
        const source = new EventSource('/api/tables/stream');
        source.onopen = () => {
            attempt = 0;
            if (dropped) publish(null);
            dropped = false;
        };
        source.addEventListener('table', (event) => {
            try {
                const body = JSON.parse((event as MessageEvent<string>).data) as { code?: string };
                publish(body.code ?? null);
            } catch {
                // A malformed frame is skipped; the next frame or a reconnect reloads the page.
            }
        });
        source.onerror = () => {
            dropped = true;
            source.close();
            const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt);
            attempt += 1;
            window.setTimeout(connect, delay);
        };
    };
    connect();
}

/**
 * Calls `onChange` with the table code whenever any table is created, changed, started or closed, so a page can
 * reload what it shows. With no code, the stream has just come back after a drop, and the page may have missed
 * changes: reload everything.
 */
export function useTableEvents(onChange: (code: string | null) => void): void {
    const handler = useRef(onChange);
    useEffect(() => {
        handler.current = onChange;
    }, [onChange]);

    useEffect(() => {
        const listener: Listener = (code) => handler.current(code);
        listeners.add(listener);
        start();
        return () => {
            listeners.delete(listener);
        };
    }, []);
}
