import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import type { MatchView } from '../types/match';

const MAX_BACKOFF_MS = 10_000;

export interface MatchState {
    match: MatchView | null;
    /** True after the first GET /match has answered, with or without a match. */
    loaded: boolean;
    loadError: string | null;
    /** True while the SSE stream is open. */
    live: boolean;
    /** Takes a view from a choice or start response. Views older than the current revision are ignored. */
    apply: (view: MatchView) => void;
    /** Fetches the seat view again, e.g. after a 409. */
    refetch: () => Promise<void>;
}

/**
 * The seat's view of a table's match. Loads GET /match once, then follows
 * GET /match/stream from the current revision, reconnecting with backoff.
 */
export function useMatch(code: string, enabled = true): MatchState {
    const [match, setMatch] = useState<MatchView | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [live, setLive] = useState(false);
    const seen = useRef<{ matchId: string; revision: number; finished: boolean } | null>(null);

    const apply = useCallback((view: MatchView) => {
        const last = seen.current;
        if (last && last.matchId === view.match_id && view.revision < last.revision) return;
        seen.current = { matchId: view.match_id, revision: view.revision, finished: view.finished };
        setMatch(view);
    }, []);

    const refetch = useCallback(async () => {
        if (!enabled) {
            setLoadError(null);
            setLoaded(true);
            return;
        }
        try {
            const body = await api.get<{ match: MatchView | null }>(`/api/tables/${encodeURIComponent(code)}/match`);
            if (body.match) apply(body.match);
            setLoadError(null);
        } catch (failure) {
            setLoadError(errorMessage(failure, 'The match could not be loaded.'));
        } finally {
            setLoaded(true);
        }
    }, [code, enabled, apply]);

    useEffect(() => {
        void refetch();
    }, [refetch]);

    const streaming = match !== null;

    useEffect(() => {
        if (!streaming) return;
        let source: EventSource | null = null;
        let timer: number | undefined;
        let attempt = 0;
        let closed = false;

        const connect = () => {
            const since = seen.current?.revision ?? 0;
            const url = `/api/tables/${encodeURIComponent(code)}/match/stream?since=${since}`;
            source = new EventSource(url);
            source.onopen = () => {
                attempt = 0;
                setLive(true);
            };
            source.addEventListener('match', (event) => {
                try {
                    apply(JSON.parse((event as MessageEvent<string>).data) as MatchView);
                } catch {
                    // A malformed frame is skipped; the next frame or a reconnect brings the view back.
                }
            });
            source.onerror = () => {
                setLive(false);
                source?.close();
                source = null;
                if (closed || seen.current?.finished) return;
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
            setLive(false);
        };
    }, [code, streaming, apply]);

    return { match, loaded, loadError, live, apply, refetch };
}
