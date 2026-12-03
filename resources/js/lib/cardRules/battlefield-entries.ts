/**
 * The Great Henge — battlefield entry trigger primitive.
 *
 * Oracle text modelled here (both the current and the older printing wording):
 *   "Whenever a nontoken creature you control enters, put a +1/+1 counter on it
 *    and draw a card."
 *
 * This is a pure, engine-neutral primitive. It never reads live game state,
 * never mutates its input, and never resolves a whole turn. Both the human
 * table and the bot engine can call it: the caller owns the battlefield, the
 * stack, and all mutations, and supplies the snapshot this module asks for.
 *
 * Contract:
 * - Call `collectGreatHengeEntryTriggers` once for each permanent entry event,
 *   passing every The Great Henge currently on the battlefield. Each supported
 *   Henge controlled by the entering creature's controller yields its own
 *   trigger, so two copies produce two triggers (two counters, two draws).
 * - A trigger's `triggerId`, `sourceId`, and `enteringPermanentId` are
 *   independent identities. `triggerId` identifies the stack object, `sourceId`
 *   identifies which Henge produced it, and `enteringPermanentId` identifies
 *   the permanent the counter instruction points at.
 * - Call `resolveGreatHengeEntryTrigger` with the captured trigger and the
 *   battlefield as it looks now. The source need not still be present: a
 *   triggered ability that left its source behind on the stack still resolves.
 *   If the entering permanent is gone, no counter instruction is emitted but
 *   the controller still draws.
 *
 * Deliberately not modelled: replacement effects (counter doubling, "if you
 * would draw"), triggered-ability copying/doubling, layer effects that change
 * types or control after entry, and any live stack/priority handling. Callers
 * must pass creature and token status explicitly; token-ness is never inferred
 * from a card name or type line.
 */

export const THE_GREAT_HENGE_NAME = 'The Great Henge';
export const GREAT_HENGE_COUNTER_TYPE = 'plus_one_plus_one' as const;
export const GREAT_HENGE_DRAW_COUNT = 1 as const;

export type GreatHengeCounterType = typeof GREAT_HENGE_COUNTER_TYPE;

const ENTRY_WORDING_CURRENT =
    /\bwhenever a nontoken creature you control enters,? put a \+1\/\+1 counter on it and draw a card\b/i;
const ENTRY_WORDING_LEGACY =
    /\bwhenever a nontoken creature enters the battlefield under your control,? put a \+1\/\+1 counter on it and draw a card\b/i;

/**
 * The catalog fields needed to recognize a supported The Great Henge printing.
 * `type_line` is accepted for caller convenience but never used by the rules.
 */
export interface GreatHengeEntryCard {
    readonly name?: string | null;
    readonly oracle_text?: string | null;
    readonly type_line?: string | null;
}

function normalizeName(name: string | null | undefined): string {
    return (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeOracle(oracle: string | null | undefined): string {
    return (oracle ?? '').replace(/\s+/g, ' ').trim();
}

/** Exact card name, tolerant of case and surrounding or repeated whitespace. */
export function isTheGreatHenge(card: Pick<GreatHengeEntryCard, 'name'>): boolean {
    return normalizeName(card.name) === THE_GREAT_HENGE_NAME.toLowerCase();
}

/** Matches the printed "nontoken creature ... enters" wording, independent of the name. */
export function hasTheGreatHengeEntryTrigger(card: Pick<GreatHengeEntryCard, 'oracle_text'>): boolean {
    const oracle = normalizeOracle(card.oracle_text);
    return ENTRY_WORDING_CURRENT.test(oracle) || ENTRY_WORDING_LEGACY.test(oracle);
}

/** A The Great Henge printing that actually has the supported entry trigger. */
export function isSupportedTheGreatHenge(card: GreatHengeEntryCard): boolean {
    return isTheGreatHenge(card) && hasTheGreatHengeEntryTrigger(card);
}

/**
 * What the primitive needs to know about the permanent that just entered.
 *
 * `isCreature` and `isToken` are explicit, caller-computed facts about the
 * permanent as it enters; they are never derived from `card`. `permanentId` is
 * the stable identity used when the counter is applied at resolution, so a
 * token must be given an id distinct from every other permanent.
 */
export interface EnteringPermanentView<TId extends string | number = string> {
    readonly permanentId: TId;
    readonly controllerId: string;
    readonly isCreature: boolean;
    readonly isToken: boolean;
    /** Optional display metadata only. Never consulted for creature or token status. */
    readonly card?: GreatHengeEntryCard;
}

/**
 * One The Great Henge on the battlefield when the entry happened. Distinct
 * permanents (including token copies) must have distinct `sourceId` values; the
 * same `sourceId` listed twice is treated as one permanent.
 */
export interface GreatHengeEntrySource<TId extends string | number = string> {
    readonly sourceId: TId;
    readonly controllerId: string;
    readonly card: GreatHengeEntryCard;
}

/**
 * A triggered ability put on the stack. `sourceId` and `triggerId` are
 * intentionally separate: the source can leave the battlefield while this
 * object still resolves.
 */
export interface GreatHengeEntryTrigger<TId extends string | number = string> {
    readonly kind: 'great_henge_entry';
    readonly triggerId: string;
    readonly sourceId: TId;
    readonly enteringPermanentId: TId;
    /** The Henge's controller when it triggered; this player draws the card. */
    readonly controllerId: string;
}

export type GreatHengeEntryFailureReason =
    | 'unsupported_source'
    | 'entering_is_not_a_creature'
    | 'entering_is_a_token'
    | 'entering_not_controlled_by_source_controller';

export type GreatHengeEntryCheck<TId extends string | number = string> =
    | {
          readonly triggers: true;
          readonly sourceId: TId;
          readonly controllerId: string;
      }
    | {
          readonly triggers: false;
          readonly sourceId: TId;
          readonly reason: GreatHengeEntryFailureReason;
      };

/**
 * Whether one Henge triggers for one entering permanent. Checks the source
 * first, then the entering permanent's creature status, its explicit token
 * flag, and finally control ("you control" means the Henge's controller).
 */
export function checkGreatHengeEntryTrigger<TId extends string | number>(
    source: GreatHengeEntrySource<TId>,
    entering: EnteringPermanentView<TId>,
): GreatHengeEntryCheck<TId> {
    if (!isSupportedTheGreatHenge(source.card)) {
        return { triggers: false, sourceId: source.sourceId, reason: 'unsupported_source' };
    }
    if (!entering.isCreature) {
        return {
            triggers: false,
            sourceId: source.sourceId,
            reason: 'entering_is_not_a_creature',
        };
    }
    if (entering.isToken) {
        return { triggers: false, sourceId: source.sourceId, reason: 'entering_is_a_token' };
    }
    if (entering.controllerId !== source.controllerId) {
        return {
            triggers: false,
            sourceId: source.sourceId,
            reason: 'entering_not_controlled_by_source_controller',
        };
    }

    return { triggers: true, sourceId: source.sourceId, controllerId: source.controllerId };
}

/**
 * The default stack identity for a trigger produced by one event and one
 * source. It is never equal to the source identity on its own, and repeated
 * collection of the same event is idempotent because the id is deterministic.
 */
export function makeGreatHengeEntryTriggerId(
    eventId: string,
    sourceId: string | number,
): string {
    return `great_henge_entry:${eventId}:${String(sourceId)}`;
}

export interface GreatHengeEntryEvent<TId extends string | number = string> {
    /** Identity of the battlefield entry event; combined with `sourceId` by default. */
    readonly eventId: string;
    readonly entering: EnteringPermanentView<TId>;
    /** Every The Great Henge currently on the battlefield, in any order. */
    readonly sources: readonly GreatHengeEntrySource<TId>[];
    /** Optional engine-specific stack ids. Must be unique per matching source. */
    readonly triggerIdFor?: (sourceId: TId) => string;
}

/**
 * One trigger per matching Henge. Duplicate `sourceId` entries are collapsed to
 * a single trigger so an inconsistent snapshot cannot double-count one copy.
 * A non-creature or token entry produces an empty list.
 */
export function collectGreatHengeEntryTriggers<TId extends string | number>(
    event: GreatHengeEntryEvent<TId>,
): readonly GreatHengeEntryTrigger<TId>[] {
    const { eventId, entering, sources, triggerIdFor } = event;
    const seenSources = new Set<TId>();
    const triggers: GreatHengeEntryTrigger<TId>[] = [];

    for (const source of sources) {
        if (seenSources.has(source.sourceId)) continue;
        seenSources.add(source.sourceId);

        const check = checkGreatHengeEntryTrigger(source, entering);
        if (!check.triggers) continue;

        triggers.push({
            kind: 'great_henge_entry',
            triggerId: triggerIdFor
                ? triggerIdFor(source.sourceId)
                : makeGreatHengeEntryTriggerId(eventId, source.sourceId),
            sourceId: source.sourceId,
            enteringPermanentId: entering.permanentId,
            controllerId: check.controllerId,
        });
    }

    return triggers;
}

/** The only battlefield fact resolution needs: which permanent ids are still there. */
export interface BattlefieldPermanentView<TId extends string | number = string> {
    readonly permanentId: TId;
}

/** Put one +1/+1 counter on the entering permanent. */
export interface AddCounterEffect<TId extends string | number = string> {
    readonly type: 'add_counter';
    readonly permanentId: TId;
    readonly counterType: GreatHengeCounterType;
    readonly amount: 1;
}

/** The trigger's controller draws one card. */
export interface DrawCardsEffect {
    readonly type: 'draw_cards';
    readonly playerId: string;
    readonly amount: typeof GREAT_HENGE_DRAW_COUNT;
}

export type GreatHengeEntryEffect<TId extends string | number = string> =
    | AddCounterEffect<TId>
    | DrawCardsEffect;

export interface GreatHengeEntryResolutionInput<TId extends string | number = string> {
    readonly trigger: GreatHengeEntryTrigger<TId>;
    /**
     * The battlefield as it looks at resolution. The trigger's source is not
     * required to be present; pass the battlefield without it.
     */
    readonly battlefield: readonly BattlefieldPermanentView<TId>[];
}

export interface GreatHengeEntryResolution<TId extends string | number = string> {
    readonly triggerId: string;
    readonly sourceId: TId;
    /** Informational only: resolution never depends on this being true. */
    readonly sourceOnBattlefield: boolean;
    /** Ordered as the Oracle text: counter instruction first, draw second. */
    readonly effects: readonly GreatHengeEntryEffect<TId>[];
    /** True when the counter instruction was emitted (the entering permanent is still there). */
    readonly counterAdded: boolean;
    readonly cardsDrawn: typeof GREAT_HENGE_DRAW_COUNT;
}

/**
 * Resolves a captured trigger against the current battlefield.
 *
 * The source is looked up only to report `sourceOnBattlefield`; it is never
 * required. If the entering permanent is still a permanent, it receives the
 * +1/+1 counter regardless of who now controls it. If it has left, only the
 * draw instruction remains. Replacement effects and counter doubling are the
 * caller's responsibility.
 */
export function resolveGreatHengeEntryTrigger<TId extends string | number>(
    input: GreatHengeEntryResolutionInput<TId>,
): GreatHengeEntryResolution<TId> {
    const { trigger, battlefield } = input;

    const sourceOnBattlefield = battlefield.some(
        (permanent) => permanent.permanentId === trigger.sourceId,
    );
    const enteringStillPresent = battlefield.some(
        (permanent) => permanent.permanentId === trigger.enteringPermanentId,
    );

    const effects: GreatHengeEntryEffect<TId>[] = [];
    if (enteringStillPresent) {
        effects.push({
            type: 'add_counter',
            permanentId: trigger.enteringPermanentId,
            counterType: GREAT_HENGE_COUNTER_TYPE,
            amount: 1,
        });
    }
    effects.push({
        type: 'draw_cards',
        playerId: trigger.controllerId,
        amount: GREAT_HENGE_DRAW_COUNT,
    });

    return {
        triggerId: trigger.triggerId,
        sourceId: trigger.sourceId,
        sourceOnBattlefield,
        effects,
        counterAdded: enteringStillPresent,
        cardsDrawn: GREAT_HENGE_DRAW_COUNT,
    };
}
