import { useLayoutEffect, useRef, type RefObject } from 'react';
import { bigAnimationFor, cardMotionStrength, motionMs } from './cardMotion';
import { performanceLevel } from './performance';
import type { MatchView } from '../types/match';

const FLIGHT_MS = 700;
const SLIDE_MS = 320;
const ENTER_MS = 420;
const DRAW_MS = 650;
const DRAW_STAGGER_MS = 130;
const GHOST_MS = 600;
const PLAY_MS = 900;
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
    /** Where each card the view knows about sits, so a card that vanishes can be told apart from one that died. */
    locations: Map<number, string>;
}

const BATTLEFIELD_ZONES = new Set(['battlefield', 'creatures', 'lands', 'other']);

/** The part after the seat, e.g. "2:graveyard" becomes "graveyard". */
function zoneName(zone: string): string {
    return zone.slice(zone.indexOf(':') + 1);
}

function onBattlefield(zone: string): boolean {
    return BATTLEFIELD_ZONES.has(zoneName(zone));
}

function goneToGraveyardOrExile(zone: string): boolean {
    const name = zoneName(zone);
    return name === 'graveyard' || name === 'exile';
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
        // With motion off nothing is animated, so the table is not measured: reading every card's box forces a layout.
        if (!cardMotionStrength()) {
            last.current = null;
            return;
        }
        const before = last.current;
        const now: Snapshot = {
            cards: placedCards(root),
            libraries: new Map(view.players.map((player) => [player.seat, player.library_size] as const)),
            hands: new Map(view.players.map((player) => [player.seat, player.hand_size] as const)),
            locations: zoneLocations(view),
        };
        last.current = now;

        if (before) {
            animateChange(root, before, now, view);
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

/** Every card the view places in a visible zone, with the zone it now occupies. */
function zoneLocations(view: MatchView): Map<number, string> {
    const locations = new Map<number, string>();
    for (const player of view.players) {
        const zones: [string, typeof player.hand][] = [
            ['hand', player.hand],
            ['battlefield', player.battlefield],
            ['graveyard', player.graveyard],
            ['exile', player.exile],
            ['command', player.command],
        ];
        for (const [zone, cards] of zones) {
            for (const card of cards) {
                locations.set(card.id, zoneOf(player.seat, zone));
            }
        }
    }
    return locations;
}

function animateChange(root: HTMLElement, before: Snapshot, now: Snapshot, view: MatchView): void {
    const mySeat = view.seat;
    const names = cardNames(view);
    const big = (kind: 'draw' | 'play', id: number) => bigAnimationFor(view.match_id, kind, names.get(id));
    const hand = zoneOf(mySeat, 'hand');
    const drew = (seat: number) => (before.libraries.get(seat) ?? 0) > (now.libraries.get(seat) ?? 0);
    // The hand only slides when it gained or lost a card; other updates leave it where it is.
    const handChanged = (now.hands.get(mySeat) ?? 0) !== (before.hands.get(mySeat) ?? 0);
    let drawn = 0;

    for (const [id, card] of now.cards) {
        const was = before.cards.get(id);
        if (was) {
            if (was.zone !== card.zone) {
                if (onBattlefield(was.zone) && goneToGraveyardOrExile(card.zone)) {
                    // A permanent going to the graveyard or exile burns away where it stood.
                    dissolve(was);
                } else if (was.zone.endsWith(':hand') && big('play', id)) {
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
        if (pile && big('draw', id)) {
            showcaseDraw(card.el, pile, card.rect, drawn * SHOWCASE_STAGGER_MS);
            drawn += 1;
        } else if (pile) {
            draw(card.el, pile, card.rect, drawn * DRAW_STAGGER_MS);
            drawn += 1;
        } else {
            enter(card.el);
        }
    }

    for (const [id, was] of before.cards) {
        if (now.cards.has(id)) continue;
        const destination = now.locations.get(id);
        if (destination && onBattlefield(was.zone) && goneToGraveyardOrExile(destination)) {
            dissolve(was);
        } else {
            fadeOut(was);
        }
    }

    for (const [seat, count] of now.hands) {
        if (seat !== mySeat && count > (before.hands.get(seat) ?? 0) && drew(seat)) {
            flyToHand(root, seat);
        }
    }
}

/** Each visible card's name, by id, for the animations a player may see only once per name. */
function cardNames(view: MatchView): Map<number, string> {
    const names = new Map<number, string>();
    for (const player of view.players) {
        for (const cards of [player.hand, player.battlefield, player.graveyard, player.exile, player.command]) {
            for (const card of cards) names.set(card.id, card.name);
        }
    }
    return names;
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

/** Screen pixels per pixel of the element's own: the stage table is drawn scaled to the window. */
function screenScale(el: HTMLElement, rect: DOMRect): number {
    return el.offsetWidth > 0 && rect.width > 0 ? rect.width / el.offsetWidth : 1;
}

function flight(el: HTMLElement, from: DOMRect, to: DOMRect): void {
    const k = screenScale(el, to);
    const dx = (from.left - to.left) / k;
    const dy = (from.top - to.top) / k;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }], {
        duration: motionMs(FLIGHT_MS),
        easing: EASE_OUT,
    });
}

/**
 * A card leaving the hand for the table: it rises out of the hand on an arc, turns level and settles with a gold glow.
 * Lands and spells alike, so a played card is always seen to travel rather than just appear.
 */
function played(el: HTMLElement, from: DOMRect, to: DOMRect): void {
    const k = screenScale(el, to);
    const dx = (from.left - to.left) / k;
    const dy = (from.top - to.top) / k;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate(
        [
            { transform: `translate(${dx}px, ${dy}px) rotate(-7deg) scale(0.9)` },
            { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 56}px) rotate(3deg) scale(1.1)`, offset: 0.6 },
            { transform: 'translate(0px, 0px) rotate(0deg) scale(1)' },
        ],
        { duration: motionMs(PLAY_MS), easing: EASE_OUT },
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
        { duration: motionMs(PLAY_MS), easing: 'ease-out' },
    );
}

/** Sideways only: the hand fans out and in, and hover lifts a card vertically. */
function slide(el: HTMLElement, from: DOMRect, to: DOMRect): void {
    const dx = (from.left - to.left) / screenScale(el, to);
    if (Math.abs(dx) < 1) return;
    el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0px)' }], {
        duration: motionMs(SLIDE_MS),
        easing: EASE_OUT,
    });
}

const SHOWCASE_MS = 1250;
const SHOWCASE_STAGGER_MS = 420;

/**
 * A card drawn during the game, as Arena shows it: it leaves the library, grows in the middle of the table, holds there
 * long enough to read, then drops into its place in the hand.
 */
function showcaseDraw(el: HTMLElement, from: DOMRect, to: DOMRect, delay: number): void {
    const k = screenScale(el, to);
    const cx = to.left + to.width / 2;
    const cy = to.top + to.height / 2;
    const fromX = (from.left + from.width / 2 - cx) / k;
    const fromY = (from.top + from.height / 2 - cy) / k;
    const midX = (window.innerWidth / 2 - cx) / k;
    const midY = (window.innerHeight * 0.48 - cy) / k;
    const grow = Math.min(2.2, (window.innerHeight * 0.34) / Math.max(1, to.height));
    el.animate(
        [
            { opacity: 0, transform: `translate(${fromX}px, ${fromY}px) scale(0.45) rotate(-8deg)`, offset: 0 },
            { opacity: 1, transform: `translate(${midX}px, ${midY}px) scale(${grow}) rotate(0deg)`, offset: 0.32 },
            { opacity: 1, transform: `translate(${midX}px, ${midY}px) scale(${grow}) rotate(0deg)`, offset: 0.62 },
            { opacity: 1, transform: 'translate(0px, 0px) scale(1) rotate(0deg)', offset: 1 },
        ],
        {
            duration: motionMs(SHOWCASE_MS),
            delay: motionMs(delay),
            easing: 'cubic-bezier(.2,.8,.2,1)',
            fill: 'backwards',
        },
    );
    el.animate([{ zIndex: 60 }, { zIndex: 60 }], { duration: motionMs(SHOWCASE_MS + delay), fill: 'none' });
}

function draw(el: HTMLElement, from: DOMRect, to: DOMRect, delay: number): void {
    const k = screenScale(el, to);
    const dx = (from.left + from.width / 2 - (to.left + to.width / 2)) / k;
    const dy = (from.top + from.height / 2 - (to.top + to.height / 2)) / k;
    el.animate(
        [
            { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.5)` },
            { opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
        ],
        { duration: motionMs(DRAW_MS), delay: motionMs(delay), easing: EASE_OUT, fill: 'backwards' },
    );
}

/** A card that just appeared: it drops onto the table with a small gold flash. */
function enter(el: HTMLElement): void {
    el.animate(
        [
            { opacity: 0, transform: 'translateY(-16px) scale(0.88)' },
            { opacity: 1, transform: 'translateY(0px) scale(1)' },
        ],
        { duration: motionMs(ENTER_MS + 90), easing: EASE_OUT },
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
        { duration: motionMs(850), easing: 'ease-out' },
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
        { duration: motionMs(GHOST_MS), easing: 'ease-out', fill: 'forwards' },
    );
    animation.onfinish = () => ghost.remove();
}

/** How many ash motes a permanent leaves, by performance level, and how long the whole dissolution takes. */
const DISSOLVE_MOTES = { high: 7, balanced: 3, light: 0 };
const DISSOLVE_MS = 900;

/**
 * A permanent that died burns away where it stood: the card fades and shrinks while lifting, and a few ash motes
 * drift up from it. The ghost is a copy, so the real card can already sit in the graveyard or exile pile.
 */
function dissolve(was: Placed): void {
    const ghost = was.el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-card-id');
    ghost.classList.add('table-dissolve');
    place(ghost, was.rect);
    document.body.append(ghost);
    const animation = ghost.animate(
        [
            { opacity: 1, transform: 'translateY(0px) scale(1) rotate(0deg)' },
            { opacity: 0.8, transform: 'translateY(-5px) scale(0.98) rotate(-1.2deg)', offset: 0.4 },
            { opacity: 0, transform: 'translateY(-18px) scale(0.9) rotate(1.6deg)' },
        ],
        { duration: motionMs(DISSOLVE_MS), easing: 'cubic-bezier(0.4, 0, 0.7, 0.2)', fill: 'forwards' },
    );
    animation.onfinish = () => ghost.remove();
    ashMotes(was.rect);
}

/** Small warm flecks that float up out of a dissolving permanent, then go out. */
function ashMotes(rect: DOMRect): void {
    for (let index = 0; index < DISSOLVE_MOTES[performanceLevel()]; index += 1) {
        const mote = document.createElement('span');
        mote.className = index % 2 === 0 ? 'table-ash' : 'table-ember';
        Object.assign(mote.style, {
            position: 'fixed',
            left: `${rect.left + rect.width * (0.15 + Math.random() * 0.7)}px`,
            top: `${rect.top + rect.height * (0.3 + Math.random() * 0.55)}px`,
            pointerEvents: 'none',
            zIndex: '71',
        });
        document.body.append(mote);
        const drift = (Math.random() - 0.5) * 26;
        const rise = 18 + Math.random() * 26;
        const animation = mote.animate(
            [
                { opacity: 0, transform: 'translate(0px, 0px) scale(0.7)' },
                { opacity: 0.9, transform: `translate(${drift * 0.4}px, ${-rise * 0.35}px) scale(1)`, offset: 0.3 },
                { opacity: 0, transform: `translate(${drift}px, ${-rise}px) scale(0.55)` },
            ],
            {
                duration: motionMs(DISSOLVE_MS + Math.random() * 220),
                delay: motionMs(index * 22),
                easing: 'ease-out',
                fill: 'forwards',
            },
        );
        animation.onfinish = () => mote.remove();
    }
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
        { duration: motionMs(FLIGHT_MS), easing: EASE_OUT, fill: 'forwards' },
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
