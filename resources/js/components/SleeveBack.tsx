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

                {/* Ornate engraved keylines & corner filigree */}
                <svg viewBox="0 0 200 280" className="absolute inset-0 h-full w-full" aria-hidden="true">
                    {/* Outer metallic frame */}
                    <rect
                        x="9"
                        y="9"
                        width="182"
                        height="262"
                        rx="4"
                        fill="none"
                        stroke={sleeve.border}
                        strokeOpacity="0.85"
                        strokeWidth="1.6"
                    />
                    {/* Inner hairline */}
                    <rect
                        x="16"
                        y="16"
                        width="168"
                        height="248"
                        rx="2"
                        fill="none"
                        stroke={sleeve.accent}
                        strokeOpacity="0.38"
                        strokeWidth="0.75"
                    />
                    {/* Corner diamond flourishes */}
                    <g fill={sleeve.accent} fillOpacity="0.75" stroke={sleeve.border} strokeWidth="0.7">
                        <polygon points="16,9 21,16 16,23 11,16" />
                        <polygon points="184,9 189,16 184,23 179,16" />
                        <polygon points="16,257 21,264 16,271 11,264" />
                        <polygon points="184,257 189,264 184,271 179,264" />
                    </g>
                    {/* Top & bottom center filigree ticks */}
                    <path
                        d="M 80 16 L 100 10 L 120 16 M 80 264 L 100 270 L 120 264"
                        fill="none"
                        stroke={sleeve.accent}
                        strokeOpacity="0.65"
                        strokeWidth="1.1"
                    />
                    {/* Subtle center arcane ring */}
                    <circle
                        cx="100"
                        cy="132"
                        r="46"
                        fill="none"
                        stroke={sleeve.accent}
                        strokeOpacity="0.22"
                        strokeWidth="0.9"
                        strokeDasharray="3 3"
                    />
                </svg>

                {/* Crisp diagonal foil glint */}
                <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                        background:
                            'linear-gradient(125deg, transparent 28%, rgba(255,255,255,0.09) 46%, rgba(255,255,255,0.02) 52%, transparent 66%)',
                    }}
                />

                {!compact && (
                    <div className="absolute inset-x-0 bottom-[22px] text-center">
                        <span
                            className="font-display text-[8.5px] font-semibold uppercase tracking-[0.22em] opacity-90"
                            style={{ color: sleeve.accent }}
                        >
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
