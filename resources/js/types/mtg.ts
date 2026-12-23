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
    /** Present on visible match cards, to scope local deck cosmetics. */
    controller_seat?: number;
    id: number;
    scryfall_id: string;
    name: string;
    /** The name the printing carries instead of the card's own ("Pain Box"), on a search result found by it. */
    flavor_name?: string;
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
    /** What the deck's mainboard and commander cost in US dollars. unpriced counts the cards with no known price. */
    value: DeckValue | null;
}

export interface DeckValue {
    usd: number;
    unpriced: number;
}

/** GET /api/decks/{id} */
export interface DeckDetail {
    deck: Deck;
    cards: DeckCardWithCard[];
    power: DeckPower;
    owner_name: string;
    can_edit: boolean;
    legality: DeckLegality | null;
    value: DeckValue | null;
    /** The card the deck is pictured by: its commander, else a legendary creature, else its rarest card. */
    cover: DeckCover | null;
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
    /** The brackets and value (whole US dollars) a seated deck must keep to. Null is no limit. */
    bracket_min: number | null;
    bracket_max: number | null;
    max_deck_price: number | null;
    /** Each person's initial time bank in seconds for matches at this table. Null is no clock. */
    clock_seconds: number | null;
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
    /** The caller may watch this table's matches without a seat. Older servers leave this and watchers out. */
    watching?: boolean;
    /** The names of everyone who may watch, so the players know who can see their table. */
    watchers?: string[];
    invite_token?: string | null;
}

export type CardArtMode = 'full' | 'framed';

export type CardFinish = 'standard' | 'foil' | 'gilded' | 'prismatic' | 'ghost' | 'nebula' | 'borderless';

/** How a deck stands against a table's limits. problems is empty when the table accepts it. */
export interface DeckFit {
    bracket: number;
    bracket_label: string;
    value: DeckValue;
    problems: string[];
}

/** One card out of the deck and one card in, with why and what each costs. */
export interface TuneSwap {
    out: string;
    in: string;
    reason: string;
    out_price: number | null;
    in_price: number | null;
    out_scryfall_id: string | null;
    in_scryfall_id: string | null;
    /** How the new card serves the deck: "On plan: Tokens", "Same role: Spot removal". */
    fit: string;
    /** The new card's fit with the deck's plan, 0–100. */
    synergy: number;
}

/** POST /api/tables/{code}/tune: the swaps that make a deck fit the table. reached is false when they cannot. */
export interface TunePlan {
    before: DeckFit;
    after: DeckFit;
    swaps: TuneSwap[];
    reached: boolean;
    /** The plan the swaps keep to. */
    archetype: string;
    themes: string[];
}

export interface DeckThemeScore {
    id: string;
    label: string;
    blurb: string;
    cards: number;
    /** How strongly the deck leans on it, 0–100. */
    strength: number;
    commander: boolean;
    examples: string[];
    /** Cards that reward the theme. */
    payoffs: number;
    /** Cards that feed it. */
    enablers: number;
}

export interface DeckRoleStat {
    id: string;
    label: string;
    count: number;
    min: number;
    max: number;
    status: 'low' | 'ok' | 'high';
    cards: string[];
}

export interface DeckColorStat {
    color: string;
    pips: number;
    pip_share: number;
    sources: number;
    source_share: number;
    status: 'low' | 'ok' | 'high';
}

export interface DeckCardScore {
    name: string;
    scryfall_id: string | null;
    synergy: number;
    themes: string[];
    roles: string[];
}

/** GET /api/decks/{id}/profile: the deck read as a player reads one. */
export interface DeckProfile {
    archetype: string;
    archetype_blurb: string;
    themes: DeckThemeScore[];
    tribe: { type: string; creatures: number; payoffs: number } | null;
    roles: DeckRoleStat[];
    mana: {
        lands: number;
        land_min: number;
        land_max: number;
        nonlands: number;
        average_cmc: number;
        curve: number[];
        mana_rocks_and_dorks: number;
        colors: DeckColorStat[];
    };
    interaction: { total: number; cheap: number; instant_speed: number; rating: string };
    speed: { label: string; score: number; early_plays: number; fast_mana: number; tutors: number; detail: string };
    core: DeckCardScore[];
    weakest: DeckCardScore[];
    notes: { level: 'good' | 'tip' | 'warn'; text: string }[];
}
