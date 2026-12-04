import React from 'react';
import { stackCard } from '../../lib/matchView';
import type { StackItem } from '../../types/match';
import { ProxyCard } from '../ProxyCard';

interface StackOverlayProps {
    /** Bottom first, as the engine sends it. The top of the stack is shown first. */
    stack: StackItem[];
    sleeveId?: string | null;
    seatName: (seat: number) => string;
}

/** The engine's stack, read only: the engine resolves it, the table only shows it. */
export const StackOverlay: React.FC<StackOverlayProps> = ({ stack, sleeveId, seatName }) => {
    if (stack.length === 0) return null;

    const lifoItems = [...stack].reverse();

    return (
        <aside
            aria-label="Stack"
            className="fixed top-20 right-4 z-40 flex w-[356px] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-md border border-line bg-surface-1 p-4 shadow-2xl"
        >
            <div className="flex items-center justify-between gap-2">
                <div>
                    <div className="text-xs font-bold text-gold">The Stack</div>
                    <p className="mt-0.5 text-[10px] text-ink-muted">LIFO • Top resolves first</p>
                    <p className="text-[10px] text-ink-faint">Resolved by the Forge engine</p>
                </div>
                <span className="rounded border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-gold">
                    {stack.length} {stack.length === 1 ? 'item' : 'items'}
                </span>
            </div>

            <div className="flex max-h-[60vh] flex-col gap-2.5 overflow-y-auto pr-0.5">
                {lifoItems.map((entry, idx) => {
                    const isTop = idx === 0;
                    return (
                        <div
                            key={`${idx}-${entry.name}`}
                            className={`flex gap-3 rounded-md border p-2.5 transition ${
                                isTop ? 'border-gold/60 bg-surface-2' : 'border-line bg-void'
                            }`}
                        >
                            <div className="shrink-0">
                                <ProxyCard card={stackCard(entry)} sleeveId={sleeveId} size="xs" interactive={false} />
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                <span
                                    className={`w-fit rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${
                                        isTop
                                            ? 'border-gold/50 bg-gold text-gold-ink'
                                            : 'border-line bg-surface-2 text-ink-muted'
                                    }`}
                                >
                                    {isTop ? 'Top • Next' : `#${idx + 1} on stack`}
                                </span>
                                <h3 className="truncate text-xs font-bold text-ink">{entry.name}</h3>
                                <p className="text-[10px] text-ink-muted">{seatName(entry.controller_seat)}</p>
                                {entry.description && (
                                    <p className="line-clamp-2 text-[10px] leading-snug text-ink-muted">
                                        {entry.description}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </aside>
    );
};
