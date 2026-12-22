import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';
import type { MatchView } from '../types/match';
import { emoteText, type SeatEmote } from './emotes';
import { forgetTurns, noteTurn } from './turnAlerts';
import { t } from './i18n';

const MAX_BACKOFF_MS = 10_000;
/** The first retry after a drop comes quickly; only a server that stays away is asked less and less often. */
const FIRST_RETRY_MS = 250;
/** A page hidden longer than this may hold a stream the network has dropped without a word, so it opens a new one. */
const STALE_HIDDEN_MS = 10_000;
/**
 * Stream views are shown at least this far apart, so a burst of moves (a bot's whole turn) plays out step by step.
 * Combat keeps room for its hits. A backlog catches up at the faster pace.
 */
const PACE_MS = 800;
const COMBAT_PACE_MS = 700;
const CATCH_UP_PACE_MS = 280;
const BACKLOG = 8;
/** The viewer knows what they just did: the steps of their own play barely wait. */
const OWN_STEP_PACE_MS = 280;
/** How long the seat's own answer waits for the engine's steps before it, when the stream has not brought them yet. */
const STEP_GRACE_MS = 250;

/** How long the view before `next` stays up. `owed` marks the steps that lead to the seat's own answer. */
function paceBefore(next: MatchView, waiting: number, owed: boolean): number {
    if (waiting > BACKLOG) return CATCH_UP_PACE_MS;
    if (next.combat.length > 0) return COMBAT_PACE_MS;
    const ownPlay = next.active_seat === next.seat && next.stack.every((item) => item.controller_seat === next.seat);
    return owed || ownPlay ? OWN_STEP_PACE_MS : PACE_MS;
}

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
    /** Lets go of a finished match, so the page shows the table's room until the next one starts. */
    leave: () => void;
    /** The latest emote a seat sent, with a key that changes on every one, even the same emote twice. */
    emote: (SeatEmote & { key: number }) | null;
}

/**
 * The seat's view of a table's match. Loads GET /match once, then follows
 * GET /match/stream, reconnecting with backoff.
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
        if (last && last.matchId !== view.match_id) {
            // A new match at the same table: the frames queued for the old one, and their pacing, no longer apply.
            queue.current = [];
            window.clearTimeout(drainTimer.current);
            drainTimer.current = undefined;
            holdUntil.current = 0;
            ownFrame.current = 0;
        } else if (last) {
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
        const pace = paceBefore(queue.current[0], queue.current.length, owed);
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
            noteTurn(code, view);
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
                const arrived = queue.current.filter((q) => q.frame > last.frame && q.frame < view.frame).length;
                const missing = arrived < view.frame - last.frame - 1;
                holdUntil.current = missing ? performance.now() + STEP_GRACE_MS : 0;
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
        [code, show, schedule],
    );

    /** A view from the stream waits its turn behind the ones before it, and before the seat's own answer if it is later. */
    const enqueue = useCallback(
        (view: MatchView) => {
            // Frames of another match are dropped: a new match numbers its own views from the start.
            queue.current = queue.current.filter((queued) => queued.match_id === view.match_id);
            queue.current.push(view);
            queue.current.sort((a, b) => a.frame - b.frame);
            // Nobody watches the steps of a hidden page, and a browser slows its timers down to a crawl: the newest
            // view takes over at once, so auto-pass keeps answering and the table is current on return.
            if (document.hidden) {
                const newest = queue.current[queue.current.length - 1];
                queue.current = [];
                window.clearTimeout(drainTimer.current);
                drainTimer.current = undefined;
                show(newest, false);
                return;
            }
            schedule();
        },
        [schedule, show],
    );

    const leave = useCallback(() => {
        queue.current = [];
        window.clearTimeout(drainTimer.current);
        drainTimer.current = undefined;
        seen.current = null;
        setMatch(null);
    }, []);

    useEffect(
        () => () => {
            window.clearTimeout(drainTimer.current);
            forgetTurns();
        },
        [],
    );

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
            setLoadError(errorMessage(failure, t('The match could not be loaded.')));
        } finally {
            setLoaded(true);
        }
    }, [code, enabled, apply]);

    useEffect(() => {
        void refetch();
    }, [refetch]);

    const streaming = match !== null;
    const matchId = match?.match_id ?? '';

    useEffect(() => {
        if (!streaming) return;
        let source: EventSource | null = null;
        let timer: number | undefined;
        let attempt = 0;
        let closed = false;
        let hiddenAt: number | null = null;
        let reconnected = false;

        const connect = () => {
            timer = undefined;
            // Every open asks for the current view. Steps of one choice share its revision, so resuming after the last
            // revision seen would skip a prompt published while the stream was down and leave the table waiting.
            let catchUp = reconnected;
            reconnected = true;
            source = new EventSource(`/api/tables/${encodeURIComponent(code)}/match/stream?since=-1&gzip=1`);
            source.onopen = () => {
                attempt = 0;
                setLive(true);
            };
            source.addEventListener('match', (event) => {
                try {
                    const view = JSON.parse((event as MessageEvent<string>).data) as MatchView;
                    // After a drop the first view is where the match stands now: shown at once, whatever its frame
                    // number, since a restarted server counts frames afresh.
                    if (catchUp) apply(view);
                    else {
                        noteTurn(code, view);
                        enqueue(view);
                    }
                    catchUp = false;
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
                const delay = Math.min(MAX_BACKOFF_MS, FIRST_RETRY_MS * 2 ** attempt);
                attempt += 1;
                timer = window.setTimeout(connect, delay);
            };
        };

        const reopen = () => {
            if (closed || seen.current?.finished) return;
            window.clearTimeout(timer);
            source?.close();
            attempt = 0;
            connect();
        };
        const onVisibility = () => {
            if (document.hidden) {
                hiddenAt = performance.now();
                return;
            }
            const away = hiddenAt === null ? 0 : performance.now() - hiddenAt;
            hiddenAt = null;
            if (source === null || away > STALE_HIDDEN_MS) reopen();
        };

        connect();
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('online', reopen);
        return () => {
            closed = true;
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('online', reopen);
            window.clearTimeout(timer);
            source?.close();
            setLive(false);
        };
    }, [code, streaming, matchId, enqueue, apply]);

    return { match, loaded, loadError, live, apply, refetch, leave, emote };
}
