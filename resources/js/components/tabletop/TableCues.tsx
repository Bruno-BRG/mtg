import { useState } from 'react';

/** Shows the change in life as +N or -N for a moment after each update. Nothing shows on the first render. */
export function LifeChange({ life }: { life: number }) {
    const [change, setChange] = useState({ life, delta: 0, key: 0 });
    if (change.life !== life) {
        setChange({ life, delta: life - change.life, key: change.key + 1 });
    }
    if (change.delta === 0) return null;
    return (
        <span
            key={change.key}
            aria-hidden="true"
            className={`life-float ${change.delta < 0 ? 'life-loss' : 'life-gain'}`}
        >
            {change.delta > 0 ? `+${change.delta}` : change.delta}
        </span>
    );
}

/** Flashes "Turn N" each time the turn number moves on. The first turn seen does not flash. */
export function TurnBanner({ turn }: { turn: number }) {
    const [shown, setShown] = useState({ turn, key: 0 });
    if (shown.turn !== turn) {
        setShown({ turn, key: shown.key + 1 });
    }
    if (shown.key === 0) return null;
    return (
        <div key={shown.key} aria-hidden="true" className="turn-banner font-display">
            Turn {shown.turn}
        </div>
    );
}
