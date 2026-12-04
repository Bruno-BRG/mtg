import React from 'react';
import { getSleeve } from '../lib/cosmetics';
import { sleeveArtUrl } from '../lib/cosmeticArt';

interface SleeveBackProps {
    sleeveId?: string | null;
    className?: string;
    compact?: boolean;
}

// The illustration is the print of the sleeve. The keylines and the wordmark sit over it, so every sleeve
// keeps the same frame whatever it shows.
export const SleeveBack: React.FC<SleeveBackProps> = ({ sleeveId, className = '', compact = false }) => {
    const sleeve = getSleeve(sleeveId);

    return (
        <div
            className={`relative aspect-[5/7] w-full overflow-hidden rounded-[9px] select-none bg-[#090d12] ${
                compact ? 'p-[2px]' : 'p-[3px]'
            } ${className}`}
            style={{
                boxShadow: '0 10px 22px -8px rgba(0,0,0,0.85), 0 0 0 1px rgba(148,163,184,0.12)',
            }}
        >
            <div
                className="relative h-full w-full overflow-hidden rounded-[6px]"
                style={{
                    background: sleeve.bg,
                    boxShadow: `inset 0 0 0 1px ${sleeve.border}88`,
                }}
            >
                <div
                    className="absolute inset-0"
                    style={{
                        backgroundImage: sleeveArtUrl(sleeve.id),
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                    }}
                    aria-hidden="true"
                />

                {/* Printed keylines, the border of the design */}
                <svg viewBox="0 0 200 280" className="absolute inset-0 h-full w-full" aria-hidden="true">
                    <rect
                        x="10"
                        y="10"
                        width="180"
                        height="260"
                        rx="3"
                        fill="none"
                        stroke={sleeve.border}
                        strokeOpacity="0.7"
                        strokeWidth="1.4"
                    />
                    <rect
                        x="16"
                        y="16"
                        width="168"
                        height="248"
                        rx="2"
                        fill="none"
                        stroke={sleeve.accent}
                        strokeOpacity="0.28"
                        strokeWidth="0.6"
                    />
                </svg>

                {/* A faint matte light across the sleeve; no glow */}
                <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                        background:
                            'linear-gradient(115deg, transparent 34%, rgba(255,255,255,0.06) 48%, transparent 62%)',
                    }}
                />

                {!compact && (
                    <div className="absolute inset-x-0 bottom-[20px] text-center">
                        <span className="font-display text-[9px] italic opacity-85" style={{ color: sleeve.accent }}>
                            ManaForge
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
};

/**
 * A pile of sleeved cards (library, hand fan source): a few offset backs sit behind the top one.
 * An empty pile shows an outline instead.
 */
export const SleeveStack: React.FC<{ sleeveId?: string | null; count: number; compact?: boolean }> = ({
    sleeveId,
    count,
    compact = true,
}) => {
    if (count <= 0) {
        return <div className="aspect-[5/7] w-full rounded-[9px] border border-dashed border-line bg-void" />;
    }
    const behind = count >= 3 ? 2 : count === 2 ? 1 : 0;
    return (
        <div className="relative w-full">
            {behind >= 2 && (
                <div className="absolute inset-0 translate-x-[4px] -translate-y-[4px] opacity-60">
                    <SleeveBack sleeveId={sleeveId} compact={compact} />
                </div>
            )}
            {behind >= 1 && (
                <div className="absolute inset-0 translate-x-[2px] -translate-y-[2px] opacity-80">
                    <SleeveBack sleeveId={sleeveId} compact={compact} />
                </div>
            )}
            <div className="relative">
                <SleeveBack sleeveId={sleeveId} compact={compact} />
            </div>
        </div>
    );
};
