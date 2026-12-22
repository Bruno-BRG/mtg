import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import {
    Archive,
    ArrowLeft,
    Bell,
    Bot,
    Copy,
    Eye,
    RefreshCw,
    Scale,
    Swords,
    UserPlus,
    UserRound,
    Wand2,
    X,
} from 'lucide-react';
import { api, ApiError, errorMessage } from '../../lib/api';
import { analyzeDeck } from '../../lib/deckAnalytics';
import { useApi } from '../../lib/useApi';
import { deckLimits, fitsLimits, hasLimits, limitsLine, shortPrice, type DeckLimits } from '../../lib/tableRules';
import { BOT_LEVELS, seatFilled, type BotLevel, type MatchView, type Seat } from '../../types/match';
import type { DeckDetail, DeckSummary, GameTable, LastMatch } from '../../types/mtg';
import { ColorIdentityPips, ManaPip } from '../ManaSymbols';
import { ProxyCard } from '../ProxyCard';
import { SleeveBack } from '../SleeveBack';
import { TuneDeckModal } from './TuneDeckModal';
import { CustomSelect } from '../CustomSelect';
import { DeckProfilePanel, deckRevision } from '../DeckProfilePanel';
import { TiltCard } from '../TiltCard';
import { tableLink } from '../../lib/origin';
import { TURN_ALERTS_REFUSED, useTurnAlerts } from '../../lib/turnAlerts';
import { cardName } from '../../lib/cardWords';
import { t } from '../../lib/i18n';
import { formatName } from '../../lib/labels';

const CURVE_LABELS = ['0', '1', '2', '3', '4', '5', '6', '7+'];
const MANA_TYPES = {
    W: t('White'),
    U: t('Blue'),
    B: t('Black'),
    R: t('Red'),
    G: t('Green'),
    C: t('Colorless'),
} as const;

type StartProblem = { kind: 'unresolved'; cards: string[] } | { kind: 'engine' } | { kind: 'message'; text: string };

function startProblem(failure: unknown): StartProblem {
    if (failure instanceof ApiError) {
        if (failure.status === 503) return { kind: 'engine' };
        if (failure.status === 422 && failure.unresolved.length > 0) {
            return { kind: 'unresolved', cards: failure.unresolved };
        }
    }
    return { kind: 'message', text: errorMessage(failure, t('The match could not be started.')) };
}

interface DeckOption {
    id: number;
    name: string;
    /** Known for the decks listed from the API; a deck known only by its seat has neither. */
    bracket?: number;
    usd?: number | null;
    /** The deck's own name, without the owner shown in the list. */
    deckName?: string;
}

function optionOf(entry: DeckSummary, name: string): DeckOption {
    return {
        id: entry.deck.id,
        name,
        deckName: entry.deck.name,
        bracket: entry.power.bracket,
        usd: entry.value?.usd ?? null,
    };
}

function fits(limits: DeckLimits, option: DeckOption | undefined): boolean {
    return option === undefined || fitsLimits(limits, option.bracket, option.usd);
}

interface TuneTarget {
    seat: number;
    deckId: number;
    deckName: string;
}

/** The deck choices for a seat, including the seat's own deck when it is not one of the choices (a public deck). */
function optionsFor(choices: DeckOption[], seat: Seat): DeckOption[] {
    if (seat.deck_id === null || choices.some((deck) => deck.id === seat.deck_id)) return choices;
    return [{ id: seat.deck_id, name: seat.deck_name ?? t('Deck {deck_id}', { deck_id: seat.deck_id }) }, ...choices];
}

/** The line under the table's name that says how its last match ended. */
function lastMatchLine(last: LastMatch, viewerSeat: number | null): string {
    if (last.status === 'error') return t('The last match stopped on a server error.');
    if (last.winner_seat === null) return t('The last match ended in a draw.');
    if (last.winner_seat === viewerSeat) return t('You won the last match.');
    return t('{value} won the last match.', { value: last.winner_name ?? 'A player' });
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
    /** The viewer has no seat but may watch the table's matches. */
    watching: boolean;
    /** Everyone who may watch the table's matches without a seat. */
    watchers: string[];
    /** Set when an invite or watch link could not be used. */
    joinError: string | null;
    /** Deck handed over from the lobby or deck page; it becomes the default deck of the viewer's seat. */
    initialPlayerDeckId: number | null;
    /** Reloads the table after a seat, deck or invite change. */
    onChanged: () => void;
    onStarted: (match: MatchView) => void;
}

/**
 * Before the match starts. The host fills the seats with friends (through invite links) or bots,
 * every seat chooses its deck, and the host starts the match once every seat is filled and has a deck.
 */
export function TableReadyRoom({
    table,
    seats,
    hostUserId,
    lastMatch,
    inviteToken,
    viewerId,
    watching,
    watchers,
    joinError,
    initialPlayerDeckId,
    onChanged,
    onStarted,
}: TableReadyRoomProps) {
    const isHost = viewerId !== null && viewerId === hostUserId;
    const viewerSeat = seats.find((seat) => viewerId !== null && seat.user_id === viewerId) ?? null;
    const viewerSeatNumber = viewerSeat?.seat ?? null;
    const tablePath = `/api/tables/${encodeURIComponent(table.code)}`;
    const limits = deckLimits(table);
    const limited = hasLimits(limits);

    const ownDecks = useApi<{ decks: DeckSummary[] }>(viewerSeat !== null ? '/api/decks' : null);
    const publicDecks = useApi<{ decks: DeckSummary[] }>(viewerSeat !== null ? '/api/decks?scope=public' : null);
    const handedOver = useApi<DeckDetail>(initialPlayerDeckId !== null ? `/api/decks/${initialPlayerDeckId}` : null);
    // A seat can use its occupant's own deck, any public deck, or the deck handed over from the lobby, and only a deck
    // of this table's format: the server refuses any other.
    const inFormat = (deck: { format: string }) => deck.format.toLowerCase() === table.format.toLowerCase();
    const offered = new Map<number, DeckOption>();
    const handedOverDeck = handedOver.data?.deck;
    if (handedOverDeck && inFormat(handedOverDeck)) {
        offered.set(handedOverDeck.id, { id: handedOverDeck.id, name: handedOverDeck.name });
    }
    const ownDecksList = (ownDecks.data?.decks ?? []).filter((entry) => inFormat(entry.deck));
    for (const entry of ownDecksList) {
        offered.set(entry.deck.id, optionOf(entry, entry.deck.name));
    }
    for (const entry of publicDecks.data?.decks ?? []) {
        if (inFormat(entry.deck) && !offered.has(entry.deck.id)) {
            offered.set(entry.deck.id, optionOf(entry, `${entry.deck.name} · ${entry.owner_name}`));
        }
    }
    const choices: DeckOption[] = [...offered.values()];
    // Only the viewer's own decks are chosen for them automatically; other decks are picked on purpose.
    // The first of the viewer's decks that fits the table, so a seat does not start with a deck it must tune.
    const ownDeckId =
        ownDecksList.find((entry) => fits(limits, offered.get(entry.deck.id)))?.deck.id ??
        ownDecksList[0]?.deck.id ??
        null;
    // The deck handed over is used once it is known to be of this format; until it loads, nothing is chosen.
    const handedOverPending = initialPlayerDeckId !== null && !handedOver.data && !handedOver.error;
    const handedOverFits = handedOverDeck !== undefined && inFormat(handedOverDeck);
    const defaultDeckId = handedOverPending ? null : ((handedOverFits ? initialPlayerDeckId : null) ?? ownDeckId);

    const analysisDeckId = viewerSeat?.deck_id ?? null;
    const analysis = useApi<DeckDetail>(analysisDeckId !== null ? `/api/decks/${analysisDeckId}` : null);

    const [busy, setBusy] = useState(false);
    const [starting, setStarting] = useState(false);
    const [problem, setProblem] = useState<StartProblem | null>(null);
    const [copied, setCopied] = useState<'invite' | 'watch' | null>(null);
    const [tuning, setTuning] = useState<TuneTarget | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const turnAlerts = useTurnAlerts();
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
        if (!window.confirm(t('Close this table? It leaves the lobby list. Its past matches stay saved.'))) return;
        setBusy(true);
        setProblem(null);
        try {
            await api.post(`${tablePath}/close`);
            void navigate('/');
        } catch (failure) {
            setProblem({ kind: 'message', text: errorMessage(failure, t('The table could not be closed.')) });
            setBusy(false);
        }
    }

    /** Seats a deck. A deck the table's limits refuse opens Tune deck instead, with the swaps that make it fit. */
    async function chooseDeck(seat: number, deckId: number) {
        const option = offered.get(deckId);
        const deckName = option?.deckName ?? option?.name ?? t('Deck {deckId}', { deckId });
        if (limited && !fits(limits, option)) {
            setTuning({ seat, deckId, deckName });
            return;
        }
        setBusy(true);
        setProblem(null);
        try {
            await api.put(`${tablePath}/seats/${seat}/deck`, { deck_id: deckId });
            onChanged();
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 422 && failure.errors.deck_id) {
                setTuning({ seat, deckId, deckName });
            } else {
                setProblem({
                    kind: 'message',
                    text: errorMessage(failure, t('That deck could not be chosen for this seat.')),
                });
            }
        } finally {
            setBusy(false);
        }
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

    const inviteUrl = inviteToken ? tableLink(table.code, 'invite', inviteToken) : null;

    async function copyLink(use: 'invite' | 'watch') {
        if (!inviteToken) return;
        try {
            await navigator.clipboard.writeText(tableLink(table.code, use, inviteToken));
            setCopied(use);
        } catch {
            setProblem({
                kind: 'message',
                text: t('The browser would not copy the link. Select it and copy it by hand.'),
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
        ? t('Fill every seat with a friend or a bot, pick the decks, then ready up.')
        : viewerSeat
          ? t('Pick your deck. The host starts the match once every seat is ready.')
          : watching
            ? t('You are watching this table. The match opens here when the host starts it.')
            : t('Ask the host for an invite link to take an open seat.');

    return (
        <div className="ready-room sx-root text-ink">
            <header className="ready-header">
                <Link to="/" className="sx-back" style={{ textDecoration: 'none' }}>
                    <ArrowLeft size={14} />
                    {` ${t('Lobby')}`}
                </Link>
                <span className="sx-muted capitalize">{table.format}</span>
            </header>
            <main className="ready-main">
                <div className="sx-col mb-5" style={{ gap: 6 }}>
                    <h1 className="sx-h1 sx-rtitle" style={{ whiteSpace: 'normal' }}>
                        {table.name}
                    </h1>
                    <p className="sx-muted">{subtitle}</p>
                    {lastMatch && <p className="sx-muted text-ink">{lastMatchLine(lastMatch, viewerSeatNumber)}</p>}
                    {watchers.length > 0 && (
                        <p className="sx-muted sx-small">
                            {t('Can watch: {watchers}', { watchers: watchers.join(', ') })}
                        </p>
                    )}
                    <span className="sx-mono">{t('Code: {code}', { code: table.code })}</span>
                </div>

                <DeckLimitsBar
                    limits={limits}
                    editable={isHost}
                    disabled={busy}
                    onSave={(next) =>
                        void run(
                            () =>
                                api.patch(tablePath, {
                                    bracket_min: next.min,
                                    bracket_max: next.max,
                                    max_deck_price: next.price ?? 0,
                                }),
                            'The deck limits could not be changed.',
                        )
                    }
                />
                {notice && (
                    <p
                        role="status"
                        className="mb-4 rounded-md border border-gold/40 bg-surface-1 px-4 py-2 text-xs text-ink"
                    >
                        {notice}
                    </p>
                )}

                {joinError && (
                    <p
                        role="alert"
                        className="mb-4 rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-3 text-xs text-ink"
                    >
                        {joinError}
                    </p>
                )}

                {isHost && inviteUrl && (
                    <section aria-label={t('Invite link')} className="sx-bar2 mb-5">
                        <div className="sx-col min-w-[14rem] flex-1" style={{ gap: 2 }}>
                            <b className="sx-h4">{t('Invite a friend')}</b>
                            <span className="sx-muted sx-small">
                                {t(
                                    'This link gives the first open seat. The watch link only shows the match, with no hands.',
                                )}
                            </span>
                        </div>
                        <input
                            readOnly
                            value={inviteUrl}
                            onFocus={(event) => event.currentTarget.select()}
                            aria-label={t('Invite link address')}
                            className="sx-linkbox min-w-[14rem] flex-[2] border-0 outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                            <SeatButton onClick={() => void copyLink('invite')}>
                                <Copy className="h-3 w-3" /> {copied === 'invite' ? t('Copied') : t('Copy link')}
                            </SeatButton>
                            <SeatButton onClick={() => void copyLink('watch')}>
                                <Eye className="h-3 w-3" /> {copied === 'watch' ? t('Copied') : t('Copy watch link')}
                            </SeatButton>
                            <SeatButton
                                disabled={busy}
                                onClick={() => {
                                    setCopied(null);
                                    void run(
                                        () => api.post(`${tablePath}/invite`),
                                        'The invite link could not be made.',
                                    );
                                }}
                            >
                                <RefreshCw className="h-3 w-3" />
                                {` ${t('New link')}`}
                            </SeatButton>
                        </div>
                    </section>
                )}

                {viewerSeat && turnAlerts.on === false && (
                    <section aria-label={t('Turn alerts')} className="sx-bar2 mb-5">
                        <div className="sx-col min-w-[14rem] flex-1" style={{ gap: 2 }}>
                            <b className="sx-h4">{t('Know when it is your turn')}</b>
                            <span className="sx-muted sx-small">
                                {t(
                                    'A notification tells you when the table waits for you and ManaForge is not on screen.',
                                )}
                            </span>
                        </div>
                        <SeatButton
                            onClick={() =>
                                void turnAlerts.set(true).then((allowed) => {
                                    setNotice(
                                        allowed
                                            ? t('Turn alerts are on. Turn them off in the table settings.')
                                            : TURN_ALERTS_REFUSED,
                                    );
                                })
                            }
                        >
                            <Bell className="h-3 w-3" />
                            {` ${t('Turn on alerts')}`}
                        </SeatButton>
                    </section>
                )}

                <ul className="ready-seats" aria-label={t('Table seats')}>
                    {seats.map((seat) => {
                        const mine = viewerSeatNumber === seat.seat;
                        const person = seat.user_id !== null;
                        const open = !seatFilled(seat);
                        const canPick = mine || (isHost && seat.is_bot);
                        const title = seat.is_bot
                            ? (seat.owner_name ?? t('Bot'))
                            : person
                              ? mine
                                  ? t('You')
                                  : (seat.owner_name ?? t('Player'))
                              : t('Open seat');
                        const seated = seat.deck_id !== null ? offered.get(seat.deck_id) : undefined;
                        const offLimits =
                            limited && seat.deck_id !== null && seated !== undefined && !fits(limits, seated);
                        const icon = seat.is_bot ? (
                            <span className="ready-bot-sleeve" title={t("{title}'s sleeve", { title })}>
                                <SleeveBack sleeveId={seat.sleeve} compact />
                                <Bot size={12} className="ready-bot-badge" />
                            </span>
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
                                    {seated?.bracket !== undefined && (
                                        <small className={offLimits ? 'text-[#f3a3a3]' : undefined}>
                                            {t('Bracket {bracket}', { bracket: seated.bracket })}
                                            {seated.usd !== null &&
                                                seated.usd !== undefined &&
                                                ` · ${shortPrice(seated.usd)}`}
                                            {offLimits && ` ${t('· does not fit this table')}`}
                                        </small>
                                    )}
                                    {!canPick && (
                                        <small>
                                            {open ? t('Waiting for a player') : (seat.deck_name ?? t('No deck yet'))}
                                            {seat.is_bot && seat.bot_level && ` · ${LEVEL_NAMES[seat.bot_level]}`}
                                        </small>
                                    )}
                                </div>
                                <div className="flex w-full flex-wrap items-center justify-end gap-1.5">
                                    {isHost && seat.is_bot && (
                                        <LevelSelect
                                            label={t('Level for {title} in seat {value}', {
                                                title,
                                                value: seat.seat + 1,
                                            })}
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
                                            label={t('Deck for {title}', { title })}
                                            value={seat.deck_id}
                                            options={optionsFor(choices, seat)}
                                            limits={limited ? limits : null}
                                            disabled={busy}
                                            onChange={(deckId) => void chooseDeck(seat.seat, deckId)}
                                        />
                                    )}
                                    {canPick &&
                                        optionsFor(choices, seat).length === 0 &&
                                        ownDecks.data &&
                                        publicDecks.data && (
                                            <p className="w-full text-right text-xs text-ink-muted">
                                                {t('No {format} decks yet.', { format: formatName(table.format) })}{' '}
                                                <Link to="/decks" className="text-gold underline underline-offset-4">
                                                    {t('Import or build one')}
                                                </Link>
                                            </p>
                                        )}
                                    {canPick && offLimits && seat.deck_id !== null && (
                                        <SeatButton
                                            disabled={busy}
                                            onClick={() =>
                                                setTuning({
                                                    seat: seat.seat,
                                                    deckId: seat.deck_id as number,
                                                    deckName: seat.deck_name ?? t('Deck'),
                                                })
                                            }
                                        >
                                            <Wand2 className="h-3 w-3" />
                                            {` ${t('Tune deck')}`}
                                        </SeatButton>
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
                                            {t('Fill with bot')}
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
                                            {t('Remove')}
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
                                            {t('Leave seat')}
                                        </SeatButton>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>

                <section className="ready-deck" aria-label={t('Your deck analysis')}>
                    {analysis.data ? (
                        <DeckAnalysis detail={analysis.data} format={table.format} />
                    ) : (
                        <p className="p-5 text-sm text-ink-muted">
                            {analysis.error
                                ? t('This deck could not be loaded.')
                                : analysisDeckId !== null
                                  ? t('Loading the deck…')
                                  : viewerSeat
                                    ? t('Pick a deck for your seat to see its analysis.')
                                    : watching
                                      ? t('Decks stay with their players while you watch.')
                                      : t('Take a seat with an invite link to see a deck here.')}
                        </p>
                    )}
                </section>
                {problem && <StartNotice problem={problem} />}
            </main>
            {tuning && (
                <TuneDeckModal
                    tablePath={tablePath}
                    seat={tuning.seat}
                    deckId={tuning.deckId}
                    deckName={tuning.deckName}
                    rulesLine={limitsLine(limits)}
                    onClose={() => setTuning(null)}
                    onTuned={(deckName) => {
                        setTuning(null);
                        setNotice(
                            t('{deckName} is saved to your decks and sits in seat {value}.', {
                                deckName,
                                value: tuning.seat + 1,
                            }),
                        );
                        ownDecks.reload();
                        onChanged();
                    }}
                />
            )}
            <footer className="ready-footer">
                <span className="text-sm text-ink-muted">
                    {isHost && !ready
                        ? t('{filled} of {count} seats filled · every seat needs a player or a bot, and a deck', {
                              filled,
                              count: seats.length,
                          })
                        : t('{filled} of {count} seats filled', { filled, count: seats.length })}
                </span>
                {isHost ? (
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => void closeTable()}
                            disabled={busy || starting}
                            className="sx-btn-s disabled:opacity-40"
                            style={{ gap: 8, padding: '0 16px' }}
                        >
                            <Archive size={14} />
                            {` ${t('Close table')}`}
                        </button>
                        <button
                            type="button"
                            onClick={() => void startMatch()}
                            disabled={!canStart}
                            className="sx-btn-p disabled:opacity-40"
                            style={{ gap: 8, padding: '0 20px' }}
                        >
                            <Swords size={14} /> {starting ? t('Starting…') : t('Ready up')}
                        </button>
                    </div>
                ) : (
                    <span className="text-sm text-ink-muted">{t('Waiting for the host')}</span>
                )}
            </footer>
        </div>
    );
}

const BRACKETS = [1, 2, 3, 4, 5];

/** The table's deck limits. The host can change them while no match runs. */
function DeckLimitsBar({
    limits,
    editable,
    disabled,
    onSave,
}: {
    limits: DeckLimits;
    editable: boolean;
    disabled: boolean;
    onSave: (limits: DeckLimits) => void;
}) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(limits);
    useEffect(() => setDraft(limits), [limits.min, limits.max, limits.price]);
    return (
        <section aria-label={t('Deck limits')} className="sx-bar2 mb-5">
            <Scale size={16} className="text-gold" />
            <div className="sx-col min-w-0 flex-1" style={{ gap: 2 }}>
                <b className="sx-h4">{limitsLine(limits)}</b>
                <p className="sx-muted sx-small">
                    {hasLimits(limits)
                        ? t('Seats take decks within these limits. A deck outside them can be tuned to fit.')
                        : t('This table takes decks of any bracket and value.')}
                </p>
            </div>
            {editable && !editing && (
                <SeatButton disabled={disabled} onClick={() => setEditing(true)}>
                    {t('Change')}
                </SeatButton>
            )}
            {editable && editing && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <label className="flex items-center gap-1">
                        {t('Brackets')}
                        <CustomSelect
                            compact
                            className="w-16"
                            label={t('Lowest bracket')}
                            value={String(draft.min)}
                            onChange={(chosen) => {
                                const min = Number(chosen);
                                setDraft({ ...draft, min, max: Math.max(min, draft.max) });
                            }}
                            options={BRACKETS.map((b) => ({ value: String(b), label: String(b) }))}
                        />
                        {t('to')}
                        <CustomSelect
                            compact
                            className="w-16"
                            label={t('Highest bracket')}
                            value={String(draft.max)}
                            onChange={(chosen) => {
                                const max = Number(chosen);
                                setDraft({ ...draft, max, min: Math.min(max, draft.min) });
                            }}
                            options={BRACKETS.map((b) => ({ value: String(b), label: String(b) }))}
                        />
                    </label>
                    <label className="flex items-center gap-1">
                        {t('Max $')}
                        <input
                            type="number"
                            min={1}
                            max={100000}
                            placeholder={t('any')}
                            value={draft.price ?? ''}
                            onChange={(event) =>
                                setDraft({
                                    ...draft,
                                    price: event.target.value === '' ? null : Number(event.target.value),
                                })
                            }
                            className="w-20 rounded border border-line bg-void px-2 py-1 text-xs text-ink focus:border-gold focus:outline-none"
                        />
                    </label>
                    <SeatButton
                        disabled={disabled}
                        onClick={() => {
                            setEditing(false);
                            onSave(draft);
                        }}
                    >
                        {t('Save')}
                    </SeatButton>
                    <SeatButton
                        onClick={() => {
                            setEditing(false);
                            setDraft(limits);
                        }}
                    >
                        {t('Cancel')}
                    </SeatButton>
                </div>
            )}
        </section>
    );
}

function SeatButton({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            className="sx-btn-s disabled:opacity-40"
            style={{ height: 32, padding: '0 12px', gap: 6, fontSize: 12.5 }}
        >
            {children}
        </button>
    );
}

/** The deck list entry that picks a deck at random. */
const RANDOM_DECK = 'random';

const LEVEL_NAMES: Record<BotLevel, string> = {
    easy: t('Easy'),
    medium: t('Medium'),
    hard: t('Hard'),
    expert: t('Expert'),
};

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
        <CustomSelect
            compact
            label={label}
            value={value}
            disabled={disabled}
            onChange={(level) => onChange(level as BotLevel)}
            options={BOT_LEVELS.map((level) => ({ value: level, label: LEVEL_NAMES[level] }))}
        />
    );
}

function optionLabel(deck: DeckOption, limits: DeckLimits | null): string {
    const facts: string[] = [];
    if (deck.bracket !== undefined) facts.push(`B${deck.bracket}`);
    if (deck.usd !== null && deck.usd !== undefined) facts.push(shortPrice(deck.usd));
    const base = facts.length ? `${deck.name} · ${facts.join(' · ')}` : deck.name;
    return limits && !fits(limits, deck) ? t('{base} — tune to fit', { base }) : base;
}

function DeckSelect({
    label,
    value,
    options,
    limits,
    disabled,
    onChange,
}: {
    label: string;
    value: number | null;
    options: DeckOption[];
    /** The table's limits, when it has any: decks outside them are listed last, marked to tune. */
    limits: DeckLimits | null;
    disabled: boolean;
    onChange: (deckId: number) => void;
}) {
    const ordered = limits
        ? [...options.filter((deck) => fits(limits, deck)), ...options.filter((deck) => !fits(limits, deck))]
        : options;
    // Random rolls one of the decks the seat may take: those within the limits first, else any.
    const rollable = limits ? ordered.filter((deck) => fits(limits, deck)) : ordered;
    const pool = rollable.length > 0 ? rollable : ordered;
    return (
        <CustomSelect
            compact
            // Deck names run long: the select takes its own line in the seat and cuts the name short there.
            className="w-full min-w-0"
            label={label}
            value={value === null ? '' : String(value)}
            placeholder={t('Choose a deck')}
            disabled={disabled || options.length === 0}
            onChange={(chosen) => {
                if (chosen === RANDOM_DECK) {
                    onChange(pool[Math.floor(Math.random() * pool.length)].id);
                } else {
                    onChange(Number(chosen));
                }
            }}
            options={[
                { value: RANDOM_DECK, label: t('🎲 Random deck') },
                ...ordered.map((deck) => ({ value: String(deck.id), label: optionLabel(deck, limits) })),
            ]}
        />
    );
}

function StartNotice({ problem }: { problem: StartProblem }) {
    const frame = 'mt-4 rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-3 text-xs text-ink';
    if (problem.kind === 'engine') {
        return (
            <p role="alert" className={frame}>
                {t('The Forge engine is still loading. Try again in a moment.')}
            </p>
        );
    }
    if (problem.kind === 'unresolved') {
        return (
            <div role="alert" className={frame}>
                <p>{t('The Forge engine has no rules for these cards yet, so the match cannot start:')}</p>
                <ul className="mt-2 list-disc pl-5">
                    {problem.cards.map((name) => (
                        <li key={name}>{name}</li>
                    ))}
                </ul>
                <p className="mt-2 text-ink-muted">{t('Swap them out in the deck editor, then ready up again.')}</p>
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
    // The deck's face: its commander, or the card the server picks for a deck without one.
    const cover =
        commander ??
        (detail.cover ? cards.find((item) => item.card.scryfall_id === detail.cover?.scryfall_id) : undefined);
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

    const [expandedCommander, setExpandedCommander] = useState(false);

    return (
        <>
            <div className="ready-cover">
                {cover && (
                    <button
                        type="button"
                        onClick={() => setExpandedCommander(true)}
                        title={t('Expand {name}', { name: cardName(cover.card.name) })}
                        className="cursor-zoom-in text-left focus:outline-none"
                    >
                        <TiltCard className="ready-commander">
                            <ProxyCard
                                card={cover.card}
                                finish={cover.finish}
                                artMode="full"
                                interactive={false}
                                size="sm"
                            />
                        </TiltCard>
                    </button>
                )}
                {expandedCommander && cover && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 pointer-fine:backdrop-blur-sm"
                        onClick={() => setExpandedCommander(false)}
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={cardName(cover.card.name)}
                            onClick={(e) => e.stopPropagation()}
                            className="relative flex flex-col items-center gap-3"
                        >
                            <button
                                type="button"
                                onClick={() => setExpandedCommander(false)}
                                aria-label={t('Close card preview')}
                                className="absolute -top-3 -right-3 z-30 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted shadow-lg hover:bg-surface-3 hover:text-ink"
                            >
                                <X className="h-4 w-4" />
                            </button>
                            <TiltCard>
                                <ProxyCard
                                    card={cover.card}
                                    finish={cover.finish}
                                    artMode="full"
                                    interactive
                                    size="xl"
                                    className="!w-[min(380px,84vw)] shadow-2xl"
                                />
                            </TiltCard>
                        </div>
                    </div>
                )}
                <div>
                    <h2 className="font-display text-2xl leading-tight">{detail.deck.name}</h2>
                    {commander && <p className="mt-1 text-sm text-ink-muted">{cardName(commander.card.name)}</p>}
                    {(commander?.card.color_identity ?? detail.deck.color_identity) && (
                        <div className="mt-2">
                            <ColorIdentityPips
                                identity={commander?.card.color_identity ?? detail.deck.color_identity}
                            />
                        </div>
                    )}
                    <p className="mt-2 text-sm text-ink-muted">
                        {t('{totalCards} cards', { totalCards: analytics.totalCards })}
                    </p>
                    <Link
                        to={`/decks/${detail.deck.id}`}
                        className="mt-3 inline-block text-sm text-gold underline underline-offset-4"
                    >
                        {t('Open deck settings')}
                    </Link>
                </div>
            </div>
            <div className="ready-analysis">
                <dl className="ready-stats">
                    <div>
                        <dt>{t('Avg. mana value')}</dt>
                        <dd>{analytics.averageCmc.toFixed(1)}</dd>
                    </div>
                    <div>
                        <dt>{t('Game Changers')}</dt>
                        <dd>{analytics.gameChangers.length}</dd>
                    </div>
                    {analytics.isCommanderFormat && (
                        <div>
                            <dt>{t('Estimated bracket')}</dt>
                            <dd>
                                {analytics.bracket}{' '}
                                <span className="text-sm text-ink-muted">{analytics.bracketLabel}</span>
                            </dd>
                        </div>
                    )}
                </dl>
                <DeckProfilePanel deckId={detail.deck.id} revision={deckRevision(cards)} compact />
                <div className="ready-charts">
                    <section aria-label={t('Mana curve')}>
                        <h3 className="font-display text-lg">{t('Mana curve')}</h3>
                        <p className="text-xs text-ink-muted">{t('Nonland cards by mana value')}</p>
                        <ol className="ready-curve">
                            {curve.map((count, i) => (
                                <li
                                    key={i}
                                    tabIndex={0}
                                    aria-label={t('Mana value {value}: {count} cards', {
                                        value: CURVE_LABELS[i],
                                        count,
                                    })}
                                >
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
                            <summary className="cursor-pointer">{t('View curve as a table')}</summary>
                            <table className="mt-2 w-full text-left">
                                <thead>
                                    <tr>
                                        <th>{t('Mana value')}</th>
                                        <th>{t('Cards')}</th>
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
                        <h3 className="font-display text-lg">{t('Engine & interaction')}</h3>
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
                        <h3 className="font-display text-lg">{t('Mana demand')}</h3>
                        <p className="text-xs text-ink-muted">{t('Symbols in spell costs, not mana sources.')}</p>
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
                            <p className="mt-2 text-xs text-ink-muted">{t('No counted mana symbols.')}</p>
                        )}
                    </section>
                    <section>
                        <h3 className="font-display text-lg">{t('Opening hand')}</h3>
                        <p className="text-xs text-ink-muted">{t('Seven random cards, before mulligans.')}</p>
                        {analytics.openingHand.librarySize >= 7 ? (
                            <dl className="ready-roles">
                                <div>
                                    <dt>{t('Lands in library')}</dt>
                                    <dd>
                                        {analytics.openingHand.landCount} / {analytics.openingHand.librarySize}
                                    </dd>
                                </div>
                                <div>
                                    <dt>{t('At least two lands')}</dt>
                                    <dd>{analytics.openingHand.prob2PlusLands.toFixed(0)}%</dd>
                                </div>
                                <div>
                                    <dt>{t('At least three lands')}</dt>
                                    <dd>{analytics.openingHand.prob3PlusLands.toFixed(0)}%</dd>
                                </div>
                            </dl>
                        ) : (
                            <p className="mt-2 text-xs text-ink-muted">
                                {t('A seven-card hand requires at least seven library cards.')}
                            </p>
                        )}
                    </section>
                </div>
            </div>
        </>
    );
}
