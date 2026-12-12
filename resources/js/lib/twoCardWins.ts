import raw from '../../../backend/src/main/resources/bracket/two-card-wins.txt?raw';
import type { ComboDefinition } from './deckAnalytics';

/**
 * Parses the shared combo list: one "A | B | results" line each, generated from Commander Spellbook by
 * tools/bracket/build-two-card-wins.mjs. Loaded on demand by deckAnalytics, never by the main bundle.
 */
export function parseTwoCardWins(): ComboDefinition[] {
    return raw
        .split(/\r?\n/)
        .filter((line) => line.trim() !== '')
        .map((line) => {
            const [a = '', b = '', results = ''] = line.split(' | ');
            return {
                name: `${a.trim()} + ${b.trim()}`,
                cards: [a.trim(), b.trim()],
                description: results.trim() || 'Wins the game.',
            };
        });
}
