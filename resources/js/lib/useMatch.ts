import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import type { MatchView } from '../types/match';

const MAX_BACKOFF_MS = 10_000;
/**
 * Stream views are shown at least this far apart, so a burst of moves (a bot's whole turn) plays out step by step
 * and each animation can finish. A long backlog catches up at the faster pace.
 */
const PACE_MS = 1100;
const CATCH_UP_PACE_MS = 380;
const BACKLOG = 24;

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
    const seen = useRef<{ matchId: string; revision: number; frame: number; finished: boolean } | null>(null);

    const queue = useRef<MatchView[]>([]);
    const shownAt = useRef(0);
    const drainTimer = useRef<number | undefined>(undefined);

    const show = useCallback((view: MatchView, sameRevision: boolean) => {
        const last = seen.current;
        if (last && last.matchId === view.match_id) {
            if (view.revision < last.revision) return;
            // A step of the same revision is new only when it was published later.
            if (!sameRevision && view.revision === last.revision && view.frame <= last.frame) return;
        }
        seen.current = { matchId: view.match_id, revision: view.revision, frame: view.frame, finished: view.finished };
        shownAt.current = performance.now();
        setMatch(view);
    }, []);

    const schedule = useCallback(() => {
        if (drainTimer.current !== undefined || queue.current.length === 0) return;
        const pace = queue.current.length > BACKLOG ? CATCH_UP_PACE_MS : PACE_MS;
        const wait = Math.max(0, shownAt.current + pace - performance.now());
        drainTimer.current = window.setTimeout(() => {
            drainTimer.current = undefined;
            const next = queue.current.shift();
            if (next) show(next, false);
            schedule();
        }, wait);
    }, [show]);

    /** A view the seat asked for (its own choice, a refetch) is shown at once; queued older views are dropped. */
    const apply = useCallback(
        (view: MatchView) => {
            queue.current = queue.current.filter(
                (queued) =>
                    queued.match_id === view.match_id &&
                    (queued.revision > view.revision ||
                        (queued.revision === view.revision && queued.frame > view.frame)),
            );
            show(view, true);
        },
        [show],
    );

    /** A view from the stream waits its turn behind the ones before it. */
    const enqueue = useCallback(
        (view: MatchView) => {
            queue.current.push(view);
            schedule();
        },
        [schedule],
    );

    useEffect(() => () => window.clearTimeout(drainTimer.current), []);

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
                    enqueue(JSON.parse((event as MessageEvent<string>).data) as MatchView);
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
    }, [code, streaming, enqueue]);

    return { match, loaded, loadError, live, apply, refetch };
}
