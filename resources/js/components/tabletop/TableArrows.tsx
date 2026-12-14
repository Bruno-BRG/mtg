import React, { useEffect, useRef, useState } from 'react';
import { cardMotionStrength, motionMs } from '../../lib/cardMotion';
import { createLiveValue } from '../../lib/liveValue';
import type { CombatLine, PlayerView, StackItem } from '../../types/match';

export interface AimingArrow {
    /** Fixed viewport origin (e.g. center of an attacker card or stack/hand anchor). */
    fromX: number;
    fromY: number;
    /** Current cursor viewport coordinates. */
    toX: number;
    toY: number;
    tone: 'attack' | 'block' | 'target';
    avatar?: DOMRect;
}

/**
 * The live arrow while aiming or dragging. It follows the pointer, so it lives here and not in the table page's state:
 * only the arrows render when it moves, never the whole table.
 */
export const aimingArrow = createLiveValue<AimingArrow | null>(null);

/** The prototype's arrow colours: red for an attack, violet for a target, and one colour per blocked fight. */
export const ATTACK_RED = '#ff4d6a';
export const TARGET_VIOLET = '#a78bff';
const FIGHT_COLORS = ['#5ee1ff', '#ffb547', '#c084fc', '#a3e635', '#f472b6', '#facc15'];
/** How long the arrows keep measuring after something moved, so a card in flight stays followed. */
const ARROW_BURST_MS = 600;

/**
 * The colour of each blocked fight, by the id of every creature in it: the attacker and its blockers share it. An
 * unblocked attacker has none and stays red.
 */
export function fightColors(combat: CombatLine[]): Map<number, string> {
    const colors = new Map<number, string>();
    combat
        .filter((line) => line.blocker_ids.length > 0)
        .forEach((line, i) => {
            const color = FIGHT_COLORS[i % FIGHT_COLORS.length];
            colors.set(line.attacker_id, color);
            for (const id of line.blocker_ids) colors.set(id, color);
        });
    return colors;
}

interface ArrowSegment {
    key: string;
    from: [number, number];
    to: [number, number];
    color: string;
    /** Bend the arrow out to the side, for a live aim that runs sideways. */
    loose?: boolean;
    avatar?: DOMRect;
}

function boxOf(selector: string): DOMRect | null {
    const el = document.querySelector<HTMLElement>(selector);
    const box = (el?.querySelector('.table-card-body') ?? el)?.getBoundingClientRect();
    if (!box || (box.width === 0 && box.height === 0)) return null;
    return box;
}

function combatEdge(id: number) {
    const selector = `[data-card-id="${id}"]`;
    return document.querySelector(`${selector} .combat-anchor`)?.getBoundingClientRect() ?? boxOf(selector);
}

/** From the edge of one box that faces the other, to the facing edge of the other, as the prototype's hit() does. */
function between(a: DOMRect, b: DOMRect, inset = 2): { from: [number, number]; to: [number, number] } {
    const ax = a.left + a.width / 2;
    const bx = b.left + b.width / 2;
    const down = b.top + b.height / 2 > a.top + a.height / 2;
    return {
        from: [ax, a.height === 0 ? a.top : down ? a.bottom - inset : a.top + inset],
        to: [bx, b.height === 0 ? b.top : down ? b.top + inset : b.bottom - inset],
    };
}

/** Where each combat and targeting arrow runs now, read from the cards' current boxes. */
function measure(combat: CombatLine[], stack: StackItem[], players: PlayerView[], collapsed: boolean): ArrowSegment[] {
    const next: ArrowSegment[] = [];
    const colors = fightColors(combat);
    for (const line of combat) {
        const attacker = combatEdge(line.attacker_id);
        if (!attacker) continue;
        if (line.blocker_ids.length === 0) {
            // Unblocked, or blocks not declared yet: the arrow points at the player it attacks.
            const defender = boxOf(
                line.defender_card_id !== null
                    ? `[data-card-id="${line.defender_card_id}"]`
                    : `[data-avatar-seat="${line.defender_seat}"]`,
            );
            if (defender)
                next.push({
                    key: `atk-${line.attacker_id}`,
                    ...between(attacker, defender, 4),
                    color: ATTACK_RED,
                    avatar: line.defender_card_id === null ? defender : undefined,
                });
            continue;
        }
        // Blocked: one arrow from the attacker to each creature blocking it, in the colour of that fight.
        const color = colors.get(line.attacker_id) ?? ATTACK_RED;
        line.blocker_ids.forEach((blockerId, i) => {
            const blocker = combatEdge(blockerId);
            if (!blocker) return;
            const seg = between(attacker, blocker);
            const spread = line.blocker_ids.length > 1 ? (i - (line.blocker_ids.length - 1) / 2) * 32 : 0;
            next.push({
                key: `blk-${line.attacker_id}-${blockerId}`,
                from: [seg.from[0] + spread, seg.from[1]],
                to: seg.to,
                color,
            });
        });
    }

    // The top of the stack points at each of its targets.
    const topStack = stack.length > 0 ? stack[stack.length - 1] : null;
    const origin = topStack && topStack.targets.length > 0 ? boxOf('[data-stack-top="true"]') : null;
    if (topStack && origin) {
        topStack.targets.forEach((rawTarget, idx) => {
            const norm = rawTarget
                .replace(/\s*\(\d+\)/g, '')
                .trim()
                .toLowerCase();
            // A name can name a player, a permanent, or several of them. Draw the arrow only when exactly one
            // thing on the table matches, so a shared name never points at the wrong target.
            const candidates: DOMRect[] = [];
            let avatar: DOMRect | undefined;
            for (const player of players) {
                if (player.name.trim().toLowerCase() === norm) {
                    const seat = boxOf(`[data-avatar-seat="${player.seat}"]`);
                    if (seat) {
                        avatar = seat;
                        candidates.push(seat);
                    }
                }
                for (const card of player.battlefield) {
                    if (card.name.trim().toLowerCase() === norm) {
                        const target = boxOf(`[data-card-id="${card.id}"]`);
                        if (target) candidates.push(target);
                    }
                }
            }
            if (candidates.length !== 1) return;
            const t = candidates[0];
            next.push({
                key: `stk-${idx}`,
                from: collapsed
                    ? [origin.left + origin.width * 0.25, origin.bottom]
                    : [t.left > origin.right ? origin.right : origin.left, origin.top + origin.height * 0.45],
                to: [t.right - Math.min(30, t.width / 4), t.top - 4],
                color: TARGET_VIOLET,
                loose: true,
                avatar,
            });
        });
    }
    return next;
}

/**
 * The prototype's arrow (arrow() in gen.mjs): a cubic curve drawn as a tapered body, thin at the source and wide at
 * the head, with a white-edged head and a dot at the source. Sizes are in screen pixels, scaled with the table.
 */
function taperedArrow({ from: p0, to, loose, avatar }: ArrowSegment, scale: number) {
    // The minimized stack sits alongside the opponent. Attacks always enter on the side facing the attacker.
    const below = avatar && (p0[1] >= avatar.top + avatar.height / 2 || (loose && p0[1] > avatar.top - 80 * scale));
    const p3: [number, number] = avatar
        ? [avatar.left + avatar.width / 2, below ? avatar.bottom + 9 * scale : avatar.top - 9 * scale]
        : to;
    const dy = p3[1] - p0[1];
    const dx = p3[0] - p0[0];
    let c1: [number, number] = [p0[0], p0[1] + dy * 0.5];
    let c2: [number, number] = [p3[0], p3[1] - dy * 0.42];
    if (avatar && !loose) {
        // Give shallow, wide attacks enough room to turn before the head reaches the portrait.
        const bend = Math.min(105 * scale, Math.max(Math.abs(dy) * 0.55, Math.abs(dx) * 0.24));
        c2 = [p3[0] - dx * 0.12, p3[1] + (below ? bend : -bend)];
    } else if (loose && avatar) {
        if (Math.abs(dy) < 90 * scale) {
            const bend = Math.max(p0[1], p3[1]) + 100 * scale;
            c1 = [p0[0], bend];
            c2 = [p3[0], bend];
        } else {
            c1 = [p0[0] + dx * 0.6, p0[1]];
        }
    } else if (loose) {
        c1 = [p0[0] + dx * 0.2, p0[1] - Math.abs(dx) * 0.25];
        c2 = [p3[0] - dx * 0.25, p3[1] - 60 * scale];
    }
    const N = 60;
    const pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
        const t = i / N;
        const u = 1 - t;
        pts.push(
            [0, 1].map(
                (k) => u * u * u * p0[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * p3[k],
            ) as [number, number],
        );
    }
    const len = [0];
    for (let i = 1; i <= N; i++)
        len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = len[N];
    const H = Math.min(36 * scale, L * 0.45);
    const HW = H * 0.6;
    const cut = L - H + 6 * scale;
    const w0 = 3 * scale;
    const w1 = Math.max(w0, 13 * scale * Math.min(1, H / (36 * scale)));
    const body: number[] = [];
    for (let i = 0; i <= N && len[i] <= cut; i++) body.push(i);
    if (body.length < 2) body.push(1);
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (const i of body) {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(N, i + 1)];
        let ux = b[0] - a[0];
        let uy = b[1] - a[1];
        const m = Math.hypot(ux, uy) || 1;
        ux /= m;
        uy /= m;
        const w = (w0 + (w1 - w0) * (len[i] / Math.max(cut, 1))) / 2;
        left.push([pts[i][0] - uy * w, pts[i][1] + ux * w]);
        right.push([pts[i][0] + uy * w, pts[i][1] - ux * w]);
    }
    const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    const bodyD = `M${left.map(f).join(' L')} L${right.reverse().map(f).join(' L')} Z`;
    const last = body[body.length - 1];
    const base = pts[last];
    let ux = p3[0] - base[0];
    let uy = p3[1] - base[1];
    const m = Math.hypot(ux, uy) || 1;
    ux /= m;
    uy /= m;
    const tip = p3;
    const back: [number, number] = [base[0] - ux * 6 * scale, base[1] - uy * 6 * scale];
    const headD = `M${f(tip)} L${f([back[0] - uy * HW, back[1] + ux * HW])} L${f([base[0] + ux * 4 * scale, base[1] + uy * 4 * scale])} L${f([back[0] + uy * HW, back[1] - ux * HW])} Z`;
    return { bodyD, headD, tip, spine: `M${f(p0)} C${f(c1)} ${f(c2)} ${f(p3)}` };
}

interface TableArrowsProps {
    combat: CombatLine[];
    stack: StackItem[];
    players: PlayerView[];
    /** Screen pixels per design pixel of the stage, so the arrows keep the prototype's thickness. */
    scale?: number;
    collapsed: boolean;
}

/**
 * A fixed overlay with the table's arrows: attackers to the player they attack until blocks are declared, then from
 * each attacker to its blockers in the colour of that fight; the top of the stack to its targets; and the live arrow
 * while aiming or dragging.
 */
export const TableArrows: React.FC<TableArrowsProps> = React.memo((props) => {
    const { combat, stack, players, scale = 1, collapsed } = props;
    const aiming = aimingArrow.use();
    const [segments, setSegments] = useState<ArrowSegment[]>([]);
    const latest = useRef({ combat, stack, players });
    latest.current = { combat, stack, players };

    const combatKey = combat
        .map((c) => `${c.attacker_id}>${c.defender_seat}/${c.defender_card_id ?? ''}:${c.blocker_ids.join(',')}`)
        .join('|');
    const stackKey = stack.length > 0 ? `${stack.length}:${stack[stack.length - 1].targets.join(',')}` : '';
    const hasStaticArrows = combat.length > 0 || (stack.length > 0 && stack[stack.length - 1].targets.length > 0);

    // The arrows hang on the cards, not on where the cards were: measure them while something can still move. A change
    // of combat or stack, a resize, a transition or animation on the table and a short burst after each of those are
    // the moments a card can be on its way; otherwise the two cards are still and the last measurement stands. On a
    // phone this keeps the measuring off every frame of every turn.
    useEffect(() => {
        if (!hasStaticArrows) {
            setSegments([]);
            return;
        }
        let raf = 0;
        let running = false;
        // A sentinel, so the first measurement always lands even when it comes back empty.
        let last = '\u0000';
        let burstUntil = 0;

        const frame = (now: number) => {
            const next = measure(latest.current.combat, latest.current.stack, latest.current.players, collapsed);
            const signature = next
                .map((seg) => `${seg.key}:${seg.from.map(Math.round).join(' ')},${seg.to.map(Math.round).join(' ')}`)
                .join('|');
            if (signature !== last) {
                last = signature;
                setSegments(next);
            }
            if (!document.hidden && now < burstUntil) {
                raf = requestAnimationFrame(frame);
            } else {
                running = false;
                raf = 0;
            }
        };
        // Measures at once, and keeps measuring for a short burst while whatever moved settles.
        const poke = () => {
            if (document.hidden) return;
            burstUntil = Math.max(burstUntil, performance.now() + ARROW_BURST_MS);
            if (running) return;
            running = true;
            raf = requestAnimationFrame(frame);
        };

        poke();
        const onResize = () => poke();
        const onMotion = () => poke();
        const onVisibility = () => poke();
        window.addEventListener('resize', onResize);
        // Transitions and animations bubble, so the table's own are caught from here without knowing the stage element.
        document.addEventListener('transitionend', onMotion, true);
        document.addEventListener('animationend', onMotion, true);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', onResize);
            document.removeEventListener('transitionend', onMotion, true);
            document.removeEventListener('animationend', onMotion, true);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [combatKey, stackKey, hasStaticArrows, collapsed, scale]);

    const all: ArrowSegment[] = aiming
        ? [
              ...segments,
              {
                  key: 'aiming-live',
                  from: [aiming.fromX, aiming.fromY],
                  to: [aiming.toX, aiming.toY],
                  color:
                      aiming.tone === 'attack' ? ATTACK_RED : aiming.tone === 'block' ? FIGHT_COLORS[0] : TARGET_VIOLET,
                  loose: true,
                  avatar: aiming.avatar,
              },
          ]
        : segments;

    if (all.length === 0) return null;
    const charge = cardMotionStrength() > 0 && document.documentElement.dataset.perf !== 'light';
    // Several attackers can share one portrait. A spell or live aim takes priority for the ring colour.
    const rings = new Map<string, ArrowSegment>();
    for (const seg of all) {
        if (seg.avatar) rings.set(`${seg.avatar.left}:${seg.avatar.top}`, seg);
    }

    return (
        <svg
            aria-hidden="true"
            className="table-arrows pointer-events-none fixed inset-0 z-40 h-full w-full overflow-visible"
        >
            {all.map((seg) => {
                const { bodyD, headD, spine, tip } = taperedArrow(seg, scale);
                const id = `arrow-grad-${seg.key}`;
                const avatar = seg.avatar;
                return (
                    <g key={seg.key} className="table-arrow">
                        <defs>
                            <linearGradient
                                id={id}
                                gradientUnits="userSpaceOnUse"
                                x1={seg.from[0]}
                                y1={seg.from[1]}
                                x2={tip[0]}
                                y2={tip[1]}
                            >
                                <stop offset="0" stopColor={seg.color} stopOpacity={0.15} />
                                <stop offset="0.55" stopColor={seg.color} stopOpacity={0.85} />
                                <stop offset="1" stopColor={seg.color} stopOpacity={1} />
                            </linearGradient>
                        </defs>
                        {avatar && rings.get(`${avatar.left}:${avatar.top}`) === seg && (
                            <g
                                transform={`translate(${avatar.left + avatar.width / 2} ${avatar.top + avatar.height / 2})`}
                                fill="none"
                                stroke={seg.color}
                                strokeWidth={3 * scale}
                            >
                                <ellipse
                                    rx={avatar.width / 2 + 5 * scale}
                                    ry={avatar.height / 2 + 5 * scale}
                                    style={{ filter: `drop-shadow(0 0 ${6 * scale}px ${seg.color})` }}
                                />
                                <ellipse
                                    className="table-target-wave"
                                    rx={avatar.width / 2 + 5 * scale}
                                    ry={avatar.height / 2 + 5 * scale}
                                />
                            </g>
                        )}
                        <path
                            d={bodyD}
                            fill={`url(#${id})`}
                            style={{ filter: `drop-shadow(0 0 ${7 * scale}px ${seg.color})` }}
                        />
                        {seg.key !== 'aiming-live' && (
                            <path
                                className="table-arrow-flow"
                                d={spine}
                                pathLength="100"
                                stroke="white"
                                strokeLinecap="round"
                                strokeWidth={2.5 * scale}
                                fill="none"
                            />
                        )}
                        {charge && (seg.key.startsWith('atk-') || seg.key.startsWith('blk-')) && (
                            <path
                                className="attack-charge"
                                d={spine}
                                pathLength="100"
                                stroke="#fff5d5"
                                strokeLinecap="round"
                                strokeWidth={6 * scale}
                                fill="none"
                                style={{
                                    animationDuration: `${motionMs(400)}ms`,
                                    filter: `drop-shadow(0 0 ${10 * scale}px ${seg.color})`,
                                }}
                            />
                        )}
                        <path
                            d={headD}
                            fill={seg.color}
                            stroke="#ffffff"
                            strokeWidth={2 * scale}
                            strokeLinejoin="round"
                            style={{ filter: `drop-shadow(0 0 ${9 * scale}px ${seg.color})` }}
                        />
                        <circle
                            cx={seg.from[0]}
                            cy={seg.from[1]}
                            r={6 * scale}
                            fill="#ffffff"
                            stroke={seg.color}
                            strokeWidth={3 * scale}
                            style={{ filter: `drop-shadow(0 0 ${6 * scale}px ${seg.color})` }}
                        />
                    </g>
                );
            })}
        </svg>
    );
});
