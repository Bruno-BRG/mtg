import React from 'react';
import {
    ArrowUpToLine,
    Eye,
    Feather,
    Flame,
    Footprints,
    Heart,
    Shield,
    ShieldAlert,
    Skull,
    Sparkles,
    Zap,
} from 'lucide-react';
import type { CardView } from '../../types/match';

interface KeywordDef {
    key: string;
    label: string;
    /** The engine's keyword names this badge stands for. */
    names: string[];
    Icon: React.ComponentType<{ className?: string }>;
    tone: string;
}

const KEYWORDS: KeywordDef[] = [
    { key: 'flying', label: 'Flying', names: ['flying'], Icon: Feather, tone: 'text-sky-300 border-sky-400/50' },
    { key: 'reach', label: 'Reach', names: ['reach'], Icon: ArrowUpToLine, tone: 'text-teal-300 border-teal-400/50' },
    {
        key: 'trample',
        label: 'Trample',
        names: ['trample'],
        Icon: Footprints,
        tone: 'text-emerald-300 border-emerald-400/50',
    },
    {
        key: 'deathtouch',
        label: 'Deathtouch',
        names: ['deathtouch'],
        Icon: Skull,
        tone: 'text-lime-300 border-lime-400/50',
    },
    {
        key: 'lifelink',
        label: 'Lifelink',
        names: ['lifelink'],
        Icon: Heart,
        tone: 'text-pink-300 border-pink-400/50',
    },
    {
        key: 'vigilance',
        label: 'Vigilance',
        names: ['vigilance'],
        Icon: Eye,
        tone: 'text-amber-200 border-amber-300/50',
    },
    { key: 'haste', label: 'Haste', names: ['haste'], Icon: Zap, tone: 'text-orange-300 border-orange-400/50' },
    {
        key: 'first_strike',
        label: 'First Strike',
        names: ['first_strike', 'double_strike'],
        Icon: Flame,
        tone: 'text-red-300 border-red-400/50',
    },
    {
        key: 'hexproof',
        label: 'Hexproof',
        names: ['hexproof', 'shroud'],
        Icon: Sparkles,
        tone: 'text-cyan-300 border-cyan-400/50',
    },
    {
        key: 'indestructible',
        label: 'Indestructible',
        names: ['indestructible'],
        Icon: Shield,
        tone: 'text-yellow-200 border-yellow-300/60',
    },
    {
        key: 'menace',
        label: 'Menace',
        names: ['menace'],
        Icon: ShieldAlert,
        tone: 'text-rose-300 border-rose-400/50',
    },
];

/** A badge's label as the card has it: Double Strike rather than First Strike, Shroud rather than Hexproof. */
function badgeLabel(def: KeywordDef, held: string[]): string {
    if (def.key === 'first_strike' && held.includes('double_strike')) return 'Double Strike';
    if (def.key === 'hexproof' && !held.includes('hexproof')) return 'Shroud';
    return def.label;
}

/**
 * Compact MTG Arena-style keyword icon strip + crisp P/T badge rendered on battlefield cards.
 * Purely visual: the keywords the engine says the card has now, granted ones included, and its current stats.
 */
/** stats is false where the card draws its own power/toughness box (the art-only style). */
export const KeywordBadges: React.FC<{ card: CardView; sick?: boolean; stats?: boolean }> = ({
    card,
    sick = false,
    stats = true,
}) => {
    if (card.face_down) return null;
    const held = card.keywords ?? [];
    const matched = KEYWORDS.filter((kw) => kw.names.some((name) => held.includes(name))).slice(0, 4);
    const hasStats = stats && Boolean(card.stats);
    if (matched.length === 0 && !hasStats && !sick) return null;

    return (
        <>
            {sick && (
                <div
                    title="Summoning sickness"
                    className="pointer-events-none absolute inset-0 z-10 rounded bg-sky-950/20 ring-1 ring-inset ring-sky-300/25"
                />
            )}
            {matched.length > 0 && (
                <div className="pointer-events-none absolute right-1 bottom-1 left-1 z-20 flex flex-wrap justify-start gap-0.5 pr-9">
                    {matched.map((def) => {
                        const { key, Icon, tone } = def;
                        const label = badgeLabel(def, held);
                        return (
                            <span
                                key={key}
                                title={label}
                                className={`flex h-4 w-4 items-center justify-center rounded-full border bg-void/90 shadow ${tone}`}
                            >
                                <Icon className="h-2.5 w-2.5" />
                            </span>
                        );
                    })}
                </div>
            )}
            {hasStats && (
                <span className="pointer-events-none absolute right-0.5 bottom-0.5 z-20 rounded border border-gold/60 bg-void/95 px-1.5 py-0.5 text-[10px] font-bold leading-none text-ink tabular-nums shadow-md">
                    {card.stats}
                </span>
            )}
        </>
    );
};
