import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Archive, ArrowLeft, Bot, Copy, RefreshCw, Swords, UserPlus, UserRound } from 'lucide-react';
import { api, ApiError, errorMessage } from '../../lib/api';
import { analyzeDeck } from '../../lib/deckAnalytics';
import { useApi } from '../../lib/useApi';
import { BOT_LEVELS, seatFilled, type BotLevel, type MatchView, type Seat } from '../../types/match';
import type { DeckDetail, DeckSummary, GameTable, LastMatch } from '../../types/mtg';
import { ColorIdentityPips, ManaPip } from '../ManaSymbols';
import { ProxyCard } from '../ProxyCard';
import { TiltCard } from '../TiltCard';

const CURVE_LABELS = ['0', '1', '2', '3', '4', '5', '6', '7+'];
const MANA_TYPES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' } as const;

type StartProblem = { kind: 'unresolved'; cards: string[] } | { kind: 'engine' } | { kind: 'message'; text: string };

function startProblem(failure: unknown): StartProblem {
    if (failure instanceof ApiError) {
        if (failure.status === 503) return { kind: 'engine' };
        if (failure.status === 422 && failure.unresolved.length > 0) {
            return { kind: 'unresolved', cards: failure.unresolved };
        }
    }
    return { kind: 'message', text: errorMessage(failure, 'The match could not be started.') };
}

interface DeckOption {
    id: number;
    name: string;
}

/** The deck choices for a seat, including the seat's own deck when it is not one of the choices (a public deck). */
function optionsFor(choices: DeckOption[], seat: Seat): DeckOption[] {
    if (seat.deck_id === null || choices.some((deck) => deck.id === seat.deck_id)) return choices;
    return [{ id: seat.deck_id, name: seat.deck_name ?? `Deck ${seat.deck_id}` }, ...choices];
}

/** The line under the table's name that says how its last match ended. */
function lastMatchLine(last: LastMatch, viewerSeat: number | null): string {
    if (last.status === 'error') return 'The last match stopped on a server error.';
    if (last.winner_seat === null) return 'The last match ended in a draw.';
    if (last.winner_seat === viewerSeat) return 'You won the last match.';
    return `${last.winner_name ?? 'A player'} won the last match.`;
}

interface TableReadyRoomProps {
    table: GameTable;
    seats: Seat[];
    hostUserId: number | null;
    /** How the table's previous match ended, if one has. */
    lastMatch: LastMatch | null;
    /** The invite token. The API sends it to the host only. */
    inviteToken: string | null;
    viewerId: number | null;
    /** Set when an invite link could not seat the viewer. */
    joinError: string | null;
    /** Deck handed over from the lobby or deck page; it becomes the default deck of the viewer's seat. */
    initialPlayerDeckId: number | null;
    /** Reloads the table after a seat, deck or invite change. */
    onChanged: () => void;
    onStarted: (match: MatchView) => void;
}

/**
 * Before the match starts. The host fills the seats with friends (through invite links) or the Forge bot,
 * every seat chooses its deck, and the host starts the match once every seat is filled and has a deck.
 */
export function TableReadyRoom({
    table,
    seats,
    hostUserId,
    lastMatch,
    inviteToken,
    viewerId,
    joinError,
    initialPlayerDeckId,
    onChanged,
    onStarted,
}: TableReadyRoomProps) {
    const isHost = viewerId !== null && viewerId === hostUserId;
    const viewerSeat = seats.find((seat) => viewerId !== null && seat.user_id === viewerId) ?? null;
    const viewerSeatNumber = viewerSeat?.seat ?? null;
    const tablePath = `/api/tables/${encodeURIComponent(table.code)}`;

    const ownDecks = useApi<{ decks: DeckSummary[] }>(viewerSeat !== null ? '/api/decks' : null);
    const publicDecks = useApi<{ decks: DeckSummary[] }>(viewerSeat !== null ? '/api/decks?scope=public' : null);
    const handedOver = useApi<DeckDetail>(initialPlayerDeckId !== null ? `/api/decks/${initialPlayerDeckId}` : null);
    // A seat can use its occupant's own deck, any public deck, or the deck handed over from the lobby.
    const offered = new Map<number, DeckOption>();
    const handedOverDeck = handedOver.data?.deck;
    if (handedOverDeck) offered.set(handedOverDeck.id, { id: handedOverDeck.id, name: handedOverDeck.name });
    for (const entry of ownDecks.data?.decks ?? []) {
        offered.set(entry.deck.id, { id: entry.deck.id, name: entry.deck.name });
    }
    for (const entry of publicDecks.data?.decks ?? []) {
        // Other players' decks are offered only in this table's format; a match refuses a deck that breaks its own format.
        if (entry.deck.format === table.format && !offered.has(entry.deck.id)) {
            offered.set(entry.deck.id, { id: entry.deck.id, name: `${entry.deck.name} · ${entry.owner_name}` });
        }
    }
    const choices: DeckOption[] = [...offered.values()];
    // Only the viewer's own decks are chosen for them automatically; other decks are picked on purpose.
    const ownDeckId = ownDecks.data?.decks[0]?.deck.id ?? null;
    const defaultDeckId = initialPlayerDeckId ?? ownDeckId;

    const analysisDeckId = viewerSeat?.deck_id ?? null;
    const analysis = useApi<DeckDetail>(analysisDeckId !== null ? `/api/decks/${analysisDeckId}` : null);

    const [busy, setBusy] = useState(false);
    const [starting, setStarting] = useState(false);
    const [problem, setProblem] = useState<StartProblem | null>(null);
    const [copied, setCopied] = useState(false);
    const defaulted = useRef(new Set<string>());
    const navigate = useNavigate();

    async function run(action: () => Promise<unknown>, fallback: string) {
        setBusy(true);
        setProblem(null);
        try {
            await action();
            onChanged();
        } catch (failure) {
            setProblem({ kind: 'message', text: errorMessage(failure, fallback) });
        } finally {
            setBusy(false);
        }
    }

    /** The host closes the table: it leaves the lobby list, and the lobby is where the host goes next. */
    async function closeTable() {
        if (!window.confirm('Close this table? It leaves the lobby list. Its past matches stay saved.')) return;
        setBusy(true);
        setProblem(null);
        try {
            await api.post(`${tablePath}/close`);
            navigate('/');
        } catch (failure) {
            setProblem({ kind: 'message', text: errorMessage(failure, 'The table could not be closed.') });
            setBusy(false);
        }
    }

    function chooseDeck(seat: number, deckId: number) {
        return run(
            () => api.put(`${tablePath}/seats/${seat}/deck`, { deck_id: deckId }),
            'That deck could not be chosen for this seat.',
        );
    }

    // A filled seat that has no deck yet gets the default deck once: the viewer's own seat, and the bots the host fills.
    useEffect(() => {
        if (defaultDeckId === null) return;
        for (const seat of seats) {
            const mine = viewerSeatNumber === seat.seat;
            if (seat.deck_id !== null || !(mine || (isHost && seat.is_bot))) continue;
            const key = `${seat.seat}:${seat.user_id ?? 'bot'}`;
            if (defaulted.current.has(key)) continue;
            defaulted.current.add(key);
            void chooseDeck(seat.seat, defaultDeckId);
        }
    }, [seats, defaultDeckId, viewerSeatNumber, isHost]);

    const inviteUrl = inviteToken
        ? `${window.location.origin}/tables/${table.code}?invite=${encodeURIComponent(inviteToken)}`
        : null;

    async function copyInvite() {
        if (!inviteUrl) return;
        try {
            await navigator.clipboard.writeText(inviteUrl);
            setCopied(true);
        } catch {
            setProblem({
                kind: 'message',
                text: 'The browser would not copy the link. Select it and copy it by hand.',
            });
        }
    }

    const filled = seats.filter(seatFilled).length;
    const ready = seats.length > 0 && seats.every((seat) => seatFilled(seat) && seat.deck_id !== null);
    const canStart = isHost && ready && !starting;

    async function startMatch() {
        setStarting(true);
        setProblem(null);
        try {
            const body = await api.post<{ match: MatchView }>(`${tablePath}/start`);
            onStarted(body.match);
        } catch (failure) {
            setProblem(startProblem(failure));
        } finally {
            setStarting(false);
        }
    }

    const subtitle = isHost
        ? 'Fill every seat with a friend or a bot, pick the decks, then ready up.'
        : viewerSeat
          ? 'Pick your deck. The host starts the match once every seat is ready.'
          : 'Ask the host for an invite link to take an open seat.';

    return (
        <div className="ready-room text-ink">
            <header className="ready-header">
                <Link to="/" className="flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
                    <ArrowLeft size={16} /> Lobby
                </Link>
                <span className="text-sm capitalize text-ink-muted">{table.format}</span>
            </header>
            <main className="ready-main">
                <div className="mb-5">
                    <h1 className="font-display text-4xl leading-tight">{table.name}</h1>
                    <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
                    {lastMatch && <p className="mt-1 text-sm text-ink">{lastMatchLine(lastMatch, viewerSeatNumber)}</p>}
                    <p className="mt-1 font-mono text-[11px] text-ink-faint">Code: {table.code}</p>
                </div>

                {joinError && (
                    <p
                        role="alert"
                        className="mb-4 rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-3 text-xs text-ink"
                    >
                        {joinError}
                    </p>
                )}

                {isHost && inviteUrl && (
                    <section
                        aria-label="Invite link"
                        className="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface-1 px-4 py-3"
                    >
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-ink">Invite a friend</p>
                            <p className="text-xs text-ink-muted">Whoever opens this link takes the first open seat.</p>
                        </div>
                        <input
                            readOnly
                            value={inviteUrl}
                            onFocus={(event) => event.currentTarget.select()}
                            aria-label="Invite link address"
                            className="min-w-[14rem] flex-[2] rounded border border-line bg-void px-2.5 py-1.5 font-mono text-xs text-ink"
                        />
                        <div className="flex gap-2">
                            <SeatButton onClick={() => void copyInvite()}>
                                <Copy className="h-3 w-3" /> {copied ? 'Copied' : 'Copy link'}
                            </SeatButton>
                            <SeatButton
                                disabled={busy}
                                onClick={() => {
                                    setCopied(false);
                                    void run(
                                        () => api.post(`${tablePath}/invite`),
                                        'The invite link could not be made.',
                                    );
                                }}
                            >
                                <RefreshCw className="h-3 w-3" /> New link
                            </SeatButton>
                        </div>
                    </section>
                )}

                <ul className="ready-seats" aria-label="Table seats">
                    {seats.map((seat) => {
                        const mine = viewerSeatNumber === seat.seat;
                        const person = seat.user_id !== null;
                        const open = !seatFilled(seat);
                        const canPick = mine || (isHost && seat.is_bot);
                        const title = seat.is_bot
                            ? 'Forge bot'
                            : person
                              ? mine
                                  ? 'You'
                                  : (seat.owner_name ?? 'Player')
                              : 'Open seat';
                        const icon = seat.is_bot ? (
                            <Bot size={16} className="text-ink-faint" />
                        ) : open ? (
                            <UserPlus size={16} className="text-ink-faint" />
                        ) : (
                            <UserRound size={16} className="text-gold" />
                        );
                        return (
                            <li key={seat.seat} className={open ? 'flex-wrap opacity-75' : 'flex-wrap'}>
                                {icon}
                                <div className="min-w-0 flex-1">
                                    <strong className="block truncate">{title}</strong>
                                    {!canPick && (
                                        <small>
                                            {open ? 'Waiting for a player' : (seat.deck_name ?? 'No deck yet')}
                                            {seat.is_bot && seat.bot_level && ` · ${LEVEL_NAMES[seat.bot_level]}`}
                                        </small>
                                    )}
                                </div>
                                <div className="flex w-full flex-wrap items-center justify-end gap-1.5">
                                    {isHost && seat.is_bot && (
                                        <LevelSelect
                                            label={`Level for ${title} in seat ${seat.seat + 1}`}
                                            value={seat.bot_level ?? 'medium'}
                                            disabled={busy}
                                            onChange={(level) =>
                                                void run(
                                                    () => api.post(`${tablePath}/seats/${seat.seat}/bot`, { level }),
                                                    'The bot level could not be changed.',
                                                )
                                            }
                                        />
                                    )}
                                    {canPick && (
                                        <DeckSelect
                                            label={`Deck for ${title}`}
                                            value={seat.deck_id}
                                            options={optionsFor(choices, seat)}
                                            disabled={busy}
                                            onChange={(deckId) => void chooseDeck(seat.seat, deckId)}
                                        />
                                    )}
                                    {isHost && open && (
                                        <SeatButton
                                            disabled={busy}
                                            onClick={() =>
                                                void run(
                                                    () => api.post(`${tablePath}/seats/${seat.seat}/bot`),
                                                    'The seat could not be filled.',
                                                )
                                            }
                                        >
                                            Fill with bot
                                        </SeatButton>
                                    )}
                                    {isHost && !open && !mine && seat.seat !== 0 && (
                                        <SeatButton
                                            disabled={busy}
                                            onClick={() =>
                                                void run(
                                                    () => api.del(`${tablePath}/seats/${seat.seat}`),
                                                    'The seat could not be emptied.',
                                                )
                                            }
                                        >
                                            Remove
                                        </SeatButton>
                                    )}
                                    {mine && seat.seat !== 0 && (
                                        <SeatButton
                                            disabled={busy}
                                            onClick={() =>
                                                void run(
                                                    () => api.del(`${tablePath}/seats/${seat.seat}`),
                                                    'You could not leave this seat.',
                                                )
                                            }
                                        >
                                            Leave seat
                                        </SeatButton>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>

                <section className="ready-deck" aria-label="Your deck analysis">
                    {analysis.data ? (
                        <DeckAnalysis detail={analysis.data} format={table.format} />
                    ) : (
                        <p className="p-5 text-sm text-ink-muted">
                            {analysis.error
                                ? 'This deck could not be loaded.'
                                : analysisDeckId !== null
                                  ? 'Loading the deck…'
                                  : viewerSeat
                                    ? 'Pick a deck for your seat to see its analysis.'
                                    : 'Take a seat with an invite link to see a deck here.'}
                        </p>
                    )}
                </section>
                {problem && <StartNotice problem={problem} />}
            </main>
            <footer className="ready-footer">
                <span className="text-sm text-ink-muted">
                    {filled} of {seats.length} seats filled
                    {isHost && !ready ? ' · every seat needs a player or a bot, and a deck' : ''}
                </span>
                {isHost ? (
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => void closeTable()}
                            disabled={busy || starting}
                            className="inline-flex items-center gap-2 rounded px-4 py-2.5 text-sm text-ink-muted transition-colors hover:text-ink disabled:opacity-40"
                        >
                            <Archive size={16} /> Close table
                        </button>
                        <button
                            type="button"
                            onClick={() => void startMatch()}
                            disabled={!canStart}
                            className="btn-primary inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
                        >
                            <Swords size={16} /> {starting ? 'Starting…' : 'Ready up'}
                        </button>
                    </div>
                ) : (
                    <span className="text-sm text-ink-muted">Waiting for the host</span>
                )}
            </footer>
        </div>
    );
}

function SeatButton({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            className="inline-flex items-center gap-1 rounded border border-line-strong bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-3 disabled:opacity-40"
        >
            {children}
        </button>
    );
}

const LEVEL_NAMES: Record<BotLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

function LevelSelect({
    label,
    value,
    disabled,
    onChange,
}: {
    label: string;
    value: BotLevel;
    disabled: boolean;
    onChange: (level: BotLevel) => void;
}) {
    return (
        <select
            aria-label={label}
            value={value}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value as BotLevel)}
            className="rounded border border-line bg-void px-2 py-1 text-xs text-ink focus:border-gold focus:outline-none"
        >
            {BOT_LEVELS.map((level) => (
                <option key={level} value={level}>
                    {LEVEL_NAMES[level]}
                </option>
            ))}
        </select>
    );
}

function DeckSelect({
    label,
    value,
    options,
    disabled,
    onChange,
}: {
    label: string;
    value: number | null;
    options: DeckOption[];
    disabled: boolean;
    onChange: (deckId: number) => void;
}) {
    return (
        <select
            aria-label={label}
            value={value ?? ''}
            disabled={disabled || options.length === 0}
            onChange={(event) => onChange(Number(event.target.value))}
            className="max-w-[200px] rounded border border-line bg-void px-2 py-1 text-xs text-ink focus:border-gold focus:outline-none"
        >
            {value === null && <option value="">Choose a deck</option>}
            {options.map((deck) => (
                <option key={deck.id} value={deck.id}>
                    {deck.name}
                </option>
            ))}
        </select>
    );
}

function StartNotice({ problem }: { problem: StartProblem }) {
    const frame = 'mt-4 rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-3 text-xs text-ink';
    if (problem.kind === 'engine') {
        return (
            <p role="alert" className={frame}>
                The Forge engine is still loading. Try again in a moment.
            </p>
        );
    }
    if (problem.kind === 'unresolved') {
        return (
            <div role="alert" className={frame}>
                <p>The Forge engine has no rules for these cards yet, so the match cannot start:</p>
                <ul className="mt-2 list-disc pl-5">
                    {problem.cards.map((name) => (
                        <li key={name}>{name}</li>
                    ))}
                </ul>
                <p className="mt-2 text-ink-muted">Swap them out in the deck editor, then ready up again.</p>
            </div>
        );
    }
    return (
        <p role="alert" className={frame}>
            {problem.text}
        </p>
    );
}

function DeckAnalysis({ detail, format }: { detail: DeckDetail; format: string }) {
    const cards = detail.cards;
    const analytics = useMemo(() => analyzeDeck(cards, format), [cards, format]);
    const commander = cards.find((item) => item.zone === 'commander');
    const curve = Array.from({ length: 8 }, () => 0);
    for (const item of cards) {
        if (
            item.zone === 'sideboard' ||
            item.zone === 'maybeboard' ||
            /\bland\b/i.test(item.card.type_line.split('//')[0])
        )
            continue;
        curve[Math.min(7, Math.max(0, Math.floor(item.card.cmc)))] += item.quantity;
    }
    const max = Math.max(1, ...curve);
    const roles = analytics.roleGauges.filter((gauge) =>
        ['ramp', 'draw', 'removal', 'wipes', 'tutors', 'counters'].includes(gauge.role),
    );

    return (
        <>
            <div className="ready-cover">
                {commander && (
                    <TiltCard className="ready-commander">
                        <ProxyCard
                            card={commander.card}
                            finish={commander.finish}
                            artMode="full"
                            interactive={false}
                            size="sm"
                        />
                    </TiltCard>
                )}
                <div>
                    <h2 className="font-display text-2xl leading-tight">{detail.deck.name}</h2>
                    {commander && <p className="mt-1 text-sm text-ink-muted">{commander.card.name}</p>}
                    {commander && (
                        <div className="mt-2">
                            <ColorIdentityPips identity={commander.card.color_identity} />
                        </div>
                    )}
                    <p className="mt-2 text-sm text-ink-muted">{analytics.totalCards} cards</p>
                    <Link
                        to={`/decks/${detail.deck.id}`}
                        className="mt-3 inline-block text-sm text-gold underline underline-offset-4"
                    >
                        Open deck settings
                    </Link>
                </div>
            </div>
            <div className="ready-analysis">
                <dl className="ready-stats">
                    <div>
                        <dt>Avg. mana value</dt>
                        <dd>{analytics.averageCmc.toFixed(1)}</dd>
                    </div>
                    <div>
                        <dt>Game Changers</dt>
                        <dd>{analytics.gameChangers.length}</dd>
                    </div>
                    {analytics.isCommanderFormat && (
                        <div>
                            <dt>Estimated bracket</dt>
                            <dd>
                                {analytics.bracket}{' '}
                                <span className="text-sm text-ink-muted">{analytics.bracketLabel}</span>
                            </dd>
                        </div>
                    )}
                </dl>
                <div className="ready-charts">
                    <section aria-label="Mana curve">
                        <h3 className="font-display text-lg">Mana curve</h3>
                        <p className="text-xs text-ink-muted">Nonland cards by mana value</p>
                        <ol className="ready-curve">
                            {curve.map((count, i) => (
                                <li key={i} tabIndex={0} aria-label={`Mana value ${CURVE_LABELS[i]}: ${count} cards`}>
                                    <span
                                        className="ready-bar"
                                        aria-hidden="true"
                                        style={{ height: `${count ? Math.max(4, (count / max) * 100) : 0}%` }}
                                    />
                                    <span className="ready-bar-label" aria-hidden="true">
                                        {CURVE_LABELS[i]}
                                    </span>
                                    <span className="ready-bar-tip" aria-hidden="true">
                                        {count}
                                    </span>
                                </li>
                            ))}
                        </ol>
                        <details className="mt-6 text-xs text-ink-muted">
                            <summary className="cursor-pointer">View curve as a table</summary>
                            <table className="mt-2 w-full text-left">
                                <thead>
                                    <tr>
                                        <th>Mana value</th>
                                        <th>Cards</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {curve.map((count, i) => (
                                        <tr key={i}>
                                            <th scope="row">{CURVE_LABELS[i]}</th>
                                            <td>{count}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </details>
                    </section>
                    <section>
                        <h3 className="font-display text-lg">Engine &amp; interaction</h3>
                        <dl className="ready-roles">
                            {roles.map((role) => (
                                <div key={role.role}>
                                    <dt>{role.label}</dt>
                                    <dd>{role.count}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                    <section>
                        <h3 className="font-display text-lg">Mana demand</h3>
                        <p className="text-xs text-ink-muted">Symbols in spell costs, not mana sources.</p>
                        <dl className="ready-roles">
                            {Object.entries(MANA_TYPES).map(([key, name]) => {
                                const count = analytics.pipCounts[key as keyof typeof MANA_TYPES];
                                if (!count) return null;
                                return (
                                    <div key={key}>
                                        <dt className="flex items-center gap-2">
                                            <span aria-hidden="true">
                                                <ManaPip symbol={key} size="xs" />
                                            </span>
                                            {name}
                                        </dt>
                                        <dd>{count}</dd>
                                    </div>
                                );
                            })}
                        </dl>
                        {!analytics.totalPips && (
                            <p className="mt-2 text-xs text-ink-muted">No counted mana symbols.</p>
                        )}
                    </section>
                    <section>
                        <h3 className="font-display text-lg">Opening hand</h3>
                        <p className="text-xs text-ink-muted">Seven random cards, before mulligans.</p>
                        {analytics.openingHand.librarySize >= 7 ? (
                            <dl className="ready-roles">
                                <div>
                                    <dt>Lands in library</dt>
                                    <dd>
                                        {analytics.openingHand.landCount} / {analytics.openingHand.librarySize}
                                    </dd>
                                </div>
                                <div>
                                    <dt>At least two lands</dt>
                                    <dd>{analytics.openingHand.prob2PlusLands.toFixed(0)}%</dd>
                                </div>
                                <div>
                                    <dt>At least three lands</dt>
                                    <dd>{analytics.openingHand.prob3PlusLands.toFixed(0)}%</dd>
                                </div>
                            </dl>
                        ) : (
                            <p className="mt-2 text-xs text-ink-muted">
                                A seven-card hand requires at least seven library cards.
                            </p>
                        )}
                    </section>
                </div>
            </div>
        </>
    );
}
