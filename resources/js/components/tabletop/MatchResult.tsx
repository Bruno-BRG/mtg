import { useState } from 'react';
import { Link } from 'react-router';
import { Crown, Handshake, Skull } from 'lucide-react';
import type { MatchView } from '../../types/match';

interface MatchResultProps {
    view: MatchView;
    mySeat: number;
    conceded: boolean;
    seatName: (seat: number) => string;
}

const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
    left: (index * 37) % 100,
    delay: (index % 9) * 0.18,
    duration: 2.4 + (index % 5) * 0.45,
    hue: [42, 38, 48, 30, 52][index % 5],
    drift: ((index % 7) - 3) * 18,
}));

/**
 * The end of the match: Victory, Defeat or a draw. It covers the table until the player chooses to look at the board,
 * then stays as a bar so the way back to the lobby is never lost.
 */
export function MatchResult({ view, mySeat, conceded, seatName }: MatchResultProps) {
    const [open, setOpen] = useState(true);
    const won = view.winner_seat === mySeat;
    const drawn = view.winner_seat === null;
    const tone = drawn ? 'draw' : won ? 'victory' : 'defeat';
    const title = drawn ? 'Draw' : won ? 'Victory' : 'Defeat';
    const Icon = drawn ? Handshake : won ? Crown : Skull;
    const subtitle = drawn
        ? 'Nobody won this match.'
        : won
          ? 'You won the match.'
          : conceded
            ? 'You conceded the match.'
            : `${seatName(view.winner_seat as number)} won the match.`;

    if (!open) {
        return (
            <div
                className={`result-bar result-${tone} fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border px-4 py-2 text-xs shadow-2xl`}
            >
                <Icon className="h-4 w-4" />
                <span className="font-semibold">{title}</span>
                <button type="button" onClick={() => setOpen(true)} className="underline underline-offset-2">
                    Details
                </button>
                <Link to="/" className="rounded bg-surface-2 px-2.5 py-1 font-semibold text-ink hover:bg-surface-3">
                    Back to lobby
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
                <dl className="grid w-full grid-cols-2 gap-2 text-left text-xs sm:grid-cols-3">
                    <div className="rounded border border-line bg-surface-2/70 px-3 py-2">
                        <dt className="text-ink-muted">Turns</dt>
                        <dd className="text-base font-bold text-ink">{view.turn}</dd>
                    </div>
                    {view.players.map((player) => (
                        <div key={player.seat} className="rounded border border-line bg-surface-2/70 px-3 py-2">
                            <dt className="truncate text-ink-muted">{player.seat === mySeat ? 'You' : player.name}</dt>
                            <dd className="text-base font-bold text-ink">{player.life} life</dd>
                        </div>
                    ))}
                </dl>
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                    <Link to="/" className="btn-primary rounded px-5 py-2 text-sm font-semibold">
                        Back to lobby
                    </Link>
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="rounded border border-line-strong bg-surface-2 px-5 py-2 text-sm font-semibold text-ink hover:bg-surface-3"
                    >
                        Look at the table
                    </button>
                </div>
            </div>
        </div>
    );
}
