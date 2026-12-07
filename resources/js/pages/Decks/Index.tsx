import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Check, Layers, Play, Search, Users, X } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { SleeveBack } from '../../components/SleeveBack';
import { api, errorMessage } from '../../lib/api';
import { cardArtUrl, catalogImageUrl, fallBackToScryfallImage } from '../../lib/cardArt';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { useApi, usePageTitle } from '../../lib/useApi';
import type { Deck, DeckPower, DeckSummary, GameTable } from '../../types/mtg';

/** Decks other players shared. The API has no such list yet (see the report). */
const COMMUNITY_DECKS = '/api/decks?scope=public';

const SAMPLE_COMMANDER_LIST = `Commander
1 Atraxa, Praetors' Voice

Deck
1 Sol Ring
1 Arcane Signet
1 Command Tower
1 Swords to Plowshares
1 Counterspell
1 Cultivate
1 Rhystic Study
1 Cyclonic Rift
1 Birds of Paradise
1 Path to Exile
1 Beast Within
1 Anguished Unmaking
1 Farseek
1 Kodama's Reach
1 Lightning Greaves
1 Swiftfoot Boots
1 Eternal Witness
1 Doubling Season
1 Breeding Pool
1 Hallowed Fountain
1 Overgrown Tomb
1 Watery Grave
1 Exotic Orchard
4 Forest
4 Island
4 Plains
4 Swamp`;

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

const IDENTITY_HEX: Record<string, string> = { W: '#f3e7b5', U: '#6ea8ff', B: '#a78bfa', R: '#ef7b5b', G: '#6cc08f' };

function identityGradient(identity: string): string {
    const colors = identity
        .split('')
        .map((c) => IDENTITY_HEX[c.toUpperCase()])
        .filter(Boolean);
    if (colors.length === 0) return 'linear-gradient(90deg, transparent, #a1a1a8, transparent)';
    if (colors.length === 1) colors.push(colors[0]);
    return `linear-gradient(90deg, ${colors.join(', ')})`;
}

function coverArt(item: DeckSummary): string | null {
    if (item.cover) return catalogImageUrl(item.cover.scryfall_id, 'art_crop');
    return item.deck.commander_name ? cardArtUrl(item.deck.commander_name) : null;
}

function editedAgo(timestamp: string): string | null {
    const ms = Date.now() - new Date(timestamp).getTime();
    if (!Number.isFinite(ms) || ms < 0) return null;
    const minutes = Math.floor(ms / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString('en-US');
}

function PowerLine({ power }: { power: DeckPower }) {
    const hot = power.bracket >= 4;
    return (
        <div
            className="flex items-center gap-2 text-[12px]"
            title={`Bracket ${ROMAN[power.bracket - 1]} (${power.label}) · power ${power.score}/100`}
        >
            <span className="flex gap-0.5" aria-hidden="true">
                {ROMAN.map((_, i) => (
                    <span
                        key={i}
                        className={`h-1.5 w-3 rounded-full ${
                            i < power.bracket ? (hot ? 'bg-danger' : 'bg-gold') : 'bg-surface-3'
                        }`}
                    />
                ))}
            </span>
            <span className={`font-medium ${hot ? 'text-danger' : 'text-gold-soft'}`}>
                {ROMAN[power.bracket - 1]} · {power.label}
            </span>
            {power.game_changers > 0 && (
                <span className="chip border-gold/40 text-gold-soft" title="Game Changers in this deck">
                    GC {power.game_changers}
                </span>
            )}
            {power.combos > 0 && (
                <span className="chip" title="Known two-card combos in this deck">
                    {power.combos} combo{power.combos > 1 ? 's' : ''}
                </span>
            )}
        </div>
    );
}

export default function DecksIndex() {
    usePageTitle('Decks — ManaForge');
    const navigate = useNavigate();
    const { user, showToast } = useSession();
    const mine = useApi<{ decks: DeckSummary[] }>(user ? '/api/decks' : null);
    const community = useApi<{ decks: DeckSummary[] }>(COMMUNITY_DECKS);
    const myDecks = mine.data?.decks ?? [];
    const publicDecks = community.data?.decks ?? [];

    const [showImport, setShowImport] = useState(false);
    const [showCreate, setShowCreate] = useState(false);

    const importForm = useForm({
        name: '',
        format: 'commander',
        raw_list: '',
    });

    const createForm = useForm({
        name: '',
        format: 'commander',
        description: '',
    });

    const handleImport = (e: React.FormEvent) => {
        e.preventDefault();
        void importForm.post<{ deck: Deck; imported: number; unresolved: string[] }>('/api/decks/import', {
            body: { name: importForm.data.name, format: importForm.data.format, text: importForm.data.raw_list },
            onSuccess: (body) => {
                setShowImport(false);
                importForm.setData({ name: '', format: 'commander', raw_list: '' });
                mine.reload();
                showToast(
                    body.unresolved.length > 0
                        ? `Imported ${body.imported} cards. Not found: ${body.unresolved.join(', ')}`
                        : `Imported ${body.imported} cards.`,
                );
            },
        });
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        void createForm.post<{ deck: Deck }>('/api/decks', {
            onSuccess: () => {
                setShowCreate(false);
                createForm.setData({ name: '', format: 'commander', description: '' });
                mine.reload();
            },
        });
    };

    const launchPlaytest = (summary: DeckSummary) => {
        api.post<{ table: GameTable }>('/api/tables', {
            name: `Playtest • ${summary.deck.name}`,
            format: summary.deck.format,
        })
            .then(({ table }) => navigate(`/tables/${table.code}`, { state: { playerDeckId: summary.deck.id } }))
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The table could not be created.')));
    };

    const [chosenTab, setTab] = useState<'mine' | 'community' | null>(null);
    const tab = chosenTab ?? (user && myDecks.length > 0 ? 'mine' : 'community');
    const [formatFilter, setFormatFilter] = useState('all');
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState<'recent' | 'name' | 'size'>('recent');

    const source = tab === 'mine' ? myDecks : publicDecks;
    const formats = useMemo(
        () => ['all', ...Array.from(new Set(source.map((d) => d.deck.format.toLowerCase())))],
        [source],
    );

    const visible = useMemo(() => {
        const q = query.toLowerCase();
        const list = source.filter(
            (item) =>
                (formatFilter === 'all' || item.deck.format.toLowerCase() === formatFilter) &&
                (!q ||
                    item.deck.name.toLowerCase().includes(q) ||
                    (item.deck.commander_name ?? '').toLowerCase().includes(q)),
        );
        return [...list].sort((x, y) => {
            if (sort === 'name') return x.deck.name.localeCompare(y.deck.name);
            if (sort === 'size') return y.total_cards - x.total_cards;
            return y.deck.updated_at.localeCompare(x.deck.updated_at);
        });
    }, [source, formatFilter, query, sort]);

    const backdropDeck = source.find((d) => d.deck.commander_name);

    const tabs = [
        ...(user ? [{ id: 'mine' as const, label: 'My decks', icon: Layers, count: myDecks.length }] : []),
        { id: 'community' as const, label: 'Community', icon: Users, count: publicDecks.length },
    ];

    return (
        <AppLayout
            backdropArt={backdropDeck?.deck.commander_name ? cardArtUrl(backdropDeck.deck.commander_name) : null}
        >
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="page-title">{tab === 'mine' ? 'My decks' : 'Community'}</h1>
                    <p className="mt-1 text-sm text-ink-faint">
                        {tab === 'mine'
                            ? `${myDecks.length} ${myDecks.length === 1 ? 'deck' : 'decks'}`
                            : 'Decks shared by other players'}
                    </p>
                </div>

                {user ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            to="/decks/wizard"
                            className="btn-primary inline-flex items-center gap-1.5 rounded px-4 py-2 text-sm font-semibold"
                        >
                            Deck Wizard
                        </Link>
                        <button
                            type="button"
                            onClick={() => setShowCreate(true)}
                            className="btn-secondary rounded px-4 py-2 text-sm font-medium"
                        >
                            New deck
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowImport(true)}
                            className="btn-secondary rounded px-4 py-2 text-sm font-medium"
                        >
                            Import deck
                        </button>
                    </div>
                ) : (
                    <Link to="/register" className="btn-primary rounded px-4 py-2 text-sm font-semibold">
                        Create account to import decks
                    </Link>
                )}
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-4 border-b border-line">
                {tabs.map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                            setTab(t.id);
                            setFormatFilter('all');
                        }}
                        className={`relative -mb-px flex items-center gap-2 border-b-2 px-1 pb-3 text-[13px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                            tab === t.id
                                ? 'border-gold text-ink'
                                : 'border-transparent text-ink-faint hover:text-ink-muted'
                        }`}
                    >
                        <t.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.label}
                        <span className="rounded-full bg-surface-3 px-1.5 text-[11px] font-medium normal-case tracking-normal text-ink-muted">
                            {t.count}
                        </span>
                    </button>
                ))}

                <div className="relative mb-2.5 ml-auto">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search decks or commanders"
                        className="w-64 rounded-full border border-line bg-surface-1/80 py-1.5 pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                    />
                </div>
            </div>

            <div className="mb-8 flex flex-wrap items-center gap-2">
                {formats.map((f) => (
                    <button
                        key={f}
                        type="button"
                        onClick={() => setFormatFilter(f)}
                        className={`rounded-full border px-3 py-1 text-[13px] capitalize transition-colors ${
                            formatFilter === f
                                ? 'border-line-strong bg-surface-3 text-ink'
                                : 'border-line text-ink-muted hover:text-ink'
                        }`}
                    >
                        {f}
                    </button>
                ))}
                <div className="ml-auto flex items-center gap-2 text-[13px] text-ink-faint">
                    <span>
                        {visible.length} {visible.length === 1 ? 'deck' : 'decks'}
                    </span>
                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as typeof sort)}
                        aria-label="Sort decks"
                        className="cursor-pointer bg-transparent font-medium text-ink focus:outline-none"
                    >
                        <option value="recent" className="bg-surface-1">
                            Recently edited
                        </option>
                        <option value="name" className="bg-surface-1">
                            Name
                        </option>
                        <option value="size" className="bg-surface-1">
                            Card count
                        </option>
                    </select>
                </div>
            </div>

            {(tab === 'mine' ? mine : community).error ? (
                <p role="alert" className="py-14 text-center text-sm text-danger">
                    {errorMessage((tab === 'mine' ? mine : community).error, 'The decks could not be loaded.')}
                </p>
            ) : (tab === 'mine' ? mine : community).loading && visible.length === 0 ? (
                <p className="py-14 text-center text-sm text-ink-muted">Loading decks…</p>
            ) : visible.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line px-6 py-14 text-center">
                    <p className="text-sm font-medium text-ink">
                        {source.length === 0
                            ? tab === 'mine'
                                ? 'No decks yet.'
                                : 'No public decks yet.'
                            : 'No decks match.'}
                    </p>
                    {tab === 'mine' && source.length === 0 && (
                        <p className="mt-1 text-sm text-ink-muted">
                            Import a list from Moxfield, Archidekt or plain text.
                        </p>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {visible.map((item) => (
                        <Link
                            key={item.deck.id}
                            to={`/decks/${item.deck.id}`}
                            className="group relative flex min-h-44 flex-col overflow-hidden rounded-2xl border border-line bg-surface-1 transition-colors hover:border-line-strong"
                        >
                            {coverArt(item) && (
                                <img
                                    src={coverArt(item) ?? undefined}
                                    alt=""
                                    loading="lazy"
                                    className="absolute inset-0 h-full w-full scale-105 object-cover opacity-45 transition duration-500 group-hover:scale-110 group-hover:opacity-60"
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-r from-surface-1/95 via-surface-1/75 to-surface-1/20" />
                            <div className="absolute inset-0 bg-gradient-to-t from-surface-1 via-transparent to-transparent" />
                            <div
                                className="absolute inset-x-0 top-0 h-px opacity-80"
                                style={{ background: identityGradient(item.deck.color_identity) }}
                            />

                            <div className="relative flex gap-4 p-4">
                                <div className="w-[76px] shrink-0">
                                    {item.cover ? (
                                        <img
                                            src={catalogImageUrl(item.cover.scryfall_id, 'normal')}
                                            onError={(event) =>
                                                fallBackToScryfallImage(event, item.cover!.scryfall_id, 'normal')
                                            }
                                            alt={item.cover.name}
                                            loading="lazy"
                                            className="w-full rounded-[5px] shadow-[0_10px_24px_-8px_rgba(0,0,0,0.9)] ring-1 ring-black/60 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:-rotate-2"
                                        />
                                    ) : (
                                        <SleeveBack sleeveId={item.deck.sleeve_style} compact />
                                    )}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <h3 className="font-display text-xl leading-tight text-ink [overflow-wrap:anywhere]">
                                        {item.deck.name}
                                    </h3>
                                    <p className="mt-0.5 text-[13px] text-ink-muted">
                                        {item.cover?.is_commander
                                            ? item.cover.name
                                            : (item.deck.commander_name ?? `by ${item.owner_name}`)}
                                    </p>
                                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                        <ColorIdentityPips identity={item.deck.color_identity} size="sm" />
                                        <span
                                            className={`chip ${item.legality?.legal ? 'border-ready/40 text-ready' : ''}`}
                                            title={
                                                item.legality?.legal
                                                    ? 'Follows the official rules of its format'
                                                    : (item.legality?.problems.join('\n') ?? 'Rules check unavailable')
                                            }
                                        >
                                            {item.legality?.legal && <Check className="h-3 w-3" strokeWidth={2.5} />}
                                            {item.total_cards}
                                        </span>
                                    </div>
                                    {editedAgo(item.deck.updated_at) && (
                                        <p className="mt-2 text-xs text-ink-faint">
                                            Edited {editedAgo(item.deck.updated_at)}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="relative mt-auto flex flex-wrap items-center gap-2 px-4 pb-4">
                                {item.total_cards > 0 && <PowerLine power={item.power} />}
                                <span className="chip capitalize">{item.deck.format}</span>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        launchPlaytest(item);
                                    }}
                                    title="Playtest"
                                    aria-label={`Playtest ${item.deck.name}`}
                                    className="ml-auto flex h-8 w-8 items-center justify-center rounded-full border border-line-strong bg-surface-2/90 text-ink-muted transition-colors hover:border-gold hover:text-gold"
                                >
                                    <Play className="h-3.5 w-3.5" strokeWidth={2} />
                                </button>
                            </div>
                        </Link>
                    ))}
                </div>
            )}

            {/* Import Deck Modal */}
            {showImport && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
                    onClick={() => setShowImport(false)}
                >
                    <div
                        className="relative w-full max-w-2xl rounded-lg border border-line bg-surface-1 p-6 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowImport(false)}
                            aria-label="Close modal"
                            className="absolute right-4 top-4 rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <h2 className="text-lg font-semibold text-ink">Import a deck</h2>
                        <p className="mt-1 text-xs text-ink-muted">
                            Paste decklists in Moxfield, Archidekt, MTGGoldfish, or Arena format (`1 Sol Ring`, `4x
                            Lightning Bolt`).
                        </p>

                        <form onSubmit={handleImport} className="mt-5 space-y-4">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="sm:col-span-2">
                                    <label className="mb-1.5 block text-sm font-medium text-ink-muted">Deck Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={importForm.data.name}
                                        onChange={(e) => importForm.setData('name', e.target.value)}
                                        placeholder="e.g. Atraxa Superfriends"
                                        className="w-full rounded-md border border-line bg-void px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-sm font-medium text-ink-muted">Format</label>
                                    <select
                                        value={importForm.data.format}
                                        onChange={(e) => importForm.setData('format', e.target.value)}
                                        className="w-full rounded-md border border-line bg-void px-3.5 py-2.5 text-sm text-ink focus:border-gold focus:outline-none"
                                    >
                                        <option value="commander">Commander / EDH</option>
                                        <option value="standard">Standard (60)</option>
                                        <option value="modern">Modern (60)</option>
                                        <option value="pauper">Pauper (60)</option>
                                        <option value="pioneer">Pioneer (60)</option>
                                        <option value="casual">Casual</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <div className="mb-1.5 flex items-center justify-between">
                                    <label className="text-sm font-medium text-ink-muted">Card List</label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            importForm.setData({
                                                name: importForm.data.name || 'Atraxa Proliferate Proxy',
                                                format: 'commander',
                                                raw_list: SAMPLE_COMMANDER_LIST,
                                            });
                                        }}
                                        className="text-xs font-medium text-gold transition hover:text-gold-soft"
                                    >
                                        Use a sample list
                                    </button>
                                </div>
                                <textarea
                                    required
                                    rows={10}
                                    value={importForm.data.raw_list}
                                    onChange={(e) => importForm.setData('raw_list', e.target.value)}
                                    placeholder={
                                        "Commander\n1 Atraxa, Praetors' Voice\n\nDeck\n1 Sol Ring\n1 Arcane Signet..."
                                    }
                                    className="w-full rounded-md border border-line bg-void p-3.5 font-mono text-xs text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                />
                            </div>

                            {Object.values(importForm.errors)[0] && (
                                <p role="alert" className="text-sm text-danger">
                                    {Object.values(importForm.errors)[0]}
                                </p>
                            )}
                            <button
                                type="submit"
                                disabled={importForm.processing}
                                className="btn-primary w-full rounded-md py-2.5 text-sm font-semibold"
                            >
                                {importForm.processing ? 'Importing…' : 'Import Deck'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Create Empty Deck Modal */}
            {showCreate && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
                    onClick={() => setShowCreate(false)}
                >
                    <div
                        className="relative w-full max-w-md rounded-lg border border-line bg-surface-1 p-6 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowCreate(false)}
                            aria-label="Close modal"
                            className="absolute right-4 top-4 rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>
                        <h2 className="text-lg font-semibold text-ink">New deck</h2>
                        <form onSubmit={handleCreate} className="mt-4 space-y-4">
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">Name</label>
                                <input
                                    type="text"
                                    required
                                    value={createForm.data.name}
                                    onChange={(e) => createForm.setData('name', e.target.value)}
                                    placeholder="e.g. Izzet Spellslinger"
                                    className="w-full rounded-md border border-line bg-void px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">Format</label>
                                <select
                                    value={createForm.data.format}
                                    onChange={(e) => createForm.setData('format', e.target.value)}
                                    className="w-full rounded-md border border-line bg-void px-3.5 py-2.5 text-sm text-ink focus:border-gold focus:outline-none"
                                >
                                    <option value="commander">Commander / EDH</option>
                                    <option value="standard">Standard (60)</option>
                                    <option value="modern">Modern (60)</option>
                                    <option value="pauper">Pauper (60)</option>
                                    <option value="casual">Casual</option>
                                </select>
                            </div>
                            {Object.values(createForm.errors)[0] && (
                                <p role="alert" className="text-sm text-danger">
                                    {Object.values(createForm.errors)[0]}
                                </p>
                            )}
                            <button
                                type="submit"
                                disabled={createForm.processing}
                                className="btn-primary w-full rounded-md py-2.5 text-sm font-semibold"
                            >
                                {createForm.processing ? 'Creating…' : 'Create deck'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
