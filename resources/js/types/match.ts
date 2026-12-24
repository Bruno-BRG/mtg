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
    | 'pay_mana'
    /** Cards looked at in a library: sent elsewhere one answer at a time, then put in order. See docs/API.md. */
    | 'arrange'
    /** Venturing on: one `room` option per room the current one leads to. */
    | 'room'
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
    /** Several identical creatures at once; a defender and then a count follow. */
    | 'attack_pile'
    | 'block'
    | 'no_block'
    /** Several identical creatures block one attacker; the attacker and then a count follow. */
    | 'block_pile'
    /** Forge's blocking AI declares this seat's blocks; the person can still change them. */
    | 'auto_block'
    | 'room'
    | 'top'
    | 'bottom'
    | 'graveyard'
    | 'auto_pay'
    | 'pay_pool'
    | 'tap_mana'
    /** Takes back the latest step of a mana payment: a tap (card_id names the source) or floating mana spent. */
    | 'undo_mana'
    /** Solo playtest only: Forge's AI plays this seat until its next turn begins. Offered last, on the seat's own turn. */
    | 'autopilot'
    | 'full_control'
    | 'set_stop'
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
    /**
     * Public: a creature on the battlefield its controller has not controlled continuously since their most recent
     * turn began and that lacks haste. False in every other zone and for every non-creature.
     */
    summoning_sick: boolean;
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
    /** Goaded: it must attack each combat, and attack a player other than the one who goaded it if it can. */
    goaded: boolean;
    /** The creature its controller chose as their Ring-bearer. */
    ring_bearer: boolean;
    /** The permanent this Aura or Equipment is attached to. Null when attached to nothing or to a player, and off the battlefield. */
    attached_to: number | null;
    /**
     * The combat keywords the card has now, granted ones included (an Equipment's trample): flying, reach, trample,
     * first_strike, double_strike, deathtouch, lifelink, vigilance, haste, menace, hexproof, shroud, indestructible.
     */
    keywords: string[];
    /**
     * A player's commander, wherever it is. The command zone also holds the companion, emblems, The Ring and Forge's
     * effect cards, so the commander is found by this flag and never by its place.
     */
    commander: boolean;
}

/** One room of a dungeon: what it does and the rooms it leads to (empty for the last one). */
export interface DungeonRoom {
    name: string;
    text: string;
    next: string[];
}

export interface PlayerView {
    seat: number;
    name: string;
    life: number;
    hand_size: number;
    library_size: number;
    /** The viewing seat's own hand. Empty for an opponent, unless an effect reveals that hand to the viewer (Telepathy). */
    hand: CardView[];
    battlefield: CardView[];
    graveyard: CardView[];
    exile: CardView[];
    command: CardView[];
    /** Keys are mana symbols such as "R" or "C". */
    mana_pool: Record<string, number>;
    /** The top card of the library when an effect lets the viewer look at it; null otherwise. */
    library_top: CardView | null;
    /** The dungeon this player is venturing into and the room they are in; both null when there is none. */
    dungeon: string | null;
    dungeon_room: string | null;
    /** The dungeon's map, entrance first; empty outside a dungeon. Public. */
    dungeon_rooms: DungeonRoom[];
    /** How many times the Ring has tempted this player. */
    ring_level: number;
    /**
     * The life this player would have after the combat under way, with the blocks declared so far. Null while nothing
     * attacks them. The engine's prediction: show it, never compute it here.
     */
    combat_life: number | null;
    /** Each commander that has dealt combat damage to this player. Older servers leave it out. */
    commander_damage?: CommanderDamage[];
}

/** The combat damage one commander has dealt to a player this game. The player loses once damage reaches lethal. */
export interface CommanderDamage {
    card_id: number;
    name: string;
    scryfall_id: string | null;
    /** The seat whose commander it is, whoever controls it now. */
    owner_seat: number;
    damage: number;
    lethal: number;
}

/** Table-wide states every seat can see. */
export interface TableState {
    /** Null when nobody is the monarch. */
    monarch_seat: number | null;
    /** Null when nobody has the initiative. */
    initiative_seat: number | null;
    /** Null until day or night begins. */
    day_time: 'day' | 'night' | null;
}

export interface StackItem {
    name: string;
    scryfall_id: string | null;
    description: string;
    controller_seat: number;
    /** A spell cast, an ability activated, or a trigger that fired. */
    kind: 'spell' | 'ability' | 'trigger';
    /** What it is aimed at, by name; empty when it has no target. */
    targets: string[];
}

export interface OptionView {
    id: number;
    kind: OptionKind;
    label: string;
    /** CardView.id this option refers to, when there is one. */
    card_id: number | null;
    /**
     * The card itself, on every option that names a card the seat may see. A card looked at in a library (a dig, a
     * search, a scry) sits in no zone of the view, so this is the only way to draw it.
     */
    card: CardView | null;
    /** The seat's own permanents this answer would use: for auto_pay, the sources it would tap. Empty otherwise. */
    uses: number[];
}

/** One attacking creature in the combat under way: the seat it attacks and the creatures blocking it. */
export interface CombatLine {
    attacker_id: number;
    defender_seat: number;
    /** The planeswalker or battle it attacks; null when it attacks the player. */
    defender_card_id: number | null;
    blocker_ids: number[];
    /** The damage it deals to what it attacks if it stays unblocked, as the engine predicts it. */
    damage: number;
    /** The damage its blockers deal to it; 0 while unblocked. */
    blocker_damage: number;
}

/** A card, a seat or a stack item the table can point at. */
export interface TableAnchor {
    kind: 'card' | 'player' | 'stack';
    id: number;
}

export interface PromptView {
    prompt_id: number;
    revision: number;
    seat: number;
    kind: PromptKind;
    title: string;
    options: OptionView[];
    /**
     * True when the prompt really offers more options than `options` carries (a card-name choice): `options` is a
     * short default list and the rest are found through the search endpoint.
     */
    searchable: boolean;
    /** How many options the prompt really offers, including those not in `options`. */
    option_count: number;
    /** What the decision is about, on a choice such as "which attacker does this blocker block". */
    source?: TableAnchor | null;
    /** The card asking: on a target prompt, the spell or ability choosing its target. Null when none or hidden. */
    source_card: CardView | null;
    /** Progress on a choice made one pick at a time (discards, targets, modes, an order). Null on a single pick. */
    selection: PromptSelection | null;
    /**
     * Set when the prompt asks for one whole amount (damage to a blocker): a value in [min, max] may be typed,
     * and the table submits the already-offered option for it. Null or absent on every other prompt.
     */
    amount_bounds?: AmountBounds | null;
}

/** The whole amounts a prompt offers, one option per amount from min to max in steps of step. */
export interface AmountBounds {
    min: number;
    max: number;
    step: number;
}

export interface PromptSelection {
    /** Picks already made in this choice. */
    chosen: number;
    /** Picks the seat must make before it may confirm. */
    min: number;
    /** The most picks the seat can make; null when there is no limit. */
    max: number | null;
}

/**
 * A card whose static abilities or replacement effects are in force right now, each as its rules text says it. Abilities
 * about the card itself are left out. card_id is its CardView id when its zone is drawn.
 */
export interface EffectView {
    card_id: number;
    name: string;
    controller_seat: number;
    zone: 'battlefield' | 'command' | 'graveyard' | 'exile' | 'stack';
    texts: string[];
}

/** The seat number of a view sent to someone who watches the match without a seat. */
export const SPECTATOR = -1;

export interface MatchView {
    match_id: string;
    /**
     * The seat this view belongs to: its hand, its prompt and its opponents are relative to it. SPECTATOR for someone
     * who only watches, whose view holds no hand and no prompt.
     */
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
    /** The seat that owes the pending decision, whoever views it. Null while none is pending. */
    waiting_seat: number | null;
    /** The attackers while a combat is under way; empty otherwise. */
    combat: CombatLine[];
    /** What happened so far, oldest first: spells cast and resolved, damage, reveals. */
    log: LogLine[];
    /** How the first player was decided. Null for a match whose opening was not rolled (and before the roll). */
    opening: Opening | null;
    table: TableState;
    /** Cards the viewer can see whose abilities change the game right now. */
    effects: EffectView[];
    /** The viewer's own deck as the match began: each kind, its starting copies, and how many remain in the library. */
    decklist: DeckEntryView[];
    /**
     * The chess clocks, identical in every seat's view. Absent or disabled when the table set no clock.
     * Display only: expiry is the engine's alone.
     */
    clock?: ClockView | null;
    /**
     * The order this view was published in. The engine also publishes the steps of a turn it plays on its own (a bot's
     * land, spell, attack), which share one revision, so the frame tells them apart.
     */
    frame: number;
}

/** The chess clocks as the frame was published: its server instant, and each seat's bank remaining then. */
export interface ClockView {
    enabled: boolean;
    server_now_ms: number;
    seats: SeatClock[];
}

export interface SeatClock {
    seat: number;
    /** Milliseconds left in this seat's bank; null for a bot seat, which has none. */
    remaining_ms: number | null;
    /** True only for the seat that owes the pending decision, whose bank is draining. */
    running: boolean;
}

/** One kind of card in the viewer's own deck: its starting copies, and how many are still in the library. */
export interface DeckEntryView {
    name: string;
    scryfall_id: string | null;
    copies: number;
    in_library: number;
}

/** The d20 roll for who starts: one roll per seat (indexed by seat), the seat that won it, and who goes first once it chose. */
export interface Opening {
    rolls: number[];
    winner_seat: number;
    /** Null while the winner is still choosing to play or draw. */
    first_seat: number | null;
}

/** A seat of a match in the caller's history: its number, the name it played under, and whether a person held it. */
export interface MatchHistorySeat {
    seat: number;
    name: string;
    human: boolean;
}

/**
 * One of the caller's matches. result is won, lost or draw once the match is over, in_progress while it runs, and stopped
 * after an engine error. Only a finished match has a log to replay.
 */
export interface MatchHistoryEntry {
    match_id: string;
    table_code: string;
    created_at: string;
    status: string;
    your_seat: number;
    result: 'won' | 'lost' | 'draw' | 'in_progress' | 'stopped';
    seats: MatchHistorySeat[];
}

/** The player's level. device: the matches played on this phone, which the account does not count. */
export interface Progress {
    scope: 'account' | 'device';
    level: number;
    xp: number;
    xp_in_level: number;
    xp_for_next: number;
    won: number;
    lost: number;
    drawn: number;
}

/** What one finished match gave. */
export interface MatchProgress {
    gained: number;
    leveled_up: boolean;
    progress: Progress;
}

/** A match with the log from the caller's seat, oldest line first. */
export interface MatchReplay {
    match: MatchHistoryEntry;
    log: LogLine[];
}

/**
 * What a replay on the table tells about its match. A player's own carries share_token, the token of the match's link
 * while it is shared; it is absent from a shared replay and from a match played on the phone alone, which has no link.
 */
export interface ReplayInfo {
    match: Pick<MatchHistoryEntry, 'created_at' | 'seats'>;
    share_token?: string | null;
}

export interface LogLine {
    /** Forge's kind of entry: stack_add, stack_resolve, damage, life, land, combat, zone_change, information… */
    type: string;
    text: string;
    /** The card the line is about, when still visible to the viewer: hovering the line shows it. Null otherwise. */
    card_id?: number | null;
    /** How many identical lines this one stands for; 1 for an ordinary line. */
    count?: number;
}

/** How strongly a bot seat plays, weakest first. */
export const BOT_LEVELS = ['easy', 'medium', 'hard', 'expert'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

/**
 * One seat of a table. It holds a person (user_id and owner_name set), a bot (is_bot, named in owner_name), or nothing.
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
    /** The sleeve its cards show: a bot's own, or the seated deck's. */
    sleeve: string | null;
    /** The seated person's avatar; null for a bot or an open seat. Older servers leave these out. */
    avatar_icon?: string | null;
    avatar_color?: string | null;
}

/** A seat is filled when a person or the bot holds it. A match needs every seat filled and given a deck. */
export function seatFilled(seat: Seat): boolean {
    return seat.user_id !== null || seat.is_bot;
}
