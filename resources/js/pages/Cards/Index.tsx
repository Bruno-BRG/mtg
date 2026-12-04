import React, { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Search, X } from 'lucide-react';
import { errorMessage } from '../../lib/api';
import { useApi, usePageTitle } from '../../lib/useApi';
import { AppLayout } from '../../layouts/AppLayout';
import { ManaCost, ManaPip } from '../../components/ManaSymbols';
import { ProxyCard, type ProxyCardArtMode } from '../../components/ProxyCard';
import { useCardArtMode } from '../../lib/cardArt';
import { FINISH_OPTIONS } from '../../lib/cosmetics';
import type { Card, CardFinish } from '../../types/mtg';

function renderOracleText(text: string): React.ReactNode {
    if (!text) return null;
    const parts = text.split(/(\{[^}]+\})/g);
    return parts.map((part, idx) => {
        if (part.startsWith('{') && part.endsWith('}')) {
            return (
                <span key={idx} className="inline-flex align-middle mx-0.5 -translate-y-[1px]">
                    <ManaPip symbol={part.slice(1, -1)} size="sm" />
                </span>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

/** What the catalog shows before anyone searches. */
const DEFAULT_QUERY = 'is:commander order:edhrec';

const QUICK_FILTERS = [
    { label: 'Popular commanders', q: 'is:commander order:edhrec' },
    { label: 'Mythic dragons', q: 't:dragon r:mythic' },
    { label: 'Cheap instants', q: 't:instant cmc<=2 order:edhrec' },
    { label: 'Mana rocks', q: 't:artifact o:mana order:edhrec' },
    { label: 'Dual lands', q: 't:land produces>=2 order:edhrec' },
    { label: 'Planeswalkers', q: 't:planeswalker order:edhrec' },
];

export default function CardsIndex() {
    usePageTitle('Cards — ManaForge');
    const [params, setParams] = useSearchParams();
    const query = params.get('q') ?? '';
    const results = useApi<{ data: Card[] }>(
        `/api/cards/search?q=${encodeURIComponent(query.trim() || DEFAULT_QUERY)}&per_page=24`,
    );
    const cards = results.data?.data ?? [];

    const preferredArtMode = useCardArtMode();
    const [searchText, setSearchText] = useState(query);
    const [activeFinish, setActiveFinish] = useState<CardFinish>('standard');
    const [artMode, setArtMode] = useState<ProxyCardArtMode>(preferredArtMode);
    const [selectedCard, setSelectedCard] = useState<Card | null>(null);
    const [modalFinish, setModalFinish] = useState<CardFinish>('standard');

    const runSearch = (q: string) => {
        setParams(q.trim() ? { q: q.trim() } : {});
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        runSearch(searchText);
    };

    return (
        <AppLayout>
            <div className="mb-6 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                <div>
                    <h1 className="page-title">Cards</h1>
                    <p className="mt-1 text-sm text-ink-muted">
                        Every Magic card, searchable by name or Scryfall syntax.
                    </p>
                </div>

                {/* Preview Controls: Art Mode & Compact Finish Select */}
                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-1 p-1">
                        <button
                            type="button"
                            onClick={() => setArtMode('framed')}
                            className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                                artMode === 'framed'
                                    ? 'bg-surface-3 text-ink'
                                    : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                            }`}
                        >
                            Proxy frame
                        </button>
                        <button
                            type="button"
                            onClick={() => setArtMode('full')}
                            className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                                artMode === 'full'
                                    ? 'bg-surface-3 text-ink'
                                    : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                            }`}
                        >
                            Full card
                        </button>
                    </div>

                    <label className="inline-flex items-center gap-2 rounded-md border border-line bg-surface-1 px-3 py-2 text-xs text-ink-muted">
                        <span className="font-medium">Finish:</span>
                        <select
                            value={activeFinish}
                            onChange={(e) => setActiveFinish(e.target.value as CardFinish)}
                            aria-label="Preview Finish"
                            className="cursor-pointer bg-transparent pr-1 font-semibold text-ink focus:outline-none"
                        >
                            {FINISH_OPTIONS.map((f) => (
                                <option key={f.id} value={f.id} className="bg-surface-1 text-ink">
                                    {f.name}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>

            {/* Search Bar */}
            <form onSubmit={handleSubmit} className="mb-4 flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                    <input
                        type="text"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Sol Ring, Atraxa, c:ur t:instant…"
                        className="w-full rounded-md border border-line bg-void py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                    />
                </div>
                <button type="submit" className="arcane-btn-gold rounded-md px-5 py-2.5 text-sm font-semibold">
                    Search
                </button>
            </form>

            {/* Quick Filter Buttons */}
            <div className="mb-8 flex flex-wrap gap-2">
                {QUICK_FILTERS.map((f) => (
                    <button
                        key={f.label}
                        type="button"
                        onClick={() => {
                            setSearchText(f.q);
                            runSearch(f.q);
                        }}
                        className="rounded-full border border-line px-3 py-1 text-sm text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            {/* Cards Grid */}
            {results.error ? (
                <p
                    role="alert"
                    className="rounded-lg border border-dashed border-line py-16 text-center text-sm text-danger"
                >
                    {errorMessage(results.error, 'The catalog could not be searched.')}
                </p>
            ) : results.loading && cards.length === 0 ? (
                <p className="py-16 text-center text-sm text-ink-muted">Searching…</p>
            ) : cards.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line py-16 text-center">
                    <p className="text-base font-semibold text-ink">No cards found.</p>
                    <p className="mt-1 text-xs text-ink-muted">Try a different name or filter.</p>
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 justify-items-center">
                    {cards.map((card, index) => (
                        <div
                            key={card.id}
                            className="card-deal-in w-full max-w-[224px]"
                            style={{ animationDelay: `${Math.min(index, 24) * 35}ms` }}
                        >
                            <ProxyCard
                                card={card}
                                finish={activeFinish}
                                artMode={artMode}
                                size="md"
                                className="!w-full"
                                onClick={() => {
                                    setSelectedCard(card);
                                    setModalFinish(activeFinish);
                                }}
                            />
                        </div>
                    ))}
                </div>
            )}

            {/* Card Inspector Modal */}
            {selectedCard && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4"
                    onClick={() => setSelectedCard(null)}
                >
                    <div
                        className="relative grid w-full max-w-4xl grid-cols-1 gap-6 rounded-lg border border-line bg-surface-1 shadow-2xl p-6 md:grid-cols-[310px_1fr] md:gap-8 md:p-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setSelectedCard(null)}
                            aria-label="Close card inspector"
                            className="absolute right-4 top-4 rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <div className="flex items-start justify-center md:items-center">
                            <ProxyCard card={selectedCard} finish={modalFinish} artMode={artMode} size="xl" />
                        </div>

                        <div className="flex min-w-0 flex-col justify-between gap-5">
                            <div className="space-y-4">
                                <div className="pr-8">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium uppercase tracking-wide text-gold">
                                        <span>
                                            {selectedCard.set_name || selectedCard.set_code?.toUpperCase()}
                                            {selectedCard.set_code ? ` (${selectedCard.set_code.toUpperCase()})` : ''}
                                        </span>
                                        {selectedCard.collector_number && (
                                            <span className="text-ink-faint">#{selectedCard.collector_number}</span>
                                        )}
                                        {selectedCard.rarity && (
                                            <>
                                                <span className="text-line-strong">•</span>
                                                <span>{selectedCard.rarity}</span>
                                            </>
                                        )}
                                    </div>

                                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                                        <h2 className="text-2xl font-semibold text-ink">{selectedCard.name}</h2>
                                        {selectedCard.mana_cost && <ManaCost cost={selectedCard.mana_cost} size="md" />}
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-medium text-ink-muted">{selectedCard.type_line}</p>
                                        {selectedCard.power !== null &&
                                        selectedCard.toughness !== null &&
                                        selectedCard.power !== '' &&
                                        selectedCard.toughness !== '' ? (
                                            <span className="rounded border border-line-strong bg-surface-2 px-2.5 py-0.5 text-xs font-bold tracking-wide text-ink">
                                                {selectedCard.power} / {selectedCard.toughness}
                                            </span>
                                        ) : selectedCard.loyalty ? (
                                            <span className="rounded border border-line-strong bg-surface-2 px-2.5 py-0.5 text-xs font-bold tracking-wide text-gold">
                                                Loyalty {selectedCard.loyalty}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>

                                <div className="rounded-md border border-line bg-void p-5">
                                    {selectedCard.oracle_text ? (
                                        <p className="font-card text-[15.5px] leading-relaxed text-ink whitespace-pre-line sm:text-base">
                                            {renderOracleText(selectedCard.oracle_text)}
                                        </p>
                                    ) : (
                                        <p className="font-card text-sm italic text-ink-faint">No oracle text.</p>
                                    )}
                                    {selectedCard.flavor_text && (
                                        <p className="font-card mt-4 border-t border-line pt-3 text-sm italic leading-relaxed text-ink-muted">
                                            &ldquo;{selectedCard.flavor_text}&rdquo;
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                                <p className="text-xs text-ink-faint">
                                    {selectedCard.artist ? `Illustrated by ${selectedCard.artist}` : ''}
                                </p>

                                <label className="inline-flex items-center gap-2 rounded border border-line bg-surface-2 px-3 py-1.5 text-xs text-ink-muted">
                                    <span>Finish:</span>
                                    <select
                                        value={modalFinish}
                                        onChange={(e) => setModalFinish(e.target.value as CardFinish)}
                                        aria-label="Modal Card Finish"
                                        className="cursor-pointer bg-transparent font-semibold text-ink focus:outline-none"
                                    >
                                        {FINISH_OPTIONS.map((f) => (
                                            <option key={f.id} value={f.id} className="bg-surface-1 text-ink">
                                                {f.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
