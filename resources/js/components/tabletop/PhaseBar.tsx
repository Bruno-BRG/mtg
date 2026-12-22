import type { ComponentType } from 'react';
import { Flame, Moon, Shield, Sparkles, Sun, Swords } from 'lucide-react';
import { t } from '../../lib/i18n';

interface PhaseStop {
    id: string;
    label: string;
    short: string;
    icon: ComponentType<{ className?: string }>;
    matches: (phase: string) => boolean;
}

const PHASE_STOPS: PhaseStop[] = [
    {
        id: 'begin',
        label: t('Beginning'),
        short: t('Upkeep'),
        icon: Sun,
        matches: (p) => p === 'UNTAP' || p === 'UPKEEP' || p === 'DRAW',
    },
    {
        id: 'main1',
        label: t('Main 1'),
        short: t('Main 1'),
        icon: Sparkles,
        matches: (p) => p === 'MAIN1',
    },
    {
        id: 'attackers',
        label: t('Attackers'),
        short: t('Attack'),
        icon: Swords,
        matches: (p) => p === 'COMBAT_BEGIN' || p === 'COMBAT_DECLARE_ATTACKERS',
    },
    {
        id: 'blockers',
        label: t('Blockers'),
        short: t('Block'),
        icon: Shield,
        matches: (p) => p === 'COMBAT_DECLARE_BLOCKERS',
    },
    {
        id: 'damage',
        label: t('Combat Damage'),
        short: t('Damage'),
        icon: Flame,
        matches: (p) => p === 'COMBAT_FIRST_STRIKE_DAMAGE' || p === 'COMBAT_DAMAGE' || p === 'COMBAT_END',
    },
    {
        id: 'main2',
        label: t('Main 2'),
        short: t('Main 2'),
        icon: Sparkles,
        matches: (p) => p === 'MAIN2',
    },
    {
        id: 'end',
        label: t('End Step'),
        short: t('End'),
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
