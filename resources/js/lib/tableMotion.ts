import { useLayoutEffect, useRef, type RefObject } from 'react';
import { cardMotionStrength } from './cardMotion';
import type { MatchView } from '../types/match';

const FLIGHT_MS = 420;
const SLIDE_MS = 220;
const ENTER_MS = 240;
const DRAW_MS = 460;
const DRAW_STAGGER_MS = 90;
const GHOST_MS = 380;
const PLAY_MS = 640;
const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** Names a zone on the table, e.g. zoneOf(0, 'hand'). Cards carry it as data-zone. */
export function zoneOf(seat: number, zone: string): string {
    return `${seat}:${zone}`;
}

interface Placed {
    el: HTMLElement;
    zone: string;
    rect: DOMRect;
}

interface Snapshot {
    cards: Map<number, Placed>;
    libraries: Map<number, number>;
    hands: Map<number, number>;
}

/**
 * Animates the table after each engine update, from the DOM alone: a card that changes zone flies from
 * where it was, a card drawn into my hand comes out of my library pile, and a card that leaves the field
 * fades out where it stood. Cards are matched by engine id, which does not change between zones.
 */
export function useTableMotion(rootRef: RefObject<HTMLElement | null>, view: MatchView): void {
    const last = useRef<Snapshot | null>(null);

    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const before = last.current;
        const now: Snapshot = {
            cards: placedCards(root),
            libraries: new Map(view.players.map((player) => [player.seat, player.library_size] as const)),
            hands: new Map(view.players.map((player) => [player.seat, player.hand_size] as const)),
        };
        last.current = now;
        if (!cardMotionStrength()) return;

        if (before) {
            animateChange(root, before, now, view.seat);
        } else if (view.turn === 0) {
            dealOpeningHand(root, now, view.seat);
        }
    }, [rootRef, view]);
}

function placedCards(root: HTMLElement): Map<number, Placed> {
    const cards = new Map<number, Placed>();
    root.querySelectorAll<HTMLElement>('[data-card-id]').forEach((el) => {
        cards.set(Number(el.dataset.cardId), { el, zone: el.dataset.zone ?? '', rect: el.getBoundingClientRect() });
    });
    return cards;
}

function animateChange(root: HTMLElement, before: Snapshot, now: Snapshot, mySeat: number): void {
    const hand = zoneOf(mySeat, 'hand');
    const drew = (seat: number) => (before.libraries.get(seat) ?? 0) > (now.libraries.get(seat) ?? 0);
    // The hand only slides when it gained or lost a card; other updates leave it where it is.
    const handChanged = (now.hands.get(mySeat) ?? 0) !== (before.hands.get(mySeat) ?? 0);
    let drawn = 0;

    for (const [id, card] of now.cards) {
        const was = before.cards.get(id);
        if (was) {
            if (was.zone !== card.zone) {
                if (was.zone.endsWith(':hand')) {
                    played(card.el, was.rect, card.rect);
                } else {
                    flight(card.el, was.rect, card.rect);
                }
            } else if (card.zone === hand && handChanged && card.el.getAnimations().length === 0) {
                slide(card.el, was.rect, card.rect);
            }
            continue;
        }
        const pile = card.zone === hand && drew(mySeat) ? pileRect(root, mySeat) : null;
        if (pile) {
            draw(card.el, pile, card.rect, drawn * DRAW_STAGGER_MS);
            drawn += 1;
        } else {
            enter(card.el);
        }
    }

    for (const [id, was] of before.cards) {
        if (!now.cards.has(id)) fadeOut(was);
    }

    for (const [seat, count] of now.hands) {
        if (seat !== mySeat && count > (before.hands.get(seat) ?? 0) && drew(seat)) {
            flyToHand(root, seat);
        }
    }
}

/** The opening hand comes out of the library, one card after another. */
function dealOpeningHand(root: HTMLElement, now: Snapshot, mySeat: number): void {
    const pile = pileRect(root, mySeat);
    if (!pile) return;
    const hand = zoneOf(mySeat, 'hand');
    let index = 0;
    for (const card of now.cards.values()) {
        if (card.zone !== hand) continue;
        draw(card.el, pile, card.rect, index * DRAW_STAGGER_MS);
        index += 1;
    }
}

function pileRect(root: HTMLElement, seat: number): DOMRect | null {
    return root.querySelector<HTMLElement>(`[data-library-seat="${seat}"]`)?.getBoundingClientRect() ?? null;
}

function flight(el: HTMLElement, from: DOMRect, to: DOMRect): void {
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }], {
        duration: FLIGHT_MS,
        easing: EASE_OUT,
    });
}

/**
 * A card leaving the hand for the table: it rises out of the hand on an arc, turns level and settles with a gold glow.
 * Lands and spells alike, so a played card is always seen to travel rather than just appear.
 */
function played(el: HTMLElement, from: DOMRect, to: DOMRect): void {
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate(
        [
            { transform: `translate(${dx}px, ${dy}px) rotate(-7deg) scale(0.9)` },
            { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 56}px) rotate(3deg) scale(1.1)`, offset: 0.6 },
            { transform: 'translate(0px, 0px) rotate(0deg) scale(1)' },
        ],
        { duration: PLAY_MS, easing: EASE_OUT },
    );
    const body = el.querySelector<HTMLElement>('.table-card-body');
    body?.animate(
        [
            { boxShadow: '0 0 0 0 rgb(217 178 106 / 0), 0 0 0 rgb(0 0 0 / 0)' },
            {
                boxShadow:
                    '0 0 0 3px rgb(217 178 106 / 0.75), 0 0 28px rgb(217 178 106 / 0.45), 0 26px 40px rgb(0 0 0 / 0.55)',
                offset: 0.6,
            },
            { boxShadow: '0 0 0 0 rgb(217 178 106 / 0), 0 0 0 rgb(0 0 0 / 0)' },
        ],
        { duration: PLAY_MS, easing: 'ease-out' },
    );
}

/** Sideways only: the hand fans out and in, and hover lifts a card vertically. */
function slide(el: HTMLElement, from: DOMRect, to: DOMRect): void {
    const dx = from.left - to.left;
    if (Math.abs(dx) < 1) return;
    el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0px)' }], {
        duration: SLIDE_MS,
        easing: EASE_OUT,
    });
}

function draw(el: HTMLElement, from: DOMRect, to: DOMRect, delay: number): void {
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    el.animate(
        [
            { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.5)` },
            { opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
        ],
        { duration: DRAW_MS, delay, easing: EASE_OUT, fill: 'backwards' },
    );
}

/** A card that just appeared: it drops onto the table with a small gold flash. */
function enter(el: HTMLElement): void {
    el.animate(
        [
            { opacity: 0, transform: 'translateY(-16px) scale(0.88)' },
            { opacity: 1, transform: 'translateY(0px) scale(1)' },
        ],
        { duration: ENTER_MS + 90, easing: EASE_OUT },
    );
    el.querySelector<HTMLElement>('.table-card-body')?.animate(
        [
            { boxShadow: '0 0 0 0 rgb(236 209 156 / 0), 0 0 0 rgb(0 0 0 / 0)' },
            {
                boxShadow: '0 0 0 2px rgb(236 209 156 / 0.7), 0 0 22px rgb(217 178 106 / 0.4), 0 0 0 rgb(0 0 0 / 0)',
                offset: 0.35,
            },
            { boxShadow: '0 0 0 0 rgb(236 209 156 / 0), 0 0 0 rgb(0 0 0 / 0)' },
        ],
        { duration: 520, easing: 'ease-out' },
    );
}

/** A copy of a card that just left the field, shown fading where it stood. */
function fadeOut(was: Placed): void {
    const ghost = was.el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-card-id');
    place(ghost, was.rect);
    document.body.append(ghost);
    const animation = ghost.animate(
        [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(0.92)' },
        ],
        { duration: GHOST_MS, easing: 'ease-out', fill: 'forwards' },
    );
    animation.onfinish = () => ghost.remove();
}

/** A card back leaves an opponent's library pile and lands on their hand. */
function flyToHand(root: HTMLElement, seat: number): void {
    const pile = root.querySelector<HTMLElement>(`[data-library-seat="${seat}"]`);
    const hand = root.querySelector<HTMLElement>(`[data-hand-seat="${seat}"]`);
    if (!pile || !hand) return;
    const from = pile.getBoundingClientRect();
    const to = hand.getBoundingClientRect();
    const ghost = pile.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-library-seat');
    place(ghost, from);
    document.body.append(ghost);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const animation = ghost.animate(
        [
            { opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
            { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.8)` },
        ],
        { duration: FLIGHT_MS, easing: EASE_OUT, fill: 'forwards' },
    );
    animation.onfinish = () => ghost.remove();
}

function place(el: HTMLElement, rect: DOMRect): void {
    Object.assign(el.style, {
        position: 'fixed',
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        margin: '0',
        pointerEvents: 'none',
        zIndex: '70',
    });
}
