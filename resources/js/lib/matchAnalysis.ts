import type { LogLine, MatchHistoryEntry } from '../types/match';

/** The chances of every seat (percent, by seat) as a turn ended, the way the replay's own player could judge them. */
export interface TurnChances {
    turn: number;
    chances: number[];
}

/** One point of the match: the player's chance to win once that turn was over. */
export interface ChancePoint {
    /** 0 is before the first turn. */
    turn: number;
    percent: number;
    /** How the match ended, not an estimate. */
    final: boolean;
}

/** A turn that moved the player's chance a lot, with what the log says happened in it. */
export interface TurningPoint {
    point: ChancePoint;
    before: number;
    plays: LogLine[];
}

/** A smaller swing is ordinary play. */
const SWING = 10;
const MOST_TURNS = 4;
const MOST_PLAYS = 5;
const PLAYS = ['stack_add', 'combat', 'damage', 'life'];

/** The player's chance through the match, from even odds to how it ended. */
export function chancePoints(match: MatchHistoryEntry, turns: TurnChances[], lastTurn: number): ChancePoint[] {
    const seat = match.your_seat;
    const points: ChancePoint[] = [{ turn: 0, percent: Math.round(100 / match.seats.length), final: false }];
    for (const { turn, chances } of turns) points.push({ turn, percent: chances[seat], final: false });
    if (match.result === 'won' || match.result === 'lost') {
        points.push({ turn: lastTurn, percent: match.result === 'won' ? 100 : 0, final: true });
    }
    return points;
}

/** The turns with the largest swings, in the order they were played. */
export function turningPoints(points: ChancePoint[], log: LogLine[]): TurningPoint[] {
    const byTurn = playsByTurn(log);
    return points
        .slice(1)
        .map((point, index) => ({ point, before: points[index].percent, plays: byTurn.get(point.turn) ?? [] }))
        .filter(({ point, before }) => Math.abs(point.percent - before) >= SWING)
        .sort((a, b) => Math.abs(b.point.percent - b.before) - Math.abs(a.point.percent - a.before))
        .slice(0, MOST_TURNS)
        .sort((a, b) => a.point.turn - b.point.turn || Number(a.point.final) - Number(b.point.final));
}

function playsByTurn(log: LogLine[]): Map<number, LogLine[]> {
    const turns = new Map<number, LogLine[]>();
    let turn = 0;
    for (const line of log) {
        if (line.type === 'turn') {
            turn = Number(/\d+/.exec(line.text)?.[0] ?? turn);
        } else if (PLAYS.includes(line.type)) {
            const plays = turns.get(turn) ?? [];
            if (plays.length < MOST_PLAYS) plays.push(line);
            turns.set(turn, plays);
        }
    }
    return turns;
}
