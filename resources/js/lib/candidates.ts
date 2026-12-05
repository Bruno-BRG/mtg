import { api } from './api';
import type { Card } from '../types/mtg';

export type CandidateRole =
    | 'ramp'
    | 'draw'
    | 'removal'
    | 'wipes'
    | 'counters'
    | 'creature'
    | 'land'
    | 'basic'
    | 'upgrade'
    | 'theme';

export interface CandidateQuery {
    role: CandidateRole;
    /** Strategy keyword, for the `theme` role: a word that appears in the card's text. */
    theme?: string;
    /** Exact card names, for the `upgrade` role. */
    names?: string[];
    maxCmc?: number;
    limit?: number;
}

/**
 * Cards a deck could add, already inside its colour identity and without the cards it runs. The catalog search
 * matches names only, so deck building goes through this structured query instead.
 */
export async function fetchCandidates(deckId: number, query: CandidateQuery): Promise<Card[]> {
    const params = new URLSearchParams({ role: query.role, limit: String(query.limit ?? 120) });
    if (query.theme) {
        params.set('theme', query.theme);
    }
    if (query.names && query.names.length > 0) {
        params.set('names', query.names.join(','));
    }
    if (query.maxCmc !== undefined) {
        params.set('max_cmc', String(query.maxCmc));
    }
    const body = await api.get<{ data: Card[] }>(`/api/decks/${deckId}/candidates?${params.toString()}`);
    return body.data;
}
