import React, { useMemo, useState } from 'react';
import { Search, Shuffle, X } from 'lucide-react';
import { ProxyCard } from '../ProxyCard';
import type { TabletopCardItem } from './ScryModal';

type TypeFilter = 'all' | 'land' | 'creature' | 'artifact_enchantment' | 'spell';

interface LibrarySearchModalProps {
    library: TabletopCardItem[];
    sleeveId: string;
    /** Omit when the search may only put the card onto the battlefield. */
    onMoveToHand?: (item: TabletopCardItem) => void;
    title?: string;
    onMoveToBattlefield: (item: TabletopCardItem) => void;
    onCloseAndShuffle: () => void;
}

const FILTER_OPTIONS: Array<{ id: TypeFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'land', label: 'Lands' },
    { id: 'creature', label: 'Creatures' },
    { id: 'artifact_enchantment', label: 'Artifacts / Ench.' },
    { id: 'spell', label: 'Spells' },
];

export const LibrarySearchModal: React.FC<LibrarySearchModalProps> = ({
    library,
    sleeveId,
    onMoveToHand,
    title = 'Search Library',
    onMoveToBattlefield,
    onCloseAndShuffle,
}) => {
    const [query, setQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

    const filteredCards = useMemo(() => {
        const q = query.trim().toLowerCase();
        return library.filter((item) => {
            const nameLower = (item.card.name || '').toLowerCase();
            const typeLower = (item.card.type_line || '').toLowerCase();
            const oracleLower = (item.card.oracle_text || '').toLowerCase();

            if (q && !nameLower.includes(q) && !typeLower.includes(q) && !oracleLower.includes(q)) {
                return false;
            }

            if (typeFilter === 'land') return typeLower.includes('land');
            if (typeFilter === 'creature') {
                return typeLower.includes('creature') || typeLower.includes('planeswalker');
            }
            if (typeFilter === 'artifact_enchantment') {
                return (
                    !typeLower.includes('creature') &&
                    (typeLower.includes('artifact') || typeLower.includes('enchantment'))
                );
            }
            if (typeFilter === 'spell') {
                return typeLower.includes('instant') || typeLower.includes('sorcery');
            }
            return true;
        });
    }, [library, query, typeFilter]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={onCloseAndShuffle}
        >
            <div
                className="relative flex max-h-[88vh] w-full max-w-5xl flex-col rounded-md border border-line bg-surface-1 p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onCloseAndShuffle}
                    className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
                    title="Finish and shuffle"
                >
                    <X className="h-4 w-4" />
                </button>

                <div className="pr-8">
                    <span className="text-xs font-semibold text-gold">Tutor • Library ({library.length} cards)</span>
                    <h2 className="mt-0.5 text-xl font-semibold text-ink">{title}</h2>
                </div>

                {/* Search & Type Filters */}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <div className="relative min-w-[220px] flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Filter by name, type, or rules text..."
                            autoFocus
                            className="w-full rounded-md border border-line bg-void py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {FILTER_OPTIONS.map((opt) => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => setTypeFilter(opt.id)}
                                className={`rounded border px-3 py-1.5 text-xs font-semibold transition ${
                                    typeFilter === opt.id
                                        ? 'border-gold bg-gold text-gold-ink'
                                        : 'border-line bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Card Results Grid */}
                <div className="mt-4 flex-1 overflow-y-auto pr-1">
                    {filteredCards.length === 0 ? (
                        <div className="py-12 text-center text-sm text-ink-muted">
                            No cards in your library match this filter.
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                            {filteredCards.map((item) => (
                                <div
                                    key={item.uid}
                                    className="flex flex-col items-center gap-2 rounded-md border border-line bg-surface-2 p-2.5 transition hover:border-gold"
                                >
                                    <ProxyCard
                                        card={item.card}
                                        finish={item.finish}
                                        sleeveId={sleeveId}
                                        size="xs"
                                        interactive={false}
                                    />
                                    <div className="w-full text-center">
                                        <p
                                            className="truncate text-[11px] font-semibold text-ink"
                                            title={item.card.name}
                                        >
                                            {item.card.name}
                                        </p>
                                        <p className="truncate text-[10px] text-ink-muted">{item.card.type_line}</p>
                                    </div>
                                    <div
                                        className={`grid w-full gap-1 ${onMoveToHand ? 'grid-cols-2' : 'grid-cols-1'}`}
                                    >
                                        {onMoveToHand && (
                                            <button
                                                type="button"
                                                onClick={() => onMoveToHand(item)}
                                                className="rounded bg-gold-deep px-2 py-1 text-[10px] font-semibold text-white hover:bg-gold-deep"
                                            >
                                                Hand
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => onMoveToBattlefield(item)}
                                            className="rounded bg-gold px-2 py-1 text-[10px] font-semibold text-gold-ink hover:bg-gold-soft"
                                        >
                                            Board
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer Notice */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                        <Shuffle className="h-3.5 w-3.5 text-gold" />
                        Showing {filteredCards.length} of {library.length} cards • Library shuffles automatically on
                        close.
                    </span>
                    <button
                        type="button"
                        onClick={onCloseAndShuffle}
                        className="rounded-md bg-gold px-5 py-2 text-[13px] font-semibold text-gold-ink hover:bg-gold-soft"
                    >
                        Done &amp; Shuffle
                    </button>
                </div>
            </div>
        </div>
    );
};
