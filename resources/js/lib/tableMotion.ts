import { useLayoutEffect, useRef, type RefObject } from 'react';
import { bigAnimationFor, cardMotionStrength, motionMs } from './cardMotion';
import { performanceLevel } from './performance';
import { tableSounds } from './tableSounds';
import { indexCards } from './matchView';
import { boardWipe, exileVortex, landFall, manaOf, shatterCard, summon, type Mana } from './spellFx';
import type { CardView, MatchView } from '../types/match';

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
    /** What each visible card is, for the colours and weight of its effects. */
    views: Map<number, CardView>;
}

/** At most this many arrivals or departures get a full effect in one update; the rest just move. */
const FX_PER_UPDATE = 6;
/** This many permanents leaving at once reads as a board wipe. */
const WIPE_AT = 3;

function power(card: CardView | undefined): number {
    const match = card?.stats?.match(/^\s*(-?\d+)/);
    return match ? Number(match[1]) : 0;
}

const isType = (card: CardView | undefined, type: string) => card?.type_line.toLowerCase().includes(type) ?? false;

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
            views: indexCards(view),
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
    let discarded = 0;
    const graveyard = zoneOf(mySeat, 'graveyard');
    // Departures are collected first: several at once are a board wipe, drawn as one sweep.
    const leaving: { was: Placed; card: CardView | undefined; exiled: boolean }[] = [];
    const arrivals: { el: HTMLElement; rect: DOMRect; card: CardView | undefined; delay: number }[] = [];

    for (const [id, card] of now.cards) {
        const was = before.cards.get(id);
        if (was) {
            if (was.zone !== card.zone) {
                if (was.zone === hand && card.zone === graveyard) {
                    discard(root, was, mySeat, discarded++);
                } else if (onBattlefield(was.zone) && goneToGraveyardOrExile(card.zone)) {
                    leaving.push({ was, card: before.views.get(id), exiled: zoneName(card.zone) === 'exile' });
                } else if (was.zone.endsWith(':hand') && big('play', id)) {
                    played(card.el, was.rect, card.rect);
                    if (onBattlefield(card.zone)) {
                        arrivals.push({ el: card.el, rect: card.rect, card: now.views.get(id), delay: PLAY_MS * 0.82 });
                    }
                } else {
                    flight(card.el, was.rect, card.rect);
                    if (was.zone.endsWith(':hand') && onBattlefield(card.zone)) {
                        arrivals.push({
                            el: card.el,
                            rect: card.rect,
                            card: now.views.get(id),
                            delay: FLIGHT_MS * 0.8,
                        });
                    }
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
        } else if (
            onBattlefield(card.zone) &&
            isType(now.views.get(id), 'creature') &&
            arrivals.length < FX_PER_UPDATE
        ) {
            const delay = arrivals.length * 110;
            arrive(card.el, delay);
            arrivals.push({ el: card.el, rect: card.rect, card: now.views.get(id), delay });
        } else {
            enter(card.el);
            if (onBattlefield(card.zone))
                arrivals.push({ el: card.el, rect: card.rect, card: now.views.get(id), delay: 0 });
        }
    }

    for (const [id, was] of before.cards) {
        if (now.cards.has(id)) continue;
        const destination = now.locations.get(id);
        const card = before.views.get(id);
        if (was.zone === hand && destination === graveyard) {
            discard(root, was, mySeat, discarded++);
        } else if (destination && onBattlefield(was.zone) && goneToGraveyardOrExile(destination)) {
            leaving.push({ was, card, exiled: zoneName(destination) === 'exile' });
        } else if (!destination && onBattlefield(was.zone) && card && card.set_code === null) {
            // A token that died stops existing, so it has no destination.
            leaving.push({ was, card, exiled: false });
        } else {
            fadeOut(was);
        }
    }

    departures(leaving);
    arrivalEffects(arrivals);

    if (drawn) tableSounds.cardPlay();
    if (discarded) tableSounds.discard();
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

const SHOWCASE_MS = 1050;
const SHOWCASE_STAGGER_MS = 300;

/**
 * A card drawn during the game, as Arena shows it: it leaves the library, grows in the middle of the table, holds there
 * long enough to read, then drops into its place in the hand.
 */
function showcaseDraw(el: HTMLElement, from: DOMRect, to: DOMRect, delay: number): void {
    const slot = el.closest<HTMLElement>('[data-hand-card]');
    if (!slot || cardMotionStrength() < 1) return draw(el, from, to, delay);
    // Animate the fan slot, not its rotated child: the draw stays upright across the entire hand.
    const scale = Number(getComputedStyle(slot).getPropertyValue('--stage-scale')) || 1;
    const cx = slot.offsetLeft + slot.offsetWidth / 2;
    const cy = slot.offsetTop + slot.offsetHeight / 2;
    const start = `translate(${(from.left + from.width / 2) / scale - cx}px, ${(from.top + from.height / 2) / scale - cy}px)`;
    const middle = `translate(${window.innerWidth / 2 / scale - cx}px, ${(window.innerHeight * 0.46) / scale - cy}px)`;
    const grow = Math.min(2.3, (window.innerHeight * 0.49) / (slot.offsetHeight * scale));
    const duration = motionMs(SHOWCASE_MS);
    const wait = motionMs(Math.min(delay, 1200));
    slot.animate(
        [
            {
                opacity: 0,
                transform: `${start} perspective(800px) rotateY(-84deg) rotate(-12deg) scale(0.55)`,
                easing: EASE_OUT,
            },
            {
                opacity: 1,
                transform: `${middle} perspective(800px) rotateY(5deg) rotate(2deg) scale(${grow * 1.04})`,
                offset: 0.34,
            },
            {
                opacity: 1,
                transform: `${middle} perspective(800px) rotateY(0deg) rotate(0deg) scale(${grow})`,
                offset: 0.61,
                easing: 'cubic-bezier(.55,0,.24,1)',
            },
            { opacity: 1, transform: `rotate(${slot.dataset.angle}deg)` },
        ],
        { duration, delay: wait, fill: 'backwards' },
    );
    slot.animate(
        [
            { transformOrigin: 'center', zIndex: 60 },
            { transformOrigin: 'center', zIndex: 60, offset: 0.61 },
            { transformOrigin: '50% 100%', zIndex: 60 },
        ],
        { duration, delay: wait, fill: 'backwards' },
    );
    el.animate([{ filter: 'none' }, { filter: 'drop-shadow(0 0 18px #efbc62)', offset: 0.37 }, { filter: 'none' }], {
        duration,
        delay: wait,
    });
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

/** Only animate a discard once the view actually moves that hand card into its graveyard. */
function discard(root: HTMLElement, was: Placed, seat: number, index: number) {
    const pile = root.querySelector<HTMLElement>(`[data-graveyard-seat="${seat}"]`);
    if (!pile) return fadeOut(was);
    const to = pile.getBoundingClientRect();
    const from = was.rect;
    const dx = to.left + to.width / 2 - from.left - from.width / 2;
    const dy = to.top + to.height / 2 - from.top - from.height / 2;
    const lift = Math.min(window.innerHeight * 0.24, from.height * 0.85) * cardMotionStrength();
    const ghost = was.el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-card-id');
    ghost.inert = true;
    place(ghost, from);
    document.body.append(ghost);
    const delay = motionMs(Math.min(index, 5) * 90);
    const duration = motionMs(630);
    const flight = ghost.animate(
        [
            { opacity: 1, transform: 'translate(0,0) rotate(0deg) scale(1)', easing: EASE_OUT },
            {
                opacity: 1,
                transform: `translate(${dx * 0.08}px,${-lift}px) rotate(-8deg) scale(1.05)`,
                filter: 'drop-shadow(0 0 14px #d98968)',
                offset: 0.32,
                easing: 'cubic-bezier(.52,0,.24,1)',
            },
            {
                opacity: 0.95,
                transform: `translate(${dx}px,${dy}px) rotate(3deg) scale(${to.width / from.width})`,
                offset: 0.88,
            },
            { opacity: 0, transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(${to.width / from.width})` },
        ],
        { duration, delay, fill: 'both' },
    );
    flight.onfinish = flight.oncancel = () => ghost.remove();
    pile.animate([{ filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }], {
        duration: motionMs(300),
        delay: delay + duration * 0.86,
    });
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

/**
 * Permanents leaving the field. A dying one cracks and breaks apart, an exiled one is pulled into a portal; when several
 * go at once a sweep of light crosses the table first.
 */
function departures(leaving: { was: Placed; card: CardView | undefined; exiled: boolean }[]): void {
    if (leaving.length === 0) return;
    const wipe = leaving.length >= WIPE_AT;
    if (wipe) {
        const counts = new Map<Mana, number>();
        for (const { card } of leaving) for (const c of manaOf(card)) counts.set(c, (counts.get(c) ?? 0) + 1);
        boardWipe([[...counts].sort((a, b) => b[1] - a[1])[0][0]]);
        tableSounds.wipe();
    }
    leaving.forEach(({ was, card, exiled }, index) => {
        if (exiled) exileGhost(was);
        else dissolve(was);
        if (index >= FX_PER_UPDATE) return;
        if (exiled) exileVortex(was.rect);
        else shatterCard(was.rect, manaOf(card));
    });
    if (!wipe && leaving.some((l) => l.exiled)) tableSounds.exile();
    if (!wipe && leaving.some((l) => !l.exiled)) tableSounds.destroy();
}

/** A creature lands with a portal and a shockwave; a land or another permanent settles with a puff of its colours. */
function arrivalEffects(
    arrivals: { el: HTMLElement; rect: DOMRect; card: CardView | undefined; delay: number }[],
): void {
    let heaviest = -1;
    let lands = 0;
    for (const { el, card, delay } of arrivals.slice(0, FX_PER_UPDATE)) {
        if (isType(card, 'creature')) {
            summon(el, manaOf(card), isType(card, 'legendary'), delay);
            heaviest = Math.max(heaviest, power(card));
        } else {
            landFall(el, manaOf(card), delay);
            if (isType(card, 'land')) lands += 1;
        }
    }
    if (heaviest >= 0) tableSounds.summon(heaviest);
    else if (lands) tableSounds.landDrop();
}

/** A creature coming down onto the mat: it drops from above the table, lands a little squashed and settles. */
function arrive(el: HTMLElement, delay: number): void {
    el.animate(
        [
            // Transform and opacity only, so the compositor runs it without repainting the card.
            {
                opacity: 0,
                transform: 'translateZ(50px) translateY(-14px) scale(1.15)',
                easing: 'cubic-bezier(.5,0,.9,.5)',
            },
            { opacity: 1, transform: 'translateZ(0px) translateY(0px) scale(0.98)', offset: 0.76 },
            { opacity: 1, transform: 'translateZ(0px) translateY(0px) scale(1)' },
        ],
        { duration: motionMs(420), delay: motionMs(delay), easing: EASE_OUT, fill: 'backwards' },
    );
}

/** A copy of an exiled permanent spins down into the portal's centre and flares out. */
function exileGhost(was: Placed): void {
    const ghost = was.el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-card-id');
    place(ghost, was.rect);
    document.body.append(ghost);
    const animation = ghost.animate(
        [
            { opacity: 1, transform: 'rotate(0deg) scale(1)', filter: 'brightness(1)' },
            {
                opacity: 1,
                transform: 'rotate(-12deg) scale(0.92)',
                filter: 'brightness(1.6) saturate(0.6)',
                offset: 0.35,
            },
            { opacity: 0, transform: 'rotate(160deg) scale(0.05)', filter: 'brightness(3) saturate(0)' },
        ],
        { duration: motionMs(820), easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)', fill: 'forwards' },
    );
    animation.onfinish = animation.oncancel = () => ghost.remove();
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
