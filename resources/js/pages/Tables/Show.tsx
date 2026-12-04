import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { AlertTriangle, Ban, Heart, Pin, PinOff, Skull, X } from 'lucide-react';
import { ProxyCard } from '../../components/ProxyCard';
import { SleeveStack } from '../../components/SleeveBack';
import { ManaPoolBar } from '../../components/tabletop/ManaPoolBar';
import { OpponentSeat } from '../../components/tabletop/OpponentSeat';
import { StackOverlay } from '../../components/tabletop/StackOverlay';
import { TableCard } from '../../components/tabletop/TableCard';
import { LifeChange, TurnBanner } from '../../components/tabletop/TableCues';
import { TableReadyRoom } from '../../components/tabletop/TableReadyRoom';
import { api, ApiError, errorMessage } from '../../lib/api';
import { getPlaymat } from '../../lib/cosmetics';
import { playmatArtUrl } from '../../lib/cosmeticArt';
import { AvatarMark } from '../../components/AvatarMark';
import {
    cardFromView,
    isCreatureLaneView,
    isLandView,
    optionsForCard,
    phaseLabel,
    toManaPool,
} from '../../lib/matchView';
import { useTableMotion, zoneOf } from '../../lib/tableMotion';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import { useMatch, type MatchState } from '../../lib/useMatch';
import type { CardView, MatchView, OptionView, Seat } from '../../types/match';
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
        api.post<TableState>(`/api/tables/${encodeURIComponent(code)}/join`, { invite_token: invite })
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
            table={table.data.table}
            seats={table.data.seats}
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

/** The seat's view of a running match. Every action is a choice the engine offered; nothing is decided here. */
function MatchTable({
    table,
    seats,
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
    const [inspected, setInspected] = useState<CardView | null>(null);
    const [zone, setZone] = useState<ZoneRef | null>(null);
    const [handPinned, setHandPinned] = useState(false);
    const [handHovered, setHandHovered] = useState(false);
    const fieldRef = useRef<HTMLDivElement>(null);
    useTableMotion(fieldRef, view);

    const mySeat = view.seat;
    const me = view.players.find((player) => player.seat === mySeat);
    const opponents = view.players.filter((player) => player.seat !== mySeat);
    const prompt = view.prompt;
    const optionsByCard = optionsForCard(prompt);
    const plainOptions = prompt?.options.filter((option) => option.card_id === null) ?? [];
    const seatName = (seat: number) => view.players.find((player) => player.seat === seat)?.name ?? `Seat ${seat}`;
    const playmat = getPlaymat(playmatId);
    const finished = view.finished || view.status === 'finished';
    const inspectedOptions = inspected ? (optionsByCard.get(inspected.id) ?? []) : [];

    async function choose(option: OptionView) {
        if (!prompt || busy) return;
        setBusy(true);
        setNotice(null);
        try {
            const body = await api.post<{ match: MatchView }>(
                `/api/tables/${encodeURIComponent(table.code)}/match/choices`,
                { revision: prompt.revision, prompt_id: prompt.prompt_id, option_id: option.id },
            );
            apply(body.match);
            setInspected(null);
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

    if (!me) {
        return <p className="px-6 py-16 text-sm text-ink-muted">Your seat is missing from this match.</p>;
    }

    const creatures = me.battlefield.filter(isCreatureLaneView);
    const lands = me.battlefield.filter(isLandView);
    const others = me.battlefield.filter((card) => !isCreatureLaneView(card) && !isLandView(card));
    const zoneCards = zone ? (view.players.find((player) => player.seat === zone.seat)?.[zone.zone] ?? []) : [];

    return (
        <div
            ref={fieldRef}
            className="arena flex min-h-screen w-full flex-col text-ink"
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

            <div className="flex flex-1 flex-col gap-3 px-4 py-3 pb-44 sm:px-6">
                {finished && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gold-deep/60 bg-gold-dim px-4 py-3 text-sm text-gold-soft">
                        <span>{winnerLine(view, mySeat, seatName)}</span>
                        <Link
                            to="/"
                            className="rounded border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3"
                        >
                            Back to lobby
                        </Link>
                    </div>
                )}

                {view.status === 'error' && (
                    <p
                        role="alert"
                        className="rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-2.5 text-xs text-ink"
                    >
                        The engine stopped this match. Reload the page to restore it from the journal.
                    </p>
                )}

                {prompt && (
                    <div className="relative z-50 flex flex-wrap items-center justify-between gap-3 rounded-md border border-gold-deep/60 bg-gold-dim px-4 py-2.5">
                        <div className="text-xs text-gold-soft">
                            <span className="font-semibold">{prompt.title}</span>
                            {plainOptions.length === 0 && (
                                <span className="ml-2 text-ink-muted">Click a highlighted card to choose.</span>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {plainOptions.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void choose(option)}
                                    className={
                                        option.kind === 'pass'
                                            ? 'rounded border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3 disabled:opacity-40'
                                            : 'btn-primary rounded px-4 py-1.5 text-xs font-semibold disabled:opacity-40'
                                    }
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {opponents.length > 0 && (
                    <div className={`arena-pod ${opponents.length > 1 ? 'arena-pod-multi' : ''}`}>
                        {opponents.map((opponent) => (
                            <OpponentSeat
                                key={opponent.seat}
                                player={opponent}
                                bot={seats.find((seat) => seat.seat === opponent.seat)?.is_bot ?? false}
                                active={view.active_seat === opponent.seat}
                                phaseLabel={phaseLabel(view.phase)}
                                onInspect={(card) => setInspected(card)}
                                onOpenZone={(seat, zoneName) => setZone({ seat, zone: zoneName })}
                            />
                        ))}
                    </div>
                )}

                <div className="arena-turn flex flex-wrap items-center justify-between gap-3 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {view.players.map((player) => {
                            const isActive = view.active_seat === player.seat;
                            return (
                                <span
                                    key={player.seat}
                                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                                        isActive
                                            ? 'border-gold bg-gold-dim font-semibold text-gold-soft'
                                            : 'border-line text-ink-muted'
                                    }`}
                                >
                                    {isActive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />}
                                    {player.seat === mySeat ? 'You' : player.name}
                                </span>
                            );
                        })}
                    </div>
                    <span className="text-xs text-ink-muted">{statusLine(view, mySeat, seatName)}</span>
                </div>

                <div className="arena-player grid gap-4 md:grid-cols-[150px_minmax(0,1fr)] lg:grid-cols-[180px_minmax(0,1fr)_188px]">
                    <aside className="flex flex-col gap-2.5">
                        <div className="flex items-center gap-2.5">
                            <div
                                className="flex h-10 w-10 items-center justify-center rounded border border-line bg-void text-lg"
                                style={{ boxShadow: 'inset 0 0 0 1px #52525b88' }}
                            >
                                <AvatarMark id={avatarIcon} className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-ink">{playerName}</p>
                                <p className="text-[10px] text-ink-faint">
                                    Hand {me.hand_size} · Library {me.library_size}
                                </p>
                            </div>
                        </div>
                        <div className="relative rounded border border-line bg-void p-2">
                            <LifeChange life={me.life} />
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Life</span>
                                <span className="flex items-center gap-1.5 font-display text-2xl text-ink tabular-nums">
                                    <Heart className="h-4 w-4 fill-danger text-danger" />
                                    {me.life}
                                </span>
                            </div>
                        </div>
                        <ManaPoolBar manaPool={toManaPool(me.mana_pool)} />
                    </aside>

                    <section className="arena-field flex min-w-0 flex-col gap-2">
                        <div className="arena-lane grid min-h-[150px] grid-cols-1 gap-3 p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                            <div className="min-w-0">
                                <ZoneTitle label="Creatures & planeswalkers" count={creatures.length} />
                                <div className="flex flex-wrap content-start items-start gap-2">
                                    {creatures.length === 0 ? (
                                        <span className="text-xs italic text-ink-faint">No creatures in play.</span>
                                    ) : (
                                        creatures.map((card) => (
                                            <BoardCard
                                                key={card.id}
                                                card={card}
                                                width={74}
                                                zone={zoneOf(mySeat, 'creatures')}
                                                playable={optionsByCard.has(card.id)}
                                                sleeveId={sleeveId}
                                                onInspect={setInspected}
                                            />
                                        ))
                                    )}
                                </div>
                            </div>
                            <div className="zone-split min-w-0">
                                <ZoneTitle label="Other permanents" count={others.length} />
                                <div className="flex flex-wrap content-start items-start gap-2">
                                    {others.map((card) => (
                                        <BoardCard
                                            key={card.id}
                                            card={card}
                                            width={74}
                                            zone={zoneOf(mySeat, 'other')}
                                            playable={optionsByCard.has(card.id)}
                                            sleeveId={sleeveId}
                                            onInspect={setInspected}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="arena-lane min-h-[118px] p-3">
                            <ZoneTitle label="Lands" count={lands.length} />
                            <div className="flex flex-wrap items-center gap-1.5">
                                {lands.map((card) => (
                                    <BoardCard
                                        key={card.id}
                                        card={card}
                                        width={58}
                                        zone={zoneOf(mySeat, 'lands')}
                                        playable={optionsByCard.has(card.id)}
                                        sleeveId={sleeveId}
                                        onInspect={setInspected}
                                    />
                                ))}
                            </div>
                        </div>
                    </section>

                    <aside className="grid grid-cols-2 content-start gap-2.5 text-[10px] text-ink-muted md:col-span-2 md:grid-cols-4 lg:col-span-1 lg:grid-cols-2">
                        <div className="flex flex-col items-center gap-1.5">
                            <span className="zone-title">Library</span>
                            <div className="w-[74px]" data-library-seat={mySeat}>
                                <SleeveStack sleeveId={sleeveId} count={me.library_size} />
                            </div>
                            <span className="zone-count">{me.library_size}</span>
                        </div>

                        <div className="flex flex-col items-center gap-1.5">
                            <span className="zone-title">Command</span>
                            {me.command[0] ? (
                                <BoardCard
                                    card={me.command[0]}
                                    zone={zoneOf(mySeat, 'command')}
                                    width={74}
                                    playable={optionsByCard.has(me.command[0].id)}
                                    sleeveId={sleeveId}
                                    onInspect={setInspected}
                                />
                            ) : (
                                <div className="flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void text-center text-ink-faint">
                                    None
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => setZone({ seat: mySeat, zone: 'graveyard' })}
                            className="flex flex-col items-center gap-1.5 rounded p-0.5 hover:text-ink"
                        >
                            <span className="zone-title">Graveyard</span>
                            {me.graveyard[0] ? (
                                <TableCard
                                    card={cardFromView(me.graveyard[0])}
                                    width={74}
                                    cardId={me.graveyard[0].id}
                                    zone={zoneOf(mySeat, 'graveyard')}
                                />
                            ) : (
                                <div className="flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Skull className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                            <span className="zone-count">{me.graveyard.length}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setZone({ seat: mySeat, zone: 'exile' })}
                            className="flex flex-col items-center gap-1.5 rounded p-0.5 hover:text-ink"
                        >
                            <span className="zone-title">Exile</span>
                            {me.exile[0] ? (
                                <TableCard
                                    card={cardFromView(me.exile[0])}
                                    width={74}
                                    cardId={me.exile[0].id}
                                    zone={zoneOf(mySeat, 'exile')}
                                />
                            ) : (
                                <div className="flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Ban className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                            <span className="zone-count">{me.exile.length}</span>
                        </button>
                    </aside>
                </div>
            </div>

            <div className="arena-hand pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4">
                <div
                    onMouseEnter={() => setHandHovered(true)}
                    onMouseLeave={() => setHandHovered(false)}
                    className={`pointer-events-auto max-w-full rounded-t-md px-4 pt-1 transition-transform duration-300 ease-out ${
                        handHovered || handPinned ? 'translate-y-0' : 'translate-y-[52%]'
                    }`}
                >
                    <div className="mb-1 flex items-center justify-center">
                        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1 px-3 py-1 text-[11px] text-ink shadow-lg">
                            <span className="font-semibold text-gold-soft">Hand ({me.hand.length})</span>
                            <span className="hidden text-[10px] text-ink-muted sm:inline">
                                Click a highlighted card to play it
                            </span>
                            <button
                                type="button"
                                onClick={() => setHandPinned((pinned) => !pinned)}
                                title={handPinned ? 'Unpin hand' : 'Keep hand raised'}
                                className={`rounded p-1 ${handPinned ? 'bg-gold text-gold-ink' : 'text-ink-muted hover:text-ink'}`}
                            >
                                {handPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                            </button>
                        </div>
                    </div>
                    <div className="flex min-h-[200px] items-end justify-start overflow-x-auto px-4 pt-6 pb-2 sm:justify-center">
                        {me.hand.length === 0 ? (
                            <p className="my-auto rounded border border-line bg-surface-1 px-4 py-1.5 text-xs text-ink-muted">
                                Your hand is empty.
                            </p>
                        ) : (
                            me.hand.map((card, idx) => {
                                const mid = (me.hand.length - 1) / 2;
                                const angle = (idx - mid) * (me.hand.length > 9 ? 1.6 : 2.4);
                                const drop = Math.abs(idx - mid) * (me.hand.length > 9 ? 2 : 3.5);
                                return (
                                    <div
                                        key={card.id}
                                        className={`hand-slot relative shrink-0 ${
                                            me.hand.length > 8
                                                ? '-ml-8 first:ml-0'
                                                : me.hand.length > 5
                                                  ? '-ml-4 first:ml-0'
                                                  : 'mx-1'
                                        }`}
                                        style={{ ['--fan' as string]: `rotate(${angle}deg) translateY(${drop}px)` }}
                                    >
                                        <BoardCard
                                            card={card}
                                            width={140}
                                            zone={zoneOf(mySeat, 'hand')}
                                            playable={optionsByCard.has(card.id)}
                                            sleeveId={sleeveId}
                                            onInspect={setInspected}
                                        />
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            <TurnBanner turn={view.turn} />
            <StackOverlay stack={view.stack} sleeveId={sleeveId} seatName={seatName} />

            {zone && (
                <ZoneViewer
                    title={`${seatName(zone.seat)} · ${zone.zone === 'graveyard' ? 'Graveyard' : 'Exile'}`}
                    cards={zoneCards}
                    onClose={() => setZone(null)}
                    onInspect={setInspected}
                />
            )}

            {inspected && (
                <CardInspector
                    card={inspected}
                    mySeat={mySeat}
                    options={inspectedOptions}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                    onClose={() => setInspected(null)}
                />
            )}
        </div>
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
    playable,
    sleeveId,
    onInspect,
}: {
    card: CardView;
    width: number;
    zone: string;
    playable: boolean;
    sleeveId: string | null;
    onInspect: (card: CardView) => void;
}) {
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
            title={card.name}
            onClick={() => onInspect(card)}
        />
    );
}

function ZoneViewer({
    title,
    cards,
    onClose,
    onInspect,
}: {
    title: string;
    cards: CardView[];
    onClose: () => void;
    onInspect: (card: CardView) => void;
}) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={onClose}>
            <div
                className="relative w-full max-w-4xl rounded-md border border-line bg-surface-1 p-6"
                onClick={(event) => event.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:text-ink"
                    title="Close"
                >
                    <X className="h-4 w-4" />
                </button>
                <h2 className="section-title mb-4">{title}</h2>
                <div className="flex max-h-[65vh] flex-wrap gap-3 overflow-y-auto">
                    {cards.length === 0 ? (
                        <p className="text-sm text-ink-muted">No cards in this zone.</p>
                    ) : (
                        cards.map((card) => (
                            <TableCard
                                key={card.id}
                                card={cardFromView(card)}
                                width={120}
                                title={card.name}
                                onClick={() => onInspect(card)}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

function CardInspector({
    card,
    mySeat,
    options,
    busy,
    onChoose,
    onClose,
}: {
    card: CardView;
    mySeat: number;
    options: OptionView[];
    busy: boolean;
    onChoose: (option: OptionView) => void;
    onClose: () => void;
}) {
    const state = [
        card.tapped && 'Tapped',
        card.face_down && 'Face down',
        card.counters.length > 0 && card.counters.join(', '),
    ].filter(Boolean);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="card-inspector-title"
                onClick={(event) => event.stopPropagation()}
                className="arena-inspector relative grid max-h-[calc(100dvh-2rem)] w-full max-w-4xl grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-[240px_minmax(0,1fr)] md:gap-8 md:p-8"
            >
                <button
                    type="button"
                    onClick={onClose}
                    autoFocus
                    aria-label="Close card inspector"
                    className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
                >
                    <X className="h-4 w-4" />
                </button>

                <div className="flex items-start justify-center md:items-center">
                    <ProxyCard card={cardFromView(card)} size="md" interactive={false} />
                </div>

                <div className="flex min-w-0 flex-col justify-between gap-5">
                    <div className="space-y-4">
                        <div className="pr-8">
                            {card.set_code && (
                                <p className="text-xs font-medium uppercase tracking-wide text-gold">
                                    {card.set_code.toUpperCase()}
                                    {card.collector_number ? ` #${card.collector_number}` : ''}
                                </p>
                            )}
                            <h2 id="card-inspector-title" className="mt-1.5 font-display text-3xl text-ink">
                                {card.name}
                            </h2>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-medium text-ink-muted">{card.type_line}</p>
                                {card.stats && (
                                    <span className="rounded border border-line-strong bg-surface-2 px-2.5 py-0.5 text-xs font-bold tracking-wide text-ink">
                                        {card.stats}
                                    </span>
                                )}
                            </div>
                            <p className="mt-2 text-xs text-ink-muted">
                                {[
                                    card.controller_seat === mySeat ? 'You control this' : 'Opponent controls this',
                                    ...state,
                                ].join(' · ')}
                            </p>
                        </div>
                        <div className="rounded-md border border-line bg-void p-5 text-xs text-ink-faint">
                            Card text is not part of the match view yet.
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {options.length === 0 ? (
                            <span className="text-xs text-ink-muted">No actions for this card right now.</span>
                        ) : (
                            options.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onChoose(option)}
                                    className="btn-primary rounded px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
                                >
                                    {option.label}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function statusLine(view: MatchView, mySeat: number, seatName: (seat: number) => string): string {
    if (view.finished) return 'Game over';
    if (view.prompt) return view.prompt.title;
    if (view.status === 'running') return 'Forge is working…';
    // Forge names no active seat while the opening decisions run; the seats still owing one are not shown here.
    if (view.active_seat < 0) return 'Waiting for the other players';
    if (view.active_seat === mySeat) return 'Your turn';
    return `${seatName(view.active_seat)} is playing`;
}

function winnerLine(view: MatchView, mySeat: number, seatName: (seat: number) => string): string {
    if (view.winner_seat === null) return 'The match is over.';
    if (view.winner_seat === mySeat) return 'You won the match.';
    return `${seatName(view.winner_seat)} won the match.`;
}
