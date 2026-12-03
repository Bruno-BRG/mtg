import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';
import type { Card } from '../../types/mtg';

/*
 * Equipment rules, first batch:
 *   Lightning Greaves  Equipped creature has haste and shroud. Equip {0}
 *   Swiftfoot Boots    Equipped creature has hexproof and haste. Equip {1}
 *
 * Every function is pure: callers pass a minimal permanent snapshot and get a
 * decision back. The human table and the bot engine can therefore share the
 * same legality checks and the same cost numbers.
 *
 * Control, not ownership, decides these rules:
 *   - Equip may target only a creature controlled by the player activating it,
 *     and only that player may activate the Equipment's equip ability.
 *   - Hexproof stops spells and abilities controlled by the target creature's
 *     opponents, so `targetingPlayerId` is compared with `controllerId`.
 * `ownerId` is carried on every permanent for zone moves ("return it to its
 * owner's hand"), but it never changes an equip or targeting decision.
 *
 * Not modelled (deliberately unsupported): protection and ward, "can't be
 * equipped"/"can't be targeted" effects, hexproof from a quality, control
 * changes while an Equipment is attached, attaching through a non-equip effect,
 * cost reductions/increases, hybrid/Phyrexian/X equip costs (the parser rejects
 * them), layers/type-changing effects, and triggers other than the granted
 * static keywords. Only the `Equipped creature has ...` wording is parsed.
 */

export type PlayerId = string;

export type EquipmentCard = Pick<Card, 'name' | 'type_line' | 'oracle_text' | 'keywords'>;

/** A battlefield permanent in the smallest shape these rules need. */
export interface PermanentState {
    readonly uid: string;
    readonly card: EquipmentCard;
    readonly ownerId: PlayerId;
    readonly controllerId: PlayerId;
}

/** An Equipment permanent. `attachedTo` is the uid of the creature it equips. */
export interface EquipmentPermanent extends PermanentState {
    readonly attachedTo: string | null;
}

export interface GrantedKeywords {
    readonly haste: boolean;
    readonly shroud: boolean;
    readonly hexproof: boolean;
}

export interface EquipCost {
    readonly generic: number;
    readonly colored: Readonly<Record<ManaColor, number>>;
    /** The mana symbols as printed, e.g. `{1}`. */
    readonly raw: string;
}

export interface EquipmentProfile {
    readonly isEquipment: boolean;
    readonly grants: GrantedKeywords;
    /** Null when there is no Equip line or its cost cannot be priced. */
    readonly cost: EquipCost | null;
}

export interface EquipTiming {
    readonly activePlayerId: PlayerId;
    /** Phase id from the shared table state, e.g. `main1`, `combat`, `end`. */
    readonly phase: string;
    readonly stackEmpty: boolean;
}

export interface EquipCheckInput {
    readonly playerId: PlayerId;
    readonly equipment: EquipmentPermanent;
    readonly target: PermanentState;
    /** Every Equipment on the battlefield; stale entries are ignored by uid. */
    readonly equipmentOnBattlefield: readonly EquipmentPermanent[];
    readonly timing: EquipTiming;
    readonly mana: ManaPool;
}

export type EquipDenial =
    | 'not_an_equipment'
    | 'no_equip_ability'
    | 'unsupported_equip_cost'
    | 'equipment_not_controlled'
    | 'target_not_a_creature'
    | 'target_not_controlled'
    | 'not_sorcery_timing'
    | 'target_has_shroud'
    | 'target_has_hexproof'
    | 'insufficient_mana';

export type EquipDecision =
    | { readonly legal: true; readonly cost: EquipCost }
    | { readonly legal: false; readonly reason: EquipDenial };

export type TargetDenial = 'shroud' | 'hexproof';

export interface TargetCheckInput {
    readonly target: PermanentState;
    /** Every Equipment on the battlefield; only those attached to target apply. */
    readonly equipment: readonly EquipmentPermanent[];
    readonly targetingPlayerId: PlayerId;
}

export interface TargetLegality {
    readonly legal: boolean;
    readonly reason?: TargetDenial;
}

export interface SummoningSicknessInput {
    readonly creature: PermanentState;
    readonly equipment: readonly EquipmentPermanent[];
    readonly enteredTurn: number;
    readonly currentTurn: number;
}

export const EQUIP_DENIAL_TEXT: Record<EquipDenial, string> = {
    not_an_equipment: 'This card is not an Equipment.',
    no_equip_ability: 'This Equipment has no Equip ability.',
    unsupported_equip_cost: 'This Equip cost is not supported (only generic costs and basic colored pips are priced).',
    equipment_not_controlled: 'Only the controller of an Equipment can activate its equip ability.',
    target_not_a_creature: 'Equip can target only a creature.',
    target_not_controlled: 'Equip can target only a creature you control.',
    not_sorcery_timing: 'Equip can be activated only as a sorcery: on your turn, in a main phase, with an empty stack.',
    target_has_shroud: "A creature with shroud can't be the target of spells or abilities.",
    target_has_hexproof: "A creature with hexproof can't be the target of spells or abilities an opponent controls.",
    insufficient_mana: 'Not enough mana to pay the Equip cost.',
};

export const TARGET_DENIAL_TEXT: Record<TargetDenial, string> = {
    shroud: "A creature with shroud can't be the target of spells or abilities.",
    hexproof: "A creature with hexproof can't be the target of spells or abilities an opponent controls.",
};

const NO_GRANTS: GrantedKeywords = { haste: false, shroud: false, hexproof: false };
const BASIC_COLORS = ['W', 'U', 'B', 'R', 'G'] as const;
const MANA_COLORS: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

const EQUIP_COST_LINE = /(?:^|\n)\s*Equip\s+((?:\{[^}\n]+\}\s*)+)/i;
const EQUIPPED_CLAUSE = /equipped creature\b([^.\n]*)/i;
const EQUIP_SYMBOL = /\{([^}]+)\}/g;

type ParsedEquipCost =
    | { readonly status: 'none' }
    | { readonly status: 'unsupported' }
    | { readonly status: 'ok'; readonly cost: EquipCost };

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function frontTypeLine(card: EquipmentCard): string {
    return (card.type_line || '').split('//')[0].toLowerCase();
}

function cardHasKeyword(card: EquipmentCard, keyword: string): boolean {
    const normalized = keyword.trim();
    if (!normalized) return false;

    const escaped = escapeRegExp(normalized);
    const keywords = card.keywords || '';
    if (keywords && new RegExp(`\\b${escaped}\\b`, 'i').test(keywords)) {
        return true;
    }

    const oracle = card.oracle_text || '';
    return new RegExp(`(?:^|\\n|,)\\s*${escaped}(?=\\s*(?:[,.;(\\n]|$))`, 'i').test(oracle);
}

function isBasicManaColor(value: string): value is Exclude<ManaColor, 'C'> {
    return value === 'W' || value === 'U' || value === 'B' || value === 'R' || value === 'G';
}

function emptyColoredCost(): Record<ManaColor, number> {
    return { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
}

function parseEquipCostDetailed(oracleText: string): ParsedEquipCost {
    const match = (oracleText || '').match(EQUIP_COST_LINE);
    if (!match) return { status: 'none' };

    const symbols = (match[1] || '').match(EQUIP_SYMBOL);
    if (!symbols || symbols.length === 0) return { status: 'unsupported' };

    const colored = emptyColoredCost();
    let generic = 0;

    for (const symbol of symbols) {
        const inner = symbol.slice(1, -1).trim().toUpperCase();
        if (/^\d+$/.test(inner)) {
            generic += Number.parseInt(inner, 10);
            continue;
        }
        if (inner === 'C') {
            colored.C += 1;
            continue;
        }
        if (isBasicManaColor(inner)) {
            colored[inner] += 1;
            continue;
        }
        return { status: 'unsupported' };
    }

    return { status: 'ok', cost: { generic, colored, raw: match[1].trim() } };
}

/** Prices an Equip line; null when absent or written with unsupported symbols. */
export function parseEquipCost(oracleText: string): EquipCost | null {
    const parsed = parseEquipCostDetailed(oracleText);
    return parsed.status === 'ok' ? parsed.cost : null;
}

export function isEquipmentCard(card: EquipmentCard): boolean {
    return frontTypeLine(card).includes('equipment');
}

export function isCreatureCard(card: EquipmentCard): boolean {
    return frontTypeLine(card).includes('creature');
}

function parseGrantedKeywords(oracleText: string): GrantedKeywords {
    const match = (oracleText || '').match(EQUIPPED_CLAUSE);
    if (!match) return { ...NO_GRANTS };

    const clause = match[1] || '';
    return {
        haste: /\bhaste\b/i.test(clause),
        shroud: /\bshroud\b/i.test(clause),
        hexproof: /\bhexproof\b/i.test(clause),
    };
}

export function getEquipmentProfile(card: EquipmentCard): EquipmentProfile {
    return {
        isEquipment: isEquipmentCard(card),
        grants: parseGrantedKeywords(card.oracle_text),
        cost: parseEquipCost(card.oracle_text),
    };
}

/** Every Equipment attached to the given creature, in battlefield order. */
export function getAttachedEquipment(
    targetUid: string,
    equipment: readonly EquipmentPermanent[],
): EquipmentPermanent[] {
    return equipment.filter((item) => item.attachedTo === targetUid);
}

/** Unions the static keywords granted by the passed attached Equipment. */
export function getEquippedGrants(attachedEquipment: readonly EquipmentPermanent[]): GrantedKeywords {
    let haste = false;
    let shroud = false;
    let hexproof = false;

    for (const equipment of attachedEquipment) {
        const profile = getEquipmentProfile(equipment.card);
        if (!profile.isEquipment) continue;
        haste = haste || profile.grants.haste;
        shroud = shroud || profile.grants.shroud;
        hexproof = hexproof || profile.grants.hexproof;
    }

    return { haste, shroud, hexproof };
}

export function getGrantsForCreature(targetUid: string, equipment: readonly EquipmentPermanent[]): GrantedKeywords {
    return getEquippedGrants(getAttachedEquipment(targetUid, equipment));
}

/** Equip is sorcery-speed: your turn, a main phase, and an empty stack. */
export function isEquipTimingLegal(timing: EquipTiming, playerId: PlayerId): boolean {
    return (
        timing.stackEmpty &&
        timing.activePlayerId === playerId &&
        (timing.phase === 'main1' || timing.phase === 'main2')
    );
}

export function canPayEquipCost(cost: EquipCost, mana: ManaPool): boolean {
    const pool: Record<ManaColor, number> = {
        W: Math.max(0, mana.W || 0),
        U: Math.max(0, mana.U || 0),
        B: Math.max(0, mana.B || 0),
        R: Math.max(0, mana.R || 0),
        G: Math.max(0, mana.G || 0),
        C: Math.max(0, mana.C || 0),
    };

    for (const color of BASIC_COLORS) {
        if (pool[color] < cost.colored[color]) return false;
        pool[color] -= cost.colored[color];
    }

    if (pool.C < cost.colored.C) return false;
    pool.C -= cost.colored.C;

    const remaining = MANA_COLORS.reduce((total, color) => total + pool[color], 0);
    return remaining >= cost.generic;
}

/**
 * Whether a player may target a permanent with a spell or ability.
 *
 * Shroud blocks every player, including the controller. Hexproof blocks only
 * players other than the creature's controller (owner is irrelevant). The
 * static grants apply only while an Equipment is attached, so callers must pass
 * the current attachment records, not just the cards.
 */
export function getTargetLegality(input: TargetCheckInput): TargetLegality {
    if (!isCreatureCard(input.target.card)) return { legal: true };

    const grants = getGrantsForCreature(input.target.uid, input.equipment);
    if (grants.shroud) return { legal: false, reason: 'shroud' };
    if (grants.hexproof && input.targetingPlayerId !== input.target.controllerId) {
        return { legal: false, reason: 'hexproof' };
    }
    return { legal: true };
}

/**
 * Whether the equip ability may be activated now.
 *
 * On success the caller pays `cost` from the shared mana pool and records
 * `equipment.uid -> target.uid` in the attachment map. Re-equipping the same
 * creature is legal unless an attached static ability (shroud) stops the equip
 * ability from targeting it; hexproof does not stop its own controller.
 */
export function getEquipLegality(input: EquipCheckInput): EquipDecision {
    const profile = getEquipmentProfile(input.equipment.card);
    if (!profile.isEquipment) {
        return { legal: false, reason: 'not_an_equipment' };
    }

    const parsedCost = parseEquipCostDetailed(input.equipment.card.oracle_text);
    if (parsedCost.status === 'none') {
        return { legal: false, reason: 'no_equip_ability' };
    }
    if (parsedCost.status === 'unsupported') {
        return { legal: false, reason: 'unsupported_equip_cost' };
    }

    if (input.equipment.controllerId !== input.playerId) {
        return { legal: false, reason: 'equipment_not_controlled' };
    }
    if (!isCreatureCard(input.target.card)) {
        return { legal: false, reason: 'target_not_a_creature' };
    }
    if (input.target.controllerId !== input.playerId) {
        return { legal: false, reason: 'target_not_controlled' };
    }
    if (!isEquipTimingLegal(input.timing, input.playerId)) {
        return { legal: false, reason: 'not_sorcery_timing' };
    }

    // The Equipment being activated is authoritative for its own attachment;
    // this also handles a caller that passes a stale battlefield list.
    const equipment = [
        ...input.equipmentOnBattlefield.filter((item) => item.uid !== input.equipment.uid),
        input.equipment,
    ];
    const targetLegality = getTargetLegality({
        target: input.target,
        equipment,
        targetingPlayerId: input.playerId,
    });
    if (!targetLegality.legal) {
        return {
            legal: false,
            reason: targetLegality.reason === 'shroud' ? 'target_has_shroud' : 'target_has_hexproof',
        };
    }

    if (!canPayEquipCost(parsedCost.cost, input.mana)) {
        return { legal: false, reason: 'insufficient_mana' };
    }

    return { legal: true, cost: parsedCost.cost };
}

export function hasEffectiveHaste(creature: PermanentState, equipment: readonly EquipmentPermanent[]): boolean {
    if (cardHasKeyword(creature.card, 'Haste')) return true;
    return getGrantsForCreature(creature.uid, equipment).haste;
}

/**
 * Summoning sickness after Equipment is accounted for. The granted haste on
 * these Equipment also covers {T} abilities ("no matter when it came under your
 * control"), so a false result lets the creature attack and tap.
 *
 * `enteredTurn === currentTurn` means the creature came under its controller's
 * control this turn; callers that track control changes should pass the turn of
 * the most recent control change.
 */
export function isSummoningSick(input: SummoningSicknessInput): boolean {
    if (!isCreatureCard(input.creature.card)) return false;
    if (hasEffectiveHaste(input.creature, input.equipment)) return false;
    return input.enteredTurn >= input.currentTurn;
}
