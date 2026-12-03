import React from 'react';
import { getSleeve } from '../lib/cosmetics';

interface SleeveBackProps {
    sleeveId?: string | null;
    className?: string;
    compact?: boolean;
}

export const SleeveBack: React.FC<SleeveBackProps> = ({
    sleeveId,
    className = '',
    compact = false,
}) => {
    const sleeve = getSleeve(sleeveId);
    const patternId = `linen-${sleeve.id}`;
    const gradientId = `sg-${sleeve.id}`;

    return (
        <div
            className={`relative aspect-[5/7] w-full overflow-hidden rounded-[9px] select-none bg-[#090d12] ${
                compact ? 'p-[2px]' : 'p-[3px]'
            } ${className}`}
            style={{
                boxShadow: '0 10px 24px -8px rgba(0,0,0,0.9), 0 0 0 1px rgba(148,163,184,0.12)',
            }}
        >
            <div
                className="relative h-full w-full overflow-hidden rounded-[6px]"
                style={{
                    background: sleeve.bg,
                    boxShadow: `inset 0 0 0 1px ${sleeve.border}66`,
                }}
            >
                <svg
                    viewBox="0 0 200 280"
                    className="absolute inset-0 h-full w-full"
                    aria-hidden="true"
                >
                    <defs>
                        <radialGradient id={gradientId} cx="50%" cy="46%" r="58%">
                            <stop offset="0%" stopColor={sleeve.accent} stopOpacity="0.22" />
                            <stop offset="65%" stopColor={sleeve.border} stopOpacity="0.06" />
                            <stop offset="100%" stopColor="#06090e" stopOpacity="0.38" />
                        </radialGradient>
                        <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse">
                            <path
                                d="M0 3 H6 M3 0 V6"
                                stroke="#ffffff"
                                strokeOpacity="0.032"
                                strokeWidth="0.6"
                            />
                        </pattern>
                    </defs>

                    <rect x="0" y="0" width="200" height="280" fill={`url(#${gradientId})`} />
                    <rect x="0" y="0" width="200" height="280" fill={`url(#${patternId})`} />

                    {/* Outer metallic pinline */}
                    <rect
                        x="9"
                        y="9"
                        width="182"
                        height="262"
                        rx="6"
                        fill="none"
                        stroke={sleeve.border}
                        strokeOpacity="0.62"
                        strokeWidth="1.25"
                    />
                    <rect
                        x="15"
                        y="15"
                        width="170"
                        height="250"
                        rx="4"
                        fill="none"
                        stroke={sleeve.accent}
                        strokeOpacity="0.26"
                        strokeWidth="0.8"
                    />

                    {/* Central metallic ring */}
                    <circle
                        cx="100"
                        cy="140"
                        r="54"
                        fill="none"
                        stroke={sleeve.border}
                        strokeOpacity="0.6"
                        strokeWidth="1.3"
                    />
                    <circle
                        cx="100"
                        cy="140"
                        r="42"
                        fill="none"
                        stroke={sleeve.accent}
                        strokeOpacity="0.32"
                        strokeWidth="0.9"
                        strokeDasharray="3 4"
                    />

                    {/* Five-point mana constellation */}
                    {[0, 72, 144, 216, 288].map((deg) => {
                        const rad = ((deg - 90) * Math.PI) / 180;
                        const x = 100 + Math.cos(rad) * 48;
                        const y = 140 + Math.sin(rad) * 48;
                        return (
                            <circle
                                key={deg}
                                cx={x}
                                cy={y}
                                r="3.4"
                                fill={sleeve.accent}
                                fillOpacity="0.72"
                                stroke="#090d12"
                                strokeOpacity="0.5"
                                strokeWidth="0.7"
                            />
                        );
                    })}

                    {/* Inner diamond crest */}
                    <polygon
                        points="100,98 128,140 100,182 72,140"
                        fill={sleeve.border}
                        fillOpacity="0.14"
                        stroke={sleeve.accent}
                        strokeOpacity="0.72"
                        strokeWidth="1.2"
                    />
                    <polygon
                        points="100,114 115,140 100,166 85,140"
                        fill={sleeve.accent}
                        fillOpacity="0.2"
                    />

                    {/* Corner miters */}
                    <path
                        d="M15 31 L31 15 M169 15 L185 31 M15 249 L31 265 M169 265 L185 249"
                        stroke={sleeve.border}
                        strokeOpacity="0.55"
                        strokeWidth="1.1"
                    />
                </svg>

                {!compact && (
                    <div className="absolute inset-x-0 bottom-3.5 text-center">
                        <span
                            className="font-sans text-[8px] font-semibold tracking-[0.26em] uppercase opacity-80"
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
