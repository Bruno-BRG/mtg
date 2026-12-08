import { useEffect, useRef } from 'react';

const MAX_BACKOFF_MS = 15000;

/**
 * Calls `onChange` with the table code whenever any table is created, changed, started or closed, so a page can
 * reload what it shows. With no code, the stream has just opened or come back after a drop, and the page may have
 * missed changes: reload everything. The stream reconnects on its own with a growing delay.
 */
export function useTableEvents(onChange: (code: string | null) => void): void {
    const handler = useRef(onChange);
    useEffect(() => {
        handler.current = onChange;
    }, [onChange]);

    useEffect(() => {
        let source: EventSource | null = null;
        let timer: number | undefined;
        let attempt = 0;
        let closed = false;
        let dropped = false;

        const connect = () => {
            source = new EventSource('/api/tables/stream');
            source.onopen = () => {
                attempt = 0;
                if (dropped) handler.current(null);
                dropped = false;
            };
            source.addEventListener('table', (event) => {
                try {
                    const body = JSON.parse((event as MessageEvent<string>).data) as { code?: string };
                    handler.current(body.code ?? null);
                } catch {
                    // A malformed frame is skipped; the next frame or a reconnect reloads the page.
                }
            });
            source.onerror = () => {
                dropped = true;
                source?.close();
                source = null;
                if (closed) return;
                const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt);
                attempt += 1;
                timer = window.setTimeout(connect, delay);
            };
        };

        connect();
        return () => {
            closed = true;
            window.clearTimeout(timer);
            source?.close();
        };
    }, []);
}
