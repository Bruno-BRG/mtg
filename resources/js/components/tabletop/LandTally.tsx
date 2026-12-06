import { isLandView } from '../../lib/matchView';
import type { CardView } from '../../types/match';

/** The colour each basic land makes. Other lands (duals, utility lands) are counted without a colour. */
const BASIC_SYMBOL: Record<string, string> = {
    Plains: 'W',
    Island: 'U',
    Swamp: 'B',
    Mountain: 'R',
    Forest: 'G',
};

const ORDER = ['W', 'U', 'B', 'R', 'G', 'C'];

const PIP_TONE: Record<string, string> = {
    W: 'text-amber-100',
    U: 'text-sky-300',
    B: 'text-zinc-300',
    R: 'text-red-400',
    G: 'text-emerald-400',
    C: 'text-ink-muted',
};

/** The lands on a battlefield: how many there are, how many make each colour, and how many make none of the basics. */
export function landTally(cards: CardView[]): { lands: number; pips: Record<string, number>; other: number } {
    let lands = 0;
    let other = 0;
    const pips: Record<string, number> = {};
    for (const card of cards) {
        if (!isLandView(card)) continue;
        lands += 1;
        const symbol = BASIC_SYMBOL[card.name];
        if (symbol) {
            pips[symbol] = (pips[symbol] ?? 0) + 1;
        } else {
            other += 1;
        }
    }
    return { lands, pips, other };
}

/**
 * A seat's land count, by colour, on its board, so everyone at the table can see how much mana each player has. The mana
 * floating in the pool this turn is shown after it when there is any.
 */
export function LandTally({
    cards,
    pool,
    className = '',
}: {
    cards: CardView[];
    pool?: Record<string, number>;
    className?: string;
}) {
    const { lands, pips, other } = landTally(cards);
    const floating = pool ? ORDER.filter((symbol) => (pool[symbol] ?? 0) > 0) : [];
    return (
        <div
            className={`land-tally flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] ${className}`}
            title="Lands on this battlefield, by the colour they make"
            data-land-count={lands}
        >
            <span className="font-semibold text-ink tabular-nums">Lands {lands}</span>
            {ORDER.filter((symbol) => pips[symbol]).map((symbol) => (
                <span key={symbol} className={`font-bold tabular-nums ${PIP_TONE[symbol]}`} title={`${symbol} sources`}>
                    {symbol}
                    {pips[symbol]}
                </span>
            ))}
            {other > 0 && <span className="tabular-nums text-ink-faint">+{other} other</span>}
            {floating.length > 0 && (
                <span className="tabular-nums text-gold-soft" title="Mana floating this step">
                    Pool{' '}
                    {floating.map((symbol) => (
                        <span key={symbol} className={PIP_TONE[symbol]}>
                            {symbol}
                            {pool?.[symbol]}{' '}
                        </span>
                    ))}
                </span>
            )}
        </div>
    );
}
