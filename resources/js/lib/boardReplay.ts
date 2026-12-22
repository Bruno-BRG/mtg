import { useEffect, useState } from 'react';
import type { CardView, MatchView } from '../types/match';
import { api } from './api';
import type { TurnChances } from './matchAnalysis';

/**
 * The steps of a replay as the server packs them. A node is an object or a list whose own children are written as
 * [index of an earlier node], so whatever did not change between two steps is one node. steps are the root nodes, and
 * turns the chances the player had as each turn ended (none in a shared replay).
 */
interface PackedReplay {
    nodes: (Record<string, unknown> | unknown[])[];
    steps: number[];
    turns: TurnChances[];
}

/** How often to ask whether the replay is ready while the server plays the match again. */
const ASK_MS = 1000;

/**
 * The views of a packed replay. A card, player or log that did not change is the same object in both steps, so the
 * table redraws only what did, as it does in a live match.
 */
export function unpackReplay(packed: PackedReplay): MatchView[] {
    const built: unknown[] = [];
    const read = (value: unknown) => (Array.isArray(value) ? built[value[0] as number] : value);
    for (const node of packed.nodes) {
        if (Array.isArray(node)) {
            built.push(node.map(read));
            continue;
        }
        const out: Record<string, unknown> = {};
        for (const key of Object.keys(node)) out[key] = read(node[key]);
        built.push(out);
    }
    return packed.steps.map((root, index) => ({
        ...(built[root] as MatchView),
        revision: index,
        frame: index,
        prompt: null,
        waiting_seat: null,
        clock: null,
    }));
}

interface ReplaySteps {
    views: MatchView[] | null;
    turns: TurnChances[];
    /** Null until the server answers. */
    percent: number | null;
    error: unknown;
}

/** Loads a replay's steps, asking again while the match is still being played again. A null path loads nothing yet. */
export function useReplaySteps(path: string | null): ReplaySteps {
    const [views, setViews] = useState<MatchView[] | null>(null);
    const [turns, setTurns] = useState<TurnChances[]>([]);
    const [percent, setPercent] = useState<number | null>(null);
    const [error, setError] = useState<unknown>(null);
    useEffect(() => {
        const stop = new AbortController();
        let timer: number | undefined;
        setViews(null);
        setPercent(null);
        setError(null);
        if (path === null) return;
        const ask = async () => {
            try {
                const answer = await api.get<PackedReplay | { percent: number }>(path, stop.signal);
                if (stop.signal.aborted) return;
                if ('steps' in answer) {
                    setTurns(answer.turns);
                    setViews(unpackReplay(answer));
                    return;
                }
                setPercent(answer.percent);
                timer = window.setTimeout(() => void ask(), ASK_MS);
            } catch (failure) {
                if (!stop.signal.aborted) setError(failure);
            }
        };
        void ask();
        return () => {
            stop.abort();
            window.clearTimeout(timer);
        };
    }, [path]);
    return { views, turns, percent, error };
}

/** The first step of each turn, in order. What comes before turn 1 counts as its own start. */
export function turnStarts(views: MatchView[]): number[] {
    const starts: number[] = [];
    let turn = -1;
    views.forEach((view, index) => {
        if (view.turn !== turn) starts.push(index);
        turn = view.turn;
    });
    return starts;
}

/** The commander each seat began with, by seat. */
export function commandersOf(views: MatchView[]): Map<number, CardView> {
    const found = new Map<number, CardView>();
    for (const player of views[0]?.players ?? []) {
        const card = player.command.find((c) => c.commander);
        if (card) found.set(player.seat, card);
    }
    return found;
}

/** A step that only moves to another phase goes by quickly; one where something happened stays long enough to read. */
const QUICK_MS = 260;
const READ_MS = 1100;
/** The dice of the opening roll cover the table this long. */
const OPENING_MS = 3600;
/** A commander's entrance takes the table over, so its step waits for it to clear. */
const COMMANDER_MS = 2400;

function commandersInPlay(view: MatchView): number[] {
    return view.players.flatMap((player) => player.battlefield.filter((c) => c.commander).map((c) => c.id));
}

/** How long a step stays on the table at normal speed, by what changed from the one before it. */
export function stepMs(before: MatchView | undefined, view: MatchView): number {
    if (!before) return view.opening ? OPENING_MS : READ_MS;
    if (commandersInPlay(view).some((id) => !commandersInPlay(before).includes(id))) return COMMANDER_MS;
    const same = before.players === view.players && before.stack === view.stack && before.combat === view.combat;
    return same ? QUICK_MS : READ_MS;
}
