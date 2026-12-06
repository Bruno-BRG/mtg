// Forge match shapes from docs/API.md ("Match (Forge)") and the engine records in
// backend/src/main/java/com/manaforge/engine/api/EngineTypes.java. Keep both in step.

/** running: the engine is working. waiting: a prompt is pending. finished: game over. error: stopped. */
export type MatchStatus = 'running' | 'waiting' | 'finished' | 'error';

export type PromptKind =
    | 'priority'
    | 'target'
    | 'mode'
    | 'choose_card'
    | 'choose_player'
    | 'mulligan'
    | 'play_or_draw'
    | 'attackers'
    | 'blockers'
    | 'confirm'
    | 'other';

export type OptionKind =
    | 'pass'
    | 'pass_turn'
    | 'play_land'
    | 'cast'
    | 'activate'
    | 'target'
    | 'mode'
    | 'choose_card'
    | 'choose_player'
    | 'decline'
    | 'confirm'
    | 'keep'
    | 'mulligan'
    | 'play_first'
    | 'draw_first'
    | 'attack'
    | 'no_attack'
    | 'block'
    | 'no_block'
    | 'other';

/** A card as one seat may see it. Hidden cards are never sent; only sizes are. */
export interface CardView {
    id: number;
    name: string;
    set_code: string;
    collector_number: string;
    /** Null when the printing is not in the catalog. Images load by this id. */
    scryfall_id: string | null;
    type_line: string;
    tapped: boolean;
    face_down: boolean;
    /** Power and toughness as text, e.g. "2/3". Null for non-creatures. */
    stats: string | null;
    counters: string[];
    controller_seat: number;
    /** The printed rules text. Null when the card has none, and for a face-down card. */
    oracle_text: string | null;
    /** The cost, e.g. "{1}{G}". Null for a card with no cost, such as a land, and for a face-down card. */
    mana_cost: string | null;
    /** Colours as the catalog writes them, e.g. "W,R". Null when colourless, and for a face-down card. */
    colors: string | null;
}

export interface PlayerView {
    seat: number;
    name: string;
    life: number;
    hand_size: number;
    library_size: number;
    /** The viewing seat's own hand. Empty for the opponent. */
    hand: CardView[];
    battlefield: CardView[];
    graveyard: CardView[];
    exile: CardView[];
    command: CardView[];
    /** Keys are mana symbols such as "R" or "C". */
    mana_pool: Record<string, number>;
}

export interface StackItem {
    name: string;
    scryfall_id: string | null;
    description: string;
    controller_seat: number;
}

export interface OptionView {
    id: number;
    kind: OptionKind;
    label: string;
    /** CardView.id this option refers to, when there is one. */
    card_id: number | null;
}

export interface PromptView {
    prompt_id: number;
    revision: number;
    seat: number;
    kind: PromptKind;
    title: string;
    options: OptionView[];
}

export interface MatchView {
    match_id: string;
    /** The seat this view belongs to: its hand, its prompt and its opponents are relative to it. */
    seat: number;
    revision: number;
    turn: number;
    phase: string;
    active_seat: number;
    finished: boolean;
    winner_seat: number | null;
    status: MatchStatus;
    forge_revision: string;
    players: PlayerView[];
    stack: StackItem[];
    /** Null unless the viewing seat owes a decision. */
    prompt: PromptView | null;
}

/** How strongly a bot seat plays, weakest first. */
export const BOT_LEVELS = ['easy', 'medium', 'hard', 'expert'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

/**
 * One seat of a table. It holds a person (user_id and owner_name set), the Forge bot (is_bot), or nothing.
 * Seat 0 belongs to the host. A table has two to four seats. bot_level is set for a bot seat only.
 */
export interface Seat {
    seat: number;
    user_id: number | null;
    deck_id: number | null;
    deck_name: string | null;
    owner_name: string | null;
    is_bot: boolean;
    bot_level: BotLevel | null;
}

/** A seat is filled when a person or the bot holds it. A match needs every seat filled and given a deck. */
export function seatFilled(seat: Seat): boolean {
    return seat.user_id !== null || seat.is_bot;
}
