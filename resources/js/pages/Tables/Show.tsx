import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { AlertTriangle, Archive, Ban, ChevronDown, ChevronUp, Crosshair, Flag, Skull, X } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { ProxyCard, renderOracleWithSymbols } from '../../components/ProxyCard';
import { SleeveStack } from '../../components/SleeveBack';
import { Battlefield, type CombatRole } from '../../components/tabletop/Battlefield';
import { CardChoice, needsCardChoice } from '../../components/tabletop/CardChoice';
import { LandTally } from '../../components/tabletop/LandTally';
import { ManaPoolBar } from '../../components/tabletop/ManaPoolBar';
import { GameLog } from '../../components/tabletop/GameLog';
import { MatchResult } from '../../components/tabletop/MatchResult';
import { OpeningRoll } from '../../components/tabletop/OpeningRoll';
import { OptionLabel } from '../../components/tabletop/OptionLabel';
import { OpponentSeat } from '../../components/tabletop/OpponentSeat';
import { PlayerBadge } from '../../components/tabletop/PlayerBadge';
import { StackOverlay } from '../../components/tabletop/StackOverlay';
import { TableCard } from '../../components/tabletop/TableCard';
import { CombatBanner, LifeFlash, TableNotices, TurnBanner } from '../../components/tabletop/TableCues';
import { anchorKey, cardAnchor, LinkSummary, TableLinks } from '../../components/tabletop/TableLinks';
import { TableReadyRoom } from '../../components/tabletop/TableReadyRoom';
import { api, ApiError, errorMessage } from '../../lib/api';
import { getPlaymat } from '../../lib/cosmetics';
import { playmatArtUrl } from '../../lib/cosmeticArt';
import { AvatarMark } from '../../components/AvatarMark';
import { cardFromView, isLandView, optionsForCard, phaseLabel, toManaPool } from '../../lib/matchView';
import { useTableMotion, zoneOf } from '../../lib/tableMotion';
import { useShortTable } from '../../lib/useShortTable';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import { useMatch, type MatchState } from '../../lib/useMatch';
import type { CardView, MatchView, OptionView, Seat, TableAnchor, TableLink } from '../../types/match';
import type { GameTable, TableState } from '../../types/mtg';
import ErrorPage from '../Error';

/** Gate: loads the table, then shows the ready room until a match exists and the match table after. */
export default function TablesShow() {
    const { code = '' } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useSession();
    const table = useApi<TableState>(`/api/tables/${encodeURIComponent(code)}`);
    const match = useMatch(code);
    const [joinError, setJoinError] = useState<string | null>(null);
    const joining = useRef(false);
    const viewerId = user?.id ?? null;
    const invite = new URLSearchParams(location.search).get('invite');
    const seated = table.data?.seats.some((seat) => seat.user_id !== null && seat.user_id === viewerId) ?? false;
    const tableLoaded = table.data !== null;
    const setTable = table.setData;
    const refetchMatch = match.refetch;
    usePageTitle(`${table.data?.table.name ?? 'Table'} — ManaForge`);

    // An invite link seats the friend who opened it in the first open seat, then drops the token from the address.
    useEffect(() => {
        if (!invite || !tableLoaded || seated || joining.current) return;
        joining.current = true;
        api.post<TableState>(`/api/tables/${encodeURIComponent(code)}/join`, {
            invite_token: invite,
        })
            .then((detail) => {
                setTable(detail);
                // The match query ran before the join and was refused; ask again now that the viewer has a seat.
                void refetchMatch();
            })
            .catch((failure: unknown) => setJoinError(errorMessage(failure, 'This table could not be joined.')))
            .finally(() => navigate(location.pathname, { replace: true }));
    }, [invite, tableLoaded, seated, code, setTable, refetchMatch, navigate, location.pathname]);

    if (table.error) {
        if (table.error instanceof ApiError && table.error.status === 401) {
            return <Navigate to="/login" replace />;
        }
        const status = table.error instanceof ApiError ? table.error.status : 500;
        return <ErrorPage status={status} message={errorMessage(table.error, 'This table could not be loaded.')} />;
    }

    if (!table.data || !match.loaded) {
        return <p className="px-6 py-16 text-sm text-ink-muted">Loading table…</p>;
    }

    if (!match.match) {
        if (match.loadError) return <LoadFailed message={match.loadError} onRetry={() => void match.refetch()} />;
        const initialPlayerDeckId = (location.state as { playerDeckId?: number } | null)?.playerDeckId ?? null;
        return (
            <TableReadyRoom
                table={table.data.table}
                seats={table.data.seats}
                hostUserId={table.data.host_user_id}
                lastMatch={table.data.last_match}
                inviteToken={table.data.invite_token ?? null}
                viewerId={viewerId}
                joinError={joinError}
                initialPlayerDeckId={initialPlayerDeckId}
                onChanged={table.reload}
                onStarted={match.apply}
            />
        );
    }

    return (
        <MatchTable
            key={match.match.match_id}
            table={table.data.table}
            seats={table.data.seats}
            hostUserId={table.data.host_user_id}
            viewerId={viewerId}
            view={match.match}
            live={match.live}
            apply={match.apply}
            refetch={match.refetch}
            sleeveId={user?.default_sleeve ?? null}
            playmatId={user?.default_playmat ?? null}
            avatarIcon={user?.avatar_icon ?? null}
            playerName={user?.name ?? 'You'}
        />
    );
}

function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div className="px-6 py-16">
            <p role="alert" className="text-sm text-danger">
                {message}
            </p>
            <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3"
            >
                Try again
            </button>
        </div>
    );
}

interface MatchTableProps {
    table: GameTable;
    seats: Seat[];
    hostUserId: number | null;
    viewerId: number | null;
    view: MatchView;
    live: boolean;
    apply: MatchState['apply'];
    refetch: MatchState['refetch'];
    sleeveId: string | null;
    playmatId: string | null;
    avatarIcon: string | null;
    playerName: string;
}

interface ZoneRef {
    seat: number;
    zone: 'graveyard' | 'exile';
}

const NO_LINKS: TableLink[] = [];
const COMPACT_TABLE = '(max-width: 40rem)';

function subscribeToTableWidth(onChange: () => void) {
    const query = window.matchMedia(COMPACT_TABLE);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

function isCompactTable() {
    return window.matchMedia(COMPACT_TABLE).matches;
}

/** The seat's view of a running match. Every action is a choice the engine offered; nothing is decided here. */
function MatchTable({
    table,
    seats,
    hostUserId,
    viewerId,
    view,
    live,
    apply,
    refetch,
    sleeveId,
    playmatId,
    avatarIcon,
    playerName,
}: MatchTableProps) {
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    /** This viewer gave up the match on this page. A new match on the table starts with nobody conceded. */
    const [conceded, setConceded] = useState(false);
    useEffect(() => setConceded(false), [view.match_id]);
    const [inspected, setInspected] = useState<CardView | null>(null);
    // The card a first tap picked. It only counts for the prompt it was picked under.
    const [selection, setSelection] = useState<{
        cardId: number;
        promptId: number | null;
    } | null>(null);
    const [zone, setZone] = useState<ZoneRef | null>(null);
    const [handOverride, setHandOverride] = useState<boolean | null>(null);
    const [confirmAction, setConfirmAction] = useState<'close' | 'concede' | null>(null);
    const [pointedTarget, setPointedTarget] = useState<string | null>(null);
    const [focusedTarget, setFocusedTarget] = useState<string | null>(null);
    const [highlightedLink, setHighlightedLink] = useState<TableLink | null>(null);
    /** The card a finger is holding: a small preview that closes when the hold ends. */
    const [peek, setPeek] = useState<CardView | null>(null);
    const fieldRef = useRef<HTMLDivElement>(null);
    useTableMotion(fieldRef, view);
    const short = useShortTable();
    const compact = useSyncExternalStore(subscribeToTableWidth, isCompactTable);

    const mySeat = view.seat;
    const me = view.players.find((player) => player.seat === mySeat);
    const opponents = view.players.filter((player) => player.seat !== mySeat);
    const prompt = view.prompt;
    const optionsByCard = optionsForCard(prompt);
    const plainOptions =
        prompt?.options.filter((option) => option.card_id === null && option.target?.kind !== 'card') ?? [];
    const targetOptions = new Map<string, OptionView>();
    for (const option of prompt?.options ?? []) {
        if (!option.target) continue;
        const key = anchorKey(option.target);
        // A counterspell may offer both a card and a spell-ability choice for the same stack item.
        if (!targetOptions.has(key) || option.card_id === null) targetOptions.set(key, option);
    }
    const links = view.links ?? NO_LINKS;
    const linkedCards = new Set(
        links.flatMap(({ from, to }) =>
            [from, to].filter((anchor) => anchor.kind === 'card').map((anchor) => anchor.id),
        ),
    );
    const pointedOption = targetOptions.get(pointedTarget ?? focusedTarget ?? '');
    const preview = pointedOption?.target
        ? {
              kind: pointedOption.kind === 'block' ? ('block' as const) : ('target' as const),
              from: prompt?.source ?? null,
              to: pointedOption.target,
          }
        : null;
    const focusedLink = highlightedLink && links.includes(highlightedLink) ? highlightedLink : null;
    /** Every permanent fighting in the combat under way, with its part in it. */
    const combat = combatRoles(view);
    /** A choice about cards the table does not show (a dig, a scry) or that places cards opens its own window. */
    const choosingCards = needsCardChoice(prompt, (id) => findCard(view, id) !== null);
    /** The decision bar lists responses and Resolve while the viewer has priority on the stack. */
    const respondingToStack = prompt?.kind === 'priority' && view.stack.length > 0;
    const decisionOptions = respondingToStack ? prompt.options : plainOptions;
    /** Play or draw is answered on the opening roll screen, not in the prompt bar. */
    const choosingOpening = prompt?.kind === 'play_or_draw' && view.opening !== null;
    const seatName = (seat: number) => view.players.find((player) => player.seat === seat)?.name ?? `Seat ${seat}`;
    const playmat = getPlaymat(playmatId);
    const finished = view.finished || view.status === 'finished';
    const navigate = useNavigate();
    const viewerIsHost = viewerId !== null && viewerId === hostUserId;
    const handOpen = handOverride ?? !(compact && combat.size > 0);
    // Only a table whose other seats are all bots may close in the middle of a match. A person there keeps their game.
    const personBesideHost = seats.some((seat) => seat.user_id !== null && seat.user_id !== hostUserId);
    const canCloseTable = viewerIsHost && (finished || !personBesideHost);

    /** The host closes the table from the match. A match still running with only bots at the table is abandoned. */
    async function closeTable() {
        if (busy || !canCloseTable) return;
        setConfirmAction(null);
        setBusy(true);
        try {
            await api.post(`/api/tables/${encodeURIComponent(table.code)}/close`);
            void navigate('/');
        } catch (failure) {
            setNotice(errorMessage(failure, 'The table could not be closed.'));
            setBusy(false);
        }
    }

    const inspectedOptions = inspected ? (optionsByCard.get(inspected.id) ?? []) : [];
    const selectedId = selection && selection.promptId === (prompt?.prompt_id ?? null) ? selection.cardId : null;
    const selectedCard = selectedId === null ? null : findCard(view, selectedId);
    const selectedOptions = selectedCard ? (optionsByCard.get(selectedCard.id) ?? []) : [];
    // In my main phase with a land in hand but no land offered, the land drop is already used this turn.
    const landDropUsed =
        view.active_seat === mySeat &&
        view.phase.startsWith('MAIN') &&
        (me?.hand.some(isLandView) ?? false) &&
        !(prompt?.options.some((option) => option.kind === 'play_land') ?? false);
    const handHint =
        prompt?.kind === 'choose_card' && selectedCard === null
            ? 'Tap the card you choose'
            : selectedCard === null && landDropUsed
              ? 'Land already played this turn'
              : optionsByCard.size === 0
                ? 'Hold a card to peek'
                : selectedCard === null
                  ? 'Drag to play · hold to peek'
                  : selectedOptions.length === 0
                    ? 'Nothing to play with this card'
                    : 'Choose an action for the selected card';

    // Eight cards fit a tablet's hand row only when they are a little narrower than on a desktop.
    const handCardWidth = compact ? 72 : short ? 82 : 102;

    async function choose(option: OptionView) {
        if (!prompt || busy) return;
        setBusy(true);
        setNotice(null);
        try {
            const body = await api.post<{ match: MatchView }>(
                `/api/tables/${encodeURIComponent(table.code)}/match/choices`,
                {
                    revision: prompt.revision,
                    prompt_id: prompt.prompt_id,
                    option_id: option.id,
                },
            );
            apply(body.match);
            setInspected(null);
            setSelection(null);
            setPointedTarget(null);
            setFocusedTarget(null);
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 409) {
                setNotice('The table moved on. Showing the latest decision.');
                await refetch();
            } else {
                setNotice(errorMessage(failure, 'That choice is not legal right now.'));
            }
        } finally {
            setBusy(false);
        }
    }

    /** Gives up the match for the viewer's seat. The engine removes the seat from the game at its next decision. */
    async function concede() {
        if (busy || conceded || finished) return;
        setConfirmAction(null);
        setBusy(true);
        setNotice(null);
        try {
            const body = await api.post<{ match: MatchView }>(
                `/api/tables/${encodeURIComponent(table.code)}/match/concede`,
            );
            apply(body.match);
            setConceded(true);
            setInspected(null);
            setSelection(null);
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 409) {
                setNotice('The table moved on. Showing the latest decision.');
                await refetch();
            } else {
                setNotice(errorMessage(failure, 'The match could not be conceded.'));
            }
        } finally {
            setBusy(false);
        }
    }

    /** A tap selects the card; its actions appear on the bar above the hand. A second tap acts on it. */
    function tapCard(card: CardView) {
        if (busy) return;
        const options = optionsByCard.get(card.id);
        if (options?.length === 1 && options[0].target?.kind === 'card') {
            void choose(options[0]);
            return;
        }
        if (selectedId !== card.id) {
            setSelection({ cardId: card.id, promptId: prompt?.prompt_id ?? null });
            return;
        }
        playOrDetails(card);
    }

    /** One action plays at once. Several, or none, open the card's details, which list them. */
    function playOrDetails(card: CardView) {
        if (busy) return;
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            void choose(options[0]);
            return;
        }
        setInspected(card);
    }

    /** Dropping a hand card on the table plays it. Several actions leave it selected, so the bar lists them. */
    function dropOnTable(card: CardView, zone: string) {
        if (busy || zone !== 'battlefield') return;
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            void choose(options[0]);
        } else if (options.length > 1) {
            setSelection({ cardId: card.id, promptId: prompt?.prompt_id ?? null });
        }
    }

    function boardProps(card: CardView) {
        return {
            options: optionsByCard.get(card.id) ?? [],
            selected: selectedId === card.id,
            onTap: () => tapCard(card),
            onHold: () => setPeek(card),
            onHoldEnd: () => setPeek(null),
            onDetails: () => setInspected(card),
        };
    }

    function targetFor(anchor: TableAnchor) {
        return targetOptions.get(anchorKey(anchor));
    }

    function chooseTarget(anchor: TableAnchor) {
        const option = targetFor(anchor);
        if (option) void choose(option);
    }

    function isActionable(card: CardView) {
        return linkedCards.has(card.id) || optionsByCard.has(card.id);
    }

    if (!me) {
        return <p className="px-6 py-16 text-sm text-ink-muted">Your seat is missing from this match.</p>;
    }

    const zoneCards = zone ? (view.players.find((player) => player.seat === zone.seat)?.[zone.zone] ?? []) : [];

    return (
        <div
            ref={fieldRef}
            className="arena flex min-h-screen w-full flex-col text-ink md:h-dvh md:min-h-0 md:overflow-hidden"
            onPointerDown={(event) => {
                // A press on open table (not on a card or a panel) drops the current pick.
                if (selection && !(event.target as Element).closest('.table-card, button, dialog, summary, .fixed'))
                    setSelection(null);
            }}
            onPointerOver={(event) => setPointedTarget(anchorAt(event.target))}
            onPointerLeave={() => setPointedTarget(null)}
            onFocus={(event) => setFocusedTarget(anchorAt(event.target))}
            onBlur={(event) => setFocusedTarget(anchorAt(event.relatedTarget))}
            style={{
                ['--mat-base' as string]: playmat.base,
                ['--mat-ink' as string]: playmat.ink,
                ['--mat-art' as string]: playmatArtUrl(playmat.id),
            }}
        >
            <header className="arena-hud sticky top-0 z-40 flex items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4">
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                    <Link
                        to="/"
                        className="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-3"
                    >
                        Lobby
                    </Link>
                    {viewerIsHost && (
                        <button
                            type="button"
                            onClick={() => setConfirmAction('close')}
                            disabled={!canCloseTable || busy}
                            title={canCloseTable ? 'Close this table' : 'Finish the match before you close this table'}
                            aria-label="Close table"
                            className="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-3 disabled:opacity-40"
                        >
                            <Archive className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Close table</span>
                        </button>
                    )}
                    <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                            <h1 className="min-w-0 truncate font-display text-base leading-tight text-ink sm:text-lg">
                                {table.name}
                            </h1>
                            <span className="hidden shrink-0 rounded border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-semibold capitalize text-gold sm:inline">
                                {table.format}
                            </span>
                        </div>
                        <p className="font-mono text-[10px] text-ink-muted">Code: {table.code}</p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface-1 px-2.5 py-1.5 text-xs sm:gap-2 sm:px-3">
                    {!finished && (
                        <button
                            type="button"
                            onClick={() => setConfirmAction('concede')}
                            disabled={busy || conceded}
                            title={conceded ? 'You conceded this match' : 'Give up this match'}
                            aria-label="Concede match"
                            className="flex shrink-0 items-center gap-1.5 rounded border border-danger-deep/60 bg-surface-2 px-2 py-1 text-[11px] font-medium text-ink hover:bg-surface-3 disabled:opacity-40"
                        >
                            <Flag className="h-3.5 w-3.5 text-danger" />
                            <span className="hidden sm:inline">{conceded ? 'Conceded' : 'Concede'}</span>
                        </button>
                    )}
                    <span className="font-bold text-gold">Turn {view.turn}</span>
                    <span className="text-ink-muted">{phaseLabel(view.phase)}</span>
                    {!finished && (
                        <span className="flex items-center gap-1.5 text-[10px] text-ink-faint">
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-gold' : 'animate-pulse bg-ink-faint'}`}
                            />
                            {live ? 'Live' : 'Reconnecting…'}
                        </span>
                    )}
                </div>
            </header>

            {notice && (
                <div role="status" className="fixed top-16 left-1/2 z-50 -translate-x-1/2 px-4">
                    <div className="flex items-center gap-2.5 rounded-md border border-gold-deep bg-surface-1 px-4 py-2.5 text-xs font-medium text-ink shadow-2xl">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
                        <span>{notice}</span>
                        <button
                            type="button"
                            onClick={() => setNotice(null)}
                            aria-label="Dismiss"
                            className="rounded p-1 text-ink-muted hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

            <main
                className="table-content flex flex-1 flex-col gap-3 px-4 py-3 sm:px-6 md:min-h-0 md:gap-2 md:overflow-y-auto md:py-2"
                data-link-clip
            >
                {conceded && !finished && (
                    <p
                        role="status"
                        className="rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-2.5 text-xs text-ink"
                    >
                        You conceded. The rest of the table plays on without you.
                    </p>
                )}

                {view.status === 'error' && (
                    <p
                        role="alert"
                        className="rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-2.5 text-xs text-ink"
                    >
                        The engine stopped this match. Reload the page to restore it from the journal.
                    </p>
                )}

                {opponents.length > 0 && (
                    <div
                        data-seats={opponents.length}
                        data-link-clip
                        className={`arena-pod md:min-h-0 md:flex-[4] md:grid-rows-[minmax(0,1fr)] ${
                            opponents.length > 1 ? 'arena-pod-multi' : ''
                        }`}
                    >
                        {opponents.map((opponent) => (
                            <OpponentSeat
                                key={opponent.seat}
                                player={opponent}
                                bot={seats.find((seat) => seat.seat === opponent.seat)?.is_bot ?? false}
                                sleeveId={seats.find((seat) => seat.seat === opponent.seat)?.sleeve ?? null}
                                active={view.active_seat === opponent.seat}
                                onInspect={(card) => (optionsByCard.has(card.id) ? tapCard(card) : setInspected(card))}
                                onOpenZone={(seat, zoneName) => setZone({ seat, zone: zoneName })}
                                combat={combat}
                                actionable={isActionable}
                                playable={(card) => optionsByCard.has(card.id)}
                                target={(card) => Boolean(targetFor(cardAnchor(card.id)))}
                                playerTarget={Boolean(targetFor({ kind: 'player', id: opponent.seat }))}
                                onTargetPlayer={() => chooseTarget({ kind: 'player', id: opponent.seat })}
                                busy={busy}
                            />
                        ))}
                    </div>
                )}

                <div className="arena-turn flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span className="arena-turn-owner">{statusLine(view, mySeat, seatName)}</span>
                    <StackOverlay
                        stack={view.stack}
                        revision={view.revision}
                        sleeveId={sleeveId}
                        seatName={seatName}
                        waitingSeat={view.waiting_seat === mySeat ? null : view.waiting_seat}
                        targetFor={(id) => targetFor({ kind: 'stack', id })}
                        onChoose={(option) => void choose(option)}
                        busy={busy}
                    />
                    <LinkSummary view={view} links={links} onHighlight={setHighlightedLink} />
                </div>
                <div className="arena-player grid gap-4 md:min-h-0 md:flex-[7] md:grid-cols-[150px_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto] lg:flex-[5] lg:grid-cols-[180px_minmax(0,1fr)_188px] lg:grid-rows-[minmax(0,1fr)]">
                    <aside className="flex flex-col gap-2.5">
                        <PlayerBadge
                            player={me}
                            name={playerName}
                            active={view.active_seat === mySeat}
                            icon={<AvatarMark id={avatarIcon} className="size-5" />}
                            target={Boolean(targetFor({ kind: 'player', id: mySeat }))}
                            onTarget={() => chooseTarget({ kind: 'player', id: mySeat })}
                            busy={busy}
                        />
                        <LandTally cards={me.battlefield} pool={me.mana_pool} />
                        {/* Tall on purpose: on a tablet in portrait it would push the whole table below the fold. */}
                        {!short && (
                            <div className="hidden lg:block">
                                <ManaPoolBar manaPool={toManaPool(me.mana_pool)} />
                            </div>
                        )}
                    </aside>

                    <section
                        className="arena-field arena-lane flex min-h-[155px] min-w-0 flex-col p-2 md:min-h-0"
                        data-drop-zone="battlefield"
                    >
                        <div className="flex items-center justify-between gap-2 px-1">
                            <ZoneTitle label="Your battlefield" count={me.battlefield.length} />
                        </div>
                        <Battlefield
                            cards={me.battlefield}
                            side="near"
                            front={short ? [56, 132] : [64, 160]}
                            back={short ? [40, 92] : [48, 108]}
                            combat={combat}
                            actionable={isActionable}
                            empty="Nothing on your battlefield yet. Drag a card here to play it."
                            className="flex-1 pt-1 pb-7"
                            renderCard={(card, width, row, role) => (
                                <BoardCard
                                    card={card}
                                    width={width}
                                    zone={zoneOf(
                                        mySeat,
                                        row === 'front' ? 'creatures' : isLandView(card) ? 'lands' : 'other',
                                    )}
                                    combat={role}
                                    {...boardProps(card)}
                                    sleeveId={sleeveId}
                                />
                            )}
                        />
                    </section>

                    <aside className="grid grid-cols-2 content-start gap-2.5 text-[10px] text-ink-muted md:col-span-2 md:grid-cols-4 lg:col-span-1 lg:grid-cols-2">
                        <div className="flex flex-col items-center gap-1.5">
                            <span className="zone-title">Library</span>
                            <div className="zone-card w-[74px]" data-library-seat={mySeat}>
                                <SleeveStack sleeveId={sleeveId} count={me.library_size} />
                            </div>
                            <span className="zone-count">{me.library_size}</span>
                        </div>

                        <div className="flex flex-col items-center gap-1.5">
                            <span className="zone-title">Command</span>
                            {me.command.length > 0 ? (
                                <div className="flex flex-wrap justify-center gap-1">
                                    {me.command.map((card) => (
                                        <BoardCard
                                            key={card.id}
                                            card={card}
                                            zone={zoneOf(mySeat, 'command')}
                                            width={short ? 50 : 68}
                                            {...boardProps(card)}
                                            sleeveId={sleeveId}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="zone-card flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void text-center text-ink-faint">
                                    None
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            data-table-zone={zoneOf(mySeat, 'graveyard')}
                            data-has-option={me.graveyard.some((card) => optionsByCard.has(card.id)) || undefined}
                            onClick={() => setZone({ seat: mySeat, zone: 'graveyard' })}
                            className="flex flex-col items-center gap-1.5 rounded p-0.5 hover:text-ink"
                        >
                            <span className="zone-title">Graveyard</span>
                            {me.graveyard[0] ? (
                                <TableCard
                                    card={cardFromView(me.graveyard[0])}
                                    width={short ? 60 : 74}
                                    cardId={me.graveyard[0].id}
                                    zone={zoneOf(mySeat, 'graveyard')}
                                />
                            ) : (
                                <div className="zone-card flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Skull className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                            <span className="zone-count">{me.graveyard.length}</span>
                        </button>

                        <button
                            type="button"
                            data-table-zone={zoneOf(mySeat, 'exile')}
                            data-has-option={me.exile.some((card) => optionsByCard.has(card.id)) || undefined}
                            onClick={() => setZone({ seat: mySeat, zone: 'exile' })}
                            className="flex flex-col items-center gap-1.5 rounded p-0.5 hover:text-ink"
                        >
                            <span className="zone-title">Exile</span>
                            {me.exile[0] ? (
                                <TableCard
                                    card={cardFromView(me.exile[0])}
                                    width={short ? 60 : 74}
                                    cardId={me.exile[0].id}
                                    zone={zoneOf(mySeat, 'exile')}
                                />
                            ) : (
                                <div className="zone-card flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Ban className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                            <span className="zone-count">{me.exile.length}</span>
                        </button>
                    </aside>
                </div>
            </main>

            <section className="arena-dock" aria-label="Hand and decisions">
                {prompt && !choosingCards && !choosingOpening && (
                    <div className="arena-decision" data-kind={prompt.kind} aria-busy={busy}>
                        <div className="arena-decision-copy" data-prompt-source role="status">
                            {prompt.kind === 'target' && <Crosshair size={17} aria-hidden="true" />}
                            <div>
                                <h2>{respondingToStack ? 'Respond to the stack' : prompt.title}</h2>
                                {prompt.kind === 'target' && <p>Choose a highlighted target.</p>}
                            </div>
                        </div>
                        <div className="arena-options">
                            {decisionOptions.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    disabled={busy}
                                    className={`disabled:opacity-40 ${
                                        option.kind === 'pass_turn' || (option.kind === 'pass' && !respondingToStack)
                                            ? 'arena-action-secondary'
                                            : 'btn-primary'
                                    }`}
                                    data-option-target={option.target ? anchorKey(option.target) : undefined}
                                    onClick={() => void choose(option)}
                                >
                                    {respondingToStack && option.kind === 'pass' ? (
                                        'Resolve'
                                    ) : (
                                        <OptionLabel label={option.label} />
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                <div className="arena-hand">
                    <button
                        type="button"
                        className="arena-hand-toggle"
                        aria-controls="arena-hand-cards"
                        aria-expanded={handOpen}
                        onClick={() => setHandOverride(!handOpen)}
                    >
                        <strong>Your hand</strong>
                        <span>{me.hand.length}</span>
                        {handOpen ? (
                            <ChevronDown size={16} aria-hidden="true" />
                        ) : (
                            <ChevronUp size={16} aria-hidden="true" />
                        )}
                        <span className="arena-hand-hint">{handOpen ? handHint : ''}</span>
                    </button>
                    {selectedCard && (
                        <div
                            className="arena-selection flex flex-wrap items-center justify-center gap-1.5"
                            role="toolbar"
                            aria-label={`Actions for ${selectedCard.name}`}
                        >
                            <span className="max-w-[9rem] truncate text-xs font-semibold text-gold-soft">
                                {selectedCard.name}
                            </span>
                            {selectedOptions.length > 0 && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => playOrDetails(selectedCard)}
                                    className="btn-primary rounded px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                                >
                                    {playLabel(selectedOptions)}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setInspected(selectedCard)}
                                className="arena-action-secondary"
                            >
                                See details
                            </button>
                            <button
                                type="button"
                                aria-label="Clear selection"
                                onClick={() => setSelection(null)}
                                className="arena-action-secondary"
                            >
                                <X size={14} aria-hidden="true" />
                            </button>
                        </div>
                    )}
                    <div
                        id="arena-hand-cards"
                        hidden={!handOpen}
                        className="arena-hand-scroll hand-row"
                        data-link-clip
                        data-hand-seat={mySeat}
                    >
                        <div className="arena-hand-row">
                            {me.hand.length === 0 ? (
                                <p className="text-xs text-ink-muted">Your hand is empty.</p>
                            ) : (
                                me.hand.map((card) => (
                                    <BoardCard
                                        key={card.id}
                                        card={card}
                                        width={handCardWidth}
                                        zone={zoneOf(mySeat, 'hand')}
                                        {...boardProps(card)}
                                        onDrop={(zone) => dropOnTable(card, zone)}
                                        sleeveId={sleeveId}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </section>

            <TableLinks rootRef={fieldRef} view={view} links={focusedLink ? [focusedLink] : links} preview={preview} />
            <TurnBanner turn={view.turn} />
            <LifeFlash life={me.life} />
            <CombatBanner view={view} mySeat={mySeat} />
            <TableNotices view={view} mySeat={mySeat} />
            <GameLog lines={view.log ?? []} />
            {!finished && (
                <OpeningRoll
                    view={view}
                    mySeat={mySeat}
                    seatName={seatName}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                />
            )}
            {finished && <MatchResult view={view} mySeat={mySeat} conceded={conceded} seatName={seatName} />}

            {prompt && choosingCards && (
                <CardChoice
                    key={prompt.prompt_id}
                    prompt={prompt}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                    onInspect={setInspected}
                />
            )}

            {confirmAction && (
                <Modal
                    title={confirmAction === 'concede' ? 'Concede match?' : 'Close table?'}
                    description={
                        confirmAction === 'concede'
                            ? 'You lose the match. This cannot be undone.'
                            : finished
                              ? 'The table leaves the lobby. The match stays saved.'
                              : 'The current match ends. Its record stays saved.'
                    }
                    size="compact"
                    onClose={() => setConfirmAction(null)}
                >
                    <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className="arena-action-secondary" onClick={() => setConfirmAction(null)}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="arena-action-danger"
                            disabled={busy}
                            onClick={() => void (confirmAction === 'concede' ? concede() : closeTable())}
                        >
                            {confirmAction === 'concede' ? 'Concede' : 'Close table'}
                        </button>
                    </div>
                </Modal>
            )}

            {zone && (
                <ZoneViewer
                    title={`${seatName(zone.seat)} · ${zone.zone === 'graveyard' ? 'Graveyard' : 'Exile'}`}
                    cards={zoneCards}
                    onClose={() => setZone(null)}
                    onInspect={setInspected}
                    available={(card) => optionsByCard.has(card.id)}
                    sleeveId={sleeveId}
                />
            )}

            {peek && <CardPeek card={peek} />}

            {inspected && (
                <CardInspector
                    card={findCard(view, inspected.id) ?? inspected}
                    sleeveId={sleeveId}
                    controller={
                        inspected.controller_seat === mySeat ? 'You control this' : seatName(inspected.controller_seat)
                    }
                    notice={notice}
                    options={inspectedOptions}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                    onClose={() => setInspected(null)}
                />
            )}
        </div>
    );
}

function anchorAt(target: EventTarget | null): string | null {
    if (!(target instanceof Element)) return null;
    const element = target.closest('[data-option-target], [data-table-anchor], [data-card-id]');
    if (!element) return null;
    return (
        element.getAttribute('data-option-target') ??
        element.getAttribute('data-table-anchor') ??
        anchorKey(cardAnchor(Number(element.getAttribute('data-card-id'))))
    );
}

/** A zone's title on the mat, with its card count when the zone shows a list. */
function ZoneTitle({ label, count }: { label: string; count?: number }) {
    return (
        <div className="mb-1.5 flex items-center gap-2">
            <span className="zone-title">{label}</span>
            {count !== undefined && <span className="zone-count">{count}</span>}
        </div>
    );
}

function BoardCard({
    card,
    width,
    zone,
    options,
    selected,
    sleeveId,
    onTap,
    onHold,
    onHoldEnd,
    onDetails,
    onDrop,
    combat,
}: {
    card: CardView;
    width: number;
    zone: string;
    combat?: CombatRole;
    options: OptionView[];
    selected: boolean;
    sleeveId: string | null;
    onTap: () => void;
    onHold: () => void;
    onHoldEnd: () => void;
    onDetails: () => void;
    onDrop?: (zone: string) => void;
}) {
    const playable = options.length > 0;
    return (
        <TableCard
            card={cardFromView(card)}
            sleeveId={sleeveId}
            width={width}
            cardId={card.id}
            zone={zone}
            tapped={card.tapped}
            faceDown={card.face_down}
            counters={card.counters.length}
            playable={playable}
            selected={selected}
            className={options.some((option) => option.target) ? 'arena-card-target' : undefined}
            title={card.name}
            onClick={onTap}
            onHold={onHold}
            onHoldEnd={onHoldEnd}
            onDetails={onDetails}
            onDrop={onDrop}
            combat={combat}
        />
    );
}

/** Each attacker and blocker of the combat under way, by card id. */
function combatRoles(view: MatchView): Map<number, CombatRole> {
    const roles = new Map<number, CombatRole>();
    for (const line of view.combat ?? []) {
        roles.set(line.attacker_id, 'attacking');
        for (const blocker of line.blocker_ids) roles.set(blocker, 'blocking');
    }
    return roles;
}

/** The card, large, while a finger holds it. It takes no pointer events, so a drag passes straight through it. */
function CardPeek({ card }: { card: CardView }) {
    return (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
            <ProxyCard
                card={cardFromView(card)}
                size="xl"
                interactive={false}
                faceDown={card.face_down}
                counters={card.counters.length}
                className="!w-[min(280px,64vw)]"
            />
        </div>
    );
}

/** The card with this engine id, wherever it sits on the table. */
function findCard(view: MatchView, id: number): CardView | null {
    for (const player of view.players) {
        for (const cards of [player.hand, player.battlefield, player.graveyard, player.exile, player.command]) {
            const found = cards.find((card) => card.id === id);
            if (found) return found;
        }
    }
    return null;
}

/** The label of the bar's main button: a single play reads as "Play card", several actions as a count. */
function playLabel(options: OptionView[]): string {
    if (options.length > 1) return `Actions (${options.length})`;
    return /^(Play|Cast)\b/.test(options[0].label) ? 'Play card' : options[0].label;
}

function ZoneViewer({
    title,
    cards,
    available,
    sleeveId,
    onClose,
    onInspect,
}: {
    title: string;
    cards: CardView[];
    available: (card: CardView) => boolean;
    sleeveId: string | null;
    onClose: () => void;
    onInspect: (card: CardView) => void;
}) {
    return (
        <Modal
            title={title}
            description={`${cards.length} ${cards.length === 1 ? 'card' : 'cards'}`}
            size="wide"
            onClose={onClose}
        >
            {cards.length ? (
                <div className="arena-zone-grid">
                    {cards.map((card) => (
                        <TableCard
                            key={card.id}
                            card={cardFromView(card)}
                            width={112}
                            title={card.name}
                            faceDown={card.face_down}
                            sleeveId={sleeveId}
                            playable={available(card)}
                            onClick={() => onInspect(card)}
                        />
                    ))}
                </div>
            ) : (
                <p className="arena-empty-panel">This zone is empty.</p>
            )}
        </Modal>
    );
}

function CardInspector({
    card,
    options,
    busy,
    controller,
    notice,
    sleeveId,
    onChoose,
    onClose,
}: {
    card: CardView;
    options: OptionView[];
    busy: boolean;
    controller: string;
    notice: string | null;
    sleeveId: string | null;
    onChoose: (option: OptionView) => void;
    onClose: () => void;
}) {
    return (
        <Modal title={card.name} description={card.type_line || undefined} size="wide" onClose={onClose}>
            <div className="arena-inspector-grid">
                <div className="arena-inspector-art">
                    <ProxyCard
                        card={cardFromView(card)}
                        size="md"
                        interactive={false}
                        faceDown={card.face_down}
                        sleeveId={sleeveId}
                        counters={card.counters.length}
                        className="max-w-full"
                    />
                    {card.set_code && (
                        <p className="mt-1.5 text-xs text-ink-muted">
                            {card.set_code.toUpperCase()}
                            {card.collector_number ? ` · #${card.collector_number}` : ''}
                        </p>
                    )}
                </div>
                <div className="min-w-0 space-y-3">
                    <div className="arena-card-meta">
                        <span>{controller}</span>
                        {card.stats && <span>{card.stats}</span>}
                        {card.tapped && <span>Tapped</span>}
                        {card.face_down && <span>Face down</span>}
                        {card.counters.map((counter) => (
                            <span key={counter}>{counter}</span>
                        ))}
                    </div>
                    {card.oracle_text && <p className="arena-card-text">{renderOracleWithSymbols(card.oracle_text)}</p>}
                    {notice && (
                        <p role="alert" className="text-sm text-danger">
                            {notice}
                        </p>
                    )}
                    {options.length ? (
                        <div className="arena-options">
                            {options.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onChoose(option)}
                                    className="btn-primary disabled:opacity-40"
                                >
                                    <OptionLabel label={option.label} />
                                </button>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-ink-muted">No actions available for this card.</p>
                    )}
                </div>
            </div>
        </Modal>
    );
}

function statusLine(view: MatchView, mySeat: number, seatName: (seat: number) => string): string {
    if (view.finished) return 'Game over';
    if (view.status === 'running') return 'Forge is working…';
    // Forge names no active seat while the opening decisions run; the seats still owing one are not shown here.
    if (view.active_seat < 0) return 'Waiting for the other players';
    if (view.active_seat === mySeat) return 'Your turn';
    return `${seatName(view.active_seat)} is playing`;
}
