import { classifyCardRoles, GAME_CHANGERS } from './deckAnalytics';
import { deckTheme, synergy } from './bracketGoal';
import { fetchCandidates } from './candidates';
import type { Card, DeckCardWithCard } from '../types/mtg';
import { isLandType } from './cardType';

export interface Preferences {
    pace: number;
    presence: number;
    lean: number;
}

export interface AdjustInput {
    cards: DeckCardWithCard[];
    /** The deck's colour identity, comma separated, e.g. "W,U". */
    identity: string;
    /** The land count the sliders aim for. */
    landTarget: number;
    themes: { name: string; keyword: string; count: number }[];
    /** Target per strategy name; a missing entry means "as it is now". */
    themeGoals: Record<string, number>;
    /** 0 flexible, 1 balanced, 2 fast. */
    quality: number;
    preferences: Preferences;
}

export interface Change {
    kind: 'add' | 'cut';
    card: Card;
    /** Copies to add, or to take out of the deck entry `item`. */
    count: number;
    item?: DeckCardWithCard;
    reason: string;
}

export interface Adjustment {
    changes: Change[];
    lands: { from: number; to: number };
    notes: string[];
}

const COLORS = ['W', 'U', 'B', 'R', 'G'];
const BASIC_NAME: Record<string, string> = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };
/** Share of lands allowed to enter tapped, by the quality slider. */
const TAPPED_SHARE = [0.25, 0.15, 0.05];
/** Spell counts a 99-card deck usually wants; the balance step fills whichever is furthest behind. */
const ROLE_TARGET: Record<'ramp' | 'draw' | 'removal' | 'creature', number> = {
    ramp: 10,
    draw: 8,
    removal: 8,
    creature: 25,
};
const GAME_CHANGER_NAMES = new Set(GAME_CHANGERS.map((name) => name.trim().toLowerCase()));

const norm = (name: string) => name.trim().toLowerCase();
const isLand = (card: Card) => isLandType(card.type_line);
const isBasic = (card: Card) => card.type_line.toLowerCase().includes('basic');
// Same rule as the composition panel: a land that enters tapped says so in its first ability.
const entersTapped = (card: Card) => /\benters(?: the battlefield)? tapped\.$/i.test(card.oracle_text.split('\n')[0]);
const isTappedLand = (card: Card) => isLand(card) && !isBasic(card) && entersTapped(card);
const hasKeyword = (card: Card, keyword: string) =>
    `${card.type_line} ${card.oracle_text}`.toLowerCase().includes(keyword.toLowerCase());
const isCreature = (card: Card) =>
    card.type_line
        .toLowerCase()
        .split(/[^a-z]+/)
        .includes('creature');

function pipCounts(rows: DeckCardWithCard[]): Record<string, number> {
    const pips: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
    for (const row of rows) {
        for (const [, symbol] of row.card.mana_cost.matchAll(/\{([^}]+)\}/g)) {
            for (const color of COLORS) {
                if (symbol.includes(color)) {
                    pips[color] += row.quantity;
                }
            }
        }
    }
    return pips;
}

/** Orders candidates the way the bracket tool does: synergy with the deck, pace and table presence. */
function rank(pool: Card[], theme: Map<string, number>, prefs: Preferences): Card[] {
    return pool
        .map((card, i) => {
            const roles = classifyCardRoles(card);
            const reactive = roles.some((role) => role === 'removal' || role === 'counters' || role === 'wipes');
            const proactive = !reactive && (roles.includes('ramp') || isCreature(card));
            const presence = (prefs.presence === 0 && proactive) || (prefs.presence === 2 && reactive);
            const pace = Math.min(7, card.cmc) * (prefs.pace - 1);
            return { card, i, score: synergy(card, theme) * prefs.lean + pace * 4 + (presence ? 12 : 0) };
        })
        .sort((a, b) => b.score - a.score || a.i - b.i)
        .map((entry) => entry.card);
}

/**
 * Turns the slider settings into concrete card changes for the deck: lands to the target, the tapped-land limit for
 * the quality setting, strategy counts, playstyle swaps, and then spells added or cut so the deck stays the same size.
 * Every suggestion comes from the catalog filtered to the deck's colours. The server still checks each add.
 */
export async function buildAdjustment(input: AdjustInput, deckId: number): Promise<Adjustment> {
    const changes: Change[] = [];
    const notes: string[] = [];
    const mainboard = input.cards.filter((row) => row.zone === 'mainboard');
    const inDeck = new Set(input.cards.map((row) => norm(row.card.name)));
    const planned = new Set<string>();
    const left = new Map(mainboard.map((row) => [row.id, row.quantity]));
    const lands = mainboard.filter((row) => isLand(row.card));
    const spells = mainboard.filter((row) => !isLand(row.card));
    const colors = input.identity
        .split(',')
        .map((color) => color.trim())
        .filter((color) => COLORS.includes(color));
    const theme = deckTheme(input.cards);
    const pips = pipCounts(spells);
    const sources: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
    for (const row of lands) {
        const color = Object.keys(BASIC_NAME).find((c) => BASIC_NAME[c] === row.card.name);
        if (color) {
            sources[color] += row.quantity;
        }
    }

    const cache = new Map<string, Promise<Card[]>>();
    const pool = (key: string, query: Parameters<typeof fetchCandidates>[1]) => {
        if (!cache.has(key)) {
            cache.set(key, fetchCandidates(deckId, query));
        }
        return cache.get(key) as Promise<Card[]>;
    };
    const available = (card: Card) => !inDeck.has(norm(card.name)) && !planned.has(norm(card.name));

    const take = (row: DeckCardWithCard, wanted: number, reason: string): number => {
        const have = left.get(row.id) ?? 0;
        const count = Math.min(wanted, have);
        if (count > 0) {
            left.set(row.id, have - count);
            const color = Object.keys(BASIC_NAME).find((c) => BASIC_NAME[c] === row.card.name);
            if (color) {
                sources[color] -= count;
            }
            changes.push({ kind: 'cut', card: row.card, item: row, count, reason });
        }
        return count;
    };

    const give = (card: Card, count: number, reason: string) => {
        if (count <= 0) {
            return;
        }
        planned.add(norm(card.name));
        const color = Object.keys(BASIC_NAME).find((c) => BASIC_NAME[c] === card.name);
        if (color) {
            sources[color] += count;
        }
        changes.push({ kind: 'add', card, count, reason });
    };

    // Basics that keep the colour balance: each one goes to the colour with the most pips per land already there.
    const basicsFor = async (count: number, reason: string) => {
        if (count <= 0 || colors.length === 0) {
            return 0;
        }
        const basics = new Map((await pool('basic', { role: 'basic', limit: 10 })).map((card) => [card.name, card]));
        const counts = { ...sources };
        const wanted: Record<string, number> = {};
        for (let k = 0; k < count; k++) {
            const best = colors.reduce((a, c) =>
                (pips[c] + 1) / (1 + counts[c]) > (pips[a] + 1) / (1 + counts[a]) ? c : a,
            );
            counts[best] += 1;
            wanted[best] = (wanted[best] ?? 0) + 1;
        }
        let given = 0;
        for (const [color, n] of Object.entries(wanted)) {
            const card = basics.get(BASIC_NAME[color]);
            if (card) {
                give(card, n, reason);
                given += n;
            } else {
                notes.push(`${BASIC_NAME[color]} is not in the catalog.`);
            }
        }
        return given;
    };

    // 1. Lands to the target.
    let landCount = lands.reduce((sum, row) => sum + (left.get(row.id) ?? 0), 0);
    const landsFrom = landCount;
    if (input.landTarget < landCount) {
        const rankOf = (row: DeckCardWithCard) => (isTappedLand(row.card) ? 0 : isBasic(row.card) ? 1 : 2);
        const order = [...lands].sort(
            (a, b) => rankOf(a) - rankOf(b) || (sources[colorOf(b)] ?? 0) - (sources[colorOf(a)] ?? 0),
        );
        let need = landCount - input.landTarget;
        for (const row of order) {
            if (need <= 0) {
                break;
            }
            const cut = take(row, need, 'Trims lands to your target');
            need -= cut;
            landCount -= cut;
        }
    } else if (input.landTarget > landCount) {
        let need = input.landTarget - landCount;
        const nonbasic = (await pool('land', { role: 'land', limit: 160 })).filter(
            (card) => !isBasic(card) && available(card) && (input.quality === 0 || !entersTapped(card)),
        );
        const coverage = (card: Card) => card.color_identity.split(',').filter((c) => colors.includes(c)).length;
        const picks = nonbasic
            .sort((a, b) => Number(entersTapped(a)) - Number(entersTapped(b)) || coverage(b) - coverage(a))
            .slice(0, need);
        for (const card of picks) {
            give(card, 1, entersTapped(card) ? 'Tapped land in your colours' : 'Untapped land in your colours');
            need -= 1;
            landCount += 1;
        }
        const added = await basicsFor(need, 'Basic for your colour requirements');
        landCount += added;
    }

    // 2. Tapped lands over the limit for the quality setting become untapped ones (land count unchanged).
    const limit = Math.floor(landCount * (TAPPED_SHARE[input.quality] ?? TAPPED_SHARE[1]));
    const tappedRows = lands.filter((row) => isTappedLand(row.card) && (left.get(row.id) ?? 0) > 0);
    let excess = tappedRows.reduce((sum, row) => sum + (left.get(row.id) ?? 0), 0) - limit;
    if (excess > 0) {
        let replaced = 0;
        for (const row of tappedRows) {
            if (excess <= 0) {
                break;
            }
            const cut = take(row, excess, 'Over the tapped-land limit for this quality');
            excess -= cut;
            replaced += cut;
        }
        const untapped = (await pool('land', { role: 'land', limit: 160 })).filter(
            (card) => !isBasic(card) && !entersTapped(card) && available(card),
        );
        let need = replaced;
        for (const card of untapped) {
            if (need <= 0) {
                break;
            }
            give(card, 1, 'Untapped land to replace a tapped one');
            need -= 1;
        }
        need -= await basicsFor(need, 'Basic to replace a tapped land');
        if (need > 0) {
            notes.push(`${need} tapped land(s) kept: no replacement was found in your colours.`);
        }
    }

    // 3. Strategy targets: add the strongest matching cards, or trim the weakest matching ones.
    for (const strategy of input.themes) {
        const goal = input.themeGoals[strategy.name] ?? strategy.count;
        const delta = goal - strategy.count;
        if (delta > 0) {
            const found = (
                await pool(`theme:${strategy.keyword}`, {
                    role: 'theme',
                    theme: strategy.keyword,
                    limit: 200,
                })
            ).filter((card) => available(card) && !isLand(card));
            const picks = rank(found, theme, input.preferences).slice(0, delta);
            for (const card of picks) {
                give(card, 1, `Adds to ${strategy.name}`);
            }
            if (picks.length < delta) {
                notes.push(
                    `Only ${picks.length} of the ${delta} ${strategy.name} cards you asked for were found in your colours.`,
                );
            }
        } else if (delta < 0) {
            const trims = spells
                .filter((row) => (left.get(row.id) ?? 0) > 0 && hasKeyword(row.card, strategy.keyword))
                .sort((a, b) => synergy(a.card, theme) - synergy(b.card, theme) || b.card.cmc - a.card.cmc);
            let need = -delta;
            for (const row of trims) {
                if (need <= 0) {
                    break;
                }
                need -= take(row, need, `Trims ${strategy.name} to ${goal}`);
            }
        }
    }

    // 4. Playstyle: each swap trades one card for another, so the deck size does not move.
    const swap = (cuts: DeckCardWithCard[], adds: Card[], max: number, outReason: string, inReason: string) => {
        let done = 0;
        for (const card of adds) {
            if (done >= max) {
                break;
            }
            if (!available(card)) {
                continue;
            }
            const row = cuts.find((candidate) => (left.get(candidate.id) ?? 0) > 0);
            if (!row) {
                break;
            }
            take(row, 1, outReason);
            give(card, 1, inReason);
            done += 1;
        }
    };
    const removes = (row: DeckCardWithCard) => {
        const roles = classifyCardRoles(row.card);
        return roles.includes('removal') || roles.includes('counters') || roles.includes('wipes');
    };
    const notGameChanger = (row: DeckCardWithCard) => !GAME_CHANGER_NAMES.has(norm(row.card.name));
    if (input.preferences.pace === 0) {
        const cuts = spells
            .filter((row) => row.card.cmc >= 5 && notGameChanger(row))
            .sort((a, b) => b.card.cmc - a.card.cmc);
        const cheap = [
            ...(await pool('ramp:2', { role: 'ramp', maxCmc: 2, limit: 80 })),
            ...(await pool('removal:3', { role: 'removal', maxCmc: 3, limit: 80 })),
        ];
        swap(
            cuts,
            rank(cheap, theme, input.preferences),
            3,
            'Costs too much for a fast deck',
            'Cheaper ramp or interaction',
        );
    } else if (input.preferences.pace === 2) {
        const cuts = spells
            .filter((row) => row.card.cmc <= 2 && notGameChanger(row))
            .sort((a, b) => a.card.cmc - b.card.cmc);
        const threats = (await pool('creature', { role: 'creature', limit: 200 })).filter((card) => card.cmc >= 5);
        swap(
            cuts,
            rank(threats, theme, input.preferences),
            3,
            'Cheap for a late-game deck',
            'Expensive threat for late game',
        );
    }
    if (input.preferences.presence === 0) {
        const cuts = spells.filter(removes).sort((a, b) => b.card.cmc - a.card.cmc);
        const creatures = rank(
            await pool('creature:5', { role: 'creature', maxCmc: 5, limit: 160 }),
            theme,
            input.preferences,
        );
        swap(cuts, creatures, 2, 'Reactive for a proactive plan', 'Creature to press the attack');
    } else if (input.preferences.presence === 2) {
        const cuts = spells
            .filter((row) => isCreature(row.card))
            .sort((a, b) => synergy(a.card, theme) - synergy(b.card, theme));
        const answers = rank(
            await pool('removal:4', { role: 'removal', maxCmc: 4, limit: 160 }),
            theme,
            input.preferences,
        );
        swap(cuts, answers, 2, 'Creature with little to do in a reactive plan', 'Removal to answer threats');
    }

    // 5. Balance: whatever the steps above added or cut is evened out with spells, so the deck keeps its size.
    const net = changes.reduce((sum, change) => sum + (change.kind === 'add' ? change.count : -change.count), 0);
    if (net > 0) {
        // Cut first the cards with no role, then the ones that do the deck's theme least, then the most expensive.
        const weakest = spells
            .filter((row) => (left.get(row.id) ?? 0) > 0 && notGameChanger(row))
            .sort(
                (a, b) =>
                    Number(classifyCardRoles(a.card).length > 0) - Number(classifyCardRoles(b.card).length > 0) ||
                    synergy(a.card, theme) - synergy(b.card, theme) ||
                    b.card.cmc - a.card.cmc,
            );
        let need = net;
        for (const row of weakest) {
            if (need <= 0) {
                break;
            }
            need -= take(row, need, 'Makes room for the added cards');
        }
        if (need > 0) {
            notes.push(`${need} card(s) could not be cut automatically: remove them by hand.`);
        }
    } else if (net < 0) {
        const counts: Record<string, number> = { ramp: 0, draw: 0, removal: 0, creature: 0 };
        const count = (card: Card, n: number) => {
            for (const role of classifyCardRoles(card)) {
                if (role in counts) {
                    counts[role] += n;
                }
            }
            if (isCreature(card)) {
                counts.creature += n;
            }
        };
        for (const row of spells) {
            count(row.card, left.get(row.id) ?? 0);
        }
        for (const change of changes) {
            if (change.kind === 'add' && !isLand(change.card)) {
                count(change.card, change.count);
            }
        }
        let need = -net;
        while (need > 0) {
            const roles = (Object.keys(ROLE_TARGET) as (keyof typeof ROLE_TARGET)[]).sort(
                (a, b) => ROLE_TARGET[b] - counts[b] - (ROLE_TARGET[a] - counts[a]),
            );
            let filled = false;
            for (const role of roles) {
                const found = rank(
                    (await pool(`role:${role}`, { role, limit: 160 })).filter(available),
                    theme,
                    input.preferences,
                );
                if (found[0]) {
                    give(found[0], 1, `Fills ${role}: ${counts[role]} of ${ROLE_TARGET[role]}`);
                    counts[role] += 1;
                    filled = true;
                    break;
                }
            }
            if (!filled) {
                notes.push(`${need} slot(s) left empty: add cards by hand.`);
                break;
            }
            need -= 1;
        }
    }

    return {
        changes: mergeSame(changes),
        lands: { from: landsFrom, to: landCount },
        notes,
    };
}

function colorOf(row: DeckCardWithCard): string {
    return Object.keys(BASIC_NAME).find((c) => BASIC_NAME[c] === row.card.name) ?? '';
}

/** One line per card: the same card cut from one entry, or added, is a single change with a count. */
function mergeSame(changes: Change[]): Change[] {
    const merged = new Map<string, Change>();
    for (const change of changes) {
        const key = change.kind === 'cut' ? `cut:${change.item?.id}` : `add:${norm(change.card.name)}`;
        const existing = merged.get(key);
        if (existing) {
            existing.count += change.count;
        } else {
            merged.set(key, { ...change });
        }
    }
    return [...merged.values()];
}
