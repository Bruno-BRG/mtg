import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Archive, Bot, Play, Plus, Search, X, Scale } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { api, errorMessage } from '../../lib/api';
import { deckLimits, hasLimits, limitsLine } from '../../lib/tableRules';
import { AvatarMark } from '../../components/AvatarMark';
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
    const seats = (table.seats ?? [])
        .filter(seatFilled)
        .map((seat) => ({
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

    const openHostModal = () => {
        hostForm.setData('deck_id', hostForm.data.deck_id || String(myDecks[0]?.id ?? ''));
        setShowHostModal(true);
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

    const launchQuickPlaytest = (deck?: Deck) => {
        const selectedDeck = deck ?? myDecks[0];
        api.post<{ table: GameTable }>('/api/tables', {
            name: deck ? `Playtest · ${deck.name}` : 'Instant Playtest',
            format: selectedDeck?.format ?? 'commander',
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
                        onClick={() => launchQuickPlaytest()}
                        className="btn-secondary inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-medium"
                    >
                        <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Play solo
                    </button>
                    <button
                        type="button"
                        onClick={openHostModal}
                        className="btn-primary inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold"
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
                    <div className="flex min-h-40 flex-col justify-center gap-3 rounded-xl border border-line bg-surface-1/90 p-6">
                        <p className="section-title text-[11px] text-gold">Get started</p>
                        <h2 className="text-2xl text-ink">Bring your deck</h2>
                        <p className="text-sm text-ink-muted">
                            Import a list from Moxfield or Archidekt and play it here.
                        </p>
                        <Link to="/decks" className="btn-primary self-start rounded px-4 py-1.5 text-sm font-semibold">
                            Import a deck
                        </Link>
                    </div>
                )}

                <div className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface-1/90 p-6">
                    <div>
                        <p className="section-title text-[11px] text-ink-faint">Goldfish</p>
                        <h2 className="mt-2 text-xl text-ink">Test an opening hand</h2>
                        <p className="mt-1 text-sm text-ink-muted">
                            One match against a bot. Mulligan, play lands, cast your commander.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => launchQuickPlaytest()}
                        className="btn-secondary self-start rounded px-4 py-1.5 text-sm font-medium"
                    >
                        Start solo
                    </button>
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
                                className="group flex flex-col gap-4 rounded-xl border border-line bg-surface-1/90 p-5 transition-colors hover:border-line-strong"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex -space-x-2">
                                        {seats.map((seat, idx) => (
                                            <span
                                                key={idx}
                                                title={seat.name}
                                                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface-1 bg-surface-3 text-xs"
                                                style={{ boxShadow: 'inset 0 0 0 1.5px #52525b' }}
                                            >
                                                <AvatarMark className="h-3.5 w-3.5" />
                                            </span>
                                        ))}
                                        {Array.from({ length: openSeats }).map((_, idx) => (
                                            <span
                                                key={`open-${idx}`}
                                                className="h-7 w-7 rounded-full border-2 border-dashed border-line-strong bg-surface-1"
                                            />
                                        ))}
                                    </div>
                                    <span className="chip">
                                        <span className="h-1.5 w-1.5 rounded-full bg-ready" />
                                        {table.status}
                                    </span>
                                </div>

                                <div className="min-w-0">
                                    <h3 className="font-display text-lg capitalize text-ink">{table.format}</h3>
                                    <p className="truncate text-sm text-ink-muted">{table.name}</p>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    <span className="chip">{table.starting_life} life</span>
                                    <span className="chip">{table.max_players} players</span>
                                    {hasLimits(deckLimits(table)) && (
                                        <span className="chip" title="Decks this table accepts">
                                            <Scale className="h-3 w-3" strokeWidth={1.75} />
                                            {limitsLine(deckLimits(table))}
                                        </span>
                                    )}
                                    {botSeats > 0 && (
                                        <span className="chip">
                                            <Bot className="h-3 w-3" strokeWidth={1.75} />
                                            {botSeats} {botSeats === 1 ? 'bot' : 'bots'}
                                        </span>
                                    )}
                                </div>

                                <div className="mt-auto flex items-center justify-between border-t border-line pt-4">
                                    <span className="font-mono text-xs text-ink-faint">{table.code}</span>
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
                                                className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] text-ink-muted transition-colors hover:text-danger"
                                            >
                                                <Archive size={14} /> Close
                                            </button>
                                        )}
                                        <Link
                                            to={`/tables/${table.code}`}
                                            className="btn-secondary rounded px-4 py-1.5 text-[13px] font-medium group-hover:border-gold/60"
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
                                    onChange={(e) => hostForm.setData('format', e.target.value)}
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
                                {myDecks.length > 0 ? (
                                    <select
                                        value={hostForm.data.deck_id}
                                        onChange={(e) => hostForm.setData('deck_id', e.target.value)}
                                        className={inputClass}
                                    >
                                        {myDecks.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.name} ({d.format})
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <span className="text-sm text-ink-muted">
                                        Import a deck first.{' '}
                                        <Link to="/decks" className="text-gold underline underline-offset-4">
                                            Open decks
                                        </Link>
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
