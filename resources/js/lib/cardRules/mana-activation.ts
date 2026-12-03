import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';

/*
 * Node's native TypeScript type stripping resolves ESM specifiers literally, so
 * the runtime import needs the explicit `.ts` extension. The project does not
 * enable `allowImportingTsExtensions`, hence the suppression; `tsc --noEmit`
 * still types the imported values from the declaration below.
 */
import {
    FILTERED_MANA_DENIAL_TEXT,
    SUPPORTED_FILTERED_MANA_NAMES,
    activateFilteredMana,
    getFilteredManaAbilities,
    getFilteredManaLegality,
    getLegalFilteredManaAbilities,
    isFilteredManaCard,
    // @ts-ignore -- the explicit .ts extension is required at runtime under node --test.
} from './filtered-mana.ts';
import type {
    FilteredManaAbility,
    FilteredManaAbilityId,
    FilteredManaActivationState,
    FilteredManaCard,
    FilteredManaDenial,
    FilteredManaLegality,
} from './filtered-mana';

/**
 * Engine-neutral payment primitive for the filtered-mana batch:
 *   Gruul Signet        {1}, {T}: Add {R}{G}.
 *   Talisman of Impulse {T}: Add {C}.
 *                       {T}: Add {R} or {G}. This artifact deals 1 damage to you.
 *
 * This module is a thin transaction layer over `filtered-mana.ts`. Card
 * recognition, Oracle matching, cost validation, and the spend-before-produce
 * ordering all live there; nothing here re-parses Oracle text or hard-codes a
 * second copy of the rules. The primitive turns one activation into a single
 * atomic patch an engine can apply, or a denial that changes nothing.
 *
 * Contract:
 *   - Pass the catalog card view (`name`, `oracle_text`, `type_line`) and the
 *     source's minimal state: whether it is tapped plus the activating player's
 *     mana pool. No engine objects, ids, or ledger are required.
 *   - Call `activateMana`. On success, apply every effect in order and replace
 *     the permanent/pool state with `nextState`. The input is never mutated and
 *     the returned objects are fresh.
 *   - On failure there is no effect list and no next state, so a denied
 *     activation can never tap, spend, produce, or cost life.
 *   - Double tapping is rejected (`already_tapped`) by the provided state. The
 *     caller must persist `nextState` atomically; this pure function cannot see
 *     a stale pre-activation snapshot reused by an engine that forgot to store
 *     it, and it deliberately does not touch any activation ledger.
 *
 * Effect order is cost first, then production: `tap`, optional `spend`, `add`,
 * optional `lose-life`. Effects with nothing to report are omitted, so
 * `add` is always present on success and `spend`/`lose-life` are not.
 *
 * Not modelled here (and not modelled by `filtered-mana.ts`): replacement and
 * prevention effects, cost modifiers, additional/alternative costs,
 * activation restrictions, restricted mana, priority/the stack, mana-pool
 * emptying, state-based actions (activating at 1 life is legal and may be
 * lethal), and summoning sickness for a source that has been animated. Life is
 * reported as unprevented damage; the caller owns the life total and the
 * resulting state-based check.
 */

export type ManaActivationCard = FilteredManaCard;

export type ManaActivationState = FilteredManaActivationState;

export type ManaActivationAbilityId = FilteredManaAbilityId;

export type ManaActivationDenial = FilteredManaDenial;

export type ManaActivationLegality = FilteredManaLegality;

export interface ManaActivationRequest {
    readonly abilityId: string;
    /** Required for "Add {R} or {G}"; rejected for abilities without a choice. */
    readonly choice?: ManaColor;
    /**
     * Preferred color for a generic activation cost. If it cannot cover the
     * whole cost, payment falls back to the filtered-mana default order.
     */
    readonly genericPayment?: ManaColor;
}

/**
 * One atomic change the engine must apply. The array returned on success is
 * the complete patch; there is never a partial one.
 */
export type ManaActivationEffect =
    | { readonly kind: 'tap'; readonly permanent: 'source' }
    | { readonly kind: 'spend'; readonly mana: Partial<ManaPool> }
    | { readonly kind: 'add'; readonly mana: Partial<ManaPool> }
    | { readonly kind: 'lose-life'; readonly amount: number };

export interface ManaActivationSuccess {
    readonly ok: true;
    readonly abilityId: ManaActivationAbilityId;
    readonly effects: readonly ManaActivationEffect[];
    readonly nextState: ManaActivationState;
}

export interface ManaActivationFailure {
    readonly ok: false;
    readonly reason: ManaActivationDenial;
}

export type ManaActivationTransaction = ManaActivationSuccess | ManaActivationFailure;

export const MANA_ACTIVATION_DENIAL_TEXT: Readonly<Record<ManaActivationDenial, string>> = {
    ...FILTERED_MANA_DENIAL_TEXT,
};

export const SUPPORTED_MANA_ACTIVATION_NAMES: readonly string[] = [...SUPPORTED_FILTERED_MANA_NAMES];

const MANA_COLORS: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

/** A card is supported exactly when the filtered-mana rules recognize it. */
export function isManaActivationCard(card: ManaActivationCard): boolean {
    return isFilteredManaCard(card);
}

/** Abilities of a supported card, in Oracle order; empty otherwise. */
export function getManaActivationAbilities(card: ManaActivationCard): readonly FilteredManaAbility[] {
    return getFilteredManaAbilities(card);
}

/**
 * Abilities the source can activate with the given state. Delegates to the
 * filtered-mana listing, so affordability and tap status stay in one place.
 */
export function getLegalManaActivations(
    card: ManaActivationCard,
    state: ManaActivationState,
): readonly FilteredManaAbility[] {
    return getLegalFilteredManaAbilities(card, state);
}

/** Legality without producing anything; denial reasons are the filtered ones. */
export function getManaActivationLegality(
    card: ManaActivationCard,
    request: ManaActivationRequest,
    state: ManaActivationState,
): ManaActivationLegality {
    const result = getFilteredManaLegality(card, request?.abilityId ?? '', state, requestOptions(request));

    return result.legal ? { legal: true } : { legal: false, reason: result.reason };
}

/**
 * Resolves one activation into an atomic patch. On success the effect order is
 * cost first (`tap`, optional `spend`), then production (`add`, optional
 * `lose-life`), and `nextState` is the exact state to persist. On failure no
 * effect is emitted and nothing is consumed.
 */
export function activateMana(
    card: ManaActivationCard,
    request: ManaActivationRequest,
    state: ManaActivationState,
): ManaActivationTransaction {
    const activation = activateFilteredMana(card, request?.abilityId ?? '', state, requestOptions(request));

    if (!activation.ok) return { ok: false, reason: activation.reason };

    const effects: ManaActivationEffect[] = [{ kind: 'tap', permanent: 'source' }];

    if (hasMana(activation.paid)) {
        effects.push({ kind: 'spend', mana: { ...activation.paid } });
    }

    effects.push({ kind: 'add', mana: { ...activation.mana } });

    if (activation.lifeLost > 0) {
        effects.push({ kind: 'lose-life', amount: activation.lifeLost });
    }

    return {
        ok: true,
        abilityId: activation.abilityId,
        effects,
        nextState: {
            tapped: activation.nextState.tapped,
            manaPool: { ...activation.nextState.manaPool },
        },
    };
}

function requestOptions(request: ManaActivationRequest | undefined): {
    choice?: ManaColor;
    genericPayment?: ManaColor;
} {
    const options: { choice?: ManaColor; genericPayment?: ManaColor } = {};
    if (request?.choice !== undefined) options.choice = request.choice;
    if (request?.genericPayment !== undefined) options.genericPayment = request.genericPayment;
    return options;
}

function hasMana(mana: Partial<ManaPool>): boolean {
    return MANA_COLORS.some((color) => (mana[color] ?? 0) > 0);
}
