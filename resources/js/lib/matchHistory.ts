import type { MatchHistoryEntry } from '../types/match';

/** The words the in-match result screen uses, so a past match reads the same way. */
export const RESULT_LABEL: Record<MatchHistoryEntry['result'], string> = {
    won: 'Victory',
    lost: 'Defeat',
    draw: 'Draw',
    in_progress: 'In progress',
    stopped: 'Stopped',
};

/** The names of the other seats, as the caller saw them. */
export function opponentsOf(entry: MatchHistoryEntry): string {
    return entry.seats
        .filter((seat) => seat.seat !== entry.your_seat)
        .map((seat) => seat.name)
        .join(', ');
}

/** Only a finished match keeps its log. */
export function hasLog(entry: MatchHistoryEntry): boolean {
    return entry.status === 'finished';
}
