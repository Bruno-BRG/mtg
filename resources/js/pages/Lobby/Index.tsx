import { CustomSelect } from '../../components/CustomSelect';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Archive, Bot, Play, Plus, Search, X, Scale } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { SxPips } from '../../components/SxPips';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { api, errorMessage } from '../../lib/api';
import { deckLimits, hasLimits, limitsLine } from '../../lib/tableRules';
import { SleeveBack } from '../../components/SleeveBack';
import { cardArtUrl } from '../../lib/cardArt';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { useApi, usePageTitle } from '../../lib/useApi';
import { useTableEvents } from '../../lib/useTableEvents';
import { seatFilled } from '../../types/match';
import type { Deck, DeckSummary, GameTable } from '../../types/mtg';

interface Seat {
    name: string;
    isBot: boolean;
}

interface TableSummary {
    table: GameTable;
    seats: Seat[];
}

const FORMATS = ['any', 'commander', 'brawl', 'standard', 'modern', 'pauper', 'casual'] as const;

const inputClass =
    'w-full rounded-md border border-line bg-void px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none';

/** Only the seats that hold a person or the bot are shown; the rest are open. */
function summarize(table: GameTable): TableSummary {
    const seats = (table.seats ?? []).filter(seatFilled).map((seat) => ({
        name: seat.is_bot ? (seat.owner_name ?? 'Bot') : (seat.owner_name ?? 'Player'),
        isBot: seat.is_bot,
    }));
    return { table, seats };
}

const BRACKET_CHOICES: [string, string][] = [
    ['1', '1 · Exhibition'],
    ['2', '2 · Core'],
    ['3', '3 · Upgraded'],
    ['4', '4 · Optimized'],
    ['5', '5 · cEDH'],
];

export default function LobbyIndex() {
    usePageTitle('Play — ManaForge');
    const navigate = useNavigate();
    const { user, showToast } = useSession();
    const tables = useApi<{ tables: GameTable[] }>('/api/tables');
    // A table opened, filled or closed by someone else shows up without a refresh.
    useTableEvents(tables.reload);
    const decks = useApi<{ decks: DeckSummary[] }>(user ? '/api/decks' : null);
    const myDecks = useMemo<Deck[]>(() => (decks.data?.decks ?? []).map((item) => item.deck), [decks.data]);
    const tableList = tables.data?.tables ?? [];

    const [showHostModal, setShowHostModal] = useState(false);
    const [showPlayBlade, setShowPlayBlade] = useState(false);
    const [bladeFormat, setBladeFormat] = useState<string>('commander');
    const [bladeDeckId, setBladeDeckId] = useState<number | null>(() => {
        try {
            const raw = localStorage.getItem('manaforge:last_deck_id');
            return raw ? Number(raw) : null;
        } catch {
            return null;
        }
    });
    const [format, setFormat] = useState<(typeof FORMATS)[number]>('any');
    const [query, setQuery] = useState('');
    const [onlyMine, setOnlyMine] = useState(false);

    const hostForm = useForm({
        name: 'Casual Commander Table',
        format: 'commander',
        players: '2',
        deck_id: '',
        bracket_min: '1',
        bracket_max: '5',
        max_deck_price: '',
        clock_seconds: '0',
    });

    // A table takes decks of its own format only, so every deck list below shows just that format.
    const decksOf = (deckFormat: string) => myDecks.filter((d) => d.format.toLowerCase() === deckFormat);
    const hostDecks = decksOf(hostForm.data.format);
    const bladeDecks = decksOf(bladeFormat);
    const bladeDeck = bladeDecks.find((d) => d.id === bladeDeckId) ?? bladeDecks[0] ?? null;

    const openHostModal = () => {
        const kept = hostDecks.some((d) => String(d.id) === hostForm.data.deck_id);
        hostForm.setData('deck_id', kept ? hostForm.data.deck_id : String(hostDecks[0]?.id ?? ''));
        setShowHostModal(true);
    };

    const chooseHostFormat = (next: string) => {
        hostForm.setData({ format: next, deck_id: String(decksOf(next)[0]?.id ?? '') });
    };

    const handleHostTable = (e: React.FormEvent) => {
        e.preventDefault();
        const playerDeckId = hostForm.data.deck_id ? Number(hostForm.data.deck_id) : null;
        void hostForm.post<{ table: GameTable }>('/api/tables', {
            body: {
                name: hostForm.data.name,
                format: hostForm.data.format,
                max_players: Number(hostForm.data.players),
                bracket_min: Number(hostForm.data.bracket_min),
                bracket_max: Number(hostForm.data.bracket_max),
                max_deck_price: hostForm.data.max_deck_price ? Number(hostForm.data.max_deck_price) : null,
                clock_seconds: Number(hostForm.data.clock_seconds) || 0,
            },
            onSuccess: ({ table }) => {
                setShowHostModal(false);
                void navigate(`/tables/${table.code}`, { state: { playerDeckId } });
            },
        });
    };

    /** Opens a table for a deck. With no deck given, the last deck played; null opens one with no deck of the person's. */
    const launchQuickPlaytest = (deck?: Deck | null, formatOverride?: string) => {
        const selectedDeck = deck === undefined ? (myDecks.find((d) => d.id === bladeDeckId) ?? myDecks[0]) : deck;
        if (selectedDeck) {
            try {
                localStorage.setItem('manaforge:last_deck_id', String(selectedDeck.id));
            } catch {
                // Ignore storage errors
            }
        }
        api.post<{ table: GameTable }>('/api/tables', {
            name: selectedDeck ? `Play · ${selectedDeck.name}` : 'Instant Playtest',
            format: formatOverride ?? selectedDeck?.format ?? 'commander',
        })
            .then(({ table }) =>
                navigate(`/tables/${table.code}`, { state: { playerDeckId: selectedDeck?.id ?? null } }),
            )
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The table could not be created.')));
    };

    const summaries = useMemo(() => tableList.map(summarize), [tableList]);

    const visible = summaries.filter(({ table }) => {
        if (format !== 'any' && table.format.toLowerCase() !== format) return false;
        if (onlyMine && table.host_user_id !== user?.id) return false;
        if (query) {
            const q = query.toLowerCase();
            if (!table.name.toLowerCase().includes(q) && !table.code.toLowerCase().includes(q)) return false;
        }
        return true;
    });

    const featuredDeck = myDecks.find((d) => d.commander_name) ?? myDecks[0];

    return (
        <AppLayout>
            {/* Title row */}
            <div className="sx-row sx-between">
                <div className="sx-row">
                    <h1 className="sx-h1">Find a table</h1>
                    <span className="sx-muted">{tableList.length} open</span>
                </div>
                <div className="sx-row">
                    <button type="button" onClick={openHostModal} className="sx-btn-s" style={{ width: 150 }}>
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                        Host a table
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowPlayBlade(true)}
                        className="sx-btn-p"
                        style={{ width: 110 }}
                    >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Play
                    </button>
                </div>
            </div>

            {/* Filter toolbar */}
            <div className="sx-row">
                <div className="sx-seg">
                    {FORMATS.map((f) => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => setFormat(f)}
                            className={format === f ? 'on' : undefined}
                        >
                            {f === 'any' ? 'Any' : f.charAt(0).toUpperCase() + f.slice(1)}
                        </button>
                    ))}
                </div>

                <label className="sx-search" style={{ width: 220 }}>
                    <Search className="h-[13px] w-[13px] shrink-0" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Name or code"
                        aria-label="Name or code"
                    />
                </label>

                <span className="sx-grow" />

                {user && (
                    <label className="sx-row sx-toggle-row">
                        Only my tables
                        <button
                            type="button"
                            role="switch"
                            aria-checked={onlyMine}
                            onClick={() => setOnlyMine(!onlyMine)}
                            className={`sx-switch${onlyMine ? ' on' : ''}`}
                        >
                            <i />
                        </button>
                    </label>
                )}
            </div>

            {/* Quick start banners */}
            <div className="sx-banners">
                {featuredDeck ? (
                    <div className="sx-panel sx-feature">
                        {featuredDeck.commander_name && (
                            <img className="sx-feature-art" src={cardArtUrl(featuredDeck.commander_name)} alt="" />
                        )}
                        <div className="sx-feature-fade" />
                        <div className="sx-feature-body">
                            <span className="sx-kick">Continue with</span>
                            <div>
                                <h2 className="sx-h2">{featuredDeck.name}</h2>
                                <div className="sx-row">
                                    <SxPips identity={featuredDeck.color_identity} />
                                    <span className="sx-muted">
                                        {featuredDeck.commander_name ?? featuredDeck.format}
                                    </span>
                                </div>
                            </div>
                            <div className="sx-row">
                                <button
                                    type="button"
                                    onClick={() => launchQuickPlaytest(featuredDeck)}
                                    className="sx-btn-p"
                                    style={{ width: 128 }}
                                >
                                    <Play className="h-3.5 w-3.5 fill-current" />
                                    Playtest
                                </button>
                                <Link to={`/decks/${featuredDeck.id}`} className="sx-link">
                                    Edit deck
                                </Link>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="sx-panel sx-feature group">
                        <div className="sx-feature-body">
                            <span className="sx-kick">Bring your deck</span>
                            <h2 className="sx-h2">Import a deck to start</h2>
                            <div className="sx-row">
                                <Link to="/decks" className="sx-btn-p" style={{ width: 128 }}>
                                    Import a deck
                                </Link>
                            </div>
                        </div>
                        {/* Fanned 3-card sleeve stack on the right */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-4 right-6 hidden h-28 w-36 sm:block"
                        >
                            <div className="absolute right-10 bottom-0 w-16 -rotate-12">
                                <SleeveBack sleeveId="izzet-foundry" compact />
                            </div>
                            <div className="absolute right-5 bottom-1 w-16">
                                <SleeveBack sleeveId="mana-halo" compact />
                            </div>
                            <div className="absolute right-0 bottom-0 w-16 rotate-12">
                                <SleeveBack sleeveId="arcane-gold" compact />
                            </div>
                        </div>
                    </div>
                )}

                <div className="sx-panel sx-solo">
                    <div className="sx-col">
                        <h2 className="sx-h2">Solo Playtest</h2>
                        <div>
                            <button
                                type="button"
                                onClick={() => launchQuickPlaytest()}
                                className="sx-btn-s"
                                style={{ width: 140 }}
                            >
                                Start solo
                            </button>
                        </div>
                    </div>
                    <svg viewBox="0 0 120 120" aria-hidden="true" className="sx-seal">
                        <circle
                            cx="60"
                            cy="60"
                            r="48"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.2"
                            strokeDasharray="6 6"
                        />
                        <circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" strokeWidth="1" />
                        <polygon
                            points="60,14 68,52 106,60 68,68 60,106 52,68 14,60 52,52"
                            fill="currentColor"
                            fillOpacity="0.14"
                            stroke="currentColor"
                            strokeWidth="1.1"
                        />
                        <circle cx="60" cy="60" r="5" fill="currentColor" />
                    </svg>
                </div>
            </div>

            {/* Tables */}
            <span className="sx-section">Open tables</span>

            {tables.error ? (
                <p role="alert" className="sx-muted">
                    {errorMessage(tables.error, 'The tables could not be loaded.')}
                </p>
            ) : tables.loading && visible.length === 0 ? (
                <p className="sx-muted">Loading tables…</p>
            ) : visible.length === 0 ? (
                <div className="sx-panel">
                    <p className="sx-h4">No tables match.</p>
                    <p className="sx-muted">Clear the filters or host one yourself.</p>
                </div>
            ) : (
                <div className="sx-tables">
                    {visible.map(({ table, seats }) => {
                        const openSeats = Math.max(0, table.max_players - seats.length);
                        const botSeats = seats.filter((s) => s.isBot).length;
                        return (
                            <div key={table.id} className="sx-panel sx-tcard">
                                <div className="sx-row sx-between">
                                    <span className="sx-kick capitalize">
                                        {table.format} · {table.starting_life} life
                                        {table.clock_seconds
                                            ? ` · ${Math.round(table.clock_seconds / 60)} min clocks`
                                            : ''}
                                    </span>
                                    <span className="sx-status capitalize">
                                        <i className="sx-dot" />
                                        {table.status}
                                    </span>
                                </div>

                                <h3 className="sx-h3 clip">{table.name}</h3>

                                <div className="sx-row wrap">
                                    {seats.map((seat, idx) => (
                                        <span key={idx} className="sx-seatchip">
                                            {seat.isBot ? (
                                                <Bot className="h-[13px] w-[13px]" />
                                            ) : (
                                                <span className="sx-av sm">{seat.name.charAt(0)}</span>
                                            )}
                                            {seat.name}
                                        </span>
                                    ))}
                                    {openSeats > 0 && (
                                        <span className="sx-muted sx-small">
                                            +{openSeats} open {openSeats === 1 ? 'seat' : 'seats'}
                                        </span>
                                    )}
                                </div>

                                {hasLimits(deckLimits(table)) && (
                                    <p className="sx-muted sx-small sx-row">
                                        <Scale className="h-[13px] w-[13px]" strokeWidth={1.75} />
                                        {limitsLine(deckLimits(table))}
                                    </p>
                                )}

                                <div className="sx-tfoot">
                                    <span className="sx-mono">
                                        {table.code}
                                        {botSeats > 0 ? ` · ${botSeats} ${botSeats === 1 ? 'bot' : 'bots'}` : ''}
                                    </span>
                                    <span className="sx-row">
                                        {table.host_user_id === user?.id && (
                                            <button
                                                type="button"
                                                aria-label={`Close table ${table.code}`}
                                                onClick={() => {
                                                    if (
                                                        !window.confirm(
                                                            'Close this table? It leaves the lobby list. Its past matches stay saved.',
                                                        )
                                                    )
                                                        return;
                                                    api.post(`/api/tables/${encodeURIComponent(table.code)}/close`)
                                                        .then(() => tables.reload())
                                                        .catch((failure: unknown) =>
                                                            showToast(
                                                                errorMessage(failure, 'The table could not be closed.'),
                                                            ),
                                                        );
                                                }}
                                                className="sx-btn-s"
                                            >
                                                <Archive className="h-[13px] w-[13px]" />
                                                Close
                                            </button>
                                        )}
                                        <Link to={`/tables/${table.code}`} className="sx-btn-s">
                                            Open table
                                        </Link>
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {showPlayBlade && (
                <div
                    className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
                    onClick={() => setShowPlayBlade(false)}
                >
                    <aside
                        onClick={(e) => e.stopPropagation()}
                        className="flex h-full w-full max-w-md flex-col border-l border-gold/40 bg-surface-1 shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-line px-5 py-4">
                            <div>
                                <h2 className="font-display text-xl text-gold-soft">Play</h2>
                                <p className="text-xs text-ink-muted">Choose a format and deck to jump right in</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowPlayBlade(false)}
                                aria-label="Close Play Blade"
                                className="rounded p-1.5 text-ink-muted hover:bg-surface-2 hover:text-ink"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
                            <div>
                                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                                    Format
                                </p>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {FORMATS.filter((f) => f !== 'any').map((f) => (
                                        <button
                                            key={f}
                                            type="button"
                                            onClick={() => setBladeFormat(f)}
                                            className={`rounded-md border px-3 py-2 text-xs font-semibold capitalize transition ${
                                                bladeFormat === f
                                                    ? 'border-gold bg-gold-dim text-gold-soft'
                                                    : 'border-line bg-surface-2 text-ink-muted hover:text-ink'
                                            }`}
                                        >
                                            {f}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex flex-1 flex-col">
                                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                                    Select Deck ({bladeDecks.length})
                                </p>
                                {bladeDecks.length === 0 ? (
                                    <p className="rounded border border-dashed border-line p-4 text-xs text-ink-muted">
                                        No <span className="capitalize">{bladeFormat}</span> decks yet. You can still
                                        launch a table and pick a public deck there, or{' '}
                                        <Link to="/decks" className="text-gold underline underline-offset-4">
                                            import or build one
                                        </Link>
                                        .
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2">
                                        {bladeDecks.map((deck) => {
                                            const active = bladeDeck?.id === deck.id;
                                            return (
                                                <button
                                                    key={deck.id}
                                                    type="button"
                                                    onClick={() => setBladeDeckId(deck.id)}
                                                    className={`relative flex items-center gap-3 overflow-hidden rounded-lg border p-3 text-left transition ${
                                                        active
                                                            ? 'border-gold bg-gold-dim/70 shadow-[0_0_18px_rgba(217,178,106,0.2)]'
                                                            : 'border-line bg-surface-2/80 hover:border-line-strong'
                                                    }`}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-sm font-semibold text-ink">
                                                            {deck.name}
                                                        </p>
                                                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                                                            <span className="capitalize">{deck.format}</span>
                                                            {deck.color_identity && (
                                                                <ColorIdentityPips
                                                                    identity={deck.color_identity}
                                                                    size="xs"
                                                                />
                                                            )}
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="border-t border-line bg-surface-2/50 p-4">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowPlayBlade(false);
                                    launchQuickPlaytest(bladeDeck, bladeFormat);
                                }}
                                className="btn-primary flex w-full items-center justify-center gap-2 rounded-md py-3 text-sm font-bold uppercase tracking-wider shadow-[0_6px_24px_rgba(217,178,106,0.35)]"
                            >
                                <Play className="h-4 w-4 fill-current" />
                                Play {bladeFormat}
                            </button>
                        </div>
                    </aside>
                </div>
            )}

            {showHostModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
                    onClick={() => setShowHostModal(false)}
                >
                    <div
                        className="relative w-full max-w-lg rounded-xl border border-line bg-surface-1 p-6 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowHostModal(false)}
                            aria-label="Close"
                            className="absolute right-4 top-4 rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <h2 className="section-title text-base">Host a table</h2>
                        <p className="mt-1 text-sm text-ink-muted">
                            Friends join with an invite link. Empty seats can be filled with bots.
                        </p>

                        <form onSubmit={handleHostTable} className="mt-6 space-y-4">
                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">Name</span>
                                <input
                                    type="text"
                                    required
                                    value={hostForm.data.name}
                                    onChange={(e) => hostForm.setData('name', e.target.value)}
                                    className={inputClass}
                                />
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">Format</span>
                                <CustomSelect
                                    value={String(hostForm.data.format)}
                                    onChange={(v) => chooseHostFormat(v)}
                                    options={[
                                        { value: 'commander', label: 'Commander (40 life)' },
                                        { value: 'brawl', label: 'Brawl (40 life)' },
                                        { value: 'standard', label: 'Standard (20 life)' },
                                        { value: 'modern', label: 'Modern (20 life)' },
                                        { value: 'pauper', label: 'Pauper (20 life)' },
                                        { value: 'casual', label: 'Casual (20 life)' },
                                    ]}
                                />
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">Seats</span>
                                <CustomSelect
                                    value={String(hostForm.data.players)}
                                    onChange={(v) => hostForm.setData('players', v)}
                                    options={[
                                        { value: '2', label: '2 players' },
                                        { value: '3', label: '3 players' },
                                        { value: '4', label: '4 players' },
                                    ]}
                                />
                            </label>

                            <fieldset className="grid grid-cols-3 gap-3">
                                <legend className="mb-1.5 text-sm font-medium text-ink-muted">
                                    Decks allowed <span className="text-xs text-ink-faint">(bracket and value)</span>
                                </legend>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">Lowest bracket</span>
                                    <CustomSelect
                                        value={String(hostForm.data.bracket_min)}
                                        onChange={(v) => {
                                            hostForm.setData('bracket_min', v);
                                            if (Number(v) > Number(hostForm.data.bracket_max)) {
                                                hostForm.setData('bracket_max', v);
                                            }
                                        }}
                                        options={BRACKET_CHOICES.map(([value, label]) => ({
                                            value: String(value),
                                            label: String(label),
                                        }))}
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">Highest bracket</span>
                                    <CustomSelect
                                        value={String(hostForm.data.bracket_max)}
                                        onChange={(v) => {
                                            hostForm.setData('bracket_max', v);
                                            if (Number(v) < Number(hostForm.data.bracket_min)) {
                                                hostForm.setData('bracket_min', v);
                                            }
                                        }}
                                        options={BRACKET_CHOICES.map(([value, label]) => ({
                                            value: String(value),
                                            label: String(label),
                                        }))}
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">Max deck value ($)</span>
                                    <input
                                        type="number"
                                        min={1}
                                        max={100000}
                                        placeholder="Any"
                                        value={hostForm.data.max_deck_price}
                                        onChange={(e) => hostForm.setData('max_deck_price', e.target.value)}
                                        className={inputClass}
                                    />
                                </label>
                            </fieldset>

                            <label className="block">
                                <span className="mb-1 block text-xs text-ink-faint">
                                    Time bank per player (seconds)
                                </span>
                                <input
                                    type="number"
                                    min={0}
                                    max={3600}
                                    step={60}
                                    value={hostForm.data.clock_seconds}
                                    onChange={(e) => hostForm.setData('clock_seconds', e.target.value)}
                                    className={inputClass}
                                />
                                <span className="mt-1 block text-xs text-ink-faint">
                                    0 is no clock. Each person's thinking time drains only while they owe a decision;
                                    running out loses the game.
                                </span>
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">Deck</span>
                                {hostDecks.length > 0 ? (
                                    <CustomSelect
                                        value={String(hostForm.data.deck_id)}
                                        onChange={(v) => hostForm.setData('deck_id', v)}
                                        options={hostDecks.map((d) => ({ value: String(d.id), label: String(d.name) }))}
                                    />
                                ) : (
                                    <span className="text-sm text-ink-muted">
                                        No <span className="capitalize">{hostForm.data.format}</span> decks yet. Pick a
                                        public deck at the table, or{' '}
                                        <Link to="/decks" className="text-gold underline underline-offset-4">
                                            import or build one
                                        </Link>
                                        .
                                    </span>
                                )}
                            </label>

                            {hostForm.errors._form && (
                                <p role="alert" className="text-xs text-danger">
                                    {hostForm.errors._form}
                                </p>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowHostModal(false)}
                                    className="rounded-full px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={hostForm.processing}
                                    className="btn-primary rounded px-5 py-2 text-sm font-semibold"
                                >
                                    {hostForm.processing ? 'Creating…' : 'Create table'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
