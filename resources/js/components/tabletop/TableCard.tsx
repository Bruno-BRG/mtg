import { cardMotionStrength } from '../../lib/cardMotion';
import React, { useRef } from 'react';
import type { Card, CardFinish } from '../../types/mtg';
import { ProxyCard } from '../ProxyCard';
import { SleeveBack } from '../SleeveBack';

export const DROP_ZONE_ATTR = 'data-drop-zone';

interface TableCardProps {
    card: Card;
    finish?: CardFinish | string;
    sleeveId?: string | null;
    /** Card width in pixels. */
    width: number;
    tapped?: boolean;
    faceDown?: boolean;
    counters?: number;
    playable?: boolean;
    className?: string;
    title?: string;
    /** Engine card id and the zone it sits in, so the table can animate it between updates. */
    cardId?: number;
    zone?: string;
    /** Enables drag; called with the drop zone id under the pointer when released. */
    onDrop?: (zone: string) => void;
    onClick?: () => void;
    onDoubleClick?: () => void;
    children?: React.ReactNode;
}

const DRAG_THRESHOLD = 6;

/** The drop zone under a point, skipping the card itself and the zone it came from. */
function dropZoneAt(x: number, y: number, card: HTMLElement): Element | null {
    for (const el of document.elementsFromPoint(x, y)) {
        if (card.contains(el)) continue;
        const zone = el.closest(`[${DROP_ZONE_ATTR}]`);
        if (zone && !zone.contains(card)) return zone;
    }
    return null;
}

/**
 * A card on the table. Hover tilt, drag lift and the tap animation are all
 * driven by CSS variables written in requestAnimationFrame, so moving the
 * pointer over a full board never re-renders React.
 */
export function TableCard({
    card,
    finish = 'standard',
    sleeveId,
    width,
    tapped = false,
    faceDown = false,
    counters = 0,
    playable = false,
    className = '',
    title,
    cardId,
    zone,
    onDrop,
    onClick,
    onDoubleClick,
    children,
}: TableCardProps) {
    const ref = useRef<HTMLDivElement>(null);
    const frame = useRef(0);
    const drag = useRef<{ x: number; y: number; lastX: number; active: boolean; pointerId: number } | null>(null);
    const suppressClick = useRef(false);

    const write = (fn: (el: HTMLDivElement) => void) => {
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
            if (ref.current) fn(ref.current);
        });
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        suppressClick.current = false;
        if (!onDrop || e.button !== 0) return;
        drag.current = { x: e.clientX, y: e.clientY, lastX: e.clientX, active: false, pointerId: e.pointerId };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (d) {
            const dx = e.clientX - d.x;
            const dy = e.clientY - d.y;
            if (!d.active && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
                d.active = true;
                ref.current?.setPointerCapture(d.pointerId);
            }
            if (d.active) {
                const sway = Math.max(-14, Math.min(14, (e.clientX - d.lastX) * 1.2));
                d.lastX = e.clientX;
                write((el) => {
                    el.dataset.dragging = '';
                    delete el.dataset.tilting;
                    el.style.setProperty('--dx', `${dx}px`);
                    el.style.setProperty('--dy', `${dy}px`);
                    el.style.setProperty('--ry', `${sway.toFixed(1)}deg`);
                    el.style.setProperty('--rx', '8deg');
                    const zone = dropZoneAt(e.clientX, e.clientY, el);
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
            el.style.setProperty('--rx', `${((0.5 - py) * 8 * strength).toFixed(2)}deg`);
            el.style.setProperty('--ry', `${((px - 0.5) * 8 * strength).toFixed(2)}deg`);
            el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
            el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
            el.dataset.tilting = '';
        });
    };

    const reset = () => {
        cancelAnimationFrame(frame.current);
        const el = ref.current;
        if (!el) return;
        for (const v of ['--dx', '--dy', '--rx', '--ry']) el.style.removeProperty(v);
        delete el.dataset.tilting;
        delete el.dataset.dragging;
        document.querySelectorAll('[data-drop-hover]').forEach((z) => z.removeAttribute('data-drop-hover'));
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        drag.current = null;
        if (!d?.active) return;
        suppressClick.current = true;
        const el = ref.current;
        const zone = el ? dropZoneAt(e.clientX, e.clientY, el)?.getAttribute(DROP_ZONE_ATTR) : null;
        reset();
        if (zone) onDrop?.(zone);
    };

    const handleClick = () => {
        if (suppressClick.current) {
            suppressClick.current = false;
            return;
        }
        onClick?.();
    };

    return (
        <div
            ref={ref}
            title={title}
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
            style={{ width, ['--w' as string]: `${width}px` }}
            data-card-id={cardId}
            data-zone={zone}
            data-tapped={tapped ? '' : undefined}
            data-playable={playable ? '' : undefined}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => {
                drag.current = null;
                reset();
            }}
            onPointerLeave={() => {
                if (!drag.current?.active) reset();
            }}
            onClick={handleClick}
            onDoubleClick={onDoubleClick}
        >
            <div className="table-card-body">
                {faceDown ? (
                    <SleeveBack sleeveId={sleeveId} compact />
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
                <span className="tilt-glare" aria-hidden="true" />
            </div>
            {children}
        </div>
    );
}
