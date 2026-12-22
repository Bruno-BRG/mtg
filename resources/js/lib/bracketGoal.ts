import {
    analyzeDeck,
    FAST_MANA,
    GAME_CHANGERS,
    type BracketNumber,
    type DeckAnalyticsResult,
    type DeckRole,
} from './deckAnalytics';
import type { Card, DeckCardWithCard } from '../types/mtg';
import { isLandType } from './cardType';
import { t } from './i18n';

export type SubTier = 'low' | 'mid' | 'high';

export interface BracketGoal {
    bracket: BracketNumber;
    tier: SubTier;
}

/** Bracket numerals, index 0 for Bracket I. */
export const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const TIER_RANK: Record<SubTier, number> = { low: 0, mid: 1, high: 2 };

/** Score span each bracket usually lands in; thirds of it give low, mid and high. */
const SCORE_BANDS: Record<BracketNumber, [number, number]> = {
    1: [5, 22],
    2: [22, 42],
    3: [42, 64],
    4: [64, 84],
    5: [84, 100],
};

export function subTier(bracket: BracketNumber, score: number): SubTier {
    const [lo, hi] = SCORE_BANDS[bracket];
    const t = (Math.min(hi, Math.max(lo, score)) - lo) / (hi - lo);
    return t < 1 / 3 ? 'low' : t < 2 / 3 ? 'mid' : 'high';
}

function position(a: Pick<DeckAnalyticsResult, 'bracket' | 'score'>): number {
    return a.bracket * 3 + TIER_RANK[subTier(a.bracket, a.score)];
}

function goalPosition(goal: BracketGoal): number {
    return goal.bracket * 3 + TIER_RANK[goal.tier];
}

export type SwapRole = 'ramp' | 'draw' | 'removal' | 'wipes' | 'counters' | 'creature' | 'power';

export interface PlannedSwap {
    /** The deck entry to take out. */
    out: DeckCardWithCard;
    reason: string;
    /** What kind of card should come in. */
    role: SwapRole;
    /** Power-ups chosen for an upgrade; empty for a downgrade until suggestions load. */
    incoming?: Card;
    after: { bracket: BracketNumber; score: number };
}

export interface SwapPlan {
    direction: 'down' | 'up' | 'none';
    swaps: PlannedSwap[];
    reached: boolean;
    final: { bracket: BracketNumber; score: number };
}

const norm = (s: string) => s.trim().toLowerCase();
const nameSet = (list: readonly string[]) => new Set(list.map(norm));
const GC = nameSet(GAME_CHANGERS);
const FAST = nameSet(FAST_MANA);

const isLand = (card: Card) => isLandType(card.type_line);

function blank(item: DeckCardWithCard, replacement?: Card): DeckCardWithCard {
    if (replacement) return { ...item, quantity: 1, card: replacement };
    return {
        ...item,
        quantity: 1,
        card: { ...item.card, name: `__swap_${item.id}`, oracle_text: '', mana_cost: '' },
    };
}

/** Swap one copy of `target` for a stand-in card. */
function swapOne(sim: DeckCardWithCard[], target: DeckCardWithCard, replacement?: Card): DeckCardWithCard[] {
    return sim.flatMap((item) => {
        if (item.id !== target.id) return [item];
        if (item.quantity <= 1) return [blank(item, replacement)];
        return [{ ...item, quantity: item.quantity - 1 }, blank(item, replacement)];
    });
}

function replacementRole(item: DeckCardWithCard, roles: DeckRole[]): SwapRole {
    if (FAST.has(norm(item.card.name))) return 'ramp';
    for (const role of ['ramp', 'draw', 'removal', 'wipes', 'counters'] as const) {
        if (roles.includes(role)) return role;
    }
    if (item.card.type_line.toLowerCase().includes('creature')) return 'creature';
    return 'draw';
}

/** Cards that push a deck up, strongest first, each with the reason it matters. */
function powerPieces(
    cards: DeckCardWithCard[],
    a: DeckAnalyticsResult,
): Array<{ item: DeckCardWithCard; reason: string }> {
    const byName = new Map(cards.filter((c) => c.zone !== 'commander').map((c) => [norm(c.card.name), c]));
    const out: Array<{ item: DeckCardWithCard; reason: string }> = [];
    const seen = new Set<number>();
    const push = (name: string, reason: string) => {
        const item = byName.get(norm(name));
        if (item && !seen.has(item.id)) {
            seen.add(item.id);
            out.push({ item, reason });
        }
    };

    a.massLandDenial.forEach((n) => push(n, t('Mass land denial')));
    a.completeCombos.forEach(({ combo }) => {
        const piece = [...combo.cards].reverse().find((n) => byName.has(norm(n)));
        if (piece) push(piece, t('Combo piece · {name}', { name: combo.name }));
    });
    const tutorish = (n: string) => (a.cardRoles[byName.get(norm(n))?.card.id ?? -1] ?? []).includes('tutors');
    [...a.gameChangers]
        .sort((x, y) => Number(tutorish(y)) - Number(tutorish(x)))
        .forEach((n) => push(n, t('Game Changer')));
    a.fastMana.forEach((n) => push(n, t('Fast mana')));
    a.extraTurns.forEach((n) => push(n, t('Extra turn')));
    cards
        .filter((c) => c.zone !== 'commander' && (a.cardRoles[c.card.id] ?? []).includes('tutors'))
        .forEach((c) => push(c.card.name, t('Tutor')));
    return out;
}

/** The weakest spells to make room when upgrading: no role, highest mana value. */
function weakestSpells(cards: DeckCardWithCard[], a: DeckAnalyticsResult): DeckCardWithCard[] {
    return cards
        .filter((c) => c.zone === 'mainboard' && !isLand(c.card) && !GC.has(norm(c.card.name)))
        .map((c) => ({ c, roles: (a.cardRoles[c.card.id] ?? []).length }))
        .sort((x, y) => x.roles - y.roles || y.c.card.cmc - x.c.card.cmc)
        .map(({ c }) => c);
}

export function currentPosition(a: DeckAnalyticsResult): BracketGoal {
    return { bracket: a.bracket, tier: subTier(a.bracket, a.score) };
}

/**
 * Plan the fewest swaps that move the deck to the goal. Going down, power pieces
 * are swapped for plain role-players; going up, `upgrades` are swapped in for the
 * weakest spells. Each step is re-scored with the same analysis the page shows.
 */
export function planSwaps(
    cards: DeckCardWithCard[],
    format: string,
    goal: BracketGoal,
    upgrades: Card[] = [],
): SwapPlan {
    const start = analyzeDeck(cards, format);
    const target = goalPosition(goal);
    const now = position(start);
    const swaps: PlannedSwap[] = [];
    let sim = cards;
    let a = start;

    if (now === target) {
        return { direction: 'none', swaps, reached: true, final: { bracket: a.bracket, score: a.score } };
    }

    if (now > target) {
        for (const { item, reason } of powerPieces(cards, start)) {
            if (position(a) <= target) break;
            sim = swapOne(sim, item);
            a = analyzeDeck(sim, format);
            swaps.push({
                out: item,
                reason,
                role: replacementRole(item, start.cardRoles[item.card.id] ?? []),
                after: { bracket: a.bracket, score: a.score },
            });
        }
        return {
            direction: 'down',
            swaps,
            reached: position(a) <= target,
            final: { bracket: a.bracket, score: a.score },
        };
    }

    const room = weakestSpells(cards, start);
    const present = new Set(cards.map((c) => norm(c.card.name)));
    const incoming = upgrades.filter((c) => !present.has(norm(c.name)));
    for (let i = 0; i < Math.min(room.length, incoming.length); i++) {
        if (position(a) >= target) break;
        // Never overshoot: skip an upgrade that would jump past the goal.
        const trial = analyzeDeck(swapOne(sim, room[swaps.length], incoming[i]), format);
        if (position(trial) > target + 2) continue;
        sim = swapOne(sim, room[swaps.length], incoming[i]);
        a = trial;
        swaps.push({
            out: room[swaps.length],
            reason: t('Weakest slot'),
            role: 'power',
            incoming: incoming[i],
            after: { bracket: a.bracket, score: a.score },
        });
    }
    return { direction: 'up', swaps, reached: position(a) >= target, final: { bracket: a.bracket, score: a.score } };
}

/**
 * Names the bracket tool offers as upgrades: the Game Changers, plus fast mana from Bracket 4 up. The server looks
 * them up by name, within the deck's colours.
 */
export function upgradeNames(goal: BracketNumber): string[] {
    return goal >= 4 ? [...GAME_CHANGERS, ...FAST_MANA] : [...GAME_CHANGERS];
}

const THEME_PHRASES = [
    'token',
    '+1/+1 counter',
    'sacrifice',
    'graveyard',
    'enchantment',
    'artifact',
    'saga',
    'gain life',
    'lifelink',
    'treasure',
    'equipment',
    'aura',
    'instant or sorcery',
    'landfall',
    'flying',
    'haste',
    'proliferate',
    'mill',
    'discard',
    'blink',
    'exile',
    'dies',
    'enters',
    'attacks',
    'legendary',
    'historic',
    'spell',
    'land',
];

/** What the deck is about: creature types and repeated mechanics, with how often each shows up. */
export function deckTheme(cards: DeckCardWithCard[]): Map<string, number> {
    const counts = new Map<string, number>();
    const bump = (k: string, n: number) => counts.set(k, (counts.get(k) ?? 0) + n);
    for (const { card, quantity } of cards) {
        if (isLand(card)) continue;
        const matches = new Set<string>();
        const sub = card.type_line.split('—')[1];
        sub?.trim()
            .toLowerCase()
            .split(/\s+/)
            .forEach((w) => w && matches.add(w));
        const text = `${card.type_line} ${card.oracle_text}`.toLowerCase();
        THEME_PHRASES.forEach((p) => mentions(text, p) && matches.add(p));
        for (const keyword of matches) bump(keyword, quantity);
    }
    for (const [k, n] of counts) if (n < 3) counts.delete(k);
    return counts;
}

/** Oracle plurals that do not just add an s, for creature types a deck is built around. */
const IRREGULAR_PLURALS: Record<string, string> = {
    elf: 'elves',
    dwarf: 'dwarves',
    wolf: 'wolves',
    werewolf: 'werewolves',
    fungus: 'fungi',
    homunculus: 'homunculi',
    mouse: 'mice',
    ox: 'oxen',
};

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Whether the text names the word or phrase as a whole word (or its plural): "land" is not in "island". */
function mentions(text: string, phrase: string): boolean {
    const forms = [escapeRegExp(phrase) + '(?:s|es)?'];
    if (IRREGULAR_PLURALS[phrase]) forms.push(escapeRegExp(IRREGULAR_PLURALS[phrase]));
    const start = /^\w/.test(phrase) ? '\\b' : '';
    return new RegExp(`${start}(?:${forms.join('|')})\\b`).test(text);
}

/**
 * How well a card fits the deck's theme: the weight of each of the deck's mechanics and creature types the card
 * names. Words every deck uses ("enters", "land", "spell") say nothing about a plan, so they do not score.
 */
export function synergy(card: Card, theme: Map<string, number>): number {
    const text = `${card.type_line} ${card.oracle_text}`.toLowerCase();
    let score = 0;
    for (const [k, n] of theme) if (!NOT_A_STRATEGY.has(k) && mentions(text, k)) score += n;
    return score;
}

const STRATEGY_NAMES: Record<string, string> = {
    enchantment: t('Enchantress'),
    saga: t('Sagas'),
    token: t('Tokens'),
    '+1/+1 counter': t('Counters'),
    sacrifice: t('Aristocrats'),
    graveyard: t('Graveyard'),
    artifact: t('Artifacts'),
    treasure: t('Treasure'),
    equipment: t('Equipment'),
    aura: t('Auras'),
    'instant or sorcery': t('Spellslinger'),
    landfall: t('Landfall'),
    'gain life': t('Lifegain'),
    proliferate: t('Proliferate'),
    mill: t('Mill'),
    blink: t('Blink'),
    discard: t('Discard'),
};

const NOT_A_STRATEGY = new Set([
    'enters',
    'dies',
    'attacks',
    'legendary',
    'historic',
    'spell',
    'land',
    'exile',
    'flying',
    'haste',
    'lifelink',
    'human',
    'creature',
]);

/**
 * The deck's two strongest themes, named the way players name strategies. `keyword` is the word the theme is
 * matched on in card text, which is what the candidate search looks for.
 */
export function deckStrategyCoverage(cards: DeckCardWithCard[]): { name: string; count: number; keyword: string }[] {
    return [...deckTheme(cards.filter(({ zone }) => zone === 'mainboard' || zone === 'commander'))]
        .filter(([k]) => !NOT_A_STRATEGY.has(k))
        .sort((a, b) => b[1] - a[1])
        .flatMap(([k, count]) => {
            const name =
                STRATEGY_NAMES[k] ?? (/^[a-z]+$/.test(k) ? `${k.charAt(0).toUpperCase()}${k.slice(1)}s` : null);
            return name ? [{ name, count, keyword: k }] : [];
        })
        .filter(({ name }, i, all) => all.findIndex((entry) => entry.name === name) === i)
        .slice(0, 2);
}
