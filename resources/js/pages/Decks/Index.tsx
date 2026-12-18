import { CustomSelect } from '../../components/CustomSelect';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Check, Play, Search, Trash2, X } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { SxPips, ringStyle } from '../../components/SxPips';
import { SleeveBack } from '../../components/SleeveBack';
import { api, errorMessage } from '../../lib/api';
import { cardArtUrl, catalogImageUrl, fallBackToScryfallImage } from '../../lib/cardArt';
import { ROMAN } from '../../lib/bracketGoal';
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
        <span
            className="sx-power"
            title={`Bracket ${ROMAN[power.bracket - 1]} (${power.label}) · power ${power.score}/100`}
        >
            <span className="sx-bars2" aria-hidden="true">
                {ROMAN.map((_, i) => (
                    <i key={i} className={i < power.bracket ? (hot ? 'hot' : 'on') : undefined} />
                ))}
            </span>
            <span className={hot ? 'sx-danger' : 'sx-gold'}>
                {ROMAN[power.bracket - 1]} · {power.label}
            </span>
            {power.game_changers > 0 && (
                <span className="sx-chip gold" title="Game Changers in this deck">
                    GC {power.game_changers}
                </span>
            )}
            {power.combos > 0 && (
                <span className="sx-chip" title="Known two-card combos in this deck">
                    {power.combos} combo{power.combos > 1 ? 's' : ''}
                </span>
            )}
        </span>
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
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const importForm = useForm({
        name: '',
        format: 'commander',
        list_format: 'text',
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
            body: {
                name: importForm.data.name,
                format: importForm.data.format,
                list_format: importForm.data.list_format,
                text: importForm.data.raw_list,
            },
            onSuccess: (body) => {
                setShowImport(false);
                importForm.setData({ name: '', format: 'commander', list_format: 'text', raw_list: '' });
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

    const deleteDeck = (summary: DeckSummary) => {
        const { deck } = summary;
        if (!window.confirm(`Delete "${deck.name}" and all of its cards? This cannot be undone.`)) return;
        setDeletingId(deck.id);
        api.del(`/api/decks/${deck.id}`)
            .then(() => {
                showToast(`Deleted "${deck.name}".`);
                mine.reload();
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The deck could not be deleted.')))
            .finally(() => setDeletingId(null));
    };

    // The list's tab and filters live in the URL, so Back from a deck and a shared link return to the same view.
    const [searchParams, setSearchParams] = useSearchParams();
    const defaultTab = user && myDecks.length > 0 ? 'mine' : 'community';
    const requestedTab = searchParams.get('tab');
    const tab = user && requestedTab === 'mine' ? 'mine' : requestedTab === 'community' ? 'community' : defaultTab;
    const formatFilter = searchParams.get('format') ?? 'all';
    const query = searchParams.get('q') ?? '';
    const requestedSort = searchParams.get('sort');
    const sort: 'recent' | 'name' | 'size' =
        requestedSort === 'name' || requestedSort === 'size' ? requestedSort : 'recent';

    const updateSearch = (mutate: (next: URLSearchParams) => void) => {
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                mutate(next);
                return next;
            },
            { replace: true },
        );
    };
    const listUrl = searchParams.toString() ? `/decks?${searchParams.toString()}` : '/decks';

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

    const tabs = [
        ...(user ? [{ id: 'mine' as const, label: 'My decks', count: myDecks.length }] : []),
        { id: 'community' as const, label: 'Community', count: publicDecks.length },
    ];

    const listState = tab === 'mine' ? mine : community;

    return (
        <AppLayout>
            {/* The tabs name the page and count its decks, so no title row repeats them. */}
            <h1 className="sr-only">Decks</h1>
            <div className="sx-tabs tools">
                {tabs.map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                            updateSearch((next) => {
                                next.set('tab', t.id);
                                next.delete('format');
                            })
                        }
                        className={`sx-tab${tab === t.id ? ' on' : ''}`}
                    >
                        {t.label}
                        <i>{t.count}</i>
                    </button>
                ))}

                <span className="sx-grow" />

                <label className="sx-search" style={{ width: 260 }}>
                    <Search className="h-[13px] w-[13px] shrink-0" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => {
                            const value = e.target.value;
                            updateSearch((next) => {
                                if (value) next.set('q', value);
                                else next.delete('q');
                            });
                        }}
                        placeholder="Search decks or commanders"
                        aria-label="Search decks or commanders"
                    />
                </label>
                {user ? (
                    <div className="sx-row">
                        <Link to="/decks/wizard" className="sx-btn-p" style={{ width: 120 }}>
                            + New deck
                        </Link>
                        <button
                            type="button"
                            onClick={() => setShowImport(true)}
                            className="sx-btn-s"
                            style={{ width: 120 }}
                        >
                            Import list
                        </button>
                    </div>
                ) : (
                    <Link to="/register" className="sx-btn-p">
                        Create account to import decks
                    </Link>
                )}
            </div>

            <div className="sx-row sx-fmtrow">
                {formats.map((f) => (
                    <button
                        key={f}
                        type="button"
                        onClick={() =>
                            updateSearch((next) => {
                                if (f === 'all') next.delete('format');
                                else next.set('format', f);
                            })
                        }
                        className={`sx-fpill${formatFilter === f ? ' on' : ''}`}
                    >
                        {f === 'all' ? 'All' : f}
                    </button>
                ))}
                <span className="sx-grow" />
                {visible.length !== source.length && (
                    <span className="sx-small sx-faint">
                        {visible.length} of {source.length}
                    </span>
                )}
                <div className="sx-sortsel w-44">
                    <CustomSelect
                        compact
                        value={String(sort)}
                        onChange={(v) =>
                            updateSearch((next) => {
                                if (v === 'recent') next.delete('sort');
                                else next.set('sort', v);
                            })
                        }
                        options={[
                            { value: 'recent', label: 'Recently edited' },
                            { value: 'name', label: 'Name' },
                            { value: 'size', label: 'Card count' },
                        ]}
                        label={'Sort decks'}
                    />
                </div>
            </div>

            {listState.error ? (
                <p role="alert" className="sx-muted">
                    {errorMessage(listState.error, 'The decks could not be loaded.')}
                </p>
            ) : listState.loading && visible.length === 0 ? (
                <p className="sx-muted">Loading decks…</p>
            ) : visible.length === 0 ? (
                <div className="sx-panel">
                    <p className="sx-h4">
                        {source.length === 0
                            ? tab === 'mine'
                                ? 'No decks yet.'
                                : 'No public decks yet.'
                            : 'No decks match.'}
                    </p>
                    {tab === 'mine' && source.length === 0 && (
                        <p className="sx-muted">Import a list from Moxfield, Archidekt or plain text.</p>
                    )}
                </div>
            ) : (
                <div className="sx-decks">
                    {visible.map((item) => {
                        const art = coverArt(item);
                        const edited = editedAgo(item.deck.updated_at);
                        return (
                            <Link
                                key={item.deck.id}
                                to={`/decks/${item.deck.id}`}
                                state={{ from: listUrl }}
                                className="sx-panel sx-deck"
                            >
                                {art && <img className="sx-deck-bg" src={art} alt="" loading="lazy" />}
                                <div className="sx-deck-scrim" />

                                <div className="sx-deck-main">
                                    {item.cover ? (
                                        <div
                                            className={`sx-whole${item.deck.color_identity ? ' ring' : ''}`}
                                            style={{ width: 76, height: 105, ...ringStyle(item.deck.color_identity) }}
                                        >
                                            <img
                                                src={catalogImageUrl(item.cover.scryfall_id, 'normal')}
                                                onError={(event) =>
                                                    fallBackToScryfallImage(event, item.cover!.scryfall_id, 'normal')
                                                }
                                                alt={item.cover.name}
                                                loading="lazy"
                                            />
                                        </div>
                                    ) : (
                                        <div style={{ width: 76, flex: 'none' }}>
                                            <SleeveBack sleeveId={item.deck.sleeve_style} compact />
                                        </div>
                                    )}

                                    <div className="sx-col sx-grow">
                                        <h3 className="sx-h3 clip">{item.deck.name}</h3>
                                        <span className="sx-muted sx-small clip">
                                            {item.cover?.is_commander
                                                ? item.cover.name
                                                : (item.deck.commander_name ?? `by ${item.owner_name}`)}
                                        </span>
                                        <div className="sx-row">
                                            <SxPips identity={item.deck.color_identity} />
                                            <span
                                                className={`sx-chip${item.legality?.legal ? ' ok' : ''}`}
                                                title={
                                                    item.legality?.legal
                                                        ? 'Follows the official rules of its format'
                                                        : (item.legality?.problems.join('\n') ??
                                                          'Rules check unavailable')
                                                }
                                            >
                                                {item.legality?.legal && (
                                                    <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                                                )}
                                                {item.total_cards}
                                            </span>
                                        </div>
                                        {edited && <span className="sx-small sx-muted">Edited {edited}</span>}
                                    </div>
                                </div>

                                <div className="sx-deck-foot">
                                    {item.total_cards > 0 && <PowerLine power={item.power} />}
                                    <span className="sx-chip capitalize">{item.deck.format}</span>
                                    <span className="sx-deck-actions">
                                        {tab === 'mine' && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    deleteDeck(item);
                                                }}
                                                disabled={deletingId === item.deck.id}
                                                title="Delete deck"
                                                aria-label={`Delete ${item.deck.name}`}
                                                className="sx-playbtn sx-deckdel"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                launchPlaytest(item);
                                            }}
                                            title="Playtest"
                                            aria-label={`Playtest ${item.deck.name}`}
                                            className="sx-playbtn"
                                        >
                                            <Play className="h-3 w-3 fill-current" />
                                        </button>
                                    </span>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            )}

            {/* Import Deck Modal */}
            {showImport && (
                <div
                    className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/70 p-4"
                    onClick={() => setShowImport(false)}
                >
                    <div
                        className="relative my-auto w-full max-w-2xl rounded-lg border border-line bg-surface-1 p-6 shadow-2xl"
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
                            Paste a decklist (`1 Sol Ring`, `4x Lightning Bolt`) and pick the site or app it came from.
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
                                    <CustomSelect
                                        value={String(importForm.data.format)}
                                        onChange={(v) => importForm.setData('format', v)}
                                        options={[
                                            { value: 'commander', label: 'Commander / EDH' },
                                            { value: 'standard', label: 'Standard (60)' },
                                            { value: 'modern', label: 'Modern (60)' },
                                            { value: 'pauper', label: 'Pauper (60)' },
                                            { value: 'pioneer', label: 'Pioneer (60)' },
                                            { value: 'casual', label: 'Casual' },
                                        ]}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">List format</label>
                                <CustomSelect
                                    value={String(importForm.data.list_format)}
                                    onChange={(v) => importForm.setData('list_format', v)}
                                    options={[
                                        { value: 'text', label: 'Plain text' },
                                        { value: 'moxfield', label: 'Moxfield' },
                                        { value: 'archidekt', label: 'Archidekt' },
                                        { value: 'mtggoldfish', label: 'MTGGoldfish' },
                                        { value: 'arena', label: 'MTG Arena' },
                                    ]}
                                />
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
                                                list_format: 'text',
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
                    className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/70 p-4"
                    onClick={() => setShowCreate(false)}
                >
                    <div
                        className="relative my-auto w-full max-w-md rounded-lg border border-line bg-surface-1 p-6 shadow-2xl"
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
                                <CustomSelect
                                    value={String(createForm.data.format)}
                                    onChange={(v) => createForm.setData('format', v)}
                                    options={[
                                        { value: 'commander', label: 'Commander / EDH' },
                                        { value: 'standard', label: 'Standard (60)' },
                                        { value: 'modern', label: 'Modern (60)' },
                                        { value: 'pauper', label: 'Pauper (60)' },
                                        { value: 'casual', label: 'Casual' },
                                    ]}
                                />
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
