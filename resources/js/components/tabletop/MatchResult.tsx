import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Crown, Handshake, Skull } from 'lucide-react';
import type { MatchProgress, MatchView } from '../../types/match';
import { t } from '../../lib/i18n';
import { useApi } from '../../lib/useApi';
import { XpBar } from '../XpBar';

interface MatchResultProps {
    view: MatchView;
    mySeat: number;
    /** The viewer has no seat: the result names the winner and is neither a victory nor a defeat. */
    watching: boolean;
    conceded: boolean;
    seatName: (seat: number) => string;
    /** Starts the next match with the same seats and decks; null for a seat that is not the host's. */
    onRematch: (() => void) | null;
    /** Returns to the table's room, where decks and seats can change before the next match. */
    onTableRoom: (() => void) | null;
    /** What to do after this match, when there is something to suggest. */
    next?: string | null;
    starting: boolean;
    /** Why the rematch did not start. */
    problem: string | null;
}

const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
    left: (index * 37) % 100,
    delay: (index % 9) * 0.18,
    duration: 2.4 + (index % 5) * 0.45,
    hue: [42, 38, 48, 30, 52][index % 5],
    drift: ((index % 7) - 3) * 18,
}));

const ASK_AGAIN_MS = 700;
const ASK_AGAIN = 10;

/** What the match gave. The board shows its end a moment before the server has stored it, so a refusal asks again. */
function useMatchProgress(matchId: string | null): MatchProgress | null {
    const { data, error, reload } = useApi<MatchProgress>(
        matchId === null ? null : `/api/matches/${encodeURIComponent(matchId)}/progress`,
    );
    const asked = useRef(0);
    useEffect(() => {
        if (!error || asked.current >= ASK_AGAIN) return;
        const timer = window.setTimeout(() => {
            asked.current += 1;
            reload();
        }, ASK_AGAIN_MS);
        return () => window.clearTimeout(timer);
    }, [error, reload]);
    return data;
}

/**
 * The end of the match: Victory, Defeat or a draw. It covers the table until the player chooses to look at the board,
 * then stays as a bar so the way back to the lobby is never lost.
 */
export function MatchResult({
    view,
    mySeat,
    watching,
    conceded,
    seatName,
    onRematch,
    onTableRoom,
    next = null,
    starting,
    problem,
}: MatchResultProps) {
    const [open, setOpen] = useState(true);
    const progress = useMatchProgress(watching ? null : view.match_id);
    const won = view.winner_seat === mySeat;
    const drawn = view.winner_seat === null;
    const tone = drawn ? 'draw' : won || watching ? 'victory' : 'defeat';
    const title = drawn ? t('Draw') : won ? t('Victory') : watching ? t('Match over') : t('Defeat');
    const Icon = drawn ? Handshake : won || watching ? Crown : Skull;
    const subtitle = drawn
        ? t('Nobody won this match.')
        : won
          ? t('You won the match.')
          : conceded
            ? t('You conceded the match.')
            : t('{seatName} won the match.', { seatName: seatName(view.winner_seat as number) });

    if (!open) {
        return (
            <div
                className={`result-bar result-${tone} fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2 text-xs shadow-2xl`}
            >
                <Icon className="h-4 w-4" />
                <span className="font-semibold">{title}</span>
                <button type="button" onClick={() => setOpen(true)} className="underline underline-offset-2">
                    {t('Details')}
                </button>
                {onRematch && (
                    <button
                        type="button"
                        disabled={starting}
                        onClick={onRematch}
                        className="btn-primary rounded px-2.5 py-1 font-semibold disabled:opacity-40"
                    >
                        {starting ? t('Starting…') : t('Rematch')}
                    </button>
                )}
                <Link to="/" className="rounded bg-surface-2 px-2.5 py-1 font-semibold text-ink hover:bg-surface-3">
                    {t('Back to lobby')}
                </Link>
            </div>
        );
    }

    return (
        <div
            role="dialog"
            aria-label={title}
            className={`result-screen result-${tone} fixed inset-0 z-[70] flex items-center justify-center overflow-hidden p-4`}
        >
            {won && (
                <div aria-hidden="true" className="result-confetti">
                    {CONFETTI.map((piece, index) => (
                        <i
                            key={index}
                            style={{
                                left: `${piece.left}%`,
                                animationDelay: `${piece.delay}s`,
                                animationDuration: `${piece.duration}s`,
                                background: `hsl(${piece.hue} 80% 60%)`,
                                ['--drift' as string]: `${piece.drift}px`,
                            }}
                        />
                    ))}
                </div>
            )}
            <div className="result-panel relative flex w-[min(460px,100%)] flex-col items-center gap-4 rounded-lg px-8 py-8 text-center">
                <span className="result-icon">
                    <Icon className="h-10 w-10" />
                </span>
                <h2 className="result-title font-display text-5xl tracking-wide">{title}</h2>
                <p className="text-sm text-ink">{subtitle}</p>
                {next && <p className="text-sm text-ink-muted">{next}</p>}
                <dl className="grid w-full grid-cols-2 gap-2 text-left text-xs sm:grid-cols-3">
                    <div className="rounded border border-line bg-surface-2/70 px-3 py-2">
                        <dt className="text-ink-muted">{t('Turns')}</dt>
                        <dd className="text-base font-bold text-ink">{view.turn}</dd>
                    </div>
                    {view.players.map((player) => (
                        <div key={player.seat} className="rounded border border-line bg-surface-2/70 px-3 py-2">
                            <dt className="truncate text-ink-muted">
                                {player.seat === mySeat ? t('You') : player.name}
                            </dt>
                            <dd className="text-base font-bold text-ink">{t('{life} life', { life: player.life })}</dd>
                        </div>
                    ))}
                </dl>
                {progress && (
                    <div className="flex w-full items-center gap-4 text-left">
                        <div className="shrink-0">
                            <b className="block text-xl font-bold text-gold-soft">
                                {t('+{gained} XP', { gained: progress.gained })}
                            </b>
                            {progress.leveled_up && <span className="text-xs text-ink">{t('New level!')}</span>}
                        </div>
                        <XpBar progress={progress.progress} />
                    </div>
                )}
                {problem ? (
                    <p role="alert" className="text-sm text-danger">
                        {problem}
                    </p>
                ) : (
                    !onRematch && (
                        <p className="text-xs text-ink-muted">
                            {t('If the host starts a rematch, it opens here by itself.')}
                        </p>
                    )
                )}
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                    {onRematch && (
                        <button
                            type="button"
                            disabled={starting}
                            onClick={onRematch}
                            className="btn-primary rounded px-5 py-2 text-sm font-semibold disabled:opacity-40"
                        >
                            {starting ? t('Starting…') : t('Rematch')}
                        </button>
                    )}
                    {onTableRoom && (
                        <button
                            type="button"
                            disabled={starting}
                            onClick={onTableRoom}
                            className="rounded border border-line-strong bg-surface-2 px-5 py-2 text-sm font-semibold text-ink hover:bg-surface-3 disabled:opacity-40"
                        >
                            {watching ? t('Table room') : t('Change decks')}
                        </button>
                    )}
                    <Link
                        to="/"
                        className="rounded border border-line-strong bg-surface-2 px-5 py-2 text-sm font-semibold text-ink hover:bg-surface-3"
                    >
                        {t('Back to lobby')}
                    </Link>
                    {!watching && (
                        <Link
                            to={`/matches/${encodeURIComponent(view.match_id)}/table`}
                            className="rounded border border-line-strong bg-surface-2 px-5 py-2 text-sm font-semibold text-ink hover:bg-surface-3"
                        >
                            {t('Watch replay')}
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="rounded border border-line-strong bg-surface-2 px-5 py-2 text-sm font-semibold text-ink hover:bg-surface-3"
                    >
                        {t('Look at the table')}
                    </button>
                </div>
            </div>
        </div>
    );
}
