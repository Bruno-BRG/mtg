import { useEffect, useRef } from 'react';
import type { SeatClock as SeatClockState } from '../../types/match';
import { t } from '../../lib/i18n';

/** Millis shown at and below which the readout turns urgent. Display only; expiry is the engine's alone. */
const URGENT_MS = 30_000;

/**
 * One seat's bank as mm:ss, interpolated from the server anchor the frame carried. Like the FPS meter it writes
 * straight to its element on a timer, so the countdown costs the table no render; a new frame simply re-anchors.
 * Renders nothing for a bot seat (no bank) or a disabled clock.
 */
export function SeatClock({
    clock,
    seat,
    className,
    style,
}: {
    /** The frame's clock snapshot, or null/absent when the table has no clock. */
    clock: { enabled: boolean; server_now_ms: number; seats: SeatClockState[] } | null | undefined;
    seat: number;
    className: string;
    /** Placement for the absolutely-positioned portrait chip; nameplates flow inline and omit it. */
    style?: React.CSSProperties;
}) {
    const value = useRef<HTMLSpanElement>(null);
    const state = clock?.enabled ? (clock.seats.find((s) => s.seat === seat) ?? null) : null;
    const shown = state?.remaining_ms ?? null;
    const running = state?.running ?? false;
    const active = shown !== null;
    // The frame's anchor, read through a ref so a new frame re-anchors the countdown without rebuilding the interval.
    const anchor = useRef({ at: 0, remaining: 0, running: false });
    anchor.current = { at: clock?.server_now_ms ?? 0, remaining: shown ?? 0, running };

    useEffect(() => {
        if (!active) return;
        const paint = () => {
            const current = anchor.current;
            const left = current.running
                ? Math.max(0, current.remaining - (Date.now() - current.at))
                : current.remaining;
            const el = value.current;
            if (!el) return;
            el.textContent = formatClock(left);
            el.toggleAttribute('data-urgent', left <= URGENT_MS);
        };
        paint();
        if (!running) return;
        const timer = window.setInterval(paint, 250);
        return () => window.clearInterval(timer);
    }, [active, running]);

    if (shown === null || !state) return null;
    return (
        <span
            ref={value}
            className={className}
            style={style}
            title={
                state.running
                    ? t('Time bank: {clock} — thinking', { clock: formatClock(shown) })
                    : t('Time bank: {clock}', { clock: formatClock(shown) })
            }
            aria-label={t('Time bank {clock}', { clock: formatClock(shown) })}
        >
            {formatClock(shown)}
        </span>
    );
}

/** Milliseconds as m:ss (hours as h:mm:ss), never negative. */
export function formatClock(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const seconds = total % 60;
    const minutes = Math.floor(total / 60) % 60;
    const hours = Math.floor(total / 3600);
    const ss = String(seconds).padStart(2, '0');
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${ss}` : `${minutes}:${ss}`;
}
