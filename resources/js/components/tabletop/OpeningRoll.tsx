import { useEffect, useState } from 'react';
import { Dices } from 'lucide-react';
import type { MatchView, OptionView } from '../../types/match';
import { serverText } from '../../lib/serverText';
import { t } from '../../lib/i18n';

const TUMBLE_MS = 1300;
const STAY_MS = 2200;

interface OpeningRollProps {
    view: MatchView;
    mySeat: number;
    seatName: (seat: number) => string;
    busy: boolean;
    onChoose: (option: OptionView) => void;
}

/** Rolling numbers that settle on the real roll, so the die looks thrown without the page knowing the result early. */
function useTumble(final: number, play: boolean): number {
    const [shown, setShown] = useState(play ? 1 + Math.floor(Math.random() * 20) : final);
    useEffect(() => {
        if (!play) {
            setShown(final);
            return;
        }
        const timer = window.setInterval(() => setShown(1 + Math.floor(Math.random() * 20)), 70);
        const stop = window.setTimeout(() => {
            window.clearInterval(timer);
            setShown(final);
        }, TUMBLE_MS);
        return () => {
            window.clearInterval(timer);
            window.clearTimeout(stop);
        };
    }, [final, play]);
    return shown;
}

function D20({ value, rolling, won, name }: { value: number; rolling: boolean; won: boolean; name: string }) {
    const shown = useTumble(value, rolling);
    const settled = !rolling || shown === value;
    return (
        <div className={`opening-die ${rolling && !settled ? 'is-rolling' : ''} ${settled && won ? 'is-winner' : ''}`}>
            <svg viewBox="0 0 100 100" aria-hidden="true" className="opening-die-shape">
                <polygon points="50,4 93,28 93,72 50,96 7,72 7,28" />
                <polyline points="50,4 50,34 7,28 50,34 93,28 50,34 7,72 50,66 93,72 50,66 50,96" />
            </svg>
            <span className="opening-die-number font-display">{shown}</span>
            <span className="opening-die-name">{name}</span>
        </div>
    );
}

/**
 * Who starts, decided by a d20 per seat. Appears once at the start of the match: the dice tumble, the winner is
 * marked, and the winner chooses to play or draw (a person is asked here, a bot always plays). Dismisses itself a
 * moment after the choice is made.
 */
export function OpeningRoll({ view, mySeat, seatName, busy, onChoose }: OpeningRollProps) {
    const opening = view.opening;
    const [dismissed, setDismissed] = useState<string | null>(null);
    const [rolling] = useState(() => view.turn <= 1);
    const key = `${view.match_id}`;
    const choosing = view.prompt?.kind === 'play_or_draw' ? view.prompt : null;

    useEffect(() => {
        if (!opening || opening.first_seat === null || choosing) return;
        const timer = window.setTimeout(() => setDismissed(key), rolling ? TUMBLE_MS + STAY_MS : 1200);
        return () => window.clearTimeout(timer);
    }, [opening, choosing, key, rolling]);

    if (!opening || dismissed === key) return null;
    // A match opened long after its roll (a reload deep into the game) does not show it again.
    if (view.turn > 2 && choosing === null) return null;

    const winner = opening.winner_seat;
    const first = opening.first_seat;
    return (
        <div
            role="dialog"
            aria-label={t('Opening roll')}
            onClick={() => !choosing && setDismissed(key)}
            className="opening-roll fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
        >
            <div className="opening-card flex w-[min(520px,100%)] flex-col items-center gap-5 rounded-lg border border-gold/50 bg-surface-1 px-6 py-6 shadow-2xl">
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">
                    <Dices className="h-4 w-4" />
                    {` ${t('Roll to start')}`}
                </p>
                <div className="flex flex-wrap items-end justify-center gap-8 pb-6">
                    {opening.rolls.map((roll, seat) => (
                        <D20
                            key={seat}
                            value={roll}
                            rolling={rolling}
                            won={seat === winner}
                            name={seat === mySeat ? t('You') : seatName(seat)}
                        />
                    ))}
                </div>
                <p
                    className="opening-verdict text-center text-sm text-ink"
                    style={{ animationDelay: `${rolling ? TUMBLE_MS : 0}ms` }}
                >
                    {winner === mySeat
                        ? t('You win the roll.')
                        : t('{seatName} wins the roll.', { seatName: seatName(winner) })}{' '}
                    {first !== null &&
                        (first === mySeat
                            ? t('You go first.')
                            : t('{seatName} goes first.', { seatName: seatName(first) }))}
                </p>
                {choosing && (
                    <div className="flex flex-wrap justify-center gap-3">
                        {choosing.options.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(option)}
                                className={`rounded px-6 py-2 text-sm font-semibold disabled:opacity-40 ${
                                    option.kind === 'play_first'
                                        ? 'btn-primary'
                                        : 'border border-line-strong bg-surface-2 text-ink hover:bg-surface-3'
                                }`}
                            >
                                {serverText(option.label)}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
