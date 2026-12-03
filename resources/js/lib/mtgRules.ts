import type { ManaColor, ManaPool } from '../components/tabletop/ManaPoolBar';
import type { Card } from '../types/mtg';

export interface FormatRules {
    format: string;
    startingLife: number;
    commanderTaxStep: number;
    commanderDamageLethal: number;
    freeFirstMulligan: boolean;
    firstPlayerSkipsTurn1Draw: boolean;
    maxHandSize: number;
}

export interface ParsedManaCost {
    colored: Record<ManaColor, number>;
    generic: number;
    hybrid: Array<[ManaColor, ManaColor]>;
    hasX: boolean;
}

export interface ManaCheckResult {
    ok: boolean;
    missingText: string;
}

export interface EntersTappedInfo {
    entersTapped: boolean;
    isShockland: boolean;
}

export interface CanPlayCardParams {
    card: Card;
    phaseId: string;
    stackLength: number;
    landsPlayedThisTurn: number;
    manaPool: ManaPool;
    fromCommandZone?: boolean;
    commanderCastCount?: number;
    format: string;
    strictMode: boolean;
    greatestCreaturePower?: number;
}

export interface CanPlayCardResult {
    playable: boolean;
    reason?: string;
    cost?: ParsedManaCost;
}

export interface TargetingSpec {
    action: 'destroy' | 'exile' | 'bounce' | 'damage';
    amount?: number;
    prompt: string;
}

export interface PhaseTrigger {
    phase: 'upkeep' | 'end';
    kind: 'proliferate' | 'draw' | 'gain_life' | 'lose_life' | 'scry';
    amount: number;
    label: string;
}

export type ParsedCardEffect =
    | { kind: 'draw'; count: number }
    | { kind: 'gain_life'; amount: number }
    | { kind: 'lose_life'; amount: number }
    | { kind: 'scry'; count: number }
    | { kind: 'surveil'; count: number }
    | { kind: 'tutor'; landOnly: boolean; toBattlefieldTapped: boolean }
    | { kind: 'create_token'; name: string; count: number; isTreasure: boolean }
    | { kind: 'proliferate' }
    | {
          kind: 'destroy_or_exile_target';
          action: 'destroy' | 'exile' | 'bounce';
          description: string;
      }
    | { kind: 'counter_spell' }
    | { kind: 'damage'; amount: number };

const ALL_MANA_COLORS: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];
const COLORED_MANA: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G'];

const NUMBER_WORDS: Record<string, number> = {
    a: 1,
    an: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
};

function isManaColor(value: string): value is ManaColor {
    return (
        value === 'W' ||
        value === 'U' ||
        value === 'B' ||
        value === 'R' ||
        value === 'G' ||
        value === 'C'
    );
}

function emptyColoredCost(): Record<ManaColor, number> {
    return { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
}

function cloneManaPool(pool: ManaPool): ManaPool {
    return {
        W: Math.max(0, pool.W || 0),
        U: Math.max(0, pool.U || 0),
        B: Math.max(0, pool.B || 0),
        R: Math.max(0, pool.R || 0),
        G: Math.max(0, pool.G || 0),
        C: Math.max(0, pool.C || 0),
    };
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseQuantity(token: string): number {
    const normalized = token.trim().toLowerCase();
    if (/^\d+$/.test(normalized)) {
        return Number.parseInt(normalized, 10);
    }
    return NUMBER_WORDS[normalized] ?? 1;
}

export function getFormatRules(format: string): FormatRules {
    const normalized = (format || '').trim().toLowerCase();

    if (normalized === 'commander' || normalized === 'edh') {
        return {
            format: normalized,
            startingLife: 40,
            commanderTaxStep: 2,
            commanderDamageLethal: 21,
            freeFirstMulligan: true,
            firstPlayerSkipsTurn1Draw: false,
            maxHandSize: 7,
        };
    }

    return {
        format: normalized || 'casual',
        startingLife: 20,
        commanderTaxStep: 0,
        commanderDamageLethal: 0,
        freeFirstMulligan: false,
        firstPlayerSkipsTurn1Draw: true,
        maxHandSize: 7,
    };
}

export function parseManaCostDetailed(manaCost: string, extraGeneric = 0): ParsedManaCost {
    const colored = emptyColoredCost();
    const hybrid: Array<[ManaColor, ManaColor]> = [];
    let generic = Math.max(0, Math.floor(extraGeneric || 0));
    let hasX = false;

    const frontFaceCost = (manaCost || '').split('//')[0] ?? '';
    const tokens = frontFaceCost.match(/\{[^}]+\}/g) ?? [];

    for (const rawToken of tokens) {
        const inner = rawToken.slice(1, -1).trim().toUpperCase();
        if (!inner) continue;

        if (inner === 'X') {
            hasX = true;
            continue;
        }

        if (/^\d+$/.test(inner)) {
            generic += Number.parseInt(inner, 10);
            continue;
        }

        if (isManaColor(inner)) {
            colored[inner] += 1;
            continue;
        }

        if (inner.includes('/')) {
            const [left = '', right = ''] = inner.split('/');
            if (isManaColor(left) && isManaColor(right)) {
                hybrid.push([left, right]);
            } else if (/^\d+$/.test(left) && isManaColor(right)) {
                generic += Number.parseInt(left, 10);
            } else if (isManaColor(left) && right === 'P') {
                colored[left] += 1;
            }
        }
    }

    return { colored, generic, hybrid, hasX };
}

export function getManaCostTotal(cost: ParsedManaCost): number {
    const coloredSum = ALL_MANA_COLORS.reduce((sum, color) => sum + cost.colored[color], 0);
    return coloredSum + cost.generic + cost.hybrid.length;
}

export function formatManaCost(cost: ParsedManaCost): string {
    const parts: string[] = [];
    if (cost.hasX) parts.push('{X}');
    if (cost.generic > 0) parts.push(`{${cost.generic}}`);
    for (const [a, b] of cost.hybrid) {
        parts.push(`{${a}/${b}}`);
    }
    for (const color of ALL_MANA_COLORS) {
        for (let i = 0; i < cost.colored[color]; i++) {
            parts.push(`{${color}}`);
        }
    }
    return parts.length > 0 ? parts.join('') : '{0}';
}

function solveHybridExact(
    pool: ManaPool,
    hybrid: Array<[ManaColor, ManaColor]>,
    index = 0
): ManaPool | null {
    if (index >= hybrid.length) {
        return pool;
    }

    const [a, b] = hybrid[index];
    const choices: ManaColor[] = a === b ? [a] : pool[a] >= pool[b] ? [a, b] : [b, a];

    for (const choice of choices) {
        if (pool[choice] > 0) {
            const next = { ...pool, [choice]: pool[choice] - 1 };
            const solved = solveHybridExact(next, hybrid, index + 1);
            if (solved) return solved;
        }
    }

    return null;
}

function trySpendMana(
    pool: ManaPool,
    cost: ParsedManaCost
): { ok: true; nextPool: ManaPool } | { ok: false; missingText: string } {
    const remaining = cloneManaPool(pool);
    const missingTokens: string[] = [];

    for (const color of ALL_MANA_COLORS) {
        const needed = cost.colored[color] || 0;
        if (needed <= 0) continue;

        if (remaining[color] >= needed) {
            remaining[color] -= needed;
        } else {
            const deficit = needed - remaining[color];
            remaining[color] = 0;
            for (let i = 0; i < deficit; i++) {
                missingTokens.push(`{${color}}`);
            }
        }
    }

    let afterHybrid = remaining;
    if (cost.hybrid.length > 0) {
        const exactSolution =
            cost.hybrid.length <= 10 ? solveHybridExact(remaining, cost.hybrid) : null;

        if (exactSolution) {
            afterHybrid = exactSolution;
        } else {
            for (const [a, b] of cost.hybrid) {
                if (afterHybrid[a] > 0 || afterHybrid[b] > 0) {
                    const chosen = afterHybrid[a] >= afterHybrid[b] ? a : b;
                    afterHybrid[chosen] -= 1;
                } else {
                    missingTokens.push(`{${a}/${b}}`);
                }
            }
        }
    }

    let genericNeeded = Math.max(0, cost.generic || 0);
    if (genericNeeded > 0 && afterHybrid.C > 0) {
        const usedColorless = Math.min(afterHybrid.C, genericNeeded);
        afterHybrid.C -= usedColorless;
        genericNeeded -= usedColorless;
    }

    while (genericNeeded > 0) {
        let bestColor: ManaColor | null = null;
        let bestAmount = 0;

        for (const color of COLORED_MANA) {
            if (afterHybrid[color] > bestAmount) {
                bestAmount = afterHybrid[color];
                bestColor = color;
            }
        }

        if (!bestColor) break;
        afterHybrid[bestColor] -= 1;
        genericNeeded -= 1;
    }

    if (genericNeeded > 0) {
        missingTokens.push(`{${genericNeeded}}`);
    }

    if (missingTokens.length > 0) {
        return { ok: false, missingText: `Missing ${missingTokens.join('')}` };
    }

    return { ok: true, nextPool: afterHybrid };
}

export function canPayMana(pool: ManaPool, cost: ParsedManaCost): ManaCheckResult {
    const result = trySpendMana(pool, cost);
    if (result.ok) {
        return { ok: true, missingText: '' };
    }
    return { ok: false, missingText: result.missingText };
}

export function spendMana(pool: ManaPool, cost: ParsedManaCost): ManaPool | null {
    const result = trySpendMana(pool, cost);
    return result.ok ? result.nextPool : null;
}

export function getEffectiveCreaturePower(card: Card, counters = 0): number {
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    if (!frontType.includes('creature')) return 0;

    const basePower = Number.parseInt(card.power || '', 10);
    const counterBonus = Math.max(0, Math.floor(counters || 0));
    return Math.max(0, (Number.isFinite(basePower) ? basePower : 0) + counterBonus);
}

export function getGreatestCreaturePower(
    permanents: Array<{ card: Card; counters?: number }>
): number {
    return permanents.reduce(
        (greatest, permanent) =>
            Math.max(greatest, getEffectiveCreaturePower(permanent.card, permanent.counters ?? 0)),
        0
    );
}

export function hasGreatestPowerCostReduction(card: Card): boolean {
    return /this spell costs \{X\} less to cast, where X is the greatest power among creatures you control/i.test(
        card.oracle_text || ''
    );
}

export function applyGreatestPowerCostReduction(
    cost: ParsedManaCost,
    greatestPower: number
): ParsedManaCost {
    const reduction = Math.max(
        0,
        Math.floor(Number.isFinite(greatestPower) ? greatestPower : 0)
    );

    return {
        ...cost,
        colored: { ...cost.colored },
        hybrid: [...cost.hybrid],
        generic: Math.max(0, cost.generic - reduction),
    };
}

export function isTokenCard(card: Card): boolean {
    return /\btoken\b/i.test(card.type_line || '');
}

export function isTheGreatHenge(card: Card): boolean {
    return (card.name || '').trim().toLowerCase() === 'the great henge';
}

export function shouldTheGreatHengeTrigger(
    enteringCard: Card,
    battlefield: Array<{ card: Card }>
): boolean {
    const frontType = ((enteringCard.type_line || '').split('//')[0] ?? '').toLowerCase();
    if (!frontType.includes('creature')) return false;
    if (isTokenCard(enteringCard)) return false;
    return battlefield.some((permanent) => isTheGreatHenge(permanent.card));
}

const TAP_ABILITY_LINE = /^\s*\{T\}\s*:\s*(.+)$/i;

export function getTapAbilityMana(card: Card): Partial<ManaPool> {
    const oracle = card.oracle_text || '';

    for (const line of oracle.split(/\n+/)) {
        const abilityMatch = line.match(TAP_ABILITY_LINE);
        if (!abilityMatch) continue;

        const addMatch = abilityMatch[1].match(/\bAdd\s+([^.\n]+)/i);
        if (!addMatch) continue;

        const symbols = addMatch[1].match(/\{(W|U|B|R|G|C)\}/gi);
        if (!symbols || symbols.length === 0) continue;

        // An "or" choice cannot be resolved without the player, so keep the first option.
        if (/\bor\b|\bou\b/i.test(addMatch[1])) {
            const color = symbols[0].slice(1, -1).toUpperCase() as ManaColor;
            return { [color]: 1 };
        }

        const mana: Partial<ManaPool> = {};
        for (const raw of symbols) {
            const color = raw.slice(1, -1).toUpperCase() as ManaColor;
            mana[color] = (mana[color] ?? 0) + 1;
        }
        return mana;
    }

    return {};
}

export function getTapAbilityLifeGain(card: Card): number {
    const oracle = card.oracle_text || '';
    let total = 0;

    for (const line of oracle.split(/\n+/)) {
        if (!TAP_ABILITY_LINE.test(line)) continue;
        const match = line.match(/\byou gain (\d+) life\b/i);
        if (match) total += Number.parseInt(match[1], 10);
    }

    return total;
}

export function cardHasKeyword(card: Card, keyword: string): boolean {
    const normalizedKeyword = keyword.trim();
    if (!normalizedKeyword) return false;

    const escaped = escapeRegExp(normalizedKeyword);
    const keywordsField = card.keywords || '';
    if (keywordsField && new RegExp(`\\b${escaped}\\b`, 'i').test(keywordsField)) {
        return true;
    }

    const oracle = card.oracle_text || '';
    if (!oracle) return false;

    return new RegExp(`(?:^|\\n|,)\\s*${escaped}(?=\\s*(?:[,.;(\\n]|$))`, 'i').test(oracle);
}

export function isInstantSpeed(card: Card): boolean {
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    return frontType.includes('instant') || cardHasKeyword(card, 'Flash');
}

export function isPermanentCard(card: Card): boolean {
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    const permanentTypes = [
        'creature',
        'land',
        'artifact',
        'enchantment',
        'planeswalker',
        'battle',
    ];
    if (permanentTypes.some((type) => frontType.includes(type))) {
        return true;
    }
    if (frontType.includes('instant') || frontType.includes('sorcery')) {
        return false;
    }
    return false;
}

export function isEquipment(card: Card): boolean {
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    return frontType.includes('equipment');
}

export function isPlaneswalker(card: Card): boolean {
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    return frontType.includes('planeswalker');
}

export function isTreasure(card: Card): boolean {
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    const nameLower = (card.name || '').trim().toLowerCase();
    return (
        frontType.includes('treasure') ||
        nameLower === 'treasure' ||
        nameLower === 'tesouro'
    );
}

export function entersTappedInfo(card: Card): EntersTappedInfo {
    const oracle = card.oracle_text || '';
    const entersTapped = /enters(?:\s+the\s+battlefield)?\s+tapped/i.test(oracle);
    const isShockland = entersTapped && /pay\s+2\s+life/i.test(oracle);
    return { entersTapped, isShockland };
}

export function hasSummoningSickness(
    card: Card,
    enteredTurn: number,
    currentTurn: number
): boolean {
    const isCreature = (card.type_line || '').toLowerCase().includes('creature');
    if (!isCreature) return false;
    if (cardHasKeyword(card, 'Haste')) return false;
    return enteredTurn >= currentTurn;
}

export function doesAttackTapCard(card: Card): boolean {
    return !cardHasKeyword(card, 'Vigilance');
}

export function canCreatureAttack(
    card: Card,
    options: { tapped: boolean; enteredTurn: number; currentTurn: number }
): { canAttack: boolean; reason?: string } {
    if (options.tapped) {
        return { canAttack: false, reason: 'Tapped creatures cannot attack.' };
    }
    if (cardHasKeyword(card, 'Defender')) {
        return {
            canAttack: false,
            reason: 'Creatures with Defender cannot attack.',
        };
    }
    if (hasSummoningSickness(card, options.enteredTurn, options.currentTurn)) {
        return {
            canAttack: false,
            reason: 'Summoning sickness: entered this turn without Haste.',
        };
    }
    return { canAttack: true };
}

export function canActivateTapAbility(
    card: Card,
    options: { tapped: boolean; enteredTurn: number; currentTurn: number }
): { canTap: boolean; reason?: string } {
    if (options.tapped) {
        return { canTap: false, reason: 'This permanent is already tapped.' };
    }
    if (hasSummoningSickness(card, options.enteredTurn, options.currentTurn)) {
        return {
            canTap: false,
            reason: 'Summoning sickness prevents activating tap ({T}) abilities without Haste.',
        };
    }
    return { canTap: true };
}

export function canPlayCardNow(params: CanPlayCardParams): CanPlayCardResult {
    const {
        card,
        phaseId,
        stackLength,
        landsPlayedThisTurn,
        manaPool,
        fromCommandZone = false,
        commanderCastCount = 0,
        format,
        strictMode,
        greatestCreaturePower,
    } = params;

    if (!strictMode) {
        return { playable: true };
    }

    const isMainPhase = phaseId === 'main1' || phaseId === 'main2';
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    const isLand = frontType.includes('land');

    if (isLand) {
        if (!isMainPhase) {
            return {
                playable: false,
                reason: 'Lands can only be played during Main Phase 1 or 2.',
            };
        }
        if (stackLength > 0) {
            return {
                playable: false,
                reason: 'Cannot play lands while spells or abilities are on the stack.',
            };
        }
        if (landsPlayedThisTurn >= 1) {
            return {
                playable: false,
                reason: 'Land drop limit reached (1 land per turn).',
            };
        }
        return { playable: true };
    }

    if (!isInstantSpeed(card)) {
        if (!isMainPhase) {
            return {
                playable: false,
                reason: `${card.name} can only be cast at sorcery speed (Main Phase 1 or 2).`,
            };
        }
        if (stackLength > 0) {
            return {
                playable: false,
                reason: `${card.name} requires an empty stack to cast (sorcery speed).`,
            };
        }
    }

    const rules = getFormatRules(format);
    const extraTax = fromCommandZone
        ? Math.max(0, commanderCastCount) * rules.commanderTaxStep
        : 0;
    const parsedCost = parseManaCostDetailed(card.mana_cost || '', extraTax);
    const cost =
        greatestCreaturePower !== undefined && hasGreatestPowerCostReduction(card)
            ? applyGreatestPowerCostReduction(parsedCost, greatestCreaturePower)
            : parsedCost;
    const manaCheck = canPayMana(manaPool, cost);

    if (!manaCheck.ok) {
        const baseMana = card.mana_cost || '{0}';
        const displayCost = extraTax > 0 ? `${baseMana} + {${extraTax}} tax` : baseMana;
        return {
            playable: false,
            cost,
            reason: `Insufficient mana for ${card.name} (${displayCost}). ${manaCheck.missingText}. Tap lands first.`,
        };
    }

    return { playable: true, cost };
}

export function getTargetingSpec(card: Card): TargetingSpec | null {
    const frontType = ((card.type_line || '').split('//')[0] ?? '').toLowerCase();
    if (!frontType.includes('instant') && !frontType.includes('sorcery')) {
        return null;
    }

    const nameLower = (card.name || '').toLowerCase();
    const oracle = card.oracle_text || '';

    if (
        nameLower.includes('swords to plowshares') ||
        nameLower.includes('path to exile') ||
        nameLower.includes('anguished unmaking') ||
        /\bexile\s+target\b/i.test(oracle)
    ) {
        return {
            action: 'exile',
            prompt: `Exile target permanent (${card.name})`,
        };
    }

    if (nameLower.includes('beast within') || /\bdestroy\s+target\b/i.test(oracle)) {
        return {
            action: 'destroy',
            prompt: `Destroy target permanent (${card.name})`,
        };
    }

    if (
        nameLower.includes('cyclonic rift') ||
        /\breturn\s+target\b[^.\n]*?\bto\s+its\s+owner['’]s\s+hand\b/i.test(oracle)
    ) {
        return {
            action: 'bounce',
            prompt: `Return target permanent to its owner's hand (${card.name})`,
        };
    }

    const dmgMatch = oracle.match(/\bdeals?\s+(\d+)\s+damage\s+to\s+(?:any|target)\b/i);
    if (dmgMatch) {
        const amount = Number.parseInt(dmgMatch[1], 10);
        return {
            action: 'damage',
            amount,
            prompt: `Deal ${amount} damage to target (${card.name})`,
        };
    }

    if (nameLower.includes('lightning bolt')) {
        return {
            action: 'damage',
            amount: 3,
            prompt: `Deal 3 damage to target (${card.name})`,
        };
    }

    return null;
}

export function parsePhaseTriggers(card: Card): PhaseTrigger[] {
    const oracle = card.oracle_text || '';
    if (!oracle.trim()) return [];

    const triggers: PhaseTrigger[] = [];
    const sentences = oracle.split(/(?<=[.\n])\s+|\n+/);
    const qtyPattern = '(a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';

    for (const sentence of sentences) {
        const headerMatch = sentence.match(
            /\bat the beginning of (?:your|each) (upkeep|end step)\b/i
        );
        if (!headerMatch) continue;

        const phase: 'upkeep' | 'end' = headerMatch[1].toLowerCase().startsWith('upkeep')
            ? 'upkeep'
            : 'end';

        if (/\bproliferate\b/i.test(sentence)) {
            triggers.push({
                phase,
                kind: 'proliferate',
                amount: 1,
                label: 'Proliferate',
            });
        }

        const drawMatch = sentence.match(
            new RegExp(`\\bdraws?\\s+${qtyPattern}\\s+cards?\\b`, 'i')
        );
        if (drawMatch) {
            const amount = parseQuantity(drawMatch[1]);
            triggers.push({
                phase,
                kind: 'draw',
                amount,
                label: `Draw ${amount} card${amount > 1 ? 's' : ''}`,
            });
        }

        const gainMatch = sentence.match(
            new RegExp(`\\bgains?\\s+${qtyPattern}\\s+life\\b`, 'i')
        );
        if (gainMatch) {
            const amount = parseQuantity(gainMatch[1]);
            triggers.push({
                phase,
                kind: 'gain_life',
                amount,
                label: `Gain ${amount} life`,
            });
        }

        const loseMatch = sentence.match(
            new RegExp(`\\bloses?\\s+${qtyPattern}\\s+life\\b`, 'i')
        );
        if (loseMatch) {
            const amount = parseQuantity(loseMatch[1]);
            triggers.push({
                phase,
                kind: 'lose_life',
                amount,
                label: `Lose ${amount} life`,
            });
        }

        const scryMatch = sentence.match(new RegExp(`\\bscry\\s+${qtyPattern}\\b`, 'i'));
        if (scryMatch) {
            const amount = parseQuantity(scryMatch[1]);
            triggers.push({
                phase,
                kind: 'scry',
                amount,
                label: `Scry ${amount}`,
            });
        }
    }

    return triggers;
}

function extractTokenName(description: string): string {
    const cleaned = description
        .replace(/\b\d+\/\d+\b/g, '')
        .replace(
            /\b(legendary|artifact|enchantment|creature|colorless|white|blue|black|red|green)\b/gi,
            ''
        )
        .replace(/\bwith\b.*$/i, '')
        .trim();

    const capitalized = cleaned.match(/\b[A-Z][a-zA-Z-]*\b/g);
    if (capitalized && capitalized.length > 0) {
        return capitalized.join(' ');
    }
    return cleaned || 'Token';
}

export function parseCardEffects(card: Card): ParsedCardEffect[] {
    const oracle = card.oracle_text || '';
    if (!oracle.trim()) return [];

    const effects: ParsedCardEffect[] = [];
    const qtyPattern = '(a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';

    for (const match of oracle.matchAll(
        new RegExp(`\\bdraws?\\s+${qtyPattern}\\s+cards?\\b`, 'gi')
    )) {
        effects.push({ kind: 'draw', count: parseQuantity(match[1]) });
    }

    for (const match of oracle.matchAll(
        new RegExp(`\\bgains?\\s+${qtyPattern}\\s+life\\b`, 'gi')
    )) {
        effects.push({ kind: 'gain_life', amount: parseQuantity(match[1]) });
    }

    for (const match of oracle.matchAll(
        new RegExp(`\\bloses?\\s+${qtyPattern}\\s+life\\b`, 'gi')
    )) {
        effects.push({ kind: 'lose_life', amount: parseQuantity(match[1]) });
    }

    for (const match of oracle.matchAll(new RegExp(`\\bscry\\s+${qtyPattern}\\b`, 'gi'))) {
        effects.push({ kind: 'scry', count: parseQuantity(match[1]) });
    }

    for (const match of oracle.matchAll(new RegExp(`\\bsurveil\\s+${qtyPattern}\\b`, 'gi'))) {
        effects.push({ kind: 'surveil', count: parseQuantity(match[1]) });
    }

    for (const match of oracle.matchAll(/search your library for ([^.\n]+)/gi)) {
        const clause = match[1];
        const hasNonlandOnly = /\bnonland\b/i.test(clause);
        const landOnly =
            !hasNonlandOnly &&
            /\b(basic\s+land|land\s+cards?|lands?|plains|island|swamp|mountain|forest)\b/i.test(
                clause
            );
        const toBattlefieldTapped = /onto the battlefield tapped/i.test(clause);
        effects.push({ kind: 'tutor', landOnly, toBattlefieldTapped });
    }

    for (const match of oracle.matchAll(
        new RegExp(`\\bcreates?\\s+${qtyPattern}\\s+([^.;\\n]+?)\\s+tokens?\\b`, 'gi')
    )) {
        const count = parseQuantity(match[1]);
        const desc = match[2];
        const isTreasure = /\btreasure\b/i.test(desc);
        const name = isTreasure ? 'Treasure' : extractTokenName(desc);
        effects.push({ kind: 'create_token', name, count, isTreasure });
    }

    if (/\bproliferate\b/i.test(oracle)) {
        effects.push({ kind: 'proliferate' });
    }

    for (const match of oracle.matchAll(
        /\bdestroy\s+((?:target|all|up to [^.\n,;]+?)\s+[^.\n;]+)/gi
    )) {
        effects.push({
            kind: 'destroy_or_exile_target',
            action: 'destroy',
            description: `Destroy ${match[1].trim()}`,
        });
    }

    for (const match of oracle.matchAll(
        /\bexile\s+((?:target|all|up to [^.\n,;]+?)\s+[^.\n;]+)/gi
    )) {
        effects.push({
            kind: 'destroy_or_exile_target',
            action: 'exile',
            description: `Exile ${match[1].trim()}`,
        });
    }

    for (const match of oracle.matchAll(
        /\breturn\s+((?:target|all|up to [^.\n,;]+?)\s+[^.\n;]+?to\s+(?:its|their)\s+owner['’]?s?\s+hand)\b/gi
    )) {
        effects.push({
            kind: 'destroy_or_exile_target',
            action: 'bounce',
            description: `Return ${match[1].trim()}`,
        });
    }

    if (/\bcounter\s+target\s+(?:[a-z]+\s+)*(?:or\s+[a-z]+\s+)*spell\b/i.test(oracle)) {
        effects.push({ kind: 'counter_spell' });
    }

    for (const match of oracle.matchAll(
        new RegExp(`\\bdeals?\\s+${qtyPattern}\\s+damage\\b`, 'gi')
    )) {
        effects.push({ kind: 'damage', amount: parseQuantity(match[1]) });
    }

    return effects;
}
