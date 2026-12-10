import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import type { MatchView } from '../types/match';
import { emoteText, type SeatEmote } from './emotes';

const MAX_BACKOFF_MS = 10_000;
/**
 * Stream views are shown at least this far apart, so a burst of moves (a bot's whole turn) plays out step by step
 * and each animation can finish. A long backlog catches up at the faster pace.
 */
const PACE_MS = 1100;
const CATCH_UP_PACE_MS = 380;
const BACKLOG = 24;
/** How long the seat's own answer waits for the engine's steps before it, when the stream has not brought them yet. */
const STEP_GRACE_MS = 250;
const OWN_STEP_PACE_MS = 700;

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
    /** The latest emote a seat sent, with a key that changes on every one, even the same emote twice. */
    emote: (SeatEmote & { key: number }) | null;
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
    const [emote, setEmote] = useState<(SeatEmote & { key: number }) | null>(null);
    const seen = useRef<{ matchId: string; revision: number; frame: number; finished: boolean } | null>(null);

    const queue = useRef<MatchView[]>([]);
    const shownAt = useRef(0);
    const drainTimer = useRef<number | undefined>(undefined);
    const holdUntil = useRef(0);
    /** The frame of the seat's own answer while it waits behind the steps before it. */
    const ownFrame = useRef(0);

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
        // Steps before the seat's own answer play quicker, so its next prompt is not held long.
        const owed = queue.current[0].frame <= ownFrame.current;
        const pace = queue.current.length > BACKLOG ? CATCH_UP_PACE_MS : owed ? OWN_STEP_PACE_MS : PACE_MS;
        const wait = Math.max(0, shownAt.current + pace - performance.now(), holdUntil.current - performance.now());
        drainTimer.current = window.setTimeout(() => {
            drainTimer.current = undefined;
            const next = queue.current.shift();
            if (next) show(next, false);
            schedule();
        }, wait);
    }, [show]);

    /**
     * A view the seat asked for (its own choice, a refetch) is shown at once; queued older views are dropped. When the
     * engine published steps between the shown view and this one (the combat after declaring attackers, a bot's reply),
     * it waits its turn behind them instead, so those steps and their animations still play.
     */
    const apply = useCallback(
        (view: MatchView) => {
            const last = seen.current;
            if (
                last &&
                last.matchId === view.match_id &&
                view.revision > last.revision &&
                view.frame > last.frame + 1
            ) {
                queue.current = [
                    ...queue.current.filter(
                        (queued) => queued.match_id === view.match_id && queued.frame !== view.frame,
                    ),
                    view,
                ].sort((a, b) => a.frame - b.frame);
                // The stream may still be bringing the steps before this view: give them a moment to arrive.
                holdUntil.current = performance.now() + STEP_GRACE_MS;
                ownFrame.current = view.frame;
                window.clearTimeout(drainTimer.current);
                drainTimer.current = undefined;
                schedule();
                return;
            }
            queue.current = queue.current.filter(
                (queued) =>
                    queued.match_id === view.match_id &&
                    (queued.revision > view.revision ||
                        (queued.revision === view.revision && queued.frame > view.frame)),
            );
            show(view, true);
        },
        [show, schedule],
    );

    /** A view from the stream waits its turn behind the ones before it, and before the seat's own answer if it is later. */
    const enqueue = useCallback(
        (view: MatchView) => {
            queue.current.push(view);
            queue.current.sort((a, b) => (a.match_id === b.match_id ? a.frame - b.frame : 0));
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
            source.addEventListener('emote', (event) => {
                try {
                    const sent = JSON.parse((event as MessageEvent<string>).data) as SeatEmote;
                    if (emoteText(sent.emote) === null) return;
                    setEmote((last) => ({ seat: sent.seat, emote: sent.emote, key: (last?.key ?? 0) + 1 }));
                } catch {
                    // A malformed emote is dropped; nothing depends on it.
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

    return { match, loaded, loadError, live, apply, refetch, emote };
}
