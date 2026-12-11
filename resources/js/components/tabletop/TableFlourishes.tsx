import { useLayoutEffect, useRef, useState } from 'react';
import { bigAnimationFor, cardMotionStrength, motionMs } from '../../lib/cardMotion';
import { FACE_DOWN_NAME, stackCard } from '../../lib/matchView';
import { plusCounters } from '../../lib/counters';
import type { MatchView, StackItem } from '../../types/match';
import { ProxyCard } from '../ProxyCard';

const REVEAL_MS = 1700;
const SOURCE_PULSE_MS = 900;
const SHIMMER_MS = 1200;
const HURL_MS = 620;
const HURL_MAX = 12;
const FLIP_MS = 720;

interface FloatNumber {
    key: number;
    x: number;
    y: number;
    text: string;
    tone: 'loss' | 'gain';
}

interface Reveal {
    key: number;
    item: StackItem;
}

/** The change in a creature's power and toughness, taken from its printed stats. */
function statsDelta(was: string | null, now: string | null): number {
    const parse = (stats: string | null): [number, number] | null => {
        const match = stats?.match(/^\s*(-?\d+)\s*\/\s*(-?\d+)\s*$/);
        return match ? [Number(match[1]), Number(match[2])] : null;
    };
    const before = parse(was);
    const after = parse(now);
    if (!before || !after) return 0;
    // Damage shows on toughness. A pure power change (an anthem, a pump) still gets a number.
    const toughness = after[1] - before[1];
    return toughness !== 0 ? toughness : after[0] - before[0];
}

/** What a stack object is, for telling a newly cast or activated one from one that merely rose. */
function stackSignature(item: StackItem): string {
    return `${item.kind}|${item.name}|${item.controller_seat}|${item.description}|${item.targets.join(',')}`;
}

/**
 * Quick, view-derived table flourishes: damage numbers over permanents, a shimmer when tokens appear, the opponent's
 * spell shown big in the middle and then flown to the stack, and a pulse on the source of an activated ability.
 * Nothing here reads rules or blocks pointers; it only reacts to what the seat view already says.
 */
export function TableFlourishes({
    view,
    mySeat,
    sleeveId,
}: {
    view: MatchView;
    mySeat: number;
    sleeveId: string | null;
}) {
    const [numbers, setNumbers] = useState<FloatNumber[]>([]);
    const [reveal, setReveal] = useState<Reveal | null>(null);
    const statsRef = useRef<Map<number, { stats: string | null; counters: number }> | null>(null);
    const numberKey = useRef(0);
    const previousView = useRef<MatchView | null>(null);
    const previousStack = useRef({ matchId: view.match_id, signatures: view.stack.map(stackSignature) });
    const revealKey = useRef(0);
    const revealRef = useRef<HTMLDivElement>(null);

    // A permanent whose stats fell (damage) or rose (a pump) floats the difference above it.
    useLayoutEffect(() => {
        const next = new Map<number, { stats: string | null; counters: number }>();
        for (const player of view.players) {
            for (const card of player.battlefield) {
                next.set(card.id, { stats: card.stats, counters: plusCounters(card.counters) });
            }
        }
        const before = statsRef.current;
        statsRef.current = next;
        if (!before || cardMotionStrength() === 0) return;

        const fresh: FloatNumber[] = [];
        for (const [id, now] of next) {
            const was = before.get(id);
            if (!was || was.stats === now.stats) continue;
            // A counter change has its own +1/+1 pop; do not also float the matching stat change.
            if (was.counters !== now.counters) continue;
            const delta = statsDelta(was.stats, now.stats);
            if (delta === 0) continue;
            const element = document.querySelector<HTMLElement>(`[data-card-id="${id}"]`);
            if (!element) continue;
            const rect = element.getBoundingClientRect();
            numberKey.current += 1;
            fresh.push({
                key: numberKey.current,
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height * 0.3,
                text: delta > 0 ? `+${delta}` : `${delta}`,
                tone: delta < 0 ? 'loss' : 'gain',
            });
        }
        if (fresh.length === 0) return;
        setNumbers((list) => [...list, ...fresh]);
        window.setTimeout(
            () => setNumbers((list) => list.filter((item) => !fresh.some((float) => float.key === item.key))),
            motionMs(1360),
        );
    }, [view]);

    // New tokens shimmer; a new opponent spell is revealed; a new opponent ability pulses its source.
    useLayoutEffect(() => {
        const before = previousView.current;
        previousView.current = view;
        if (!before) return;

        const known = new Set<number>();
        for (const player of before.players) {
            for (const cards of [player.hand, player.battlefield, player.graveyard, player.exile, player.command]) {
                for (const card of cards) known.add(card.id);
            }
        }
        const freshTokens = view.players
            .flatMap((player) => player.battlefield)
            .filter((card) => !known.has(card.id) && card.set_code === null && !card.face_down);
        if (cardMotionStrength() !== 0) {
            freshTokens.forEach((card, index) => shimmerPermanent(card.id, index));
            // Manifest, cloak, morph: a card that comes onto the battlefield face down. From the library it flies from that
            // pile; from anywhere else (a morph cast from hand) it flips where it lands.
            const wasFaceDown = new Map(
                before.players.flatMap((player) => player.battlefield).map((card) => [card.id, card.face_down]),
            );
            let flips = 0;
            for (const player of view.players) {
                for (const card of player.battlefield) {
                    const was = wasFaceDown.get(card.id);
                    if (card.face_down && was === undefined) {
                        const castFaceDown = before.stack.some(
                            (item) =>
                                item.kind === 'spell' &&
                                item.name === FACE_DOWN_NAME &&
                                item.controller_seat === player.seat,
                        );
                        flipDown(card.id, known.has(card.id) || castFaceDown ? null : player.seat, flips++);
                    } else if (!card.face_down && was === true) {
                        flipUp(card.id, flips++);
                    }
                }
            }
        }

        const stack = previousStack.current;
        const signatures = view.stack.map(stackSignature);
        previousStack.current = { matchId: view.match_id, signatures };
        if (stack.matchId !== view.match_id || cardMotionStrength() === 0) return;
        const top = view.stack[view.stack.length - 1];
        // A new object on top: a cast, an activation, or a trigger that just went on the stack. One that was already
        // lower in the stack just rose when the object above it resolved, and is not new.
        const isNewTop = top !== undefined && !stack.signatures.includes(stackSignature(top));
        if (!isNewTop) return;
        if (top.controller_seat === mySeat) return;
        if (top.kind === 'spell') {
            if (!bigAnimationFor(view.match_id, 'reveal', top.name)) return;
            revealKey.current += 1;
            setReveal({ key: revealKey.current, item: top });
        } else {
            pulseSource(top, view);
        }
    }, [view, mySeat]);

    // A pile sent at a player in one answer (three or more identical attackers at once) is hurled at that seat.
    const attackersRef = useRef<Set<number>>(new Set());
    useLayoutEffect(() => {
        const before = attackersRef.current;
        attackersRef.current = new Set(view.combat.map((line) => line.attacker_id));
        if (cardMotionStrength() === 0) return;
        const volleys = new Map<string, number[]>();
        for (const line of view.combat) {
            if (before.has(line.attacker_id) || line.defender_card_id !== null) continue;
            const name = view.players.flatMap((p) => p.battlefield).find((c) => c.id === line.attacker_id)?.name;
            const key = `${line.defender_seat}|${name ?? line.attacker_id}`;
            volleys.set(key, [...(volleys.get(key) ?? []), line.attacker_id]);
        }
        for (const [key, ids] of volleys) {
            if (ids.length >= 3) hurlPile(ids, Number(key.split('|')[0]));
        }
    }, [view]);

    // The reveal holds in the middle, then shrinks and flies to the stack window.
    useLayoutEffect(() => {
        if (!reveal) return;
        const element = revealRef.current;
        if (!element) return;
        let cancelled = false;
        const frame = requestAnimationFrame(() => {
            if (cancelled || !element) return;
            element.getAnimations().forEach((running) => running.cancel());
            const target = document.querySelector<HTMLElement>('[data-stack-top="true"]');
            const targetRect = target?.getBoundingClientRect();
            const rect = element.getBoundingClientRect();
            const dx = targetRect ? targetRect.left + targetRect.width / 2 - (rect.left + rect.width / 2) : 0;
            const dy = targetRect
                ? targetRect.top + targetRect.height / 2 - (rect.top + rect.height / 2)
                : -window.innerHeight * 0.4;
            const animation = element.animate(
                [
                    { transform: 'translate(-50%, -50%) scale(0.82)', opacity: 0 },
                    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.14 },
                    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.56 },
                    {
                        transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.22)`,
                        opacity: 0,
                    },
                ],
                { duration: motionMs(REVEAL_MS), easing: 'cubic-bezier(0.2, 0.75, 0.2, 1)', fill: 'forwards' },
            );
            animation.onfinish = () => {
                if (!cancelled) setReveal(null);
            };
        });
        return () => {
            cancelled = true;
            cancelAnimationFrame(frame);
        };
    }, [reveal]);

    return (
        <>
            {numbers.map((number) => (
                <span
                    key={number.key}
                    aria-hidden="true"
                    className={`damage-float ${number.tone === 'loss' ? 'damage-loss' : 'damage-gain'}`}
                    style={{ left: number.x, top: number.y }}
                >
                    {number.text}
                </span>
            ))}
            {reveal && (
                <div
                    ref={revealRef}
                    aria-hidden="true"
                    className="cast-reveal pointer-events-none fixed top-1/2 left-1/2 z-50"
                >
                    <ProxyCard
                        card={stackCard(reveal.item)}
                        sleeveId={sleeveId}
                        size="lg"
                        interactive={false}
                        className="!w-[min(248px,58vw)] shadow-2xl"
                    />
                </div>
            )}
        </>
    );
}

/** A ring of sparks over a permanent that just appeared as a token. */
function shimmerPermanent(cardId: number, index: number): void {
    const element = document.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`);
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const shimmer = document.createElement('div');
    shimmer.className = 'token-shimmer';
    Object.assign(shimmer.style, {
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        animationDelay: `${index * 70}ms`,
    });
    document.body.append(shimmer);
    shimmer.addEventListener('animationend', () => shimmer.remove(), { once: true });
    window.setTimeout(() => shimmer.remove(), motionMs(SHIMMER_MS + index * 70));
}

/**
 * A card put onto the battlefield face down: it rises from its owner's library pile (when `fromSeat` is given), turning
 * over on the way, and settles face down. Added on top of the card's own transform, so a tapped card stays tapped.
 */
function flipDown(cardId: number, fromSeat: number | null, index: number): void {
    const element = document.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`);
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const pile = fromSeat === null ? null : document.querySelector<HTMLElement>(`[data-library-seat="${fromSeat}"]`);
    const from = pile?.getBoundingClientRect();
    const dx = from ? from.left + from.width / 2 - (rect.left + rect.width / 2) : 0;
    const dy = from ? from.top + from.height / 2 - (rect.top + rect.height / 2) : 0;
    element.animate(
        [
            { transform: `translate(${dx}px, ${dy}px) perspective(700px) rotateY(180deg) scale(0.6)`, opacity: 0.3 },
            { transform: 'translate(0, 0) perspective(700px) rotateY(80deg) scale(1.08)', opacity: 1, offset: 0.62 },
            { transform: 'translate(0, 0) perspective(700px) rotateY(0deg) scale(1)', opacity: 1 },
        ],
        {
            duration: motionMs(FLIP_MS),
            delay: motionMs(index * 90),
            easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
            composite: 'add',
            fill: 'backwards',
        },
    );
}

/** A face-down permanent turned face up: it spins over in place and its new face catches a glint. */
function flipUp(cardId: number, index: number): void {
    const element = document.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`);
    if (!element) return;
    element.animate(
        [
            { transform: 'perspective(700px) rotateY(-90deg) scale(1.12)', filter: 'brightness(1.8)' },
            { transform: 'perspective(700px) rotateY(0deg) scale(1.06)', filter: 'brightness(1.3)', offset: 0.55 },
            { transform: 'perspective(700px) rotateY(0deg) scale(1)', filter: 'brightness(1)' },
        ],
        {
            duration: motionMs(FLIP_MS),
            delay: motionMs(index * 90),
            easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
            composite: 'add',
            fill: 'backwards',
        },
    );
    shimmerPermanent(cardId, index);
}

/**
 * Copies of a pile's art arc from the attackers to the seat they attack, one after another, and burst on its portrait.
 * At most a dozen fly, however big the pile.
 */
function hurlPile(attackerIds: number[], seat: number): void {
    const target = document.querySelector<HTMLElement>(`[data-seat-target="${seat}"]`)?.getBoundingClientRect();
    if (!target) return;
    const toX = target.left + target.width / 2;
    const toY = target.top + target.height / 2;
    const flying = attackerIds.slice(0, HURL_MAX);
    flying.forEach((id, index) => {
        const source = document.querySelector<HTMLElement>(`[data-card-id="${id}"]`);
        const rect = source?.getBoundingClientRect();
        if (!source || !rect) return;
        const art = source.querySelector('img, svg')?.cloneNode(true) as HTMLElement | undefined;
        const piece = document.createElement('div');
        piece.className = 'token-hurl';
        const size = Math.min(rect.width, rect.height, 72);
        Object.assign(piece.style, {
            left: `${rect.left + rect.width / 2 - size / 2}px`,
            top: `${rect.top + rect.height / 2 - size / 2}px`,
            width: `${size}px`,
            height: `${size}px`,
        });
        if (art) piece.append(art);
        document.body.append(piece);
        const dx = toX - (rect.left + rect.width / 2);
        const dy = toY - (rect.top + rect.height / 2);
        const lift = -Math.max(80, Math.abs(dx) * 0.35);
        const spin = (index % 2 === 0 ? 1 : -1) * (360 + index * 40);
        const animation = piece.animate(
            [
                { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
                {
                    transform: `translate(${dx / 2}px, ${dy / 2 + lift}px) rotate(${spin / 2}deg) scale(1.1)`,
                    offset: 0.5,
                },
                { transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(0.5)`, opacity: 0.9 },
            ],
            {
                duration: motionMs(HURL_MS),
                delay: motionMs(index * 70),
                easing: 'cubic-bezier(0.3, 0.1, 0.5, 1)',
                fill: 'both',
            },
        );
        animation.onfinish = () => {
            piece.remove();
            if (index === flying.length - 1) burst(toX, toY);
        };
        window.setTimeout(() => piece.remove(), motionMs(HURL_MS + index * 70) + 500);
    });
}

/** The impact of a hurled pile on a seat's portrait. */
function burst(x: number, y: number): void {
    const ring = document.createElement('div');
    ring.className = 'token-hurl-burst';
    Object.assign(ring.style, { left: `${x}px`, top: `${y}px` });
    document.body.append(ring);
    ring.addEventListener('animationend', () => ring.remove(), { once: true });
    window.setTimeout(() => ring.remove(), motionMs(900));
}

/** A short ring over the permanent that activated an ability, so the table can follow the source. */
function pulseSource(item: StackItem, view: MatchView): void {
    const owner = view.players.find((player) => player.seat === item.controller_seat);
    if (!owner) return;
    const sources = owner.battlefield.filter((card) => card.name === item.name);
    if (sources.length !== 1) return;
    const element = document.querySelector<HTMLElement>(`[data-card-id="${sources[0].id}"]`);
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const ring = document.createElement('div');
    ring.className = 'ability-source-ring';
    Object.assign(ring.style, {
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
    });
    const animation = ring.animate(
        [
            { opacity: 0, transform: 'scale(0.9)' },
            { opacity: 1, transform: 'scale(1)', offset: 0.35 },
            { opacity: 0, transform: 'scale(1.08)' },
        ],
        { duration: motionMs(SOURCE_PULSE_MS), easing: 'ease-out', fill: 'forwards' },
    );
    animation.onfinish = () => ring.remove();
    document.body.append(ring);
}
