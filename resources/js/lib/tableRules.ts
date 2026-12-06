import type { GameTable } from '../types/mtg';

export interface DeckLimits {
    min: number;
    max: number;
    price: number | null;
}

export function deckLimits(table: Pick<GameTable, 'bracket_min' | 'bracket_max' | 'max_deck_price'>): DeckLimits {
    return { min: table.bracket_min ?? 1, max: table.bracket_max ?? 5, price: table.max_deck_price ?? null };
}

export function hasLimits(limits: DeckLimits): boolean {
    return limits.min > 1 || limits.max < 5 || limits.price !== null;
}

/** The limits in words: "Brackets 2–3 · up to $150", or "Any deck". */
export function limitsLine(limits: DeckLimits): string {
    const parts: string[] = [];
    if (limits.min > 1 || limits.max < 5) {
        parts.push(limits.min === limits.max ? `Bracket ${limits.min}` : `Brackets ${limits.min}–${limits.max}`);
    }
    if (limits.price !== null) parts.push(`up to $${limits.price}`);
    return parts.length ? parts.join(' · ') : 'Any deck';
}

/** Whether a deck of this bracket and value fits. An unknown value is not held against it. */
export function fitsLimits(limits: DeckLimits, bracket: number | undefined, usd: number | null | undefined): boolean {
    if (bracket !== undefined && (bracket < limits.min || bracket > limits.max)) return false;
    if (limits.price !== null && usd !== null && usd !== undefined && usd > limits.price) return false;
    return true;
}

export function shortPrice(usd: number): string {
    return usd >= 100 ? `$${Math.round(usd)}` : `$${usd.toFixed(0)}`;
}
