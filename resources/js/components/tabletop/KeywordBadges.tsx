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
    { key: 'trample', label: 'Trample', pattern: /\btrample\b/i, Icon: Footprints, tone: 'text-emerald-300 border-emerald-400/50' },
    { key: 'deathtouch', label: 'Deathtouch', pattern: /\bdeathtouch\b/i, Icon: Skull, tone: 'text-lime-300 border-lime-400/50' },
    { key: 'lifelink', label: 'Lifelink', pattern: /\blifelink\b/i, Icon: Heart, tone: 'text-pink-300 border-pink-400/50' },
    { key: 'vigilance', label: 'Vigilance', pattern: /\bvigilance\b/i, Icon: Eye, tone: 'text-amber-200 border-amber-300/50' },
    { key: 'haste', label: 'Haste', pattern: /\bhaste\b/i, Icon: Zap, tone: 'text-orange-300 border-orange-400/50' },
    { key: 'first_strike', label: 'First Strike', pattern: /\b(first|double) strike\b/i, Icon: Flame, tone: 'text-red-300 border-red-400/50' },
    { key: 'hexproof', label: 'Hexproof', pattern: /\b(hexproof|shroud)\b/i, Icon: Sparkles, tone: 'text-cyan-300 border-cyan-400/50' },
    { key: 'indestructible', label: 'Indestructible', pattern: /\bindestructible\b/i, Icon: Shield, tone: 'text-yellow-200 border-yellow-300/60' },
    { key: 'menace', label: 'Menace', pattern: /\bmenace\b/i, Icon: ShieldAlert, tone: 'text-rose-300 border-rose-400/50' },
];

/**
 * Compact MTG Arena-style keyword icon strip rendered along the bottom of a battlefield card.
 * Purely visual — derived from the card's printed oracle text.
 */
export const KeywordBadges: React.FC<{ card: CardView }> = ({ card }) => {
    if (card.face_down || !card.oracle_text) return null;
    const matched = KEYWORDS.filter((kw) => kw.pattern.test(card.oracle_text!)).slice(0, 4);
    if (matched.length === 0) return null;

    return (
        <div className="pointer-events-none absolute right-1 bottom-1 left-1 z-20 flex flex-wrap justify-center gap-0.5">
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
    );
};
