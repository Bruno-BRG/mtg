import React, { useState } from 'react';
import type { CardView } from '../../../types/match';
import type { HandDrag } from '../TableCard';
import { SleeveBack } from '../../SleeveBack';
import { t } from '../../../lib/i18n';

interface Props {
    cards: CardView[];
    selectedId: number | null;
    left: number;
    top: number;
    step: number;
    scale: number;
    size: number;
    onHover: (card: CardView, element: HTMLElement, angle: number) => void;
    onLeave: (card: CardView) => void;
    children: (card: CardView, drag: HandDrag) => React.ReactNode;
}

/** Where a card of the fan sits: spread around the middle, tilting and dropping towards the ends. */
function fanPlace(slot: number, count: number, size: number): { angle: number; dy: number } {
    const mid = (count - 1) / 2;
    const offset = (slot - mid) * Math.min(1, 3 / Math.max(1, mid));
    return { angle: offset * 4, dy: offset * offset * 4 * size };
}

/** A hand nobody may read, as someone who watches the match sees it: only its number of cards. */
export function HandBacks({
    count,
    left,
    top,
    step,
    size,
    width,
    sleeveId,
}: Pick<Props, 'left' | 'top' | 'step' | 'size'> & { count: number; width: number; sleeveId: string | null }) {
    return (
        <div role="img" aria-label={t('{count} cards in hand', { count })}>
            {Array.from({ length: count }, (_, slot) => {
                const { angle, dy } = fanPlace(slot, count, size);
                return (
                    <div
                        key={slot}
                        className="stage-hand-card pointer-events-none"
                        style={{
                            left: left + slot * step,
                            top: top + dy,
                            width,
                            zIndex: 30 + slot,
                            transform: `rotate(${angle}deg)`,
                        }}
                    >
                        <SleeveBack sleeveId={sleeveId} />
                    </div>
                );
            })}
        </div>
    );
}

export function HandFan({ cards, selectedId, left, top, step, scale, size, onHover, onLeave, children }: Props) {
    const [order, setOrder] = useState<number[]>([]);
    const [drag, setDrag] = useState<{ id: number; slot: number } | null>(null);
    // Keep only the display order. Always draw the latest view, appending newly drawn cards on the right.
    const byId = new Map(cards.map((card) => [card.id, card]));
    const ids = order.filter((id) => byId.has(id));
    const known = new Set(ids);
    for (const card of cards) if (!known.has(card.id)) ids.push(card.id);
    if (order.length && (known.size !== order.length || ids.length !== order.length)) setOrder(ids);
    const from = drag ? ids.indexOf(drag.id) : -1;
    if (drag && from < 0) setDrag(null);

    return ids.map((id, index) => {
        const card = byId.get(id)!;
        // The captured card keeps its DOM position and origin until release. Only its neighbours slide.
        let slot = index;
        if (drag && from >= 0) {
            if (from < index && index <= drag.slot) slot--;
            if (drag.slot <= index && index < from) slot++;
        }
        const { angle, dy } = fanPlace(slot, ids.length, size);

        function move(dx: number, clientY: number, commit: boolean) {
            const inHand = clientY >= (top - 36 * size) * scale;
            const target = inHand ? Math.max(0, Math.min(ids.length - 1, index + Math.round(dx / step))) : index;
            if (commit) {
                setDrag(null);
                if (target !== index) {
                    const next = ids.slice();
                    next.splice(index, 1);
                    next.splice(target, 0, id);
                    setOrder(next);
                }
            } else if (drag?.id !== id || drag.slot !== target) {
                setDrag({ id, slot: target });
            }
            if (!drag) onLeave(card);
            return inHand;
        }

        return (
            <div
                key={id}
                className="stage-hand-card"
                data-hand-card={id}
                data-angle={angle}
                data-raised={selectedId === id ? '' : undefined}
                style={{
                    left: left + slot * step,
                    top: top + dy,
                    zIndex: 30 + slot,
                    transform: `rotate(${angle}deg)`,
                    ['--raise' as string]: `${-(36 * size + dy)}px`,
                }}
                onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && !drag) onHover(card, e.currentTarget, angle);
                }}
                onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') onLeave(card);
                }}
            >
                {children(card, { scale, move, cancel: () => setDrag(null) })}
            </div>
        );
    });
}
