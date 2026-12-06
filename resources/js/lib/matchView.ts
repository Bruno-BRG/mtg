import type { ManaPool } from '../components/tabletop/ManaPoolBar';
import type { CardView, OptionView, PromptView, StackItem } from '../types/match';
import type { Card } from '../types/mtg';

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

export function cardFromView(view: CardView): Card {
    const [power, toughness] = splitStats(view.stats);
    return makeCard({
        id: view.id,
        name: view.name,
        scryfall_id: view.scryfall_id ?? '',
        type_line: view.type_line ?? '',
        set_code: view.set_code ?? '',
        collector_number: view.collector_number ?? '',
        mana_cost: view.mana_cost ?? '',
        oracle_text: view.oracle_text ?? '',
        colors: view.colors ?? '',
        power,
        toughness,
    });
}

export function stackCard(item: StackItem): Card {
    return makeCard({ name: item.name, scryfall_id: item.scryfall_id ?? '' });
}

/** "2/3" becomes ["2", "3"]. Anything else is treated as no stats. */
function splitStats(stats: string | null): [string | null, string | null] {
    const match = stats?.match(/^\s*([^/]+?)\s*\/\s*([^/]+?)\s*$/);
    return match ? [match[1], match[2]] : [null, null];
}

export function isLandView(view: CardView): boolean {
    return cardTypes(view).includes('land');
}

/** Creatures, planeswalkers and battles sit in the front row. */
export function isCreatureLaneView(view: CardView): boolean {
    const types = cardTypes(view);
    return !types.includes('land') && types.some((type) => ['creature', 'planeswalker', 'battle'].includes(type));
}

function cardTypes(view: CardView): string[] {
    return (view.type_line ?? '')
        .split(/\s+[-—]\s+/)[0]
        .toLowerCase()
        .split(/\s+/);
}

/** "MAIN1" reads as "Main 1"; "COMBAT_DECLARE_ATTACKERS" reads as "Combat Declare Attackers". */
export function phaseLabel(phase: string): string {
    const labels: Record<string, string> = {
        MAIN1: 'First main',
        MAIN2: 'Second main',
        COMBAT_BEGIN: 'Begin combat',
        COMBAT_DECLARE_ATTACKERS: 'Declare attackers',
        COMBAT_DECLARE_BLOCKERS: 'Declare blockers',
        COMBAT_FIRST_STRIKE_DAMAGE: 'First strike damage',
        COMBAT_DAMAGE: 'Combat damage',
        COMBAT_END: 'End of combat',
        END_OF_TURN: 'End step',
    };
    if (labels[phase]) return labels[phase];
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
        if (option.target?.kind === 'stack') continue;
        const cardId = option.target?.kind === 'card' ? option.target.id : option.card_id;
        if (cardId === null) continue;
        byCard.set(cardId, [...(byCard.get(cardId) ?? []), option]);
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
