import type { Card } from '../types/mtg';
import { shareOrigin } from './origin';

export type DraftKind = 'draft' | 'sealed';
export type DraftStatus = 'waiting' | 'drafting' | 'building';

export interface BoosterSet {
    code: string;
    name: string;
    released: string;
}

export interface DraftSummary {
    code: string;
    kind: DraftKind;
    set_name: string;
    status: DraftStatus;
    people: number;
    seats: number;
}

export interface DraftCard extends Pick<Card, 'name' | 'type_line'> {
    set_code: string;
    collector_number: string;
    /** Null for a card the catalog does not hold: only its name is known. */
    scryfall_id: string | null;
    mana_cost: string;
    cmc: number;
    colors: string;
    rarity: string;
}

export interface DraftPlayer {
    seat: number;
    name: string | null;
    bot: boolean;
    cards: number;
    packs: number;
    deck_ready: boolean;
}

/** Cards by their places in the pool, and how many of each basic land. */
export interface DraftBuild {
    main: number[];
    lands: Record<string, number>;
}

export interface DraftView {
    code: string;
    kind: DraftKind;
    set_code: string;
    set_name: string;
    status: DraftStatus;
    host: boolean;
    seat: number | null;
    round: number;
    rounds: number;
    players: DraftPlayer[];
    pack: DraftCard[];
    pool: DraftCard[];
    seconds_left: number | null;
    deck: (DraftBuild & { id: number; name: string }) | null;
    tables: { code: string; status: string; players: string[] }[];
}

export const BASIC_LANDS = [
    { name: 'Plains', color: 'W' },
    { name: 'Island', color: 'U' },
    { name: 'Swamp', color: 'B' },
    { name: 'Mountain', color: 'R' },
    { name: 'Forest', color: 'G' },
] as const;

export const LIMITED_DECK_SIZE = 40;

const COLOR_ORDER = ['W', 'U', 'B', 'R', 'G'];

/** One colour first, in the order of the wheel, then several colours, then none. */
function colorRank(card: DraftCard): number {
    const colors = COLOR_ORDER.filter((color) => card.colors.includes(color));
    if (colors.length === 0) return 6;
    return colors.length === 1 ? COLOR_ORDER.indexOf(colors[0]!) : 5;
}

/** The places of a pool's cards, by colour, then cost, then name, the way people lay out a pool. */
export function laidOut(pool: DraftCard[]): number[] {
    return pool
        .map((_, place) => place)
        .sort((a, b) => {
            const left = pool[a]!;
            const right = pool[b]!;
            return (
                colorRank(left) - colorRank(right) ||
                left.cmc - right.cmc ||
                left.name.localeCompare(right.name) ||
                a - b
            );
        });
}

/** The link that lets a friend take a seat in a pod. */
export function draftLink(code: string): string {
    return `${shareOrigin()}/drafts/${encodeURIComponent(code)}`;
}
