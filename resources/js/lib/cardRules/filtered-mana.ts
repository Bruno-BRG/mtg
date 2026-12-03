import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';
import type { Card } from '../../types/mtg';

/**
 * Costed and choice-filtered mana abilities from the first rules batch.
 *
 * Oracle text verified against the local catalog (`storage/app/database.sqlite`,
 * read with `node:sqlite` in read-only mode):
 *
 *   Gruul Signet        {2} Artifact
 *                       {1}, {T}: Add {R}{G}.
 *
 *   Talisman of Impulse {2} Artifact
 *                       {T}: Add {C}.
 *                       {T}: Add {R} or {G}. This artifact deals 1 damage to you.
 *
 * "Filtered" means the ability cannot be reduced to a fixed, free tap output:
 * Gruul Signet needs generic mana already in the pool before it produces
 * anything, and Talisman's colored ability makes the caller pick red or green
 * and deals damage on activation. `fixed-mana.ts` covers the free, fixed
 * output sources instead.
 *
 * Contract for human and bot callers:
 *   - Pass the catalog `Card` view (`name`, `oracle_text`, `type_line`; the
 *     non-mana fields are ignored) and the source's minimal state
 *     (`tapped` plus the current `manaPool`).
 *   - Call `activateFilteredMana`, then add `result.mana` to the pool, replace
 *     the source's state with `result.nextState`, and subtract `lifeLost` from
 *     the activating player's life. The input state is never mutated.
 *   - `result.paid` reports the generic mana actually spent, which may matter
 *     when preserving colors. Generic costs are paid before mana is produced,
 *     so the activation's own output can never pay its cost.
 *   - Generic mana is unrestricted: any pool color can pay `{1}`. Without an
 *     explicit `genericPayment`, payment uses colorless first and then
 *     W, U, B, R, G, preserving colored mana where possible.
 *
 * Not modelled on purpose:
 *   - Damage prevention/replacement, life-gain replacement, and "can't lose
 *     life" effects. `lifeLost` is the unprevented damage dealt to the
 *     activating player.
 *   - State-based actions: activating at 1 life is legal and can be lethal;
 *     the caller applies the life change and checks the player afterwards.
 *     The controller's life total is therefore not part of the state.
 *   - Cost modifiers, additional/alternative costs, tapping restrictions, and
 *     "can't be activated" effects.
 *   - Mana restrictions ("spend only on..."), restricted/conditional mana, or
 *     replacement effects on the produced mana.
 *   - Summoning sickness: both sources are artifacts. If a caller animates one
 *     into a creature, it must enforce summoning sickness itself.
 *   - The stack: these are mana abilities, so activation is synchronous.
 *   - Timing, priority, mana-pool emptying, and automatic choice selection.
 */

export type FilteredManaKey = 'gruul-signet' | 'talisman-of-impulse';

export type FilteredManaAbilityId = 'add-rg' | 'add-c' | 'add-r-or-g';

/** The catalog fields needed to identify and validate a filtered-mana source. */
export type FilteredManaCard = Pick<Card, 'name' | 'oracle_text' | 'type_line'>;

export interface FilteredManaAbility {
    readonly id: FilteredManaAbilityId;
    readonly label: string;
    /** Generic mana that must already be in the pool (paid before production). */
    readonly genericCost: number;
    /** Tapping the source is part of every cost here. */
    readonly tapCost: true;
    /** Mana the ability adds unconditionally. */
    readonly fixedMana: readonly ManaColor[];
    /** When non-empty, exactly one of these colors must be chosen and added. */
    readonly choiceMana: readonly ManaColor[];
    /** Unprevented damage dealt to the activating player. */
    readonly damageToController: number;
}

export interface FilteredManaSource {
    readonly key: FilteredManaKey;
    readonly name: string;
    readonly abilities: readonly FilteredManaAbility[];
}

/** Minimal state for one activation: tap status plus the activating player's pool. */
export interface FilteredManaActivationState {
    readonly tapped: boolean;
    readonly manaPool: ManaPool;
}

export interface FilteredManaOptions {
    /** Required for an "or" ability; rejected for abilities without a choice. */
    readonly choice?: ManaColor;
    /**
     * Preferred color for generic mana. If that color cannot cover the whole
     * cost, payment falls back to the default order (C, W, U, B, R, G).
     */
    readonly genericPayment?: ManaColor;
}

export type FilteredManaDenial =
    | 'unsupported_card'
    | 'unknown_ability'
    | 'already_tapped'
    | 'insufficient_mana'
    | 'missing_choice'
    | 'invalid_choice'
    | 'invalid_generic_payment'
    | 'invalid_mana_pool';

export const FILTERED_MANA_DENIAL_TEXT: Record<FilteredManaDenial, string> = {
    unsupported_card: 'This card is not part of the supported filtered-mana batch.',
    unknown_ability: 'This card has no such mana ability.',
    already_tapped: 'This permanent is already tapped.',
    insufficient_mana: 'The mana pool cannot pay the generic activation cost.',
    missing_choice: 'This mana ability requires choosing red or green.',
    invalid_choice: 'This mana ability does not offer that color.',
    invalid_generic_payment: 'The generic payment preference is not a mana color.',
    invalid_mana_pool: 'The mana pool contains an invalid amount.',
};

export interface FilteredManaLegality {
    readonly legal: boolean;
    readonly reason?: FilteredManaDenial;
}

export type FilteredManaActivation =
    | {
          readonly ok: true;
          readonly abilityId: FilteredManaAbilityId;
          /** Mana added by the ability; only non-zero colors are present. */
          readonly mana: Partial<ManaPool>;
          /** Generic mana spent by the activation; only non-zero colors are present. */
          readonly paid: Partial<ManaPool>;
          /** State the caller must persist for the permanent and pool. */
          readonly nextState: FilteredManaActivationState;
          /** Unprevented damage dealt to the activating player. */
          readonly lifeLost: number;
      }
    | { readonly ok: false; readonly reason: FilteredManaDenial };

const MANA_COLORS: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

const MANA_COLOR_SET: ReadonlySet<string> = new Set(MANA_COLORS);

const PAYMENT_ORDER: readonly ManaColor[] = ['C', 'W', 'U', 'B', 'R', 'G'];

const EMPTY_MANA_POOL: ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

const GRUUL_SIGNET_ABILITIES: readonly FilteredManaAbility[] = [
    {
        id: 'add-rg',
        label: 'Add {R}{G}',
        genericCost: 1,
        tapCost: true,
        fixedMana: ['R', 'G'],
        choiceMana: [],
        damageToController: 0,
    },
];

const TALISMAN_OF_IMPULSE_ABILITIES: readonly FilteredManaAbility[] = [
    {
        id: 'add-c',
        label: 'Add {C}',
        genericCost: 0,
        tapCost: true,
        fixedMana: ['C'],
        choiceMana: [],
        damageToController: 0,
    },
    {
        id: 'add-r-or-g',
        label: 'Add {R} or {G}',
        genericCost: 0,
        tapCost: true,
        fixedMana: [],
        choiceMana: ['R', 'G'],
        damageToController: 1,
    },
];

const GRUUL_SIGNET_LINE = /^\{1\},\s*\{T\}:\s*Add\s+\{R\}\{G\}\.?$/i;
const TALISMAN_COLORLESS_LINE = /^\{T\}:\s*Add\s+\{C\}\.?$/i;
const TALISMAN_COLORED_LINE =
    /^\{T\}:\s*Add\s+\{R\}\s+or\s+\{G\}\.\s*(?:This artifact|Talisman of Impulse)\s+deals\s+1\s+damage\s+to\s+you\.?$/i;

interface RuleDefinition {
    readonly key: FilteredManaKey;
    readonly name: string;
    readonly abilities: readonly FilteredManaAbility[];
    readonly matchesOracle: (oracle: string) => boolean;
}

const RULES: readonly RuleDefinition[] = [
    {
        key: 'gruul-signet',
        name: 'Gruul Signet',
        abilities: GRUUL_SIGNET_ABILITIES,
        matchesOracle: (oracle) => oracleLines(oracle).some((line) => GRUUL_SIGNET_LINE.test(line)),
    },
    {
        key: 'talisman-of-impulse',
        name: 'Talisman of Impulse',
        abilities: TALISMAN_OF_IMPULSE_ABILITIES,
        matchesOracle: (oracle) => {
            const lines = oracleLines(oracle);
            return (
                lines.some((line) => TALISMAN_COLORLESS_LINE.test(line)) &&
                lines.some((line) => TALISMAN_COLORED_LINE.test(line))
            );
        },
    },
];

export const SUPPORTED_FILTERED_MANA_NAMES: readonly string[] = RULES.map((rule) => rule.name);

function normalizeName(name: string | null | undefined): string {
    return (name ?? '').trim().toLowerCase();
}

function frontTypeLine(typeLine: string | null | undefined): string {
    return (typeLine ?? '').split('//')[0].toLowerCase();
}

function oracleLines(oracle: string | null | undefined): string[] {
    return (oracle ?? '').split(/\r?\n/).map((line) => line.trim());
}

function isManaColor(value: string): value is ManaColor {
    return MANA_COLOR_SET.has(value);
}

function copyAbility(ability: FilteredManaAbility): FilteredManaAbility {
    return {
        ...ability,
        fixedMana: [...ability.fixedMana],
        choiceMana: [...ability.choiceMana],
    };
}

/**
 * Returns the supported rules matching the card's name, artifact type, and
 * current Oracle text. A known name with changed Oracle text is rejected
 * instead of applying stale rules.
 */
export function findFilteredManaSource(card: FilteredManaCard): FilteredManaSource | null {
    const name = normalizeName(card?.name);
    const rule = RULES.find((candidate) => normalizeName(candidate.name) === name);
    if (!rule) return null;

    if (!frontTypeLine(card?.type_line).includes('artifact')) return null;

    if (!rule.matchesOracle(card?.oracle_text ?? '')) return null;

    return {
        key: rule.key,
        name: rule.name,
        abilities: rule.abilities.map(copyAbility),
    };
}

export function isFilteredManaCard(card: FilteredManaCard): boolean {
    return findFilteredManaSource(card) !== null;
}

/** Supported abilities in Oracle order, or an empty list for unsupported cards. */
export function getFilteredManaAbilities(card: FilteredManaCard): readonly FilteredManaAbility[] {
    return findFilteredManaSource(card)?.abilities ?? [];
}

/** Normalizes a pool, rejecting negative, fractional, non-finite, or non-numeric amounts. */
function normalizeManaPool(pool: ManaPool): ManaPool | null {
    if (!pool || typeof pool !== 'object') return null;

    const normalized = { ...EMPTY_MANA_POOL };

    for (const color of MANA_COLORS) {
        const value = (pool as Partial<Record<ManaColor, unknown>>)[color] ?? 0;
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
        normalized[color] = value;
    }

    return normalized;
}

/** Pays generic mana in the preferred order; returns null when the pool is short. */
function payGenericMana(pool: ManaPool, amount: number, preferred?: ManaColor): ManaPool | null {
    if (amount === 0) return { ...pool };

    const remainingPool = { ...pool };
    const order = preferred
        ? [preferred, ...PAYMENT_ORDER.filter((color) => color !== preferred)]
        : [...PAYMENT_ORDER];
    let remaining = amount;

    for (const color of order) {
        if (remaining === 0) break;
        const spent = Math.min(remainingPool[color], remaining);
        remainingPool[color] -= spent;
        remaining -= spent;
    }

    return remaining === 0 ? remainingPool : null;
}

function producedMana(ability: FilteredManaAbility, choice?: ManaColor): Partial<ManaPool> {
    const mana: Partial<ManaPool> = {};

    for (const color of ability.fixedMana) {
        mana[color] = (mana[color] ?? 0) + 1;
    }

    if (choice !== undefined && ability.choiceMana.includes(choice)) {
        mana[choice] = (mana[choice] ?? 0) + 1;
    }

    return mana;
}

function addMana(pool: ManaPool, mana: Partial<ManaPool>): ManaPool {
    const result = { ...pool };
    for (const color of MANA_COLORS) {
        result[color] += mana[color] ?? 0;
    }
    return result;
}

function spentMana(before: ManaPool, after: ManaPool): Partial<ManaPool> {
    const spent: Partial<ManaPool> = {};
    for (const color of MANA_COLORS) {
        const amount = before[color] - after[color];
        if (amount > 0) spent[color] = amount;
    }
    return spent;
}

function choiceDenial(ability: FilteredManaAbility, options: FilteredManaOptions): FilteredManaDenial | null {
    if (ability.choiceMana.length === 0) {
        return options.choice === undefined ? null : 'invalid_choice';
    }

    if (options.choice === undefined) return 'missing_choice';

    return ability.choiceMana.includes(options.choice) ? null : 'invalid_choice';
}

interface ActivationPlan {
    readonly ability: FilteredManaAbility;
    readonly inputPool: ManaPool;
    readonly paidPool: ManaPool;
    readonly produced: Partial<ManaPool>;
    readonly manaPool: ManaPool;
}

type Evaluation =
    | { readonly ok: true; readonly plan: ActivationPlan }
    | { readonly ok: false; readonly reason: FilteredManaDenial };

function evaluateActivation(
    card: FilteredManaCard,
    abilityId: string,
    state: FilteredManaActivationState,
    options: FilteredManaOptions
): Evaluation {
    const source = findFilteredManaSource(card);
    if (!source) return { ok: false, reason: 'unsupported_card' };

    const ability = source.abilities.find((candidate) => candidate.id === abilityId);
    if (!ability) return { ok: false, reason: 'unknown_ability' };

    if (state.tapped) return { ok: false, reason: 'already_tapped' };

    const deniedChoice = choiceDenial(ability, options);
    if (deniedChoice) return { ok: false, reason: deniedChoice };

    const inputPool = normalizeManaPool(state.manaPool);
    if (!inputPool) return { ok: false, reason: 'invalid_mana_pool' };

    if (ability.genericCost > 0 && options.genericPayment !== undefined && !isManaColor(options.genericPayment)) {
        return { ok: false, reason: 'invalid_generic_payment' };
    }

    const paidPool = payGenericMana(inputPool, ability.genericCost, options.genericPayment);
    if (!paidPool) return { ok: false, reason: 'insufficient_mana' };

    const produced = producedMana(ability, options.choice);

    return {
        ok: true,
        plan: {
            ability,
            inputPool,
            paidPool,
            produced,
            manaPool: addMana(paidPool, produced),
        },
    };
}

/** Checks legality without producing mana or mutating state. */
export function getFilteredManaLegality(
    card: FilteredManaCard,
    abilityId: string,
    state: FilteredManaActivationState,
    options: FilteredManaOptions = {}
): FilteredManaLegality {
    const evaluation = evaluateActivation(card, abilityId, state, options ?? {});
    return evaluation.ok ? { legal: true } : { legal: false, reason: evaluation.reason };
}

/**
 * Pure activation. On success the caller must persist `nextState`, add `mana`
 * to the pool, and subtract `lifeLost` from the activating player's life.
 * On failure nothing is tapped, produced, or lost.
 */
export function activateFilteredMana(
    card: FilteredManaCard,
    abilityId: string,
    state: FilteredManaActivationState,
    options: FilteredManaOptions = {}
): FilteredManaActivation {
    const evaluation = evaluateActivation(card, abilityId, state, options ?? {});
    if (!evaluation.ok) return { ok: false, reason: evaluation.reason };

    const { ability, inputPool, paidPool, produced, manaPool } = evaluation.plan;

    return {
        ok: true,
        abilityId: ability.id,
        mana: produced,
        paid: spentMana(inputPool, paidPool),
        nextState: { tapped: true, manaPool },
        lifeLost: ability.damageToController,
    };
}

/**
 * Abilities the source could activate right now, in Oracle order. A choice
 * ability is listed even before a color is chosen; its `choiceMana` tells the
 * caller which colors are legal. Empty when the source is tapped, the card is
 * unsupported, the pool is invalid, or no ability's generic cost can be paid.
 */
export function getLegalFilteredManaAbilities(
    card: FilteredManaCard,
    state: FilteredManaActivationState
): readonly FilteredManaAbility[] {
    const source = findFilteredManaSource(card);
    if (!source || state.tapped) return [];

    const pool = normalizeManaPool(state.manaPool);
    if (!pool) return [];

    return source.abilities.filter((ability) => payGenericMana(pool, ability.genericCost) !== null);
}
