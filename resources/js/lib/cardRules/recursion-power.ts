import type { Card } from '../../types/mtg';

/**
 * Eternal Witness — {1}{G}{G}, Creature — Human Shaman (CMM 286, Oracle):
 *   "When this creature enters, you may return target card from your graveyard to your hand."
 *
 * Goreclaw, Terror of Qal Sisma — {3}{G}, Legendary Creature — Bear (CMM 293, Oracle):
 *   "Creature spells you cast with power 4 or greater cost {2} less to cast."
 *   "Whenever Goreclaw attacks, each creature you control with power 4 or
 *    greater gets +1/+1 and gains trample until end of turn."
 *
 * Pure rule helpers shared by the human tabletop and the bot engine. They
 * report legality and the exact zone/characteristic changes; they never move
 * cards, mutate input, or resolve a whole turn. Callers own all state.
 *
 * Integration contract:
 * - Eternal Witness: call `checkEternalWitnessEnterTrigger` when the permanent
 *   enters. `triggers: false` means the ability never goes on the stack
 *   (`no_legal_target` is removed on announcement). Otherwise bind the returned
 *   target ids, let the human/bot choose one or decline, and call
 *   `resolveEternalWitnessReturn` with the current zones. A target that was
 *   legal at trigger time but left the graveyard before resolution fizzles;
 *   opponent-owned entries and unknown ids are never legal. Pass the
 *   controller's own graveyard and hand; the caller performs the returned zone
 *   changes.
 * - Goreclaw cost: the static ability exists only while Goreclaw is on the
 *   battlefield under the caster's control. `checkGoreclawCostReduction`
 *   returns a reusable amount (0 or 2) when it applies; add the generic part of
 *   your parsed cost (commander tax and other additional costs included) and
 *   call `applyGoreclawCostReduction`. Only generic mana is reduced, never
 *   colored/hybrid pips, and the result floors at zero. Multiple reducers are
 *   combined by the caller before applying.
 * - Goreclaw attack: pass the source's controller and `attacking` flag captured
 *   when attackers were declared, plus the current battlefield. The source may
 *   have left the battlefield by resolution and the ability still resolves.
 *   `power` must be the current effective power (counters and continuous
 *   effects included); tokens count. Apply each returned +1/+1 and trample
 *   until end of turn to the matching permanent. Extra combat phases call this
 *   again for their own attack trigger.
 *
 * Not modelled on purpose: continuous effects and layers (callers pass current
 * characteristics), characteristic-defining power (`*`, `1+*`, `2/*`), power
 * changes to a spell on the stack, double-faced/face-down/meld power, token-copy
 * identity, copying or doubling triggers, replacement effects, priority,
 * alternative costs, and cost-reducer ordering other than "generic only".
 */

/** The catalog fields this module needs to recognize a supported card. */
export type RecursionPowerCard = Pick<Card, 'name' | 'type_line' | 'oracle_text'>;

export const ETERNAL_WITNESS_NAME = 'Eternal Witness';
export const GORECLAW_NAME = 'Goreclaw, Terror of Qal Sisma';
export const GORECLAW_COST_REDUCTION = 2;
export const GORECLAW_POWER_THRESHOLD = 4;

const ETERNAL_WITNESS_RETURN_WORDING =
    /\breturn target card from your graveyard to your hand\b/i;
const GORECLAW_COST_WORDING =
    /\bcreature spells you cast with power 4 or greater cost \{2\} less to cast\b/i;
const GORECLAW_ATTACK_WORDING =
    /\bwhenever goreclaw attacks, each creature you control with power 4 or greater gets \+1\/\+1 and gains trample until end of turn\b/i;

function normalizeName(name: string | null | undefined): string {
    return (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function frontTypeLine(card: { type_line?: string | null }): string {
    return ((card.type_line ?? '').split('//')[0] ?? '').toLowerCase();
}

function isCreatureCard(card: { type_line?: string | null }): boolean {
    return frontTypeLine(card).includes('creature');
}

/** Exact card name, tolerant of case and surrounding whitespace. */
export function isEternalWitness(card: { name?: string | null }): boolean {
    return normalizeName(card.name) === ETERNAL_WITNESS_NAME.toLowerCase();
}

/** Exact card name, tolerant of case and surrounding whitespace. */
export function isGoreclaw(card: { name?: string | null }): boolean {
    return normalizeName(card.name) === GORECLAW_NAME.toLowerCase();
}

/** Matches the printed return clause, independent of the card name. */
export function hasEternalWitnessReturn(card: { oracle_text?: string | null }): boolean {
    return ETERNAL_WITNESS_RETURN_WORDING.test(card.oracle_text ?? '');
}

/** Matches the printed cost-reduction clause, independent of the card name. */
export function hasGoreclawCostReduction(card: { oracle_text?: string | null }): boolean {
    return GORECLAW_COST_WORDING.test(card.oracle_text ?? '');
}

/** Matches the printed attack trigger, independent of the card name. */
export function hasGoreclawAttackTrigger(card: { oracle_text?: string | null }): boolean {
    return GORECLAW_ATTACK_WORDING.test(card.oracle_text ?? '');
}

/** A creature Eternal Witness printing with its supported return clause. */
export function isSupportedEternalWitness(card: RecursionPowerCard): boolean {
    return isEternalWitness(card) && isCreatureCard(card) && hasEternalWitnessReturn(card);
}

/** A creature Goreclaw printing with both supported clauses. */
export function isSupportedGoreclaw(card: RecursionPowerCard): boolean {
    return (
        isGoreclaw(card) &&
        isCreatureCard(card) &&
        hasGoreclawCostReduction(card) &&
        hasGoreclawAttackTrigger(card)
    );
}

/**
 * Converts a printed or caller-computed power into a number, or `null` when it
 * is not a plain integer. Characteristic-defining values (`*`, `1+*`, `2/*`),
 * fractions, NaN and infinities are unsupported and return `null`.
 */
export function parsePowerValue(power: string | number | null | undefined): number | null {
    if (typeof power === 'number') {
        return Number.isSafeInteger(power) ? power : null;
    }
    if (typeof power !== 'string') return null;

    const trimmed = power.trim();
    if (!/^[+-]?\d+$/.test(trimmed)) return null;

    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) ? parsed : null;
}

/** One card in a graveyard or hand, typed by the caller's instance id and card payload. */
export interface GraveyardCard<TId extends string | number = string, TCard = unknown> {
    readonly id: TId;
    /** The player who owns the card. Only the graveyard's controller owns legal targets. */
    readonly ownerId: string;
    readonly card: TCard;
}

export interface EternalWitnessEnterState<
    TId extends string | number = string,
    TCard = unknown,
> {
    readonly sourceUid: string;
    readonly source: RecursionPowerCard;
    readonly controllerId: string;
    /** The controller's graveyard. Opponent-owned entries are not legal targets. */
    readonly graveyard: readonly GraveyardCard<TId, TCard>[];
}

export type EternalWitnessNoTriggerReason =
    | 'unsupported_card'
    | 'missing_return_ability'
    | 'no_legal_target';

export type EternalWitnessTriggerCheck<TId extends string | number = string> =
    | {
          readonly triggers: false;
          readonly reason: EternalWitnessNoTriggerReason;
          readonly legalTargetIds: readonly [];
      }
    | {
          readonly triggers: true;
          readonly sourceUid: string;
          readonly controllerId: string;
          readonly legalTargetIds: readonly TId[];
      };

/**
 * Whether "when this creature enters" triggers and which graveyard cards may
 * be targeted. The target is chosen when the trigger is put on the stack, so
 * keep this result for resolution. No legal target means the ability is removed
 * and never offered.
 */
export function checkEternalWitnessEnterTrigger<
    TId extends string | number,
    TCard,
>(state: EternalWitnessEnterState<TId, TCard>): EternalWitnessTriggerCheck<TId> {
    const { source, controllerId, graveyard } = state;

    if (!isEternalWitness(source) || !isCreatureCard(source)) {
        return { triggers: false, reason: 'unsupported_card', legalTargetIds: [] };
    }
    if (!hasEternalWitnessReturn(source)) {
        return { triggers: false, reason: 'missing_return_ability', legalTargetIds: [] };
    }

    // The source is entering the battlefield, so its own card cannot also be a
    // graveyard card; exclude a duplicated id in inconsistent caller state.
    const legalTargetIds = graveyard
        .filter(
            (entry) =>
                entry.ownerId === controllerId && entry.id !== state.sourceUid,
        )
        .map((entry) => entry.id);

    if (legalTargetIds.length === 0) {
        return { triggers: false, reason: 'no_legal_target', legalTargetIds: [] };
    }

    return {
        triggers: true,
        sourceUid: state.sourceUid,
        controllerId,
        legalTargetIds,
    };
}

export type EternalWitnessReturnFailureReason =
    | EternalWitnessNoTriggerReason
    | 'target_not_legal'
    | 'target_left_graveyard';

export type EternalWitnessReturnResult<
    TId extends string | number = string,
    TCard = unknown,
> =
    | {
          readonly ok: true;
          /** `null` when the controller chose not to return anything. */
          readonly returned: GraveyardCard<TId, TCard> | null;
          readonly graveyard: readonly GraveyardCard<TId, TCard>[];
          readonly hand: readonly GraveyardCard<TId, TCard>[];
      }
    | { readonly ok: false; readonly reason: EternalWitnessReturnFailureReason };

export interface EternalWitnessReturnState<
    TId extends string | number = string,
    TCard = unknown,
> {
    /** The check captured when the ability triggered. */
    readonly trigger: EternalWitnessTriggerCheck<TId>;
    readonly graveyard: readonly GraveyardCard<TId, TCard>[];
    readonly hand: readonly GraveyardCard<TId, TCard>[];
    /** The chosen target id, or `null` to decline the optional return. */
    readonly targetId: TId | null;
}

/**
 * Resolves the optional return against the current zones. Declining is legal
 * only when the trigger exists and returns `returned: null`. A target that was
 * legal when chosen but is gone now fails with `target_left_graveyard` and
 * changes nothing. The source's controller performs the returned zone change.
 */
export function resolveEternalWitnessReturn<
    TId extends string | number,
    TCard,
>(state: EternalWitnessReturnState<TId, TCard>): EternalWitnessReturnResult<TId, TCard> {
    const { trigger, graveyard, hand, targetId } = state;

    if (!trigger.triggers) {
        return { ok: false, reason: trigger.reason };
    }
    if (targetId === null) {
        return { ok: true, returned: null, graveyard, hand };
    }
    if (!trigger.legalTargetIds.some((id) => id === targetId)) {
        return { ok: false, reason: 'target_not_legal' };
    }

    const index = graveyard.findIndex((entry) => entry.id === targetId);
    if (index === -1) {
        return { ok: false, reason: 'target_left_graveyard' };
    }

    const target = graveyard[index];
    if (target.ownerId !== trigger.controllerId) {
        return { ok: false, reason: 'target_not_legal' };
    }

    return {
        ok: true,
        returned: target,
        graveyard: [...graveyard.slice(0, index), ...graveyard.slice(index + 1)],
        hand: [...hand, target],
    };
}

export interface GoreclawCostSource {
    readonly card: RecursionPowerCard;
    readonly controllerId: string;
    readonly onBattlefield: boolean;
}

/** The spell being cast: its front-face type and printed or computed power. */
export interface GoreclawSpell {
    readonly type_line: string;
    readonly power?: string | number | null;
}

export interface GoreclawCostState {
    readonly source: GoreclawCostSource | null;
    readonly spell: GoreclawSpell;
    readonly spellControllerId: string;
}

export type GoreclawCostFailureReason =
    | 'source_missing'
    | 'source_not_on_battlefield'
    | 'not_goreclaw'
    | 'missing_cost_ability'
    | 'different_controller'
    | 'not_a_creature_spell'
    | 'power_below_threshold'
    | 'power_unavailable';

export type GoreclawCostCheck =
    | { readonly applies: true; readonly reduction: typeof GORECLAW_COST_REDUCTION }
    | { readonly applies: false; readonly reason: GoreclawCostFailureReason };

/**
 * Checks the static cost reduction. It applies only to a creature spell cast
 * by Goreclaw's controller while Goreclaw is on the battlefield, and only when
 * the spell's power is a plain integer of 4 or greater.
 */
export function checkGoreclawCostReduction(
    state: GoreclawCostState,
): GoreclawCostCheck {
    const { source, spell, spellControllerId } = state;

    if (!source) return { applies: false, reason: 'source_missing' };
    if (!source.onBattlefield) {
        return { applies: false, reason: 'source_not_on_battlefield' };
    }
    if (!isGoreclaw(source.card) || !isCreatureCard(source.card)) {
        return { applies: false, reason: 'not_goreclaw' };
    }
    if (!hasGoreclawCostReduction(source.card)) {
        return { applies: false, reason: 'missing_cost_ability' };
    }
    if (source.controllerId !== spellControllerId) {
        return { applies: false, reason: 'different_controller' };
    }
    if (!isCreatureCard(spell)) {
        return { applies: false, reason: 'not_a_creature_spell' };
    }

    const power = parsePowerValue(spell.power);
    if (power === null) return { applies: false, reason: 'power_unavailable' };
    if (power < GORECLAW_POWER_THRESHOLD) {
        return { applies: false, reason: 'power_below_threshold' };
    }

    return { applies: true, reduction: GORECLAW_COST_REDUCTION };
}

/** Convenience amount for cast checks: `2` when the reduction applies, else `0`. */
export function getGoreclawCostReduction(state: GoreclawCostState): number {
    const check = checkGoreclawCostReduction(state);
    return check.applies ? check.reduction : 0;
}

/**
 * Reduces only the generic component of a parsed mana cost and floors it at
 * zero. Colored pips, hybrid symbols, `{X}` and every other field are preserved.
 * The input is not mutated; the return value is a shallow copy.
 */
export function applyGoreclawCostReduction<T extends { readonly generic: number }>(
    cost: T,
    reduction: number,
): T {
    const amount = Number.isFinite(reduction)
        ? Math.max(0, Math.floor(reduction))
        : 0;
    const generic = Number.isFinite(cost.generic)
        ? Math.max(0, Math.floor(cost.generic))
        : 0;

    return { ...cost, generic: Math.max(0, generic - amount) };
}

export interface GoreclawAttackSource {
    readonly uid: string;
    readonly card: RecursionPowerCard;
    readonly controllerId: string;
    /** Captured when attackers were declared; the source may leave before resolution. */
    readonly attacking: boolean;
}

export interface GoreclawBattlefieldPermanent {
    readonly uid: string;
    readonly controllerId: string;
    /** True when the permanent is currently a creature, after type-changing effects. */
    readonly isCreature: boolean;
    /** Current effective power, or `null` when unavailable (for example a CDA). */
    readonly power: number | null;
}

export interface GoreclawAttackState {
    readonly source: GoreclawAttackSource;
    /** The current battlefield, including the source if it is still there. */
    readonly battlefield: readonly GoreclawBattlefieldPermanent[];
}

export interface GoreclawAttackBonus {
    readonly uid: string;
    readonly powerBonus: 1;
    readonly toughnessBonus: 1;
    readonly keyword: 'trample';
}

export type GoreclawAttackFailureReason =
    | 'not_goreclaw'
    | 'missing_attack_ability'
    | 'not_attacking';

export type GoreclawAttackResult =
    | {
          readonly triggers: true;
          readonly bonuses: readonly GoreclawAttackBonus[];
          readonly duration: 'end_of_turn';
      }
    | {
          readonly triggers: false;
          readonly reason: GoreclawAttackFailureReason;
          readonly bonuses: readonly [];
      };

/**
 * Resolves "whenever Goreclaw attacks" against the current battlefield. The
 * qualifying set is read now; creatures that enter later are unaffected, and
 * one that already qualified keeps the bonus even if its power later drops.
 */
export function resolveGoreclawAttackTrigger(
    state: GoreclawAttackState,
): GoreclawAttackResult {
    const { source, battlefield } = state;

    if (!isGoreclaw(source.card) || !isCreatureCard(source.card)) {
        return { triggers: false, reason: 'not_goreclaw', bonuses: [] };
    }
    if (!hasGoreclawAttackTrigger(source.card)) {
        return { triggers: false, reason: 'missing_attack_ability', bonuses: [] };
    }
    if (!source.attacking) {
        return { triggers: false, reason: 'not_attacking', bonuses: [] };
    }

    const bonuses = battlefield
        .filter(
            (permanent) =>
                permanent.controllerId === source.controllerId &&
                permanent.isCreature &&
                typeof permanent.power === 'number' &&
                Number.isFinite(permanent.power) &&
                permanent.power >= GORECLAW_POWER_THRESHOLD,
        )
        .map((permanent) => ({
            uid: permanent.uid,
            powerBonus: 1 as const,
            toughnessBonus: 1 as const,
            keyword: 'trample' as const,
        }));

    return { triggers: true, bonuses, duration: 'end_of_turn' };
}
