import React, { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Search, X } from 'lucide-react';
import { errorMessage } from '../../lib/api';
import { useApi, usePageTitle } from '../../lib/useApi';
import { AppLayout } from '../../layouts/AppLayout';
import { CustomSelect } from '../../components/CustomSelect';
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
            <div className="sx-row sx-between sx-mb">
                <div className="sx-col" style={{ gap: 4 }}>
                    <h1 className="sx-h1">Cards</h1>
                    <p className="sx-muted">Every Magic card, searchable by name or Scryfall syntax.</p>
                </div>

                {/* Preview Controls: Art Mode & Compact Finish Select */}
                <div className="sx-row" style={{ gap: 10 }}>
                    <div className="sx-seg">
                        <button
                            type="button"
                            onClick={() => setArtMode('framed')}
                            className={artMode === 'framed' ? 'on' : ''}
                        >
                            Proxy frame
                        </button>
                        <button
                            type="button"
                            onClick={() => setArtMode('full')}
                            className={artMode === 'full' ? 'on' : ''}
                        >
                            Full card
                        </button>
                    </div>

                    <CustomSelect
                        label="Preview Finish"
                        prefix="Finish:"
                        value={activeFinish}
                        onChange={(v) => setActiveFinish(v as CardFinish)}
                        options={FINISH_OPTIONS.map((f) => ({ value: f.id, label: f.name }))}
                        className="min-w-[164px]"
                    />
                </div>
            </div>

            {/* Search Bar */}
            <form onSubmit={handleSubmit} className="sx-row sx-mb" style={{ gap: 10 }}>
                <label className="sx-search big" style={{ flex: 1 }}>
                    <Search size={16} />
                    <input
                        type="text"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Sol Ring, Atraxa, c:ur t:instant…"
                    />
                </label>
                <button type="submit" className="sx-btn-p" style={{ width: 120, height: 48 }}>
                    Search
                </button>
            </form>

            {/* Quick Filter Buttons */}
            <div className="sx-row sx-wrap" style={{ gap: 8, marginBottom: 28 }}>
                {QUICK_FILTERS.map((f) => {
                    const active = searchText.trim().toLowerCase() === f.q.toLowerCase();
                    return (
                        <button
                            key={f.label}
                            type="button"
                            onClick={() => {
                                setSearchText(f.q);
                                runSearch(f.q);
                            }}
                            className={`sx-chip sx-chipbtn${active ? ' on' : ''}`}
                        >
                            {f.label}
                        </button>
                    );
                })}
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
                <div className="sx-cardgrid sx-cardgrid-live">
                    {cards.map((card, index) => (
                        <div
                            key={card.id}
                            className="card-deal-in w-full"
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
                <>
                    <div className="sx-scrim" onClick={() => setSelectedCard(null)} />
                    <div className="sx-modal" role="dialog" aria-modal="true">
                        <button
                            type="button"
                            onClick={() => setSelectedCard(null)}
                            aria-label="Close card inspector"
                            className="sx-iconbtn"
                            style={{ position: 'absolute', right: 16, top: 16 }}
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <div className="flex items-start justify-center md:items-center">
                            <ProxyCard card={selectedCard} finish={modalFinish} artMode={artMode} size="xl" />
                        </div>

                        <div className="sx-modal-info flex min-w-0 flex-col justify-between gap-5">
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

                                <div className="sx-oracle">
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
                </>
            )}
        </AppLayout>
    );
}
