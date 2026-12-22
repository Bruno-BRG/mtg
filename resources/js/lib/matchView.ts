import type { ManaPool } from '../components/tabletop/ManaPoolBar';
import { frameColors, frameVars } from '../components/tabletop/stage/cardColors';
import type { CardView, MatchView, OptionView, PromptView, StackItem } from '../types/match';
import type { Card } from '../types/mtg';
import { loyaltyCounters } from './counters';
import { cardName } from './cardWords';
import { t } from './i18n';
import { serverText } from './serverText';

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
        const total = max === min ? t('{chosen} of {max} chosen', { chosen, max }) : t('{chosen} chosen', { chosen });
        return t('{total} · choose {missing} more', { total, missing: min - chosen });
    }
    if (max !== null && chosen >= max) return t('{chosen} of {max} chosen', { chosen, max });
    const total =
        max === null ? t('{chosen} chosen', { chosen }) : t('{chosen} of up to {max} chosen', { chosen, max });
    return t('{total} · confirm or choose more', { total });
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

/**
 * The CardView converted once per view object: the same view always gives the same Card, so a card's memoized
 * component sees a stable prop between renders. The engine sends a new view object only when the card changed.
 */
const cardsByView = new WeakMap<CardView, Card>();

export function cardFromView(view: CardView): Card {
    const cached = cardsByView.get(view);
    if (cached) return cached;
    const [power, toughness] = splitStats(view.stats);
    const loyalty = loyaltyCounters(view.counters);
    const card = makeCard({
        id: view.id,
        controller_seat: hiddenFace(view) ? undefined : view.controller_seat,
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
    cardsByView.set(view, card);
    return card;
}

/** A card's frame variables, computed once per view object so a card's style object stays the same between renders. */
const framesByView = new WeakMap<CardView, Record<string, string>>();

export function frameVarsFor(view: CardView): Record<string, string> {
    const cached = framesByView.get(view);
    if (cached) return cached;
    const frame = frameVars(frameColors(view));
    framesByView.set(view, frame);
    return frame;
}

/** Every card the table can name, by engine id: the same zones the old scan walked, each card once. */
export function indexCards(view: MatchView): Map<number, CardView> {
    const index = new Map<number, CardView>();
    for (const player of view.players) {
        for (const cards of [player.hand, player.battlefield, player.graveyard, player.exile, player.command]) {
            for (const card of cards) if (!index.has(card.id)) index.set(card.id, card);
        }
    }
    return index;
}

export function stackCard(item: StackItem): Card {
    const typeLine =
        item.kind === 'trigger'
            ? t('Triggered Ability')
            : item.kind === 'ability'
              ? t('Activated Ability')
              : t('Spell');
    return makeCard({
        controller_seat: item.controller_seat,
        // In the page's language already: the card's own text would stand where this ability's belongs.
        name: cardName(item.name),
        scryfall_id: item.scryfall_id ?? '',
        type_line: typeLine,
        oracle_text: item.description && item.description !== item.name ? serverText(item.description) : '',
    });
}

/** "2/3" becomes ["2", "3"]. Anything else is treated as no stats. */
function splitStats(stats: string | null): [string | null, string | null] {
    const match = stats?.match(/^\s*([^/]+?)\s*\/\s*([^/]+?)\s*$/);
    return match ? [match[1], match[2]] : [null, null];
}

export function isLandView(view: CardView): boolean {
    return /\bland\b/i.test(view.type_line ?? '');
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
