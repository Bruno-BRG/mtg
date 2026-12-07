import React, { useEffect, useRef, useState } from 'react';
import type { CombatLine, PlayerView, StackItem } from '../../types/match';

export interface AimingArrow {
    /** Fixed viewport origin (e.g. center of an attacker card or stack/hand anchor). */
    fromX: number;
    fromY: number;
    /** Current cursor viewport coordinates. */
    toX: number;
    toY: number;
    /** 'attack' = crimson/gold, 'target' = cyan/gold. */
    tone: 'attack' | 'block' | 'target';
}

interface ArrowSegment {
    key: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    tone: 'attack' | 'block' | 'target';
}

function centerOf(selector: string): { x: number; y: number } | null {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** Smooth curved path that arcs slightly outward like MTG Arena's targeting/combat arrows. */
function curvedPath(x1: number, y1: number, x2: number, y2: number): string {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return `M ${x1} ${y1} L ${x2} ${y2}`;
    // Gentle perpendicular bow proportional to distance, capped so long arrows stay crisp.
    const bow = Math.min(48, dist * 0.14);
    const nx = -dy / dist;
    const ny = dx / dist;
    const cx = (x1 + x2) / 2 + nx * bow;
    const cy = (y1 + y2) / 2 + ny * bow;
    return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

/** Where each combat and targeting arrow runs now, read from the cards' current boxes. */
function measure(combat: CombatLine[], stack: StackItem[], players: PlayerView[]): ArrowSegment[] {
    const next: ArrowSegment[] = [];
    for (const line of combat) {
        const attacker = centerOf(`[data-card-id="${line.attacker_id}"]`);
        const defender = centerOf(`[data-seat-target="${line.defender_seat}"]`);
        if (attacker && defender) {
            next.push({
                key: `atk-${line.attacker_id}-${line.defender_seat}`,
                x1: attacker.x,
                y1: attacker.y,
                x2: defender.x,
                y2: defender.y,
                tone: 'attack',
            });
        }
        for (const blockerId of line.blocker_ids) {
            const blocker = centerOf(`[data-card-id="${blockerId}"]`);
            if (blocker && attacker) {
                next.push({
                    key: `blk-${blockerId}-${line.attacker_id}`,
                    x1: blocker.x,
                    y1: blocker.y,
                    x2: attacker.x,
                    y2: attacker.y,
                    tone: 'block',
                });
            }
        }
    }

    // Persistent targeting arrows from the top of the stack to each target (visible to all seats).
    const topStack = stack.length > 0 ? stack[stack.length - 1] : null;
    if (topStack && topStack.targets.length > 0) {
        const origin = centerOf('[data-stack-top="true"]');
        if (origin) {
            topStack.targets.forEach((rawTarget, idx) => {
                const norm = rawTarget
                    .replace(/\s*\(\d+\)/g, '')
                    .trim()
                    .toLowerCase();
                // A name can name a player, a permanent, or several of them. Draw the arrow only when exactly one
                // thing on the table matches, so a shared name never points at the wrong target.
                const candidates: { x: number; y: number }[] = [];
                for (const player of players) {
                    if (player.name.trim().toLowerCase() === norm) {
                        const seat = centerOf(`[data-seat-target="${player.seat}"]`);
                        if (seat) candidates.push(seat);
                    }
                    for (const card of player.battlefield) {
                        if (card.name.trim().toLowerCase() === norm) {
                            const target = centerOf(`[data-card-id="${card.id}"]`);
                            if (target) candidates.push(target);
                        }
                    }
                }
                if (candidates.length !== 1) return;
                next.push({
                    key: `stk-${idx}-${norm}`,
                    x1: origin.x,
                    y1: origin.y,
                    x2: candidates[0].x,
                    y2: candidates[0].y,
                    tone: 'target',
                });
            });
        }
    }

    return next;
}

interface TableArrowsProps {
    combat: CombatLine[];
    stack: StackItem[];
    players: PlayerView[];
    aiming: AimingArrow | null;
}

/**
 * Fixed viewport SVG overlay that draws glowing MTG Arena-style arrows for:
 * - Attacking creatures -> defending seat
 * - Blocking creatures -> attacking creature
 * - Top stack spell/ability -> its targets on the board (for both human and bot spells)
 * - Live aiming arrows when dragging to attack or choosing a target
 */
export const TableArrows: React.FC<TableArrowsProps> = React.memo(({ combat, stack, players, aiming }) => {
    const [segments, setSegments] = useState<ArrowSegment[]>([]);
    const latest = useRef({ combat, stack, players });
    latest.current = { combat, stack, players };

    const combatKey = combat.map((c) => `${c.attacker_id}>${c.defender_seat}:${c.blocker_ids.join(',')}`).join('|');
    const stackKey = stack.length > 0 ? `${stack.length}:${stack[stack.length - 1].targets.join(',')}` : '';
    const hasStaticArrows = combat.length > 0 || (stack.length > 0 && stack[stack.length - 1].targets.length > 0);

    // The arrows hang on the cards, not on where the cards were: while any is shown, measure the cards every frame, so
    // an arrow follows a card through its attack lunge, its tap, a resize or a reflow of the row.
    useEffect(() => {
        if (!hasStaticArrows) {
            setSegments([]);
            return;
        }
        let raf = 0;
        let last = '';
        const frame = () => {
            const next = measure(latest.current.combat, latest.current.stack, latest.current.players);
            const signature = next
                .map(
                    (seg) =>
                        `${seg.key}:${Math.round(seg.x1)},${Math.round(seg.y1)},${Math.round(seg.x2)},${Math.round(seg.y2)}`,
                )
                .join('|');
            if (signature !== last) {
                last = signature;
                setSegments(next);
            }
            raf = requestAnimationFrame(frame);
        };
        frame();
        return () => cancelAnimationFrame(raf);
    }, [combatKey, stackKey, hasStaticArrows]);

    const all: ArrowSegment[] = aiming
        ? [
              ...segments,
              {
                  key: 'aiming-live',
                  x1: aiming.fromX,
                  y1: aiming.fromY,
                  x2: aiming.toX,
                  y2: aiming.toY,
                  tone: aiming.tone,
              },
          ]
        : segments;

    if (all.length === 0) return null;

    return (
        <svg aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 h-full w-full overflow-visible">
            <defs>
                <filter id="arrow-glow-attack" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
                <filter id="arrow-glow-target" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
                <marker
                    id="head-attack"
                    viewBox="0 0 12 12"
                    refX="9"
                    refY="6"
                    markerWidth="8"
                    markerHeight="8"
                    orient="auto-start-reverse"
                >
                    <path d="M 1 1.5 L 11 6 L 1 10.5 L 3.4 6 Z" fill="#f97316" stroke="#fff3c4" strokeWidth="0.6" />
                </marker>
                <marker
                    id="head-block"
                    viewBox="0 0 12 12"
                    refX="9"
                    refY="6"
                    markerWidth="8"
                    markerHeight="8"
                    orient="auto-start-reverse"
                >
                    <path d="M 1 1.5 L 11 6 L 1 10.5 L 3.4 6 Z" fill="#60a5fa" stroke="#e0f2fe" strokeWidth="0.6" />
                </marker>
                <marker
                    id="head-target"
                    viewBox="0 0 12 12"
                    refX="9"
                    refY="6"
                    markerWidth="8"
                    markerHeight="8"
                    orient="auto-start-reverse"
                >
                    <path d="M 1 1.5 L 11 6 L 1 10.5 L 3.4 6 Z" fill="#38bdf8" stroke="#f0f9ff" strokeWidth="0.6" />
                </marker>
            </defs>

            {all.map((seg) => {
                const d = curvedPath(seg.x1, seg.y1, seg.x2, seg.y2);
                const stroke = seg.tone === 'attack' ? '#ef4444' : seg.tone === 'block' ? '#3b82f6' : '#38bdf8';
                const core = seg.tone === 'attack' ? '#fde68a' : seg.tone === 'block' ? '#bae6fd' : '#e0f2fe';
                const marker =
                    seg.tone === 'attack'
                        ? 'url(#head-attack)'
                        : seg.tone === 'block'
                          ? 'url(#head-block)'
                          : 'url(#head-target)';
                const filter = seg.tone === 'attack' ? 'url(#arrow-glow-attack)' : 'url(#arrow-glow-target)';

                return (
                    <g key={seg.key} filter={filter}>
                        {/* Outer glowing energy path */}
                        <path
                            d={d}
                            fill="none"
                            stroke={stroke}
                            strokeWidth={6}
                            strokeLinecap="round"
                            strokeOpacity={0.55}
                        />
                        {/* Animated inner energy flow */}
                        <path
                            d={d}
                            fill="none"
                            stroke={core}
                            strokeWidth={2.4}
                            strokeLinecap="round"
                            className="table-arrow-flow"
                            markerEnd={marker}
                        />
                        {/* Origin anchor dot */}
                        <circle cx={seg.x1} cy={seg.y1} r={4.5} fill={core} stroke={stroke} strokeWidth={2} />
                    </g>
                );
            })}
        </svg>
    );
});
