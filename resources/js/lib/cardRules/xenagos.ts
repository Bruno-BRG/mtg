import type { Card } from '../../types/mtg';

/*
 * Xenagos, God of Revels (Scryfall 6f1bc3bb-46da-492a-850c-f1f588ad8d18).
 *
 * Oracle text (verified against the local `cards` catalog, read-only):
 *   Indestructible
 *   As long as your devotion to red and green is less than seven, Xenagos isn't a creature.
 *   At the beginning of combat on your turn, another target creature you control gains haste
 *   and gets +X/+X until end of turn, where X is that creature's power.
 *
 * These are pure functions over a deliberately small snapshot of the battlefield, so the same
 * code can drive the human table and the bot engine. The caller owns continuous effects,
 * control changes, and duration cleanup; this module only decides legality and the numbers.
 */

export const XENAGOS_GOD_OF_REVELS_NAME = 'Xenagos, God of Revels';
export const XENAGOS_DEVOTION_THRESHOLD = 7;
export const XENAGOS_DEVOTION_COLORS = ['R', 'G'] as const;
export const BEGINNING_OF_COMBAT = 'beginning_of_combat';

export type DevotionColor = 'W' | 'U' | 'B' | 'R' | 'G';

const DEVOTION_COLORS = new Set<string>(['W', 'U', 'B', 'R', 'G']);

/**
 * The only battlefield information devotion needs. `manaCost` is the permanent's mana cost
 * (for tokens, lands, and copies without a mana cost, pass null/undefined). `controllerId`
 * decides whose devotion the permanent feeds.
 */
export interface DevotionPermanent {
    controllerId: string;
    manaCost?: string | null;
}

/**
 * Snapshot of one battlefield permanent from Xenagos's point of view.
 *
 * - `isCreature` must already include continuous type-changing effects.
 * - `power` must be the creature's current power (counters and continuous effects included),
 *   unclamped so negative power is representable. It is required only for the pump target.
 * - `isTargetable` defaults to true. Set it false for shroud, protection, phasing, or any other
 *   effect that makes the creature an illegal target. Opponent-only restrictions (hexproof,
 *   ward) never matter here because the target must be a creature you control.
 */
export interface XenagosPermanent {
    uid: string;
    controllerId: string;
    manaCost?: string | null;
    isCreature: boolean;
    power?: number;
    hasHaste?: boolean;
    isTargetable?: boolean;
}

/** Everything the trigger checks. `controllerId` is the player asking "is this my trigger?". */
export interface XenagosTriggerState {
    xenagosUid: string;
    controllerId: string;
    activePlayerId: string;
    /** Pass `BEGINNING_OF_COMBAT` when the step begins; the app's phase id alone is not enough. */
    step: string;
    permanents: readonly XenagosPermanent[];
}

export type XenagosNoTriggerReason =
    | 'not_beginning_of_combat'
    | 'not_your_turn'
    | 'xenagos_not_on_battlefield'
    | 'xenagos_not_controlled';

export type XenagosTriggerCheck =
    | { triggers: false; reason: XenagosNoTriggerReason; legalTargetUids: readonly [] }
    | { triggers: true; legalTargetUids: readonly string[] };

export type XenagosCreatureCheck =
    | { present: false }
    | {
          present: true;
          isCreature: boolean;
          devotion: number;
          threshold: number;
      };

export type XenagosResolutionFailureReason =
    | XenagosNoTriggerReason
    | 'no_legal_target'
    | 'target_not_found'
    | 'target_is_self'
    | 'target_not_controlled'
    | 'target_not_a_creature'
    | 'target_untargetable'
    | 'target_power_unavailable';

export type XenagosResolution =
    | {
          ok: true;
          targetUid: string;
          /** X in "+X/+X" as it resolves. Negative power produces a negative bonus. */
          powerBonus: number;
          toughnessBonus: number;
          grantsHaste: true;
          alreadyHadHaste: boolean;
          duration: 'end_of_turn';
      }
    | { ok: false; reason: XenagosResolutionFailureReason };

/** True only for the God of Revels printing, not for other cards named Xenagos. */
export function isXenagosGodOfRevels(card: Pick<Card, 'name'>): boolean {
    return (card.name || '').trim().toLowerCase() === XENAGOS_GOD_OF_REVELS_NAME.toLowerCase();
}

/**
 * Counts mana symbols of `colors` in one mana cost. A hybrid symbol counts for both of its
 * colors, which is what makes {R/G} worth two toward devotion to red and green. Phyrexian
 * ({R/P}) and colorless-hybrid ({2/R}) symbols count for their colored half. Generic, {X},
 * {C}, and {S} contribute nothing. Only the front face of a modal double-faced card is counted.
 */
export function countDevotionSymbols(manaCost: string | null | undefined, colors: readonly DevotionColor[]): number {
    if (!manaCost) return 0;

    const wanted = new Set<string>(colors);
    if (wanted.size === 0) return 0;

    const frontFace = manaCost.split('//')[0] ?? '';
    const symbols = frontFace.match(/\{[^}]+\}/g) ?? [];
    let total = 0;

    for (const symbol of symbols) {
        const inner = symbol.slice(1, -1).trim().toUpperCase();
        if (!inner) continue;

        if (DEVOTION_COLORS.has(inner)) {
            if (wanted.has(inner)) total += 1;
            continue;
        }

        if (inner.includes('/')) {
            for (const part of inner.split('/')) {
                if (DEVOTION_COLORS.has(part) && wanted.has(part)) total += 1;
            }
        }
    }

    return total;
}

/** Your devotion to red and green: every red and green symbol on permanents you control. */
export function devotionToRedAndGreen(permanents: readonly DevotionPermanent[], controllerId: string): number {
    let total = 0;
    for (const permanent of permanents) {
        if (permanent.controllerId !== controllerId) continue;
        total += countDevotionSymbols(permanent.manaCost, XENAGOS_DEVOTION_COLORS);
    }
    return total;
}

/**
 * Resolves the static ability "as long as your devotion ... is less than seven, Xenagos isn't a
 * creature", using the devotion of Xenagos's controller. Xenagos's own mana cost counts because
 * he is a permanent that player controls even while he is not a creature. The caller must include
 * the Xenagos entry in `permanents`.
 */
export function xenagosCreatureCheck(state: XenagosTriggerState): XenagosCreatureCheck {
    const xenagos = state.permanents.find((permanent) => permanent.uid === state.xenagosUid);
    if (!xenagos) return { present: false };

    const devotion = devotionToRedAndGreen(state.permanents, xenagos.controllerId);
    const isCreature = devotion >= XENAGOS_DEVOTION_THRESHOLD;

    return {
        present: true,
        isCreature,
        devotion,
        threshold: XENAGOS_DEVOTION_THRESHOLD,
    };
}

/**
 * Evaluates whether the beginning-of-combat ability triggers for the player in `controllerId`,
 * and lists the legal targets they may choose. An empty target list means the ability triggers
 * but has no legal target (so it is removed without effect).
 *
 * The ability is an ability of the permanent, not of a creature: it still triggers when Xenagos's
 * devotion is below seven.
 */
export function checkXenagosCombatTrigger(state: XenagosTriggerState): XenagosTriggerCheck {
    if (state.step !== BEGINNING_OF_COMBAT) {
        return { triggers: false, reason: 'not_beginning_of_combat', legalTargetUids: [] };
    }
    if (state.activePlayerId !== state.controllerId) {
        return { triggers: false, reason: 'not_your_turn', legalTargetUids: [] };
    }

    const xenagos = state.permanents.find((permanent) => permanent.uid === state.xenagosUid);
    if (!xenagos) {
        return { triggers: false, reason: 'xenagos_not_on_battlefield', legalTargetUids: [] };
    }
    if (xenagos.controllerId !== state.controllerId) {
        return { triggers: false, reason: 'xenagos_not_controlled', legalTargetUids: [] };
    }

    const legalTargetUids = state.permanents
        .filter(
            (permanent) =>
                permanent.uid !== state.xenagosUid &&
                permanent.controllerId === state.controllerId &&
                permanent.isCreature &&
                permanent.isTargetable !== false,
        )
        .map((permanent) => permanent.uid);

    return { triggers: true, legalTargetUids };
}

/**
 * Resolves the trigger for a chosen target. Legality is checked again here because the target
 * must still be legal when the ability resolves, and X ("that creature's power") is read now,
 * not when targets were chosen.
 *
 * This function does not mutate state. The caller applies the returned +X/+X (and haste) until
 * end of turn.
 */
export function resolveXenagosCombatTrigger(state: XenagosTriggerState, targetUid: string): XenagosResolution {
    const check = checkXenagosCombatTrigger(state);
    if (!check.triggers) {
        return { ok: false, reason: check.reason };
    }
    if (check.legalTargetUids.length === 0) {
        return { ok: false, reason: 'no_legal_target' };
    }

    const target = state.permanents.find((permanent) => permanent.uid === targetUid);
    if (!target) return { ok: false, reason: 'target_not_found' };
    if (targetUid === state.xenagosUid) return { ok: false, reason: 'target_is_self' };
    if (target.controllerId !== state.controllerId) {
        return { ok: false, reason: 'target_not_controlled' };
    }
    if (!target.isCreature) return { ok: false, reason: 'target_not_a_creature' };
    if (target.isTargetable === false) return { ok: false, reason: 'target_untargetable' };
    if (typeof target.power !== 'number' || !Number.isFinite(target.power)) {
        return { ok: false, reason: 'target_power_unavailable' };
    }

    const bonus = Math.trunc(target.power);
    return {
        ok: true,
        targetUid,
        powerBonus: bonus,
        toughnessBonus: bonus,
        grantsHaste: true,
        alreadyHadHaste: target.hasHaste === true,
        duration: 'end_of_turn',
    };
}
