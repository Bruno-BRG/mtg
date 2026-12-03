import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Eye, Skull, X } from 'lucide-react';
import type { Card, CardFinish } from '../../types/mtg';
import { ProxyCard } from '../ProxyCard';

export interface TabletopCardItem {
    uid: string;
    card: Card;
    finish: CardFinish;
    tapped: boolean;
    counters: number;
    summoningSick?: boolean;
}

export type ScryDestination = 'top' | 'bottom' | 'graveyard';

interface ScryModalProps {
    library: TabletopCardItem[];
    sleeveId: string;
    onClose: () => void;
    onApply: (result: {
        top: TabletopCardItem[];
        bottom: TabletopCardItem[];
        graveyard: TabletopCardItem[];
        inspectedCount: number;
    }) => void;
}

export const ScryModal: React.FC<ScryModalProps> = ({
    library,
    sleeveId,
    onClose,
    onApply,
}) => {
    const maxScry = Math.min(5, library.length);
    const [count, setCount] = useState(() => Math.min(2, maxScry));
    const effectiveCount = Math.min(count, maxScry);

    const topCards = useMemo(
        () => library.slice(0, effectiveCount),
        [library, effectiveCount]
    );

    const [destinations, setDestinations] = useState<Record<string, ScryDestination>>({});
    const [orderedUids, setOrderedUids] = useState<string[]>(() =>
        library.slice(0, 5).map((c) => c.uid)
    );

    const orderedCards = useMemo(() => {
        const map = new Map(topCards.map((c) => [c.uid, c]));
        const inOrder = orderedUids
            .map((uid) => map.get(uid))
            .filter((item): item is TabletopCardItem => Boolean(item));
        const seen = new Set(inOrder.map((c) => c.uid));
        const remaining = topCards.filter((c) => !seen.has(c.uid));
        return [...inOrder, ...remaining];
    }, [topCards, orderedUids]);

    const getDest = (uid: string): ScryDestination => destinations[uid] ?? 'top';

    const setDest = (uid: string, dest: ScryDestination) => {
        setDestinations((prev) => ({ ...prev, [uid]: dest }));
    };

    const moveOrder = (uid: string, direction: -1 | 1) => {
        const list = orderedCards.map((c) => c.uid);
        const idx = list.indexOf(uid);
        const target = idx + direction;
        if (idx === -1 || target < 0 || target >= list.length) return;
        [list[idx], list[target]] = [list[target], list[idx]];
        setOrderedUids(list);
    };

    const grouped = useMemo(() => {
        const top: TabletopCardItem[] = [];
        const bottom: TabletopCardItem[] = [];
        const graveyard: TabletopCardItem[] = [];
        for (const card of orderedCards) {
            const d = getDest(card.uid);
            if (d === 'top') top.push(card);
            else if (d === 'bottom') bottom.push(card);
            else graveyard.push(card);
        }
        return { top, bottom, graveyard };
    }, [orderedCards, destinations]);

    const handleApply = () => {
        onApply({
            top: grouped.top,
            bottom: grouped.bottom,
            graveyard: grouped.graveyard,
            inspectedCount: effectiveCount,
        });
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-5xl rounded-md border border-line bg-surface-1 p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
                    title="Close"
                >
                    <X className="h-4 w-4" />
                </button>

                <div className="flex flex-wrap items-center justify-between gap-4 pr-8">
                    <div>
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-gold">
                            <Eye className="h-3.5 w-3.5" />
                            Library Manipulation
                        </span>
                        <h2 className="mt-0.5 text-xl font-semibold text-ink">
                            Scry &amp; Surveil
                        </h2>
                    </div>

                    <div className="flex items-center gap-2 rounded-md border border-line bg-surface-2 px-3 py-2">
                        <span className="text-[11px] font-semibold text-ink-muted">
                            Top cards:
                        </span>
                        {[1, 2, 3, 4, 5].map((n) => (
                            <button
                                key={n}
                                type="button"
                                disabled={n > maxScry}
                                onClick={() => setCount(n)}
                                className={`h-7 w-7 rounded border text-xs font-bold transition ${
                                    effectiveCount === n
                                        ? 'border-gold bg-gold text-gold-ink'
                                        : 'border-line bg-void text-ink-muted hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30'
                                }`}
                            >
                                {n}
                            </button>
                        ))}
                    </div>
                </div>

                {library.length === 0 ? (
                    <div className="my-10 text-center text-sm text-ink-muted">
                        Your library is empty. There are no cards to scry.
                    </div>
                ) : (
                    <div className="my-6 flex max-h-[58vh] flex-wrap items-start justify-center gap-4 overflow-y-auto py-2">
                        {orderedCards.map((item, idx) => {
                            const dest = getDest(item.uid);
                            const sameDestIdx =
                                dest === 'top'
                                    ? grouped.top.findIndex((c) => c.uid === item.uid) + 1
                                    : dest === 'bottom'
                                      ? grouped.bottom.findIndex((c) => c.uid === item.uid) + 1
                                      : 0;

                            return (
                                <div
                                    key={item.uid}
                                    className="flex w-[166px] flex-col items-center gap-2 rounded-md border border-line bg-surface-2 p-3"
                                >
                                    <div className="flex w-full items-center justify-between text-[10px] font-bold">
                                        <span className="text-ink-muted">#{idx + 1}</span>
                                        <span
                                            className={`rounded border px-2 py-0.5 ${
                                                dest === 'top'
                                                    ? 'border-gold/50 bg-[#17201a] text-gold-soft'
                                                    : dest === 'bottom'
                                                      ? 'border-gold-deep/50 bg-gold-dim text-gold'
                                                      : 'border-[#7f1d1d] bg-[#2a1215] text-[#fda4af]'
                                            }`}
                                        >
                                            {dest === 'top'
                                                ? `Top #${sameDestIdx}`
                                                : dest === 'bottom'
                                                  ? `Bottom #${sameDestIdx}`
                                                  : 'Graveyard'}
                                        </span>
                                    </div>

                                    <ProxyCard
                                        card={item.card}
                                        finish={item.finish}
                                        sleeveId={sleeveId}
                                        size="sm"
                                        interactive={false}
                                    />

                                    <div className="grid w-full grid-cols-3 gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setDest(item.uid, 'top')}
                                            className={`flex flex-col items-center gap-0.5 rounded border py-1.5 text-[10px] font-bold transition ${
                                                dest === 'top'
                                                    ? 'border-gold bg-gold text-gold-ink'
                                                    : 'border-line bg-void text-ink-muted hover:bg-surface-2'
                                            }`}
                                        >
                                            <ArrowUp className="h-3 w-3" />
                                            Top
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDest(item.uid, 'bottom')}
                                            className={`flex flex-col items-center gap-0.5 rounded border py-1.5 text-[10px] font-bold transition ${
                                                dest === 'bottom'
                                                    ? 'border-gold-deep bg-gold-deep text-white'
                                                    : 'border-line bg-void text-ink-muted hover:bg-surface-2'
                                            }`}
                                        >
                                            <ArrowDown className="h-3 w-3" />
                                            Bottom
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDest(item.uid, 'graveyard')}
                                            className={`flex flex-col items-center gap-0.5 rounded border py-1.5 text-[10px] font-bold transition ${
                                                dest === 'graveyard'
                                                    ? 'border-[#be123c] bg-[#9f1239] text-white'
                                                    : 'border-line bg-void text-ink-muted hover:bg-surface-2'
                                            }`}
                                        >
                                            <Skull className="h-3 w-3" />
                                            Grave
                                        </button>
                                    </div>

                                    {orderedCards.length > 1 && (
                                        <div className="flex w-full items-center justify-between text-[10px] text-ink-muted">
                                            <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() => moveOrder(item.uid, -1)}
                                                className="flex items-center gap-0.5 rounded px-1.5 py-0.5 hover:bg-surface-3 hover:text-ink disabled:opacity-30"
                                                title="Move earlier"
                                            >
                                                <ArrowLeft className="h-3 w-3" />
                                                Earlier
                                            </button>
                                            <button
                                                type="button"
                                                disabled={idx === orderedCards.length - 1}
                                                onClick={() => moveOrder(item.uid, 1)}
                                                className="flex items-center gap-0.5 rounded px-1.5 py-0.5 hover:bg-surface-3 hover:text-ink disabled:opacity-30"
                                                title="Move later"
                                            >
                                                Later
                                                <ArrowRight className="h-3 w-3" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <p className="text-xs text-ink-muted">
                        Summary:{' '}
                        <span className="font-semibold text-gold-soft">
                            {grouped.top.length} Top
                        </span>{' '}
                        •{' '}
                        <span className="font-semibold text-gold">
                            {grouped.bottom.length} Bottom
                        </span>{' '}
                        •{' '}
                        <span className="font-semibold text-[#fda4af]">
                            {grouped.graveyard.length} Graveyard
                        </span>
                    </p>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-md border border-line-strong bg-surface-2 px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-3"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={library.length === 0}
                            onClick={handleApply}
                            className="rounded-md bg-gold px-5 py-2 text-[13px] font-semibold text-gold-ink hover:bg-gold-soft disabled:opacity-40"
                        >
                            Apply
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
