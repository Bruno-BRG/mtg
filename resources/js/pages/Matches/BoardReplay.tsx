import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { DeckFinishes } from '../../components/CardFinish';
import { LoadProgress } from '../../components/LoadProgress';
import { ReplayControls } from '../../components/tabletop/stage/ReplayControls';
import { api, ApiError, errorMessage } from '../../lib/api';
import { commandersOf, stepMs, turnStarts, useReplaySteps } from '../../lib/boardReplay';
import { replayLink } from '../../lib/origin';
import type { TurnChances } from '../../lib/matchAnalysis';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import { SPECTATOR, type MatchHistorySeat, type MatchView, type ReplayInfo, type Seat } from '../../types/match';
import type { GameTable } from '../../types/mtg';
import ErrorPage from '../Error';
import { MatchTable } from '../Tables/Show';
import { t } from '../../lib/i18n';

/** One of the player's own matches, from the seat they played. */
export default function OwnBoardReplay() {
    const { matchId = '' } = useParams();
    const path = `/api/matches/${encodeURIComponent(matchId)}`;
    const share = useCallback(async () => {
        const link = await api.post<{ share_token: string }>(`${path}/share`);
        return replayLink(link.share_token);
    }, [path]);
    return <BoardReplay path={`${path}/replay`} matchPath={`/matches/${encodeURIComponent(matchId)}`} share={share} />;
}

/** A match someone shared: anyone with the link watches it, from either side and with every hand face down. */
export function SharedBoardReplay() {
    const { token = '' } = useParams();
    return <BoardReplay path={`/api/replays/${encodeURIComponent(token)}`} matchPath={null} share={null} />;
}

interface BoardReplayProps {
    path: string;
    matchPath: string | null;
    share: (() => Promise<string>) | null;
}

function BoardReplay({ path, matchPath, share }: BoardReplayProps) {
    usePageTitle(t('Match replay — ManaForge'));
    const info = useApi<ReplayInfo>(path);
    const steps = useReplaySteps(`${path}/steps`);
    const error = info.error ?? steps.error;
    if (error) {
        const status = error instanceof ApiError ? error.status : 500;
        return <ErrorPage status={status} message={errorMessage(error, t('This replay could not be loaded.'))} />;
    }
    if (!info.data || !steps.views || steps.views.length === 0) {
        const percent = steps.percent ?? 0;
        return (
            <main className="sx-col items-center justify-center" style={{ minHeight: '100vh' }}>
                <h1 className="sx-h1">{t('Match replay')}</h1>
                <p className="sx-muted" role="status">
                    {steps.percent === null
                        ? t('Loading the match…')
                        : t('Playing the match again to show it on the table…')}
                </p>
                <LoadProgress percent={percent} label={t('Replay progress')} />
                <Link to={matchPath ?? '/'} className="sx-btn-s">
                    {matchPath ? t('Back to the match') : t('Go to ManaForge')}
                </Link>
            </main>
        );
    }
    // A match played on the phone alone has no server copy to share, and says so by carrying no share_token.
    const canShare = info.data.share_token !== undefined;
    return (
        <Player
            views={steps.views}
            turns={steps.turns}
            seats={info.data.match.seats}
            matchPath={matchPath}
            share={canShare ? share : null}
        />
    );
}

interface PlayerProps {
    views: MatchView[];
    turns: TurnChances[];
    seats: MatchHistorySeat[];
    matchPath: string | null;
    share: (() => Promise<string>) | null;
}

function Player({ views, turns, seats, matchPath, share }: PlayerProps) {
    const { user } = useSession();
    // ?turn=7 opens the replay on that turn, held still until the player starts it.
    const [params] = useSearchParams();
    const [opened] = useState(() => {
        const turn = Number(params.get('turn'));
        return turn > 0
            ? Math.max(
                  0,
                  views.findIndex((view) => view.turn === turn),
              )
            : 0;
    });
    const [at, setAt] = useState(opened);
    const [playing, setPlaying] = useState(opened === 0);
    const [speed, setSpeed] = useState(1);
    /** The side a shared replay is seen from. A player's own is always seen from their seat. */
    const [side, setSide] = useState(0);
    // The table animates what changed since the last view. A jump is no play to animate, so it mounts a new table.
    const [take, setTake] = useState(0);
    const last = views.length - 1;
    const starts = useMemo(() => turnStarts(views), [views]);
    const commanders = useMemo(() => commandersOf(views), [views]);

    const now = useRef(at);
    now.current = at;
    const seek = useCallback(
        (step: number) => {
            setPlaying(false);
            const to = Math.max(0, Math.min(step, last));
            if (to === now.current) return;
            if (to !== now.current + 1) setTake((n) => n + 1);
            setAt(to);
        },
        [last],
    );
    const step = useCallback((by: 1 | -1) => seek(now.current + by), [seek]);
    const turn = useCallback(
        (by: 1 | -1) => {
            const next = starts.find((start) => start > now.current) ?? last;
            const before = starts.filter((start) => start < now.current).pop() ?? 0;
            seek(by === 1 ? next : before);
        },
        [last, seek, starts],
    );
    const togglePlay = useCallback(() => {
        if (now.current >= last) {
            setTake((n) => n + 1);
            setAt(0);
            setPlaying(true);
            return;
        }
        setPlaying((on) => !on);
    }, [last]);

    useEffect(() => {
        if (!playing) return;
        if (at >= last) {
            setPlaying(false);
            return;
        }
        const timer = window.setTimeout(() => setAt(at + 1), stepMs(views[at - 1], views[at]) / speed);
        return () => window.clearTimeout(timer);
    }, [playing, at, last, speed, views]);

    const shared = views[0].seat === SPECTATOR;
    const seat = shared ? side : views[0].seat;
    const view = useMemo(() => (shared ? { ...views[at], seat: side } : views[at]), [views, at, shared, side]);
    // How the player stood when the turn on the table began. A shared replay carries no chances.
    const chance = turns.filter((ended) => ended.turn < view.turn).pop()?.chances[seat] ?? null;
    const tableSeats = useMemo(() => seats.map(replaySeat), [seats]);
    const near = view.players.find((player) => player.seat === seat)?.name ?? t('Player');
    return (
        <DeckFinishes deckId={null} seat={seat}>
            <MatchTable
                key={`${take}:${seat}`}
                table={REPLAY_TABLE}
                seats={tableSeats}
                hostUserId={null}
                viewerId={null}
                watching={shared ? setSide : null}
                watchers={NOBODY}
                watchLink={null}
                view={view}
                live
                apply={nothing}
                refetch={nothingToFetch}
                leave={nothing}
                emote={null}
                sleeveId={shared ? null : (user?.default_sleeve ?? null)}
                playmatId={user?.default_playmat ?? null}
                avatarIcon={shared ? null : (user?.avatar_icon ?? null)}
                playerName={near}
                replay={{
                    commanders,
                    matchPath,
                    share,
                    controls: (
                        <ReplayControls
                            at={at}
                            total={views.length}
                            chance={chance}
                            playing={playing}
                            speed={speed}
                            onSeek={seek}
                            onStep={step}
                            onTurn={turn}
                            onTogglePlay={togglePlay}
                            onSpeed={setSpeed}
                        />
                    ),
                }}
            />
        </DeckFinishes>
    );
}

const NOBODY: string[] = [];
const nothing = () => {};
const nothingToFetch = () => Promise.resolve();

/** The match table reads these of its table; a replay has no table open any more. */
const REPLAY_TABLE: GameTable = {
    id: 0,
    code: '',
    host_user_id: null,
    name: t('Match replay'),
    format: '',
    max_players: 0,
    starting_life: 0,
    bracket_min: null,
    bracket_max: null,
    max_deck_price: null,
    clock_seconds: null,
    status: 'closed',
    created_at: '',
    updated_at: '',
};

function replaySeat(seat: MatchHistorySeat): Seat {
    return {
        seat: seat.seat,
        user_id: null,
        deck_id: null,
        deck_name: null,
        owner_name: seat.name,
        is_bot: !seat.human,
        bot_level: null,
        sleeve: null,
    };
}
