import type { MatchHistoryEntry } from '../types/match';
import { t } from './i18n';

/** The words the in-match result screen uses, so a past match reads the same way. */
export const RESULT_LABEL: Record<MatchHistoryEntry['result'], string> = {
    won: t('Victory'),
    lost: t('Defeat'),
    draw: t('Draw'),
    in_progress: t('In progress'),
    stopped: t('Stopped'),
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
