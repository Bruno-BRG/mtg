/**
 * Delighted Halfling — {G}, Creature — Halfling Citizen (LTR)
 *
 * Oracle text:
 *   {T}: Add {C}.
 *   {T}: Add one mana of any color. Spend this mana only to cast a legendary
 *   spell, and that spell can't be countered.
 *
 * The functions below are pure and operate on plain data so human and bot
 * callers can share one implementation. Cost and color sufficiency stay in
 * mtgRules; this module owns mana choice, the spend restriction and the
 * uncounterable rider.
 */

export type ManaColor = 'W' | 'U' | 'B' | 'R' | 'G';
export type ManaColorOrColorless = ManaColor | 'C';

/** "One mana of any color" means one of the five colors, never colorless. */
export const ANY_COLOR_CHOICES: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G'];

export interface DelightedHalflingState {
    readonly tapped: boolean;
    /**
     * A creature with summoning sickness cannot activate a {T} ability unless
     * it has haste (CR 302.6). Callers that do not track this may omit it.
     */
    readonly summoningSick?: boolean;
}

/**
 * 'legendary-spell-only' is the any-color mana: it may be spent only to cast a
 * legendary spell, and a spell paid with it cannot be countered. 'none' is the
 * unrestricted {C} from the first ability.
 */
export type ManaRestriction = 'none' | 'legendary-spell-only';

export interface ManaUnit {
    readonly color: ManaColorOrColorless;
    readonly restriction: ManaRestriction;
}

export type ActivationFailureReason = 'already-tapped' | 'summoning-sick' | 'invalid-color';

export interface ActivationSuccess {
    readonly ok: true;
    readonly state: DelightedHalflingState;
    readonly mana: ManaUnit;
}

export interface ActivationFailure {
    readonly ok: false;
    readonly reason: ActivationFailureReason;
}

export type ActivationResult = ActivationSuccess | ActivationFailure;

/** The subset of a card needed to decide whether a spell is legendary. */
export interface SpellCharacteristics {
    readonly type_line: string;
}

export type ManaSpendContext =
    | { readonly kind: 'cast-spell'; readonly spell: SpellCharacteristics }
    | { readonly kind: 'activated-ability' }
    | { readonly kind: 'other' };

export interface SpellPaymentResult {
    /** True when every supplied mana unit may legally pay for this spell. */
    readonly paymentLegal: boolean;
    readonly illegalMana: readonly ManaUnit[];
    /** True only when the payment is legal and restricted mana was spent. */
    readonly cannotBeCountered: boolean;
}

export type CounterAttempt =
    | { readonly countered: true; readonly reason: 'countered' }
    | { readonly countered: false; readonly reason: 'cannot-be-countered' | 'payment-illegal' };

export function isManaColorChoice(value: string): value is ManaColor {
    return value === 'W' || value === 'U' || value === 'B' || value === 'R' || value === 'G';
}

function activationFailure(state: DelightedHalflingState): ActivationFailureReason | null {
    if (state.tapped) return 'already-tapped';
    if (state.summoningSick) return 'summoning-sick';
    return null;
}

export function canActivateDelightedHalfling(state: DelightedHalflingState): boolean {
    return activationFailure(state) === null;
}

export function activateForColorless(state: DelightedHalflingState): ActivationResult {
    const failure = activationFailure(state);
    if (failure) return { ok: false, reason: failure };

    return {
        ok: true,
        state: { tapped: true },
        mana: { color: 'C', restriction: 'none' },
    };
}

export function activateForAnyColor(state: DelightedHalflingState, color: string): ActivationResult {
    const failure = activationFailure(state);
    if (failure) return { ok: false, reason: failure };
    if (!isManaColorChoice(color)) return { ok: false, reason: 'invalid-color' };

    return {
        ok: true,
        state: { tapped: true },
        mana: { color, restriction: 'legendary-spell-only' },
    };
}

/**
 * A spell is legendary when the Legendary supertype is on its front face. The
 * supertype section precedes the em dash, so a subtype containing "legendary"
 * does not count, and a multi-faced card is judged by the face being cast.
 */
export function isLegendarySpell(spell: SpellCharacteristics): boolean {
    const frontFace = (spell.type_line || '').split('//')[0] ?? '';
    const supertypes = frontFace.split('—')[0] ?? '';
    return /\blegendary\b/i.test(supertypes);
}

export function canSpendMana(unit: ManaUnit, context: ManaSpendContext): boolean {
    if (unit.restriction === 'none') return true;
    return context.kind === 'cast-spell' && isLegendarySpell(context.spell);
}

/**
 * True when at least one restricted mana unit is among the mana actually
 * spent, which grants "that spell can't be countered". Callers must only pass
 * mana already validated as legal for the spell.
 */
export function spellCannotBeCountered(mana: readonly ManaUnit[]): boolean {
    return mana.some((unit) => unit.restriction === 'legendary-spell-only');
}

/**
 * Validates the spend restrictions of the supplied mana for a spell. It does
 * not check amounts, colors or total cost; mtgRules owns that payment math.
 */
export function resolveSpellPayment(spell: SpellCharacteristics, mana: readonly ManaUnit[]): SpellPaymentResult {
    const illegalMana = mana.filter((unit) => unit.restriction === 'legendary-spell-only' && !isLegendarySpell(spell));
    const paymentLegal = illegalMana.length === 0;

    return {
        paymentLegal,
        illegalMana,
        cannotBeCountered: paymentLegal && spellCannotBeCountered(mana),
    };
}

export function resolveCounterAttempt(payment: SpellPaymentResult): CounterAttempt {
    if (!payment.paymentLegal) return { countered: false, reason: 'payment-illegal' };
    if (payment.cannotBeCountered) return { countered: false, reason: 'cannot-be-countered' };
    return { countered: true, reason: 'countered' };
}
