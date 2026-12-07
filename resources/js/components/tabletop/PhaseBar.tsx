import React from 'react';
import { Flame, Moon, Shield, Sparkles, Sun, Swords } from 'lucide-react';
import { phaseLabel } from '../../lib/matchView';

interface PhaseStop {
    id: string;
    label: string;
    short: string;
    icon: React.ComponentType<{ className?: string }>;
    matches: (phase: string) => boolean;
}

const PHASE_STOPS: PhaseStop[] = [
    {
        id: 'begin',
        label: 'Beginning',
        short: 'Upkeep',
        icon: Sun,
        matches: (p) => p === 'UNTAP' || p === 'UPKEEP' || p === 'DRAW',
    },
    {
        id: 'main1',
        label: 'Main 1',
        short: 'Main 1',
        icon: Sparkles,
        matches: (p) => p === 'MAIN1',
    },
    {
        id: 'attackers',
        label: 'Attackers',
        short: 'Attack',
        icon: Swords,
        matches: (p) => p === 'COMBAT_BEGIN' || p === 'COMBAT_DECLARE_ATTACKERS',
    },
    {
        id: 'blockers',
        label: 'Blockers',
        short: 'Block',
        icon: Shield,
        matches: (p) => p === 'COMBAT_DECLARE_BLOCKERS',
    },
    {
        id: 'damage',
        label: 'Combat Damage',
        short: 'Damage',
        icon: Flame,
        matches: (p) => p === 'COMBAT_FIRST_STRIKE_DAMAGE' || p === 'COMBAT_DAMAGE' || p === 'COMBAT_END',
    },
    {
        id: 'main2',
        label: 'Main 2',
        short: 'Main 2',
        icon: Sparkles,
        matches: (p) => p === 'MAIN2',
    },
    {
        id: 'end',
        label: 'End Step',
        short: 'End',
        icon: Moon,
        matches: (p) => p === 'END_OF_TURN' || p === 'CLEANUP',
    },
];

export function phaseStopId(phase: string): string | null {
    const normalized = phase.toUpperCase();
    return PHASE_STOPS.find((stop) => stop.matches(normalized))?.id ?? null;
}

/** The step and state of a "Stop at Main 1: on" option, as the engine labels its stop toggles. */
export function parseStopOption(label: string): { id: string; on: boolean } | null {
    const match = /^Stop at (.+): (on|off)$/.exec(label);
    const stop = match ? PHASE_STOPS.find((candidate) => candidate.label === match[1]) : undefined;
    return match && stop ? { id: stop.id, on: match[2] === 'on' } : null;
}

interface PhaseBarProps {
    phase: string;
    myTurn: boolean;
    /** Phase stop ids toggled on by the player; Auto-Pass pauses at these steps. */
    stops?: Set<string>;
    onToggleStop?: (stopId: string) => void;
}

/**
 * MTG Arena-style turn phase rail. Lights up the active step in gold on your turn
 * and in ember red on an opponent's turn. Clicking any step sets/clears a Phase Stop.
 */
export const PhaseBar: React.FC<PhaseBarProps> = React.memo(({ phase, myTurn, stops, onToggleStop }) => {
    const normalized = phase.toUpperCase();
    const activeIndex = PHASE_STOPS.findIndex((stop) => stop.matches(normalized));

    return (
        <div
            className="phase-bar flex items-center gap-1"
            role="group"
            aria-label={`Current phase: ${phaseLabel(phase)}`}
        >
            <div className="flex items-center gap-0.5 rounded-full border border-line bg-void/90 px-1.5 py-0.5">
                {PHASE_STOPS.map((stop, idx) => {
                    const Icon = stop.icon;
                    const isCurrent = idx === activeIndex;
                    const isPast = activeIndex > -1 && idx < activeIndex;
                    const hasStop = stops?.has(stop.id) ?? false;
                    return (
                        <button
                            key={stop.id}
                            type="button"
                            onClick={onToggleStop ? () => onToggleStop(stop.id) : undefined}
                            title={
                                isCurrent
                                    ? `${stop.label} (${phaseLabel(phase)}) · click to toggle stop`
                                    : `${stop.label} · click to ${hasStop ? 'remove' : 'set'} stop`
                            }
                            className={`phase-stop relative flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all duration-200 ${
                                isCurrent
                                    ? myTurn
                                        ? 'phase-stop-active-mine bg-gold text-gold-ink shadow-[0_0_12px_rgba(217,178,106,0.65)]'
                                        : 'phase-stop-active-opp bg-danger-deep text-ink shadow-[0_0_12px_rgba(239,123,134,0.55)]'
                                    : isPast
                                      ? 'text-ink-faint/60 hover:text-ink-muted'
                                      : 'text-ink-muted hover:text-ink'
                            }`}
                        >
                            <Icon className="h-3 w-3 shrink-0" />
                            <span className={isCurrent ? 'inline' : 'hidden xl:inline'}>{stop.short}</span>
                            {hasStop && (
                                <span
                                    aria-label="Phase stop set"
                                    className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_#fcd34d]"
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
});
