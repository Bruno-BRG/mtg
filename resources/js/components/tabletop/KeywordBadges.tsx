import React from 'react';
import { Eye, Feather, Flame, Footprints, Heart, Shield, ShieldAlert, Skull, Sparkles, Zap } from 'lucide-react';
import type { CardView } from '../../types/match';

interface KeywordDef {
    key: string;
    label: string;
    pattern: RegExp;
    Icon: React.ComponentType<{ className?: string }>;
    tone: string;
}

const KEYWORDS: KeywordDef[] = [
    { key: 'flying', label: 'Flying', pattern: /\bflying\b/i, Icon: Feather, tone: 'text-sky-300 border-sky-400/50' },
    {
        key: 'trample',
        label: 'Trample',
        pattern: /\btrample\b/i,
        Icon: Footprints,
        tone: 'text-emerald-300 border-emerald-400/50',
    },
    {
        key: 'deathtouch',
        label: 'Deathtouch',
        pattern: /\bdeathtouch\b/i,
        Icon: Skull,
        tone: 'text-lime-300 border-lime-400/50',
    },
    {
        key: 'lifelink',
        label: 'Lifelink',
        pattern: /\blifelink\b/i,
        Icon: Heart,
        tone: 'text-pink-300 border-pink-400/50',
    },
    {
        key: 'vigilance',
        label: 'Vigilance',
        pattern: /\bvigilance\b/i,
        Icon: Eye,
        tone: 'text-amber-200 border-amber-300/50',
    },
    { key: 'haste', label: 'Haste', pattern: /\bhaste\b/i, Icon: Zap, tone: 'text-orange-300 border-orange-400/50' },
    {
        key: 'first_strike',
        label: 'First Strike',
        pattern: /\b(first|double) strike\b/i,
        Icon: Flame,
        tone: 'text-red-300 border-red-400/50',
    },
    {
        key: 'hexproof',
        label: 'Hexproof',
        pattern: /\b(hexproof|shroud)\b/i,
        Icon: Sparkles,
        tone: 'text-cyan-300 border-cyan-400/50',
    },
    {
        key: 'indestructible',
        label: 'Indestructible',
        pattern: /\bindestructible\b/i,
        Icon: Shield,
        tone: 'text-yellow-200 border-yellow-300/60',
    },
    {
        key: 'menace',
        label: 'Menace',
        pattern: /\bmenace\b/i,
        Icon: ShieldAlert,
        tone: 'text-rose-300 border-rose-400/50',
    },
];

/**
 * Compact MTG Arena-style keyword icon strip + crisp P/T badge rendered on battlefield cards.
 * Purely visual — derived from the card's printed oracle text and engine-reported stats.
 */
/** stats is false where the card draws its own power/toughness box (the art-only style). */
export const KeywordBadges: React.FC<{ card: CardView; sick?: boolean; stats?: boolean }> = ({
    card,
    sick = false,
    stats = true,
}) => {
    if (card.face_down) return null;
    const matched = card.oracle_text ? KEYWORDS.filter((kw) => kw.pattern.test(card.oracle_text!)).slice(0, 4) : [];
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
                    {matched.map(({ key, label, Icon, tone }) => (
                        <span
                            key={key}
                            title={label}
                            className={`flex h-4 w-4 items-center justify-center rounded-full border bg-void/90 shadow ${tone}`}
                        >
                            <Icon className="h-2.5 w-2.5" />
                        </span>
                    ))}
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
