import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Archive, Bot, Play, Plus, Search, X, Scale } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { api, errorMessage } from '../../lib/api';
import { deckLimits, hasLimits, limitsLine } from '../../lib/tableRules';
import { AvatarMark } from '../../components/AvatarMark';
import { SleeveBack } from '../../components/SleeveBack';
import { cardArtUrl } from '../../lib/cardArt';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { useApi, usePageTitle } from '../../lib/useApi';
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
    const backdrop = featuredDeck?.commander_name ? cardArtUrl(featuredDeck.commander_name) : null;

    return (
        <AppLayout backdropArt={backdrop}>
            {/* Title row */}
            <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex items-baseline gap-3">
                    <h1 className="page-title">Find a table</h1>
                    <span className="text-sm text-ink-faint">{tableList.length} open</span>
                </div>
                <div className="ml-auto flex gap-2">
                    <button
                        type="button"
                        onClick={() => setShowPlayBlade(true)}
                        className="btn-primary inline-flex items-center gap-2 rounded px-5 py-2 text-sm font-bold shadow-[0_0_20px_rgba(217,178,106,0.3)]"
                    >
                        <Play className="h-4 w-4 fill-current" />
                        Play
                    </button>
                    <button
                        type="button"
                        onClick={openHostModal}
                        className="btn-secondary inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-medium"
                    >
                        <Plus className="h-4 w-4" strokeWidth={2} />
                        Host a table
                    </button>
                </div>
            </div>

            {/* Filter toolbar */}
            <div className="mb-8 flex flex-wrap items-center gap-2">
                <div className="flex rounded-full border border-line bg-surface-1/80 p-0.5">
                    {FORMATS.map((f) => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => setFormat(f)}
                            className={`rounded-full px-3 py-1 text-[13px] capitalize transition-colors ${
                                format === f ? 'bg-surface-3 text-ink' : 'text-ink-muted hover:text-ink'
                            }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>

                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Name or code"
                        className="w-48 rounded-full border border-line bg-surface-1/80 py-1.5 pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                    />
                </div>

                {user && (
                    <label className="ml-auto flex cursor-pointer items-center gap-2 text-[13px] text-ink-muted">
                        Only my tables
                        <button
                            type="button"
                            role="switch"
                            aria-checked={onlyMine}
                            onClick={() => setOnlyMine(!onlyMine)}
                            className={`relative h-5 w-9 rounded-full transition-colors ${onlyMine ? 'bg-gold' : 'bg-surface-3'}`}
                        >
                            <span
                                className={`absolute top-0.5 h-4 w-4 rounded-full bg-ink transition-transform ${
                                    onlyMine ? 'translate-x-4' : 'translate-x-0.5'
                                }`}
                            />
                        </button>
                    </label>
                )}
            </div>

            {/* Quick start banners */}
            <div className="mb-10 grid gap-4 lg:grid-cols-[3fr_2fr]">
                {featuredDeck ? (
                    <div className="relative overflow-hidden rounded-xl border border-line bg-surface-1/90">
                        {featuredDeck.commander_name && (
                            <img
                                src={cardArtUrl(featuredDeck.commander_name)}
                                alt=""
                                className="absolute inset-y-0 right-0 h-full w-3/5 object-cover"
                            />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-r from-surface-1 from-40% to-transparent" />
                        <div className="relative flex h-full min-h-40 flex-col justify-center gap-3 p-6">
                            <p className="section-title text-[11px] text-gold">Continue with</p>
                            <div>
                                <h2 className="text-2xl text-ink">{featuredDeck.name}</h2>
                                <div className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
                                    <ColorIdentityPips identity={featuredDeck.color_identity} size="sm" />
                                    <span>{featuredDeck.commander_name ?? featuredDeck.format}</span>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => launchQuickPlaytest(featuredDeck)}
                                    className="btn-primary rounded px-4 py-1.5 text-sm font-semibold"
                                >
                                    Playtest
                                </button>
                                <Link
                                    to={`/decks/${featuredDeck.id}`}
                                    className="rounded-full px-3 py-1.5 text-sm font-medium text-ink-muted hover:text-ink"
                                >
                                    Edit deck
                                </Link>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="rune-frame group relative flex min-h-40 items-center justify-between overflow-hidden rounded-xl border border-line bg-surface-1/80 p-6 transition-colors hover:border-gold/60">
                        <div className="relative z-10 flex flex-col items-start gap-4">
                            <h2 className="font-display text-2xl tracking-wide text-ink">Bring your deck</h2>
                            <Link to="/decks" className="btn-primary rounded px-5 py-2 text-sm font-semibold">
                                Import a deck
                            </Link>
                        </div>
                        {/* Fanned 3-card sleeve stack that spreads open on hover */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none relative mr-4 hidden h-28 w-36 shrink-0 sm:block"
                        >
                            <div className="absolute right-10 bottom-0 w-16 -rotate-12 transition-transform duration-300 group-hover:-translate-x-2 group-hover:-rotate-[18deg]">
                                <SleeveBack sleeveId="izzet-foundry" compact />
                            </div>
                            <div className="absolute right-5 bottom-1 w-16 rotate-0 transition-transform duration-300 group-hover:-translate-y-1.5">
                                <SleeveBack sleeveId="mana-halo" compact />
                            </div>
                            <div className="absolute right-0 bottom-0 w-16 rotate-12 transition-transform duration-300 group-hover:translate-x-2 group-hover:rotate-[18deg]">
                                <SleeveBack sleeveId="arcane-gold" compact />
                            </div>
                        </div>
                    </div>
                )}

                <div className="rune-frame group relative flex min-h-40 items-center justify-between overflow-hidden rounded-xl border border-line bg-surface-1/80 p-6 transition-colors hover:border-gold/60">
                    <div className="relative z-10 flex flex-col items-start gap-4">
                        <h2 className="font-display text-xl tracking-wide text-ink">Solo Playtest</h2>
                        <button
                            type="button"
                            onClick={() => launchQuickPlaytest()}
                            className="btn-secondary rounded px-5 py-2 text-sm font-medium group-hover:border-gold/70 group-hover:text-gold-soft"
                        >
                            Start solo
                        </button>
                    </div>
                    {/* Rotating arcane duel seal on the right */}
                    <svg
                        viewBox="0 0 120 120"
                        aria-hidden="true"
                        className="pointer-events-none mr-2 hidden h-28 w-28 shrink-0 text-gold opacity-45 transition-all duration-500 group-hover:rotate-45 group-hover:opacity-80 sm:block"
                    >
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
            <h2 className="section-title mb-4">Open tables</h2>

            {tables.error ? (
                <p role="alert" className="py-14 text-center text-sm text-danger">
                    {errorMessage(tables.error, 'The tables could not be loaded.')}
                </p>
            ) : tables.loading && visible.length === 0 ? (
                <p className="py-14 text-center text-sm text-ink-muted">Loading tables…</p>
            ) : visible.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line px-6 py-14 text-center">
                    <p className="text-sm font-medium text-ink">No tables match.</p>
                    <p className="mt-1 text-sm text-ink-muted">Clear the filters or host one yourself.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {visible.map(({ table, seats }) => {
                        const openSeats = Math.max(0, table.max_players - seats.length);
                        const botSeats = seats.filter((s) => s.isBot).length;
                        return (
                            <div
                                key={table.id}
                                className="rune-frame group flex flex-col justify-between gap-4 rounded-md border border-line bg-surface-1 p-5 transition-colors hover:bg-surface-2/80"
                            >
                                <div className="flex flex-col gap-3">
                                    <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em] text-ink-faint">
                                        <span className="font-semibold text-gold-soft">
                                            {table.format} · {table.starting_life} life
                                        </span>
                                        <span className="flex items-center gap-1.5 normal-case tracking-normal text-ink-muted">
                                            <span className="h-1.5 w-1.5 rounded-full bg-ready" />
                                            {table.status}
                                        </span>
                                    </div>

                                    <h3 className="truncate font-display text-lg font-semibold tracking-wide text-ink">
                                        {table.name}
                                    </h3>

                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                                        {seats.map((seat, idx) => (
                                            <span key={idx} className="inline-flex items-center gap-1.5 text-ink">
                                                {seat.isBot ? (
                                                    <Bot className="h-3.5 w-3.5 text-ink-faint" />
                                                ) : (
                                                    <AvatarMark className="h-3.5 w-3.5 text-gold" />
                                                )}
                                                <span className="max-w-[110px] truncate">{seat.name}</span>
                                            </span>
                                        ))}
                                        {openSeats > 0 && (
                                            <span className="text-ink-faint">
                                                +{openSeats} open {openSeats === 1 ? 'seat' : 'seats'}
                                            </span>
                                        )}
                                    </div>

                                    {hasLimits(deckLimits(table)) && (
                                        <p className="flex items-center gap-1.5 text-xs text-ink-faint">
                                            <Scale className="h-3.5 w-3.5" strokeWidth={1.75} />
                                            {limitsLine(deckLimits(table))}
                                        </p>
                                    )}
                                </div>

                                <div className="flex items-center justify-between border-t border-line pt-3.5">
                                    <span className="font-mono text-xs text-ink-faint">
                                        {table.code}
                                        {botSeats > 0 ? ` · ${botSeats} ${botSeats === 1 ? 'bot' : 'bots'}` : ''}
                                    </span>
                                    <div className="flex items-center gap-2">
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
                                                className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-ink-muted transition-colors hover:text-danger"
                                            >
                                                <Archive size={13} /> Close
                                            </button>
                                        )}
                                        <Link
                                            to={`/tables/${table.code}`}
                                            className="btn-secondary rounded px-4 py-1.5 text-xs font-semibold uppercase tracking-wider group-hover:border-gold/70 group-hover:text-gold-soft"
                                        >
                                            Open table
                                        </Link>
                                    </div>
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
                                <select
                                    value={hostForm.data.format}
                                    onChange={(e) => chooseHostFormat(e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="commander">Commander (40 life)</option>
                                    <option value="brawl">Brawl (40 life)</option>
                                    <option value="standard">Standard (20 life)</option>
                                    <option value="modern">Modern (20 life)</option>
                                    <option value="pauper">Pauper (20 life)</option>
                                    <option value="casual">Casual (20 life)</option>
                                </select>
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">Seats</span>
                                <select
                                    value={hostForm.data.players}
                                    onChange={(e) => hostForm.setData('players', e.target.value)}
                                    className={inputClass}
                                >
                                    <option value="2">2 players</option>
                                    <option value="3">3 players</option>
                                    <option value="4">4 players</option>
                                </select>
                            </label>

                            <fieldset className="grid grid-cols-3 gap-3">
                                <legend className="mb-1.5 text-sm font-medium text-ink-muted">
                                    Decks allowed <span className="text-xs text-ink-faint">(bracket and value)</span>
                                </legend>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">Lowest bracket</span>
                                    <select
                                        value={hostForm.data.bracket_min}
                                        onChange={(e) => {
                                            hostForm.setData('bracket_min', e.target.value);
                                            if (Number(e.target.value) > Number(hostForm.data.bracket_max)) {
                                                hostForm.setData('bracket_max', e.target.value);
                                            }
                                        }}
                                        className={inputClass}
                                    >
                                        {BRACKET_CHOICES.map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">Highest bracket</span>
                                    <select
                                        value={hostForm.data.bracket_max}
                                        onChange={(e) => {
                                            hostForm.setData('bracket_max', e.target.value);
                                            if (Number(e.target.value) < Number(hostForm.data.bracket_min)) {
                                                hostForm.setData('bracket_min', e.target.value);
                                            }
                                        }}
                                        className={inputClass}
                                    >
                                        {BRACKET_CHOICES.map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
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
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">Deck</span>
                                {hostDecks.length > 0 ? (
                                    <select
                                        value={hostForm.data.deck_id}
                                        onChange={(e) => hostForm.setData('deck_id', e.target.value)}
                                        className={inputClass}
                                    >
                                        {hostDecks.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.name}
                                            </option>
                                        ))}
                                    </select>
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
