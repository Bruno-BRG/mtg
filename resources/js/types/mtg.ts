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
    image_art_crop?: string;
    image_normal?: string;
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

export interface DeckSummary {
    deck: Deck;
    owner_name: string;
    total_cards: number;
    power: DeckPower;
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
    zone: 'commander' | 'mainboard' | 'sideboard' | 'maybeboard' | string;
    finish: CardFinish;
    custom_art_seed: string | null;
    card: Card;
}

export interface GameTable {
    id: number;
    code: string;
    host_user_id: number | null;
    name: string;
    format: string;
    max_players: number;
    starting_life: number;
    status: string;
    turn_number: number;
    active_seat: number;
    current_phase: string;
    state_json: string;
    created_at: string;
    updated_at: string;
}

export type CardArtMode = 'full' | 'framed';

export type CardFinish =
    | 'standard'
    | 'foil'
    | 'gilded'
    | 'prismatic'
    | 'ghost'
    | 'nebula'
    | 'borderless';

export interface SharedPageProps {
    name: string;
    status: string | null;
    auth: {
        user: User | null;
    };
    flash?: {
        toast?: string;
    };
    [key: string]: unknown;
}
