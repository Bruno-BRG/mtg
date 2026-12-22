import { useEffect, useRef, useState } from 'react';
import { isLandView } from '../../lib/matchView';
import type { MatchView, PlayerView } from '../../types/match';
import { cardName } from '../../lib/cardWords';
import { t } from '../../lib/i18n';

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

/** Flashes a prominent "YOUR TURN" or "{Opponent}'s Turn" banner each time the turn changes. */
export function TurnBanner({
    turn,
    activeSeat,
    mySeat,
    seatName,
}: {
    turn: number;
    activeSeat: number;
    mySeat: number;
    seatName: (seat: number) => string;
}) {
    const marker = `${turn}:${activeSeat}`;
    const [shown, setShown] = useState({ marker, key: 0 });
    if (shown.marker !== marker) {
        setShown({ marker, key: shown.key + 1 });
    }
    if (shown.key === 0) return null;
    const isMine = activeSeat === mySeat;
    return (
        <div
            key={shown.key}
            aria-hidden="true"
            className={`turn-banner font-display ${isMine ? 'turn-banner-mine' : 'turn-banner-opp'}`}
        >
            <span className="block text-2xl font-bold tracking-[0.14em] uppercase sm:text-3xl">
                {isMine ? t('Your Turn') : t("{seatName}'s Turn", { seatName: seatName(activeSeat) })}
            </span>
            <span className="mt-0.5 block text-xs font-sans font-semibold tracking-[0.2em] uppercase opacity-80">
                {t('Turn {turn}', { turn })}
            </span>
        </div>
    );
}

/**
 * Announces an attack once, as the attackers are declared: who attacks, with how many creatures, and whom. A combat
 * already under way when the page opens is not announced.
 */
export function CombatBanner({ view, mySeat }: { view: MatchView; mySeat: number }) {
    const attackers = view.combat.map((line) => line.attacker_id).join(',');
    const [shown, setShown] = useState({ attackers, key: 0 });
    if (shown.attackers !== attackers) {
        setShown({ attackers, key: attackers === '' ? shown.key : shown.key + 1 });
    }
    if (shown.key === 0 || attackers === '' || shown.attackers !== attackers) return null;
    const name = (seat: number) =>
        seat === mySeat
            ? t('you')
            : (view.players.find((player) => player.seat === seat)?.name ?? t('Seat {seat}', { seat }));
    const attacker =
        view.active_seat === mySeat ? t('You attack') : t('{name} attacks', { name: name(view.active_seat) });
    const targets = [...new Set(view.combat.map((line) => line.defender_seat))].filter((seat) => seat >= 0);
    const count = view.combat.length;
    return (
        <div key={shown.key} aria-hidden="true" className="combat-banner font-display">
            <span className="combat-banner-title">{attacker}</span>
            <span className="combat-banner-detail">
                {count === 1 ? t('{count} creature', { count }) : t('{count} creatures', { count })}
                {targets.length > 0 ? ` → ${targets.map(name).join(', ')}` : ''}
            </span>
        </div>
    );
}

interface Notice {
    id: number;
    text: string;
}

const NOTICE_MS = 4000;
const MAX_NOTICES = 5;

/** One line per thing that changed since the last update: a land or permanent put onto the table, a spell cast. */
function changeLines(before: MatchView | null, now: MatchView, mySeat: number): string[] {
    if (!before) return [];
    const who = (player: PlayerView) => (player.seat === mySeat ? t('You') : player.name);
    const lines: string[] = [];
    for (const player of now.players) {
        const previous = before.players.find((candidate) => candidate.seat === player.seat);
        if (!previous) continue;
        const known = new Set(previous.battlefield.map((card) => card.id));
        for (const card of player.battlefield) {
            if (known.has(card.id)) continue;
            lines.push(
                isLandView(card)
                    ? t('{who} played {name}', { who: who(player), name: cardName(card.name) })
                    : t('{who} put {name} onto the table', { who: who(player), name: cardName(card.name) }),
            );
        }
    }
    for (const item of now.stack.slice(before.stack.length)) {
        const caster = now.players.find((player) => player.seat === item.controller_seat);
        lines.push(t('{value} cast {name}', { value: caster ? who(caster) : t('Someone'), name: cardName(item.name) }));
    }
    return lines;
}

/** Short lines under the table header for what just happened, each fading after a few seconds. */
export function TableNotices({ view, mySeat }: { view: MatchView; mySeat: number }) {
    const [notices, setNotices] = useState<Notice[]>([]);
    const last = useRef<MatchView | null>(null);
    const nextId = useRef(0);

    useEffect(() => {
        const lines = changeLines(last.current, view, mySeat);
        last.current = view;
        if (lines.length === 0) return;
        const fresh = lines.map((text) => {
            nextId.current += 1;
            return { id: nextId.current, text };
        });
        setNotices((current) => [...current, ...fresh].slice(-MAX_NOTICES));
        for (const notice of fresh) {
            window.setTimeout(
                () => setNotices((current) => current.filter((item) => item.id !== notice.id)),
                NOTICE_MS,
            );
        }
    }, [view, mySeat]);

    if (notices.length === 0) return null;
    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed top-[120px] left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-1.5"
        >
            {notices.map((notice) => (
                <div
                    key={notice.id}
                    className="table-notice rounded border border-line-strong bg-surface-1/95 px-3 py-1.5 text-[11px] whitespace-nowrap text-ink shadow-lg"
                >
                    {notice.text}
                </div>
            ))}
        </div>
    );
}

/** Flashes the edges of the screen red when my life drops and green when it rises. Nothing shows on the first render. */
export function LifeFlash({ life }: { life: number }) {
    const [seen, setSeen] = useState({ life, delta: 0, key: 0 });
    if (seen.life !== life) {
        setSeen({ life, delta: life - seen.life, key: seen.key + 1 });
    }
    if (seen.delta === 0) return null;
    return <div key={seen.key} aria-hidden="true" className={`life-flash ${seen.delta < 0 ? 'is-loss' : 'is-gain'}`} />;
}
