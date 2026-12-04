import type { Seat } from './match';

// Shapes follow docs/API.md (snake_case JSON).

export interface User {
    id: number;
    name: string;
    email: string;
    title: string;
    avatar_icon: string;
    avatar_color: string;
    default_sleeve: string;
    default_playmat: string;
    card_art_mode: CardArtMode;
    created_at: string;
    updated_at: string;
}

export interface Card {
    id: number;
    scryfall_id: string;
    name: string;
    mana_cost: string;
    cmc: number;
    type_line: string;
    oracle_text: string;
    flavor_text: string | null;
    colors: string;
    color_identity: string;
    power: string | null;
    toughness: string | null;
    loyalty: string | null;
    rarity: string;
    set_code: string;
    set_name: string;
    collector_number: string;
    artist: string;
    keywords: string;
}

export interface Deck {
    id: number;
    user_id: number;
    name: string;
    format: string;
    description: string;
    commander_name: string | null;
    color_identity: string;
    sleeve_style: string;
    playmat_style: string;
    is_public: boolean;
    created_at: string;
    updated_at: string;
}

/** Whether a deck follows the official rules of its own format. Null while the card database loads for a format with rules. */
export interface DeckLegality {
    legal: boolean;
    problems: string[];
}

export interface DeckSummary {
    deck: Deck;
    owner_name: string;
    total_cards: number;
    power: DeckPower;
    cover: DeckCover | null;
    legality: DeckLegality | null;
}

/** GET /api/decks/{id} */
export interface DeckDetail {
    deck: Deck;
    cards: DeckCardWithCard[];
    power: DeckPower;
    owner_name: string;
    can_edit: boolean;
    legality: DeckLegality | null;
}

export interface DeckCover {
    scryfall_id: string;
    name: string;
    is_commander: boolean;
}

export interface DeckPower {
    bracket: 1 | 2 | 3 | 4 | 5;
    label: string;
    score: number;
    game_changers: number;
    combos: number;
}

export interface DeckCardWithCard {
    id: number;
    deck_id: number;
    card_id: number;
    quantity: number;
    zone: 'commander' | 'mainboard' | 'sideboard' | 'maybeboard';
    finish: CardFinish;
    custom_art_seed: string | null;
    card: Card;
}

/** One row of GET /api/tables. `seats` is not in API.md yet; the lobby reads it when present. */
export interface GameTable {
    id: number;
    code: string;
    host_user_id: number | null;
    name: string;
    format: string;
    max_players: number;
    starting_life: number;
    status: string;
    seats?: Seat[];
    created_at: string;
    updated_at: string;
}

/**
 * How the table's newest match ended, until the next match starts. winner_seat and winner_name are null for a
 * draw, and an error means the match stopped before it finished.
 */
export interface LastMatch {
    status: 'finished' | 'error';
    winner_seat: number | null;
    winner_name: string | null;
}

/**
 * GET /api/tables/{code}. Every seat of the table is listed, filled or not. The invite token is sent to the
 * host only, so it is absent for everyone else.
 */
export interface TableState {
    table: GameTable;
    host_user_id: number | null;
    seats: Seat[];
    match_status: string | null;
    last_match: LastMatch | null;
    invite_token?: string | null;
}

export type CardArtMode = 'full' | 'framed';

export type CardFinish = 'standard' | 'foil' | 'gilded' | 'prismatic' | 'ghost' | 'nebula' | 'borderless';
