import type { ManaPool } from '../components/tabletop/ManaPoolBar';
import type { CardView, OptionView, PromptView, StackItem } from '../types/match';
import type { Card } from '../types/mtg';
import { loyaltyCounters } from './counters';

/** A Card with only the fields the table can know from the engine. Text fields stay empty. */
export function makeCard(fields: Pick<Card, 'name' | 'scryfall_id'> & Partial<Card>): Card {
    return {
        id: 0,
        mana_cost: '',
        cmc: 0,
        type_line: '',
        oracle_text: '',
        flavor_text: null,
        colors: '',
        color_identity: '',
        power: null,
        toughness: null,
        loyalty: null,
        rarity: '',
        set_code: '',
        set_name: '',
        collector_number: '',
        artist: '',
        keywords: '',
        ...fields,
    };
}

/**
 * What a one-pick-at-a-time choice still needs, in words: "1 of 2 chosen · choose 1 more", or, once the minimum is
 * met, "1 of up to 3 chosen · confirm or choose more". Null on a single pick.
 */
export function selectionLine(prompt: PromptView | null): string | null {
    const selection = prompt?.selection;
    if (!selection) return null;
    const { chosen, min, max } = selection;
    if (chosen < min) {
        const total = max === min ? `${chosen} of ${min} chosen` : `${chosen} chosen`;
        return `${total} · choose ${min - chosen} more`;
    }
    if (max !== null && chosen >= max) return `${chosen} of ${max} chosen`;
    const total = max === null ? `${chosen} chosen` : `${chosen} of up to ${max} chosen`;
    return `${total} · confirm or choose more`;
}

/** The name the engine gives a face-down card the viewing seat may not look at. */
export const FACE_DOWN_NAME = 'Face-down card';

/**
 * Whether the table must show a card's back. A face-down card the seat may look at (its own morph, a foretold card)
 * arrives with its face, so it is drawn face up for that seat; the opponent gets only the placeholder.
 */
export function hiddenFace(view: CardView): boolean {
    return view.face_down && view.name === FACE_DOWN_NAME;
}

export function cardFromView(view: CardView): Card {
    const [power, toughness] = splitStats(view.stats);
    const loyalty = loyaltyCounters(view.counters);
    return makeCard({
        id: view.id,
        name: view.name,
        scryfall_id: view.scryfall_id ?? '',
        type_line: view.type_line,
        set_code: view.set_code,
        collector_number: view.collector_number,
        mana_cost: view.mana_cost ?? '',
        oracle_text: view.oracle_text ?? '',
        colors: view.colors ?? '',
        power,
        toughness,
        // A planeswalker's loyalty is the number of its loyalty counters.
        loyalty: loyalty === null ? null : String(loyalty),
    });
}

export function stackCard(item: StackItem): Card {
    const typeLine =
        item.kind === 'trigger' ? 'Triggered Ability' : item.kind === 'ability' ? 'Activated Ability' : 'Spell';
    return makeCard({
        name: item.name,
        scryfall_id: item.scryfall_id ?? '',
        type_line: typeLine,
        oracle_text: item.description && item.description !== item.name ? item.description : '',
    });
}

/** "2/3" becomes ["2", "3"]. Anything else is treated as no stats. */
function splitStats(stats: string | null): [string | null, string | null] {
    const match = stats?.match(/^\s*([^/]+?)\s*\/\s*([^/]+?)\s*$/);
    return match ? [match[1], match[2]] : [null, null];
}

export function isLandView(view: CardView): boolean {
    return view.type_line.toLowerCase().includes('land');
}

/** Creatures and planeswalkers sit in the main lane; everything else that is not a land sits beside them. */
export function isCreatureLaneView(view: CardView): boolean {
    const type = view.type_line.toLowerCase();
    return !type.includes('land') && (type.includes('creature') || type.includes('planeswalker'));
}

/** "MAIN1" reads as "Main 1"; "COMBAT_DECLARE_ATTACKERS" reads as "Combat Declare Attackers". */
export function phaseLabel(phase: string): string {
    return phase
        .toLowerCase()
        .replace(/([a-z])(\d)/g, '$1 $2')
        .split(/[\s_]+/)
        .filter(Boolean)
        .map((word) => word[0].toUpperCase() + word.slice(1))
        .join(' ');
}

export function optionsForCard(prompt: PromptView | null): Map<number, OptionView[]> {
    const byCard = new Map<number, OptionView[]>();
    for (const option of prompt?.options ?? []) {
        if (option.card_id === null) continue;
        byCard.set(option.card_id, [...(byCard.get(option.card_id) ?? []), option]);
    }
    return byCard;
}

export function toManaPool(raw: Record<string, number>): ManaPool {
    return {
        W: raw.W ?? 0,
        U: raw.U ?? 0,
        B: raw.B ?? 0,
        R: raw.R ?? 0,
        G: raw.G ?? 0,
        C: raw.C ?? 0,
    };
}
