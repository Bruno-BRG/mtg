import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';
import type { Card } from '../../types/mtg';

/**
 * Chosen-mana abilities, first batch:
 *   Arcane Signet    {T}: Add one mana of any color in your commander's color identity.
 *   Fellwar Stone    {T}: Add one mana of any color that a land an opponent controls could produce.
 *   Birds of Paradise Flying / {T}: Add one mana of any color.
 *
 * Every function here is pure. Given the catalog card view plus a minimal,
 * caller-supplied snapshot of the controlling seat's commander identity or the
 * opponents' lands, it reports the selectable colors and a legal activation.
 * Human and bot callers share the same functions.
 *
 * Integration contract:
 *   - Pass a `Card` from the catalog (it satisfies `ChosenManaCard`).
 *   - `commanderColorIdentity` is the controller's commander color identity as
 *     stored by the app ("WUB", "W,U,B", lowercase and separators are fine).
 *     Partner commanders must be passed as one unioned identity string.
 *   - `opponentLands` is a normalized snapshot: one entry per land an opponent
 *     controls, each listing every color that land could produce. The caller
 *     expands "any color" lands (Command Tower, City of Brass, ...) to all five
 *     colors and current-tap state must NOT hide colors: "could produce" is
 *     about the land's abilities, not whether it is currently tapped.
 *   - `enteredTurn === currentTurn` means the permanent entered this turn.
 *   - On a successful `activateChosenMana`, add `mana` to the shared pool and
 *     persist `nextState` (tapped). Inputs are never mutated.
 *
 * Unsupported on purpose: parsing arbitrary lands (the caller normalizes them),
 * lands restricted to spend-only mana, conditional/scale effects, replacement
 * effects, priority/timing, the stack, mana burn, multiple simultaneous
 * activations, and cards outside `SUPPORTED_CHOSEN_MANA_NAMES`. A supported
 * name whose Oracle text no longer matches its known ability is rejected
 * instead of guessed at.
 *
 * Module policy: `no_legal_color` is treated as a denial so a human or bot
 * never taps a source that would add nothing. Rules-wise the permanent could
 * still be tapped with no effect; this module deliberately does not model that
 * no-op.
 */

export type ChosenManaColor = 'W' | 'U' | 'B' | 'R' | 'G';

export type ChosenManaKey = 'arcane-signet' | 'fellwar-stone' | 'birds-of-paradise';

export type ChosenManaMode = 'commander-identity' | 'opponent-lands' | 'any-color';

/** The catalog fields needed to identify a chosen-mana source. */
export type ChosenManaCard = Pick<Card, 'name' | 'oracle_text' | 'type_line' | 'keywords'>;

export interface ChosenManaSource {
    key: ChosenManaKey;
    name: string;
    /** Creatures can be summoning sick; artifacts cannot. */
    kind: 'artifact' | 'creature';
    mode: ChosenManaMode;
}

/** One opponent land, reduced to the colors it could produce. */
export interface OpponentLandMana {
    /** May include 'C'; the ability asks for a color, so colorless is ignored. */
    colors: readonly ManaColor[];
}

export interface ChosenManaContext {
    /** Controller's commander color identity, e.g. "WUB" or "W,U,B". */
    commanderColorIdentity?: string | null;
    /** Lands opponents control; each lists the colors it could produce. */
    opponentLands?: readonly OpponentLandMana[];
}

export interface ChosenManaPermanentState {
    tapped: boolean;
    /** Turn counter when the permanent entered the battlefield. */
    enteredTurn: number;
    currentTurn: number;
}

export type ChosenManaDenial =
    | 'unsupported_card'
    | 'already_tapped'
    | 'summoning_sickness'
    | 'no_legal_color'
    | 'illegal_color';

export interface ChosenManaLegality {
    legal: boolean;
    reason?: ChosenManaDenial;
}

export type ChosenManaActivation =
    | {
          ok: true;
          color: ChosenManaColor;
          /** Fresh object on every call. */
          mana: Partial<ManaPool>;
          nextState: ChosenManaPermanentState;
      }
    | {
          ok: false;
          reason: ChosenManaDenial;
          legalColors: ChosenManaColor[];
      };

export const CHOSEN_MANA_DENIAL_TEXT: Record<ChosenManaDenial, string> = {
    unsupported_card: 'This card is not part of the supported chosen-mana batch.',
    already_tapped: 'This permanent is already tapped.',
    summoning_sickness: 'Summoning sickness prevents activating a tap ({T}) ability without Haste.',
    no_legal_color: 'No colored mana can be chosen for this source right now.',
    illegal_color: 'The chosen color is not one of this ability’s legal options.',
};

const COLOR_ORDER: readonly ChosenManaColor[] = ['W', 'U', 'B', 'R', 'G'];

interface RuleDefinition {
    key: ChosenManaKey;
    name: string;
    kind: 'artifact' | 'creature';
    mode: ChosenManaMode;
    /** Matched against a normalized, CRLF-free Oracle text. */
    pattern: RegExp;
}

const RULES: readonly RuleDefinition[] = [
    {
        key: 'arcane-signet',
        name: 'Arcane Signet',
        kind: 'artifact',
        mode: 'commander-identity',
        pattern: /(?:^|\n)\s*\{T\}\s*:\s*Add one mana of any color in your commander's color identity\.?\s*(?=\n|$)/i,
    },
    {
        key: 'fellwar-stone',
        name: 'Fellwar Stone',
        kind: 'artifact',
        mode: 'opponent-lands',
        pattern:
            /(?:^|\n)\s*\{T\}\s*:\s*Add one mana of any color that a land an opponent controls could produce\.?\s*(?=\n|$)/i,
    },
    {
        key: 'birds-of-paradise',
        name: 'Birds of Paradise',
        kind: 'creature',
        mode: 'any-color',
        pattern: /(?:^|\n)\s*\{T\}\s*:\s*Add one mana of any color\.?\s*(?=\n|$)/i,
    },
];

export const SUPPORTED_CHOSEN_MANA_NAMES: readonly string[] = RULES.map((rule) => rule.name);

function normalizeName(name: string): string {
    return (name || '').trim().toLowerCase();
}

function normalizeOracle(oracle: string): string {
    return (oracle || '').replace(/\r\n?/g, '\n').replace(/[’‘`]/g, "'");
}

function frontTypeLine(card: ChosenManaCard): string {
    return (card.type_line || '').split('//')[0].toLowerCase();
}

function isChosenManaColor(value: ManaColor): value is ChosenManaColor {
    return value === 'W' || value === 'U' || value === 'B' || value === 'R' || value === 'G';
}

/** Canonical-deduped colors from a stored color identity string. */
export function parseCommanderColorIdentity(identity?: string | null): ChosenManaColor[] {
    if (!identity) return [];

    const present = new Set(
        identity
            .toUpperCase()
            .split('')
            .filter((char): char is ChosenManaColor => isChosenManaColor(char as ManaColor)),
    );

    return COLOR_ORDER.filter((color) => present.has(color));
}

/** Returns the supported rule matching the card's name, type, and Oracle text. */
export function findChosenManaSource(card: ChosenManaCard): ChosenManaSource | null {
    const name = normalizeName(card.name);
    const rule = RULES.find((candidate) => normalizeName(candidate.name) === name);
    if (!rule) return null;

    if (!frontTypeLine(card).includes(rule.kind)) return null;
    if (!rule.pattern.test(normalizeOracle(card.oracle_text))) return null;

    return { key: rule.key, name: rule.name, kind: rule.kind, mode: rule.mode };
}

/**
 * The legal selectable colors for a supported card, in canonical WUBRG order.
 * Returns an empty array for unsupported cards or when the caller's state
 * offers no color.
 */
export function getChosenManaOptions(card: ChosenManaCard, context: ChosenManaContext = {}): ChosenManaColor[] {
    const source = findChosenManaSource(card);
    if (!source) return [];

    switch (source.mode) {
        case 'any-color':
            return [...COLOR_ORDER];

        case 'commander-identity':
            return parseCommanderColorIdentity(context.commanderColorIdentity);

        case 'opponent-lands': {
            const present = new Set<ChosenManaColor>();
            for (const land of context.opponentLands ?? []) {
                for (const color of land.colors ?? []) {
                    if (isChosenManaColor(color)) present.add(color);
                }
            }
            return COLOR_ORDER.filter((color) => present.has(color));
        }
    }
}

function hasHaste(card: ChosenManaCard): boolean {
    const keywords = (card.keywords || '').split(',').map((keyword) => keyword.trim().toLowerCase());
    if (keywords.includes('haste')) return true;

    return /(?:^|[\n,.;])\s*haste\b/i.test(card.oracle_text || '');
}

function isSummoningSick(source: ChosenManaSource, card: ChosenManaCard, state: ChosenManaPermanentState): boolean {
    if (source.kind !== 'creature') return false;
    if (hasHaste(card)) return false;
    return state.enteredTurn >= state.currentTurn;
}

/** Evaluates whether the tap ability can be activated at all right now. */
export function getChosenManaLegality(
    card: ChosenManaCard,
    state: ChosenManaPermanentState,
    context: ChosenManaContext = {},
): ChosenManaLegality {
    const source = findChosenManaSource(card);
    if (!source) return { legal: false, reason: 'unsupported_card' };
    if (state.tapped) return { legal: false, reason: 'already_tapped' };
    if (isSummoningSick(source, card, state)) {
        return { legal: false, reason: 'summoning_sickness' };
    }
    if (getChosenManaOptions(card, context).length === 0) {
        return { legal: false, reason: 'no_legal_color' };
    }
    return { legal: true };
}

/**
 * Pure activation for one chosen color. On success returns the single mana the
 * ability produces and the tapped state to persist. Denial priority is: card
 * support, tapped, summoning sickness, no legal color, then illegal choice.
 */
export function activateChosenMana(
    card: ChosenManaCard,
    state: ChosenManaPermanentState,
    context: ChosenManaContext,
    color: ChosenManaColor,
): ChosenManaActivation {
    const legalColors = getChosenManaOptions(card, context);
    const legality = getChosenManaLegality(card, state, context);

    if (!legality.legal) {
        return {
            ok: false,
            reason: legality.reason ?? 'unsupported_card',
            legalColors,
        };
    }

    if (!legalColors.includes(color)) {
        return { ok: false, reason: 'illegal_color', legalColors };
    }

    const mana: Partial<ManaPool> = {};
    mana[color] = 1;

    return {
        ok: true,
        color,
        mana,
        nextState: { ...state, tapped: true },
    };
}
