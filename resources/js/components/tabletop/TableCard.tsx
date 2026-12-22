import { cardMotionStrength } from '../../lib/cardMotion';
import React, { useEffect, useRef, useState } from 'react';
import { Shield, Swords } from 'lucide-react';
import type { TableCardStyle } from '../../lib/cardStyle';
import { heldByFinger } from '../../lib/useCoarsePointer';
import type { Card, CardFinish } from '../../types/mtg';
import { ProxyCard } from '../ProxyCard';
import { FinishLayer, reflective, useCardFinish } from '../CardFinish';
import { SleeveBack } from '../SleeveBack';
import { ArtPermanent } from './ArtPermanent';
import { t } from '../../lib/i18n';

export const DROP_ZONE_ATTR = 'data-drop-zone';

export interface HandDrag {
    scale: number;
    /** True while the hand owns the drop, even if there is a playmat behind it. */
    move: (dx: number, clientY: number, commit: boolean) => boolean;
    cancel: () => void;
}

interface TableCardProps {
    card: Card;
    finish?: CardFinish;
    sleeveId?: string | null;
    /** Card width in pixels. */
    width: number;
    tapped?: boolean;
    faceDown?: boolean;
    counters?: number;
    playable?: boolean;
    /** The card the player picked with a first tap, waiting for a second tap to act on it. */
    selected?: boolean;
    className?: string;
    title?: string;
    /** Engine card id and the zone it sits in, so the table can animate it between updates. */
    cardId?: number;
    zone?: string;
    /** Enables drag; called with the drop zone id under the pointer when released. */
    onDrop?: (zone: string) => void;
    handDrag?: HandDrag;
    onClick?: () => void;
    onDoubleClick?: () => void;
    /** Called when a finger holds the card still for a moment. Paired with onHoldEnd. */
    onHold?: () => void;
    /** Called when that hold ends: the finger lifts, or the press turns into a drag. */
    onHoldEnd?: () => void;
    /** Called when the card is right-clicked. */
    onDetails?: () => void;
    /** The card's part in the combat under way, if any: it leans toward its foe and wears a badge. */
    combat?: 'attacking' | 'blocking';
    /** A creature that cannot attack or use {T} this turn: its art dims and it wears a sleeping swirl badge. */
    summoningSick?: boolean;
    /** How a battlefield permanent is drawn. Hand and zone cards stay "full". */
    styleMode?: TableCardStyle;
    /** The stage table's look: the body draws `face`, and `frame` holds the colours of its border. */
    look?: 'stage';
    face?: React.ReactNode;
    frame?: Record<string, string>;
    /** Height of a stage card in pixels. Its width is `width`. */
    height?: number;
    /** Extra data-* attributes the table styles the card by. */
    attrs?: Record<`data-${string}`, string | undefined>;
    children?: React.ReactNode;
}

const DRAG_THRESHOLD = 6;
/** How long a card must stay under the finger before a press counts as a hold. */
const LONG_PRESS_MS = 450;
const SUMMONING_SICK_LABEL = t("Summoning sick: can't attack or tap this turn");

/**
 * The drop zone the point is over, skipping the card itself. Only what is on top at that point counts: a zone
 * stretched under the hand, or the card's own zone, is not a target.
 */
function dropZoneAt(x: number, y: number, card: HTMLElement): Element | null {
    for (const el of document.elementsFromPoint(x, y)) {
        if (card.contains(el)) continue;
        const zone = el.closest(`[${DROP_ZONE_ATTR}]`);
        return zone && !zone.contains(card) ? zone : null;
    }
    return null;
}

/**
 * A card on the table. Hover tilt, drag lift and the tap animation are all
 * driven by CSS variables written in requestAnimationFrame, so moving the
 * pointer over a full board never re-renders React.
 */
function TableCardBase({
    card,
    finish: explicitFinish,
    sleeveId,
    width,
    tapped = false,
    faceDown = false,
    counters = 0,
    playable = false,
    selected = false,
    className = '',
    title,
    cardId,
    zone,
    onDrop,
    handDrag,
    onClick,
    onDoubleClick,
    onHold,
    onHoldEnd,
    onDetails,
    combat,
    summoningSick = false,
    styleMode = 'full',
    look,
    face,
    frame,
    height,
    attrs,
    children,
}: TableCardProps) {
    const ref = useRef<HTMLDivElement>(null);
    const finish = useCardFinish(card, explicitFinish) ?? (zone?.endsWith('command') ? 'foil' : 'standard');
    const shiny = !faceDown && reflective(finish);
    const rafId = useRef(0);
    const drag = useRef<{
        x: number;
        y: number;
        lastX: number;
        active: boolean;
        pointerId: number;
        /** Screen pixels per pixel of the card's own, so a card on the scaled stage keeps up with the pointer. */
        k: number;
    } | null>(null);
    const press = useRef<{ x: number; y: number; timer: number } | null>(null);
    const suppressClick = useRef(false);
    /** True from the moment a hold fires until it ends, so the preview it opened can close. */
    const held = useRef(false);
    const [hit, setHit] = useState(false);
    /** A +1/+1 style pop over the counter badge when counters are added. */
    const [counterPop, setCounterPop] = useState<{ key: number; delta: number } | null>(null);
    const previousMark = useRef(`${counters}|${card.power}|${card.toughness}`);
    const previousCounters = useRef(counters);

    // A changed counter or stat means the permanent took damage or was modified.
    useEffect(() => {
        const mark = `${counters}|${card.power}|${card.toughness}`;
        if (mark === previousMark.current) return;
        previousMark.current = mark;
        setHit(true);
        const timer = window.setTimeout(() => setHit(false), 760);
        return () => window.clearTimeout(timer);
    }, [counters, card.power, card.toughness]);

    // Counters going up pop a +N/+N on the badge.
    useEffect(() => {
        const delta = counters - previousCounters.current;
        previousCounters.current = counters;
        if (delta <= 0 || cardMotionStrength() === 0) return;
        setCounterPop({ key: Date.now(), delta });
        const timer = window.setTimeout(() => setCounterPop(null), 1020);
        return () => window.clearTimeout(timer);
    }, [counters]);

    useEffect(() => {
        const pending = press;
        return () => {
            if (pending.current) window.clearTimeout(pending.current.timer);
        };
    }, []);

    const write = (fn: (el: HTMLDivElement) => void) => {
        cancelAnimationFrame(rafId.current);
        rafId.current = requestAnimationFrame(() => {
            if (ref.current) fn(ref.current);
        });
    };

    const cancelPress = () => {
        if (press.current) window.clearTimeout(press.current.timer);
        press.current = null;
    };

    /** Closes the preview a hold opened, once. */
    const endHold = () => {
        if (!held.current) return;
        held.current = false;
        onHoldEnd?.();
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!e.isPrimary || e.button !== 0) return;
        if (shiny && cardMotionStrength()) {
            const rect = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty('--shine-x', `${(100 * (e.clientX - rect.left)) / rect.width}%`);
            e.currentTarget.style.setProperty('--shine-y', `${(100 * (e.clientY - rect.top)) / rect.height}%`);
        }
        endHold();
        suppressClick.current = false;
        // Touch and pen only: on desktop a slow mouse click should select, and right click opens the details.
        if (onHold && e.pointerType !== 'mouse') {
            cancelPress();
            const timer = window.setTimeout(() => {
                press.current = null;
                // The hold is the whole action, so the release must not also count as a tap.
                suppressClick.current = true;
                held.current = true;
                // The finger may slide off the card while it reads the zoom: its events stay with this card.
                if (!onDrop) {
                    try {
                        ref.current?.setPointerCapture(e.pointerId);
                    } catch {
                        // The pointer is already gone; the zoom still opens and closes on the next release.
                    }
                }
                onHold?.();
            }, LONG_PRESS_MS);
            press.current = { x: e.clientX, y: e.clientY, timer };
        }
        if (!onDrop) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
            x: e.clientX,
            y: e.clientY,
            lastX: e.clientX,
            active: false,
            pointerId: e.pointerId,
            k: handDrag?.scale ?? 1,
        };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!e.isPrimary) return;
        // A card that is not dragged keeps its zoom while the held finger slides; lifting it closes the zoom.
        if (held.current && !onDrop) return;
        const p = press.current;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG_THRESHOLD) cancelPress();

        const d = drag.current;
        if (d) {
            const dx = e.clientX - d.x;
            const dy = e.clientY - d.y;
            if (!d.active && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
                d.active = true;
                // A preview opened by holding gives way to the drag.
                endHold();
            }
            if (d.active) {
                const strength = cardMotionStrength();
                const sway = Math.max(-14, Math.min(14, (e.clientX - d.lastX) * 1.2)) * strength;
                d.lastX = e.clientX;
                write((el) => {
                    el.dataset.dragging = '';
                    delete el.dataset.tilting;
                    el.style.setProperty('--dx', `${dx / d.k}px`);
                    el.style.setProperty('--dy', `${dy / d.k}px`);
                    el.style.setProperty('--ry', `${sway.toFixed(1)}deg`);
                    el.style.setProperty('--rx', `${8 * strength}deg`);
                    if (shiny && strength) {
                        el.style.setProperty('--shine-x', `${50 + sway * 3}%`);
                        el.style.setProperty('--shine-y', `${50 + Math.max(-45, Math.min(45, dy / 3))}%`);
                    }
                    const inHand = handDrag?.move(dx / d.k, e.clientY, false);
                    const zone = inHand ? null : dropZoneAt(e.clientX, e.clientY, el);
                    document.querySelectorAll('[data-drop-hover]').forEach((z) => z.removeAttribute('data-drop-hover'));
                    zone?.setAttribute('data-drop-hover', '');
                });
                return;
            }
        }

        if (e.pointerType !== 'mouse' || drag.current?.active) return;
        const strength = cardMotionStrength();
        if (!strength) return;
        const { clientX, clientY } = e;
        write((el) => {
            const rect = el.getBoundingClientRect();
            const px = (clientX - rect.left) / rect.width;
            const py = (clientY - rect.top) / rect.height;
            if (shiny) {
                el.style.setProperty('--shine-x', `${px * 100}%`);
                el.style.setProperty('--shine-y', `${py * 100}%`);
            }
            el.style.setProperty('--rx', `${((0.5 - py) * 8 * strength).toFixed(2)}deg`);
            el.style.setProperty('--ry', `${((px - 0.5) * 8 * strength).toFixed(2)}deg`);
            el.dataset.tilting = '';
        });
    };

    const reset = () => {
        cancelAnimationFrame(rafId.current);
        const el = ref.current;
        if (!el) return;
        for (const v of ['--dx', '--dy', '--rx', '--ry', '--shine-x', '--shine-y']) el.style.removeProperty(v);
        delete el.dataset.tilting;
        delete el.dataset.dragging;
        document.querySelectorAll('[data-drop-hover]').forEach((z) => z.removeAttribute('data-drop-hover'));
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!e.isPrimary) return;
        cancelPress();
        endHold();
        const d = drag.current;
        drag.current = null;
        if (!d?.active) return;
        suppressClick.current = true;
        const el = ref.current;
        const inHand = handDrag?.move((e.clientX - d.x) / d.k, e.clientY, true);
        const zone = el && !inHand ? dropZoneAt(e.clientX, e.clientY, el)?.getAttribute(DROP_ZONE_ATTR) : null;
        reset();
        if (zone) onDrop?.(zone);
    };

    const cancelGesture = (e: React.PointerEvent) => {
        if (!e.isPrimary) return;
        cancelPress();
        endHold();
        if (drag.current?.active) handDrag?.cancel();
        drag.current = null;
        reset();
    };

    const handleClick = (e: React.MouseEvent) => {
        if (suppressClick.current) {
            suppressClick.current = false;
            // Nor does it click what the card lies on: the library's pile would open the decklist over the zoom.
            e.stopPropagation();
            return;
        }
        onClick?.();
    };

    const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!onDetails) return;
        // Right click opens the details instead of the system menu. A finger's hold (Android sends it as a context
        // menu too) is the zoom instead, so it only keeps the system menu away.
        e.preventDefault();
        if (heldByFinger(e)) return;
        cancelPress();
        if (!suppressClick.current) onDetails();
    };

    return (
        <div
            ref={ref}
            title={summoningSick ? `${title ?? card.name} — ${SUMMONING_SICK_LABEL}` : title}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            aria-label={onClick ? (title ?? card.name) : undefined}
            onKeyDown={(e) => {
                if (onClick && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!e.repeat) onClick();
                }
            }}
            className={`table-card ${className}`}
            style={{
                width,
                touchAction: onDrop || onHold ? 'none' : 'manipulation',
                ['--w' as string]: `${width}px`,
                ...(height !== undefined ? { height, ['--h' as string]: `${height}px` } : {}),
                ...frame,
            }}
            {...attrs}
            data-look={look}
            data-card-id={cardId}
            data-zone={zone}
            data-tapped={tapped ? '' : undefined}
            data-playable={playable ? '' : undefined}
            data-selected={selected ? '' : undefined}
            data-combat={combat}
            data-summoning-sick={summoningSick ? '' : undefined}
            data-card-style={styleMode}
            data-hit={hit ? '' : undefined}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onDragStart={onDrop ? (e) => e.preventDefault() : undefined}
            onPointerCancel={cancelGesture}
            onLostPointerCapture={(e) => {
                if (drag.current?.pointerId === e.pointerId) cancelGesture(e);
            }}
            onPointerLeave={() => {
                if (held.current && !onDrop) return;
                cancelPress();
                endHold();
                if (!drag.current?.active) reset();
            }}
            onClick={handleClick}
            onDoubleClick={onDoubleClick}
            onContextMenu={handleContextMenu}
        >
            <div className="table-card-body">
                {look === 'stage' && combat && <span className="combat-anchor" aria-hidden="true" />}
                {look === 'stage' ? (
                    face
                ) : faceDown ? (
                    <SleeveBack sleeveId={sleeveId} compact />
                ) : styleMode === 'art' ? (
                    <ArtPermanent card={card} counters={counters} />
                ) : (
                    <ProxyCard
                        card={card}
                        finish={finish}
                        sleeveId={sleeveId}
                        size={width >= 140 ? 'sm' : 'xs'}
                        interactive={false}
                        counters={counters}
                        className="!w-full"
                    />
                )}
                {shiny && (look === 'stage' || styleMode === 'art') && <FinishLayer finish={finish} seed={card.id} />}
            </div>
            {look !== 'stage' && tapped && styleMode === 'art' && !faceDown && !combat && (
                <span className="tap-mark" role="img" aria-label={t('Tapped')} title={t('Tapped')}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 20V10a6 6 0 0 1 12 0v5" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14 12l4 4 4-4" />
                    </svg>
                </span>
            )}
            {look !== 'stage' && combat && (
                <span className="combat-badge" aria-label={combat === 'attacking' ? t('Attacking') : t('Blocking')}>
                    {combat === 'attacking' ? <Swords className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
                </span>
            )}
            {summoningSick && (
                <span
                    className="summoning-sick-badge"
                    role="img"
                    aria-label={SUMMONING_SICK_LABEL}
                    title={SUMMONING_SICK_LABEL}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                        <path
                            strokeLinecap="round"
                            d="M12 12a1.5 1.5 0 0 1 1.5 1.5 3 3 0 0 1-3 3 4.5 4.5 0 0 1-4.5-4.5 6 6 0 0 1 6-6 7.5 7.5 0 0 1 7.5 7.5"
                        />
                    </svg>
                </span>
            )}
            {counterPop && (
                <span key={counterPop.key} className="counter-pop" aria-hidden="true">
                    +{counterPop.delta}/+{counterPop.delta}
                </span>
            )}
            {children}
        </div>
    );
}

/**
 * A card keeps its DOM, its pointer wiring and its animations while its props stay the same, so a table render that
 * changes nothing about this card (a notice, a busy flag) does not re-render it. The table passes stable callbacks,
 * a memoized face and a memoized frame for exactly this.
 */
export const TableCard = React.memo(TableCardBase);
