import { isLandView } from '../../lib/matchView';
import type { CardView } from '../../types/match';

/** A permanent's part in the combat under way. */
export type CombatRole = 'attacking' | 'blocking';

/**
 * One spot in a row: a single permanent, or identical lands stacked on each other. attachments are the Auras and
 * Equipment on a single permanent, tucked under it as on a real table.
 */
export interface Pile {
    key: string;
    cards: CardView[];
    attachments: CardView[];
}

/**
 * The cards attached to each permanent of this battlefield, by the permanent's id, oldest first. An attachment on an
 * attachment goes under the permanent at the bottom of the chain. One on a permanent of another seat stays in its own
 * row, since that permanent is drawn elsewhere.
 */
export function attachmentsByHost(cards: CardView[]): Map<number, CardView[]> {
    const byId = new Map(cards.map((card) => [card.id, card]));
    const result = new Map<number, CardView[]>();
    for (const card of cards) {
        let host = card.attached_to != null ? byId.get(card.attached_to) : undefined;
        for (let depth = 0; host && host.attached_to != null && byId.has(host.attached_to) && depth < 8; depth++) {
            host = byId.get(host.attached_to);
        }
        if (!host || host.id === card.id) continue;
        result.set(host.id, [...(result.get(host.id) ?? []), card]);
    }
    return result;
}

/**
 * Groups identical permanents into piles: the same name, tapped or untapped, and the same power and toughness. Any kind
 * of card stacks, lands and creatures and tokens alike, so ten copies of one card take the room of one. A card with
 * counters, one that is face down, one in combat, one with something to do (other than a land), and one with cards
 * attached stay on their own, so each stays tappable and its combat role and attachments stay visible.
 */
export function piles(
    cards: CardView[],
    actionable: (card: CardView) => boolean,
    combat: Map<number, CombatRole>,
    tucked: Map<number, CardView[]>,
): Pile[] {
    const result: Pile[] = [];
    const byKey = new Map<string, Pile>();
    // Other permanents first, so artifacts and enchantments sit in the middle of the row and lands toward its ends.
    const ordered = [...cards.filter((card) => !isLandView(card)), ...cards.filter(isLandView)];
    for (const card of ordered) {
        const attachments = tucked.get(card.id) ?? [];
        const stackable =
            !card.face_down &&
            card.counters.length === 0 &&
            !combat.has(card.id) &&
            // A land that only taps for mana still piles with its copies: clicking the pile taps the front one.
            (isLandView(card) || !actionable(card)) &&
            attachments.length === 0;
        if (!stackable) {
            result.push({ key: `p${card.id}`, cards: [card], attachments });
            continue;
        }
        const key = `${card.name}|${card.tapped ? 't' : 'u'}|${card.stats ?? ''}|${actionable(card) ? 'a' : ''}`;
        const pile = byKey.get(key);
        if (pile) {
            pile.cards.push(card);
        } else {
            const created = { key: `l${key}|${card.id}`, cards: [card], attachments: [] };
            byKey.set(key, created);
            result.push(created);
        }
    }
    return result;
}
