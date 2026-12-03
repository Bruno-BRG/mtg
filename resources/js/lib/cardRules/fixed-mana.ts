import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';
import type { Card } from '../../types/mtg';

/**
 * Fixed mana abilities, first batch:
 *   Sol Ring        {T}: Add {C}{C}.
 *   Llanowar Elves  {T}: Add {G}.
 *   Elvish Mystic   {T}: Add {G}.
 *   Fyndhorn Elves  {T}: Add {G}.
 *
 * Every function here is pure: given the catalog card view and a permanent's
 * minimal turn state, it reports legality and the mana the ability produces.
 * Human and bot callers share the same functions.
 *
 * Integration contract:
 *   - Pass a `Card` from the catalog (it satisfies `FixedManaCard`) and the
 *     permanent's `{ tapped, enteredTurn, currentTurn }` state.
 *   - On a successful `activateFixedMana`, add `mana` to the shared pool and
 *     replace the permanent's stored state with `nextState` (tapped). The input
 *     state object is never mutated.
 *   - `enteredTurn === currentTurn` means the permanent entered this turn.
 *
 * Not modelled (unsupported on purpose): mana abilities that cost mana or tap
 * other permanents, "add one mana of any color", choice/"or" abilities,
 * conditional or scaling output, land mana abilities, replacement effects,
 * priority/timing, and the stack. Cards outside `SUPPORTED_FIXED_MANA_NAMES`
 * are rejected rather than guessed at, including when a supported name has
 * Oracle text that no longer matches its fixed tap ability.
 */

export type FixedManaKey = 'sol-ring' | 'llanowar-elves' | 'elvish-mystic' | 'fyndhorn-elves';

/** The four catalog fields needed to identify and price a fixed-mana source. */
export type FixedManaCard = Pick<Card, 'name' | 'oracle_text' | 'type_line' | 'keywords'>;

export interface FixedManaPermanentState {
    tapped: boolean;
    /** Turn counter when the permanent entered the battlefield. */
    enteredTurn: number;
    currentTurn: number;
}

export interface FixedManaSource {
    key: FixedManaKey;
    name: string;
    /** Creatures can be summoning sick; artifacts cannot. */
    kind: 'artifact' | 'creature';
    /** Fresh object on every read. */
    mana: Partial<ManaPool>;
}

export type FixedManaDenial = 'unsupported_card' | 'already_tapped' | 'summoning_sickness';

export interface FixedManaLegality {
    legal: boolean;
    reason?: FixedManaDenial;
}

export type FixedManaActivation =
    | { ok: true; mana: Partial<ManaPool>; nextState: FixedManaPermanentState }
    | { ok: false; reason: FixedManaDenial };

export const FIXED_MANA_DENIAL_TEXT: Record<FixedManaDenial, string> = {
    unsupported_card: 'This card is not part of the supported fixed-mana batch.',
    already_tapped: 'This permanent is already tapped.',
    summoning_sickness: 'Summoning sickness prevents activating a tap ({T}) ability without Haste.',
};

interface RuleDefinition {
    key: FixedManaKey;
    name: string;
    kind: 'artifact' | 'creature';
}

const RULES: readonly RuleDefinition[] = [
    { key: 'sol-ring', name: 'Sol Ring', kind: 'artifact' },
    { key: 'llanowar-elves', name: 'Llanowar Elves', kind: 'creature' },
    { key: 'elvish-mystic', name: 'Elvish Mystic', kind: 'creature' },
    { key: 'fyndhorn-elves', name: 'Fyndhorn Elves', kind: 'creature' },
];

export const SUPPORTED_FIXED_MANA_NAMES: readonly string[] = RULES.map((rule) => rule.name);

const TAP_ADD_PREFIX = /^\s*\{T\}\s*:\s*Add\s+(.+)$/i;
const ONLY_FIXED_SYMBOLS = /^(?:\{(?:W|U|B|R|G|C)\}\s*)+$/i;
const FIXED_SYMBOL = /\{(W|U|B|R|G|C)\}/gi;

function normalizeName(name: string): string {
    return name.trim().toLowerCase();
}

function frontTypeLine(card: FixedManaCard): string {
    return (card.type_line || '').split('//')[0].toLowerCase();
}

/**
 * Parses the single fixed "Add" payload of a tap ability. Returns null for
 * anything variable ("or", non-mana text, multiple abilities with choices) so
 * the caller treats the card as unsupported instead of inventing output.
 */
function parseFixedTapMana(oracle: string): Partial<ManaPool> | null {
    for (const line of oracle.split(/\r?\n/)) {
        const match = line.match(TAP_ADD_PREFIX);
        if (!match) continue;

        const payload = match[1].trim().replace(/\.$/, '').trim();
        if (!ONLY_FIXED_SYMBOLS.test(payload)) return null;

        const mana: Partial<ManaPool> = {};
        for (const raw of payload.match(FIXED_SYMBOL) ?? []) {
            const color = raw.slice(1, -1).toUpperCase() as ManaColor;
            mana[color] = (mana[color] ?? 0) + 1;
        }
        return Object.keys(mana).length > 0 ? mana : null;
    }

    return null;
}

function hasHaste(card: FixedManaCard): boolean {
    const keywords = (card.keywords || '').split(',').map((keyword) => keyword.trim().toLowerCase());
    if (keywords.includes('haste')) return true;

    return /(?:^|[\n,.;])\s*haste\b/i.test(card.oracle_text || '');
}

function isSummoningSick(source: FixedManaSource, card: FixedManaCard, state: FixedManaPermanentState): boolean {
    if (source.kind !== 'creature') return false;
    if (hasHaste(card)) return false;
    return state.enteredTurn >= state.currentTurn;
}

function evaluate(
    source: FixedManaSource | null,
    card: FixedManaCard,
    state: FixedManaPermanentState,
): FixedManaLegality {
    if (!source) return { legal: false, reason: 'unsupported_card' };
    if (state.tapped) return { legal: false, reason: 'already_tapped' };
    if (isSummoningSick(source, card, state)) return { legal: false, reason: 'summoning_sickness' };
    return { legal: true };
}

/** Returns the supported rule matching the card's name, type, and Oracle text. */
export function findFixedManaSource(card: FixedManaCard): FixedManaSource | null {
    const name = normalizeName(card.name || '');
    const rule = RULES.find((candidate) => normalizeName(candidate.name) === name);
    if (!rule) return null;

    if (!frontTypeLine(card).includes(rule.kind)) return null;

    const mana = parseFixedTapMana(card.oracle_text || '');
    if (!mana) return null;

    return { key: rule.key, name: rule.name, kind: rule.kind, mana };
}

/** Fresh mana output for a supported card, or null when unsupported. */
export function getFixedManaOutput(card: FixedManaCard): Partial<ManaPool> | null {
    const source = findFixedManaSource(card);
    return source ? { ...source.mana } : null;
}

export function getFixedManaLegality(card: FixedManaCard, state: FixedManaPermanentState): FixedManaLegality {
    return evaluate(findFixedManaSource(card), card, state);
}

/**
 * Pure activation: on success returns the produced mana and the tapped state
 * the caller must persist. Returns a denial reason without producing mana
 * otherwise.
 */
export function activateFixedMana(card: FixedManaCard, state: FixedManaPermanentState): FixedManaActivation {
    const source = findFixedManaSource(card);
    const legality = evaluate(source, card, state);
    if (!source || !legality.legal) {
        return { ok: false, reason: legality.reason ?? 'unsupported_card' };
    }

    return {
        ok: true,
        mana: { ...source.mana },
        nextState: { ...state, tapped: true },
    };
}
