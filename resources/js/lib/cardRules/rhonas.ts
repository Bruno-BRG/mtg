import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';
import type { Card } from '../../types/mtg';

/**
 * Fanatic of Rhonas — {1}{G}, Creature — Snake Druid, 1/4 (Oracle):
 *   "{T}: Add {G}."
 *   "Ferocious — {T}: Add {G}{G}{G}{G}. Activate only if you control a
 *    creature with power 4 or greater."
 *   "Eternalize {2}{G}{G} ({2}{G}{G}, Exile this card from your graveyard:
 *    Create a token that's a copy of it, except it's a 4/4 black Zombie Snake
 *    Druid with no mana cost. Eternalize only as a sorcery.)"
 *
 * Every function is pure. It reports legality and the exact characteristics
 * produced; it never taps, spends, exiles or creates anything. Human and bot
 * callers share the same decisions.
 *
 * Integration contract:
 * - Mana: pass the permanent's `{ tapped, summoningSick }` state and every
 *   creature its controller controls, including the source. On a legal
 *   activation, add the returned `mana` to the shared pool and persist the
 *   returned `nextState`. Summoning sickness/Haste is caller-derived.
 * - Eternalize: pass the card's current `zone`, turn/phase/stack timing and
 *   the shared mana pool. On a legal activation, the caller pays `cost` with
 *   `payEternalizeCost`, exiles the card from the graveyard, and creates a
 *   token from `applyEternalizeCopy`.
 * - Power: pass effective power via `effectivePower` when layers or a
 *   characteristic-defining `*` power matter; otherwise numeric power plus
 *   +1/+1 counters is used and noncreatures count as 0.
 *
 * Not modelled (unsupported on purpose): continuous effects and layers,
 * characteristic-defining power, Haste detection, priority, costs other than
 * the printed ones, replacement effects, the stack, and actual zone changes.
 * A token is rejected by eternalize (tokens are not cards and cease to exist
 * outside the battlefield), even when its type line still shows Eternalize.
 */

/** The three catalog fields shared by every rule in this module. */
export type RhonasCard = Pick<Card, 'name' | 'type_line' | 'oracle_text'>;

export type FanaticManaMode = 'base' | 'ferocious';

export interface FanaticPermanentState {
    tapped: boolean;
    /** Caller-derived: true when summoning sickness applies (no Haste). */
    summoningSick?: boolean;
}

export interface ControlledCreature {
    card: Pick<Card, 'power' | 'type_line'>;
    /** +1/+1 counters (and other power counters) added to numeric power. */
    counters?: number;
    /**
     * Precomputed effective power. Wins over `card.power` and `counters`;
     * noncreatures are still ignored.
     */
    effectivePower?: number;
}

export type FanaticManaDenial =
    | 'unsupported_card'
    | 'unsupported_mode'
    | 'already_tapped'
    | 'summoning_sickness'
    | 'ferocious_not_active';

export const FANATIC_MANA_DENIAL_TEXT: Record<FanaticManaDenial, string> = {
    unsupported_card: 'This card does not have the supported Fanatic of Rhonas abilities.',
    unsupported_mode: 'Unknown Fanatic of Rhonas mana ability.',
    already_tapped: 'Fanatic of Rhonas is already tapped.',
    summoning_sickness: 'Summoning sickness prevents activating a tap ({T}) ability.',
    ferocious_not_active:
        'Ferocious requires a creature you control with power 4 or greater.',
};

export interface FanaticManaLegality {
    legal: boolean;
    reason?: FanaticManaDenial;
    /** Present when legal: a fresh object describing the produced mana. */
    mana?: Partial<ManaPool>;
}

export type FanaticManaActivation =
    | {
          ok: true;
          mode: FanaticManaMode;
          mana: Partial<ManaPool>;
          nextState: FanaticPermanentState;
      }
    | { ok: false; reason: FanaticManaDenial };

export interface FanaticManaActivationInput {
    card: RhonasCard;
    state: FanaticPermanentState;
    mode: FanaticManaMode;
    /** Every creature the activating player controls, including the source. */
    creatures: readonly ControlledCreature[];
}

export type EternalizeDenial =
    | 'unsupported_card'
    | 'not_in_graveyard'
    | 'token'
    | 'not_sorcery_timing'
    | 'insufficient_mana';

export const ETERNALIZE_DENIAL_TEXT: Record<EternalizeDenial, string> = {
    unsupported_card: 'This card does not have the supported Fanatic of Rhonas eternalize ability.',
    not_in_graveyard: 'Eternalize exiles the card from your graveyard.',
    token: 'A token is not a card and cannot be eternalized.',
    not_sorcery_timing:
        'Eternalize only as a sorcery: your turn, a main phase, with an empty stack.',
    insufficient_mana: 'Not enough mana to pay the eternalize cost.',
};

/** A fixed, non-hybrid eternalize cost, already split for payment. */
export interface EternalizeCost {
    raw: string;
    generic: number;
    colored: Partial<ManaPool>;
    total: number;
}

export interface EternalizeEligibility {
    legal: boolean;
    reason?: EternalizeDenial;
    /** Parsed printed cost; present whenever the card is supported. */
    cost?: EternalizeCost;
}

export interface EternalizeInput {
    card: RhonasCard;
    /** The card's current zone, e.g. `"graveyard"`, `"hand"`, `"battlefield"`. */
    zone: string;
    /** The card's current turn/phase/stack context. */
    isYourTurn: boolean;
    /** `"main1"` or `"main2"` when at sorcery speed. */
    phaseId: string;
    stackLength: number;
    manaPool: ManaPool;
    /** Set by the caller when the permanent is a token. */
    isToken?: boolean;
}

export interface EternalizeCopyOverrides {
    /** App marker in `type_line`; the rules object itself is a token. */
    isToken: true;
    name: string;
    type_line: string;
    mana_cost: '';
    cmc: 0;
    colors: 'B';
    color_identity: 'B';
    power: '4';
    toughness: '4';
}

export const FEROCIOUS_POWER_THRESHOLD = 4;

const BASE_FANATIC_MANA: Partial<ManaPool> = { G: 1 };
const FEROCIOUS_FANATIC_MANA: Partial<ManaPool> = { G: 4 };

const MANA_COLORS: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];
const COLORED_MANA: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G'];

const BASE_TAP_ADD = /^\s*\{T\}\s*:\s*Add\s+((?:\{[WUBRGC]\}\s*)+)\./i;
const FEROCIOUS_TAP_ADD = new RegExp(
    'Ferocious\\s*[—–-]\\s*\\{T\\}\\s*:\\s*Add\\s+((?:\\{[WUBRGC]\\}\\s*)+)\\.\\s*' +
        'Activate only if you control a creature with power (\\d+) or greater\\.',
    'i'
);
const ETERNALIZE_COST = /Eternalize\s+((?:\{[^}]+\})+)/i;
const ETERNALIZE_WORDING = /Eternalize\s+\{/i;
const TOKEN_TYPE = /\btoken\b/i;

function frontTypeLine(card: Pick<Card, 'type_line'>): string {
    return ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
}

function normalizeName(name: string | null | undefined): string {
    return (name ?? '').trim().toLowerCase();
}

function manaFromSymbols(payload: string): Partial<ManaPool> | null {
    const symbols = payload.match(/\{[WUBRGC]\}/gi);
    if (!symbols) return null;

    const leftover = payload.replace(/\{[WUBRGC]\}/gi, '').replace(/\s+/g, '');
    if (leftover.length > 0) return null;

    const mana: Partial<ManaPool> = {};
    for (const raw of symbols) {
        const color = raw.slice(1, -1).toUpperCase() as ManaColor;
        mana[color] = (mana[color] ?? 0) + 1;
    }
    return mana;
}

function findBaseTapMana(card: RhonasCard): Partial<ManaPool> | null {
    for (const line of (card.oracle_text || '').split(/\r?\n/)) {
        const match = line.match(BASE_TAP_ADD);
        if (!match) continue;
        return manaFromSymbols(match[1]);
    }
    return null;
}

function findFerociousMana(
    card: RhonasCard
): { mana: Partial<ManaPool>; threshold: number } | null {
    const match = (card.oracle_text || '').match(FEROCIOUS_TAP_ADD);
    if (!match) return null;

    const mana = manaFromSymbols(match[1]);
    const threshold = Number.parseInt(match[2], 10);
    if (!mana || !Number.isFinite(threshold)) return null;

    return { mana, threshold };
}

/** Name check only; use `isSupportedFanatic` before acting on a card. */
export function isFanaticOfRhonas(card: { name?: string | null }): boolean {
    return normalizeName(card.name) === 'fanatic of rhonas';
}

/** True when the Oracle text contains the printed Ferocious tap ability. */
export function hasFerociousAbility(card: { oracle_text?: string | null }): boolean {
    return FEROCIOUS_TAP_ADD.test(card.oracle_text || '');
}

/** True when the Oracle text contains an Eternalize cost. */
export function hasEternalizeAbility(card: { oracle_text?: string | null }): boolean {
    return ETERNALIZE_WORDING.test(card.oracle_text || '');
}

/**
 * A creature Fanatic of Rhonas whose printed Oracle text matches both tap
 * abilities and eternalize. Other cards are rejected rather than guessed at.
 */
export function isSupportedFanatic(card: RhonasCard): boolean {
    return (
        isFanaticOfRhonas(card) &&
        frontTypeLine(card).includes('creature') &&
        findBaseTapMana(card) !== null &&
        findFerociousMana(card)?.threshold === FEROCIOUS_POWER_THRESHOLD &&
        getEternalizeCost(card) !== null
    );
}

/** Exact mana of one printed tap ability. Returns a fresh object. */
export function getFanaticManaOutput(mode: FanaticManaMode): Partial<ManaPool> {
    return { ...(mode === 'ferocious' ? FEROCIOUS_FANATIC_MANA : BASE_FANATIC_MANA) };
}

/** Power threshold printed on the Ferocious ability, or null when unsupported. */
export function getFerociousPowerThreshold(card: RhonasCard): number | null {
    return findFerociousMana(card)?.threshold ?? null;
}

/** Effective power of one controlled creature; noncreatures are 0. */
export function getControlledPower(creature: ControlledCreature): number {
    if (!frontTypeLine(creature.card).includes('creature')) return 0;

    if (creature.effectivePower !== undefined) {
        const effective = Math.floor(creature.effectivePower);
        return Number.isFinite(effective) ? Math.max(0, effective) : 0;
    }

    const base = Number.parseInt(creature.card.power || '', 10);
    const counters = Math.max(0, Math.floor(creature.counters ?? 0));
    return Math.max(0, (Number.isFinite(base) ? base : 0) + counters);
}

export function getGreatestControlledPower(
    creatures: readonly ControlledCreature[]
): number {
    return creatures.reduce(
        (greatest, creature) => Math.max(greatest, getControlledPower(creature)),
        0
    );
}

/** Ferocious: a controlled creature with power threshold or greater. */
export function isFerociousActive(
    creatures: readonly ControlledCreature[],
    threshold = FEROCIOUS_POWER_THRESHOLD
): boolean {
    const needed = Math.max(0, Math.floor(threshold));
    if (!Number.isFinite(needed)) return false;
    return getGreatestControlledPower(creatures) >= needed;
}

function isSupportedManaMode(card: RhonasCard): boolean {
    return (
        isFanaticOfRhonas(card) &&
        frontTypeLine(card).includes('creature') &&
        findBaseTapMana(card) !== null &&
        findFerociousMana(card)?.threshold === FEROCIOUS_POWER_THRESHOLD
    );
}

/**
 * Legal activation check plus the exact output. `base` always produces {G};
 * `ferocious` produces {G}{G}{G}{G} only while the controller has a creature
 * with power 4 or greater. Both abilities tap the same permanent.
 */
export function canActivateFanaticMana(
    input: FanaticManaActivationInput
): FanaticManaLegality {
    const { card, state, mode, creatures } = input;

    if (mode !== 'base' && mode !== 'ferocious') {
        return { legal: false, reason: 'unsupported_mode' };
    }
    if (!isSupportedManaMode(card)) {
        return { legal: false, reason: 'unsupported_card' };
    }
    if (state.tapped) {
        return { legal: false, reason: 'already_tapped' };
    }
    if (state.summoningSick) {
        return { legal: false, reason: 'summoning_sickness' };
    }
    if (mode === 'ferocious') {
        const threshold = getFerociousPowerThreshold(card) ?? FEROCIOUS_POWER_THRESHOLD;
        if (!isFerociousActive(creatures, threshold)) {
            return { legal: false, reason: 'ferocious_not_active' };
        }
    }

    return { legal: true, mana: getFanaticManaOutput(mode) };
}

/**
 * Pure activation: on success returns the produced mana and the tapped state
 * the caller must persist. The input state is never mutated.
 */
export function activateFanaticMana(
    input: FanaticManaActivationInput
): FanaticManaActivation {
    const legality = canActivateFanaticMana(input);
    if (!legality.legal) {
        return { ok: false, reason: legality.reason ?? 'unsupported_card' };
    }

    return {
        ok: true,
        mode: input.mode,
        mana: legality.mana ?? getFanaticManaOutput(input.mode),
        nextState: { ...input.state, tapped: true },
    };
}

/** Parses the printed fixed eternalize cost. Returns null when unsupported. */
export function getEternalizeCost(card: {
    oracle_text?: string | null;
}): EternalizeCost | null {
    const match = (card.oracle_text || '').match(ETERNALIZE_COST);
    if (!match) return null;

    const raw = match[1];
    const tokens = raw.match(/\{[^}]+\}/g) ?? [];
    if (tokens.length === 0) return null;

    let generic = 0;
    const colored: Partial<ManaPool> = {};
    let coloredTotal = 0;

    for (const token of tokens) {
        const inner = token.slice(1, -1).trim().toUpperCase();
        if (/^\d+$/.test(inner)) {
            generic += Number.parseInt(inner, 10);
            continue;
        }
        if (inner === 'W' || inner === 'U' || inner === 'B' || inner === 'R' || inner === 'G' || inner === 'C') {
            colored[inner] = (colored[inner] ?? 0) + 1;
            coloredTotal += 1;
            continue;
        }
        // X, hybrid, phyrexian and snow costs are deliberately unsupported.
        return null;
    }

    return { raw, generic, colored, total: generic + coloredTotal };
}

/** Sorcery timing for eternalize: your turn, main phase, empty stack. */
export function isEternalizeSorceryTiming(input: {
    isYourTurn: boolean;
    phaseId: string;
    stackLength: number;
}): boolean {
    const phase = (input.phaseId || '').trim().toLowerCase();
    return (
        input.isYourTurn === true &&
        (phase === 'main1' || phase === 'main2') &&
        Math.max(0, Math.trunc(input.stackLength)) === 0
    );
}

/**
 * Spends an eternalize cost from a mana pool without mutating it. Colored
 * requirements are paid first; generic mana uses colorless then colored mana.
 * Returns the remaining pool, or null when the cost cannot be paid.
 */
export function payEternalizeCost(pool: ManaPool, cost: EternalizeCost): ManaPool | null {
    const remaining: ManaPool = {
        W: Math.max(0, pool.W || 0),
        U: Math.max(0, pool.U || 0),
        B: Math.max(0, pool.B || 0),
        R: Math.max(0, pool.R || 0),
        G: Math.max(0, pool.G || 0),
        C: Math.max(0, pool.C || 0),
    };

    for (const color of MANA_COLORS) {
        const needed = cost.colored[color] ?? 0;
        if (needed <= 0) continue;
        if (remaining[color] < needed) return null;
        remaining[color] -= needed;
    }

    let generic = Math.max(0, cost.generic);
    const colorlessUsed = Math.min(remaining.C, generic);
    remaining.C -= colorlessUsed;
    generic -= colorlessUsed;

    for (const color of COLORED_MANA) {
        if (generic <= 0) break;
        const used = Math.min(remaining[color], generic);
        remaining[color] -= used;
        generic -= used;
    }

    return generic === 0 ? remaining : null;
}

function isTokenTypeLine(typeLine: string | null | undefined): boolean {
    return TOKEN_TYPE.test(typeLine || '');
}

/**
 * Eternalize eligibility. Checks the supported card, token exclusion, the
 * graveyard zone, sorcery timing and payment. It does not move the card or
 * create the token.
 */
export function canEternalizeFanatic(input: EternalizeInput): EternalizeEligibility {
    const { card } = input;

    if (!isFanaticOfRhonas(card) || !hasEternalizeAbility(card)) {
        return { legal: false, reason: 'unsupported_card' };
    }

    const cost = getEternalizeCost(card);
    if (!cost) {
        return { legal: false, reason: 'unsupported_card' };
    }

    if (input.isToken === true || isTokenTypeLine(card.type_line)) {
        return { legal: false, reason: 'token', cost };
    }
    if ((input.zone || '').trim().toLowerCase() !== 'graveyard') {
        return { legal: false, reason: 'not_in_graveyard', cost };
    }
    if (!isEternalizeSorceryTiming(input)) {
        return { legal: false, reason: 'not_sorcery_timing', cost };
    }
    if (!payEternalizeCost(input.manaPool, cost)) {
        return { legal: false, reason: 'insufficient_mana', cost };
    }

    return { legal: true, cost };
}

function eternalizeTypeLine(typeLine: string | null | undefined): string {
    const front = ((typeLine || '').split('//')[0] ?? '').trim();
    const [left, right = ''] = front.split('—');
    const baseTypes = (left || 'Creature')
        .replace(/\btoken\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    const subtypes = right
        .split(/\s+/)
        .map((subtype) => subtype.trim())
        .filter((subtype) => subtype.length > 0 && subtype.toLowerCase() !== 'zombie');

    return `Token ${baseTypes || 'Creature'} — ${['Zombie', ...subtypes].join(' ')}`;
}

/**
 * Exact copy overrides for the eternalized token: a 4/4 black Zombie Snake
 * Druid with no mana cost. Name, Oracle text and keywords are copied, as the
 * token is a copy of the card. `type_line` carries the app's `Token` marker.
 */
export function getEternalizeTokenOverrides(
    source: Pick<Card, 'name' | 'type_line'>
): EternalizeCopyOverrides {
    return {
        isToken: true,
        name: source.name,
        type_line: eternalizeTypeLine(source.type_line),
        mana_cost: '',
        cmc: 0,
        colors: 'B',
        color_identity: 'B',
        power: '4',
        toughness: '4',
    };
}

/**
 * Returns a new card view for the eternalized token. The source card is not
 * mutated; abilities, name and lore stay copied while the overrides above are
 * applied.
 */
export function applyEternalizeCopy(source: Card): Card {
    const overrides = getEternalizeTokenOverrides(source);

    return {
        ...source,
        type_line: overrides.type_line,
        mana_cost: overrides.mana_cost,
        cmc: overrides.cmc,
        colors: overrides.colors,
        color_identity: overrides.color_identity,
        power: overrides.power,
        toughness: overrides.toughness,
    };
}
