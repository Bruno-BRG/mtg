import React from 'react';

export type VfxKind = 'summon' | 'spell' | 'land' | 'combat' | 'treasure' | 'd20' | 'trigger';

export interface VfxBurst {
    id: number;
    kind: VfxKind;
    colorHex: string;
    secondaryHex: string;
    title?: string;
    subtitle?: string;
}

export function getCardMagicColors(colorsStr: string, typeLine?: string): { primary: string; secondary: string } {
    const rawTokens = (colorsStr || '')
        .toUpperCase()
        .split(/[\s,]+/)
        .filter(Boolean);

    const colorSet = new Set<string>();
    for (const token of rawTokens) {
        if (token.length > 1 && /^[WUBRG]+$/.test(token)) {
            for (const ch of token) {
                colorSet.add(ch);
            }
        } else if (token === 'W' || token === 'U' || token === 'B' || token === 'R' || token === 'G') {
            colorSet.add(token);
        }
    }

    if (colorSet.size > 1) {
        return { primary: '#f59e0b', secondary: '#d9b26a' };
    }

    if (colorSet.size === 1) {
        const [only] = Array.from(colorSet);
        switch (only) {
            case 'R':
                return { primary: '#f97316', secondary: '#fbbf24' };
            case 'U':
                return { primary: '#d9b26a', secondary: '#818cf8' };
            case 'G':
                return { primary: '#d9b26a', secondary: '#a3e635' };
            case 'W':
                return { primary: '#fde047', secondary: '#ffffff' };
            case 'B':
                return { primary: '#a855f7', secondary: '#ec4899' };
        }
    }

    const typeLower = (typeLine || '').toLowerCase();
    if (typeLower.includes('land') || typeLower.includes('artifact')) {
        return { primary: '#2dd4bf', secondary: '#a1a1a8' };
    }

    return { primary: '#2dd4bf', secondary: '#a1a1a8' };
}

const VFX_KEYFRAMES = `
@keyframes vfxShockwaveOuter {
    0% {
        transform: translate(-50%, -50%) scale(0.2);
        opacity: 0.95;
    }
    65% {
        opacity: 0.7;
    }
    100% {
        transform: translate(-50%, -50%) scale(2.2);
        opacity: 0;
    }
}
@keyframes vfxShockwaveInner {
    0% {
        transform: translate(-50%, -50%) scale(0.2) rotate(0deg);
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -50%) scale(1.9) rotate(80deg);
        opacity: 0;
    }
}
@keyframes vfxRuneSpin {
    0% {
        transform: translate(-50%, -50%) scale(0.32) rotate(0deg);
        opacity: 0.92;
    }
    55% {
        opacity: 0.75;
    }
    100% {
        transform: translate(-50%, -50%) scale(1.95) rotate(-95deg);
        opacity: 0;
    }
}
@keyframes vfxSparkFly {
    0% {
        transform: translate(-50%, -50%) rotate(var(--vfx-rot)) translateX(12px) scaleX(0.45);
        opacity: 1;
    }
    30% {
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -50%) rotate(var(--vfx-rot)) translateX(var(--vfx-dist)) scaleX(1.25);
        opacity: 0;
    }
}
@keyframes vfxFlashCore {
    0% {
        transform: translate(-50%, -50%) scale(0.25);
        opacity: 0.9;
    }
    45% {
        opacity: 0.55;
    }
    100% {
        transform: translate(-50%, -50%) scale(1.8);
        opacity: 0;
    }
}
@keyframes vfxBannerPop {
    0% {
        transform: translate(-50%, -36%) scale(0.84);
        opacity: 0;
    }
    16% {
        transform: translate(-50%, -50%) scale(1.03);
        opacity: 1;
    }
    76% {
        transform: translate(-50%, -54%) scale(1);
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -68%) scale(0.96);
        opacity: 0;
    }
}
@keyframes vfxSlashA {
    0% {
        transform: translate(-50%, -50%) rotate(-32deg) scaleX(0.08);
        opacity: 0;
    }
    18% {
        transform: translate(-50%, -50%) rotate(-32deg) scaleX(1.12);
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -50%) rotate(-32deg) scaleX(1.38);
        opacity: 0;
    }
}
@keyframes vfxSlashB {
    0% {
        transform: translate(-50%, -50%) rotate(32deg) scaleX(0.08);
        opacity: 0;
    }
    22% {
        transform: translate(-50%, -50%) rotate(32deg) scaleX(1.12);
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -50%) rotate(32deg) scaleX(1.38);
        opacity: 0;
    }
}
@keyframes vfxCombatImpact {
    0% {
        opacity: 0.52;
    }
    100% {
        opacity: 0;
    }
}
@keyframes vfxDmgCallout {
    0% {
        transform: translate(-50%, -30%) scale(0.45);
        opacity: 0;
    }
    18% {
        transform: translate(-50%, -50%) scale(1.22);
        opacity: 1;
    }
    36% {
        transform: translate(-50%, -52%) scale(1);
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -82%) scale(0.95);
        opacity: 0;
    }
}
@keyframes vfxD20Pop {
    0% {
        transform: translate(-50%, -50%) scale(0.3) rotate(-36deg);
        opacity: 0;
    }
    22% {
        transform: translate(-50%, -50%) scale(1.12) rotate(0deg);
        opacity: 1;
    }
    76% {
        transform: translate(-50%, -52%) scale(1) rotate(0deg);
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -62%) scale(0.92) rotate(10deg);
        opacity: 0;
    }
}
@keyframes vfxLeylineSpin {
    0% {
        transform: rotate(0deg);
    }
    100% {
        transform: rotate(360deg);
    }
}
@keyframes vfxLeylineSpinReverse {
    0% {
        transform: rotate(360deg);
    }
    100% {
        transform: rotate(0deg);
    }
}
@keyframes vfxCrystalBorderPulse {
    0%, 100% {
        box-shadow: 0 0 12px rgba(217,178,106, 0.42), 0 0 24px rgba(217,178,106, 0.22), inset 0 0 10px rgba(217,178,106, 0.2);
    }
    50% {
        box-shadow: 0 0 18px rgba(138,227,214, 0.72), 0 0 32px rgba(217,178,106, 0.42), inset 0 0 14px rgba(138,227,214, 0.35);
    }
}
.vfx-crystal-turn-btn {
    animation: vfxCrystalBorderPulse 2.4s ease-in-out infinite;
}
`;

interface SparkSpec {
    angle: number;
    dist: number;
    length: number;
    thickness: number;
    delay: number;
    useSecondary: boolean;
}

function buildSparks(seedId: number): SparkSpec[] {
    return Array.from({ length: 24 }, (_, i) => {
        const hash = ((seedId + 1) * 2654435761 + i * 2246822519) >>> 0;
        const baseAngle = (i / 24) * 360;
        const jitter = ((hash % 24) - 12) * 0.9;
        return {
            angle: baseAngle + jitter,
            dist: 130 + (hash % 155),
            length: 16 + ((hash >>> 8) % 28),
            thickness: 2 + ((hash >>> 14) % 2.5),
            delay: (hash >>> 18) % 110,
            useSecondary: (hash & 1) === 1,
        };
    });
}

function BurstEffect({ burst }: { burst: VfxBurst }) {
    const sparks = buildSparks(burst.id);
    const isCompactManaPulse = burst.kind === 'land' && burst.title?.startsWith('+');

    return (
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
            {/* Combat Impact Screen-Edge Flash */}
            {burst.kind === 'combat' && (
                <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                        background: `radial-gradient(circle at 50% 45%, ${burst.colorHex}44 0%, ${burst.secondaryHex}22 35%, transparent 72%)`,
                        animation: 'vfxCombatImpact 650ms ease-out forwards',
                    }}
                />
            )}

            {/* Central Radial Flash Core */}
            <div
                className="pointer-events-none absolute top-1/2 left-1/2 h-56 w-56 rounded-full"
                style={{
                    background: `radial-gradient(circle, ${burst.secondaryHex}aa 0%, ${burst.colorHex}55 38%, transparent 72%)`,
                    filter: `drop-shadow(0 0 18px ${burst.colorHex})`,
                    animation: 'vfxFlashCore 780ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                }}
            />

            {/* Expanding Concentric Arcane Rune Shockwave Ring (Outer) */}
            <svg
                viewBox="0 0 260 260"
                className="pointer-events-none absolute top-1/2 left-1/2 h-64 w-64"
                style={{
                    filter: `drop-shadow(0 0 16px ${burst.colorHex})`,
                    animation: 'vfxShockwaveOuter 1000ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                }}
                aria-hidden="true"
            >
                <circle
                    cx="130"
                    cy="130"
                    r="112"
                    fill="none"
                    stroke={burst.colorHex}
                    strokeWidth="2.5"
                    strokeOpacity="0.92"
                />
                <circle
                    cx="130"
                    cy="130"
                    r="98"
                    fill="none"
                    stroke={burst.secondaryHex}
                    strokeWidth="1.4"
                    strokeDasharray="10 6 3 6"
                    strokeOpacity="0.85"
                />
                {Array.from({ length: 12 }, (_, idx) => {
                    const rad = (idx * 30 * Math.PI) / 180;
                    const x1 = 130 + Math.cos(rad) * 102;
                    const y1 = 130 + Math.sin(rad) * 102;
                    const x2 = 130 + Math.cos(rad) * 119;
                    const y2 = 130 + Math.sin(rad) * 119;
                    return (
                        <line
                            key={idx}
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke={burst.secondaryHex}
                            strokeWidth="2"
                            strokeLinecap="round"
                        />
                    );
                })}
            </svg>

            {/* Inner Concentric Arcane Sigil Ring */}
            <svg
                viewBox="0 0 220 220"
                className="pointer-events-none absolute top-1/2 left-1/2 h-52 w-52"
                style={{
                    filter: `drop-shadow(0 0 14px ${burst.secondaryHex})`,
                    animation: 'vfxRuneSpin 960ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
                }}
                aria-hidden="true"
            >
                <circle
                    cx="110"
                    cy="110"
                    r="82"
                    fill="none"
                    stroke={burst.secondaryHex}
                    strokeWidth="1.6"
                    strokeDasharray="4 8"
                />
                <polygon
                    points="110,22 186,66 186,154 110,198 34,154 34,66"
                    fill="none"
                    stroke={burst.colorHex}
                    strokeWidth="1.6"
                    strokeOpacity="0.85"
                />
                <polygon
                    points="110,198 186,154 186,66 110,22 34,66 34,154"
                    transform="rotate(30 110 110)"
                    fill="none"
                    stroke={burst.secondaryHex}
                    strokeWidth="1.2"
                    strokeOpacity="0.68"
                />
            </svg>

            {/* Secondary Pulse Ring */}
            <div
                className="pointer-events-none absolute top-1/2 left-1/2 h-44 w-44 rounded-full border-2"
                style={{
                    borderColor: burst.secondaryHex,
                    filter: `drop-shadow(0 0 16px ${burst.colorHex})`,
                    animation: 'vfxShockwaveInner 900ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                }}
            />

            {/* 24 Radial Elemental Sparks / Streaks */}
            {sparks.map((spark, idx) => {
                const color = spark.useSecondary ? burst.secondaryHex : burst.colorHex;
                return (
                    <span
                        key={idx}
                        className="pointer-events-none absolute top-1/2 left-1/2 rounded-full"
                        style={
                            {
                                width: `${spark.length}px`,
                                height: `${spark.thickness}px`,
                                background: `linear-gradient(90deg, transparent 0%, ${color} 60%, #ffffff 100%)`,
                                boxShadow: `0 0 10px ${color}, 0 0 4px #ffffff`,
                                '--vfx-rot': `${spark.angle}deg`,
                                '--vfx-dist': `${spark.dist}px`,
                                animation: `vfxSparkFly 840ms cubic-bezier(0.12, 0.85, 0.25, 1) ${spark.delay}ms forwards`,
                            } as React.CSSProperties
                        }
                    />
                );
            })}

            {/* Combat: Dramatic Crossed Fiery Energy Slashes + Floating -X DMG Callout */}
            {burst.kind === 'combat' && (
                <>
                    <div
                        className="pointer-events-none absolute top-1/2 left-1/2 h-2 w-80 rounded-full"
                        style={{
                            background: `linear-gradient(90deg, transparent 0%, ${burst.colorHex} 25%, #ffffff 50%, ${burst.secondaryHex} 75%, transparent 100%)`,
                            boxShadow: `0 0 22px ${burst.colorHex}, 0 0 10px #ffffff`,
                            animation: 'vfxSlashA 720ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                        }}
                    />
                    <div
                        className="pointer-events-none absolute top-1/2 left-1/2 h-2 w-80 rounded-full"
                        style={{
                            background: `linear-gradient(90deg, transparent 0%, ${burst.secondaryHex} 25%, #ffffff 50%, ${burst.colorHex} 75%, transparent 100%)`,
                            boxShadow: `0 0 22px ${burst.secondaryHex}, 0 0 10px #ffffff`,
                            animation: 'vfxSlashB 720ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                        }}
                    />
                    {burst.title && (
                        <div
                            className="pointer-events-none absolute top-[44%] left-1/2 flex flex-col items-center text-center"
                            style={{
                                animation: 'vfxDmgCallout 1020ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                            }}
                        >
                            <span
                                className="font-display text-4xl font-black tracking-tight text-white sm:text-5xl"
                                style={{
                                    textShadow: `0 0 22px ${burst.colorHex}, 0 0 10px ${burst.secondaryHex}, 0 4px 14px rgba(0,0,0,0.9)`,
                                }}
                            >
                                {burst.title}
                            </span>
                            {burst.subtitle && (
                                <span
                                    className="mt-1 rounded-full border px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm"
                                    style={{
                                        borderColor: `${burst.secondaryHex}aa`,
                                        backgroundColor: 'rgba(15,10,14, 0.82)',
                                        boxShadow: `0 0 14px ${burst.colorHex}66`,
                                    }}
                                >
                                    {burst.subtitle}
                                </span>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* d20: Golden/Cyan Geometric Icosahedron Burst */}
            {burst.kind === 'd20' && (
                <div
                    className="pointer-events-none absolute top-[45%] left-1/2 flex flex-col items-center"
                    style={{
                        animation: 'vfxD20Pop 1050ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                    }}
                >
                    <div className="relative flex h-32 w-32 items-center justify-center">
                        <svg
                            viewBox="0 0 140 140"
                            className="h-full w-full"
                            style={{
                                filter: `drop-shadow(0 0 18px ${burst.colorHex})`,
                            }}
                            aria-hidden="true"
                        >
                            <polygon
                                points="70,8 126,39 126,101 70,132 14,101 14,39"
                                fill="rgba(9,13,22, 0.88)"
                                stroke={burst.colorHex}
                                strokeWidth="3"
                            />
                            <polygon
                                points="70,22 110,92 30,92"
                                fill="none"
                                stroke={burst.secondaryHex}
                                strokeWidth="1.8"
                                strokeOpacity="0.9"
                            />
                            <line x1="70" y1="8" x2="70" y2="22" stroke={burst.colorHex} strokeWidth="1.5" />
                            <line x1="126" y1="39" x2="110" y2="92" stroke={burst.colorHex} strokeWidth="1.5" />
                            <line x1="14" y1="39" x2="30" y2="92" stroke={burst.colorHex} strokeWidth="1.5" />
                            <line
                                x1="126"
                                y1="39"
                                x2="70"
                                y2="22"
                                stroke={burst.secondaryHex}
                                strokeWidth="1.2"
                                strokeOpacity="0.7"
                            />
                            <line
                                x1="14"
                                y1="39"
                                x2="70"
                                y2="22"
                                stroke={burst.secondaryHex}
                                strokeWidth="1.2"
                                strokeOpacity="0.7"
                            />
                            <line
                                x1="126"
                                y1="101"
                                x2="110"
                                y2="92"
                                stroke={burst.secondaryHex}
                                strokeWidth="1.2"
                                strokeOpacity="0.7"
                            />
                            <line
                                x1="14"
                                y1="101"
                                x2="30"
                                y2="92"
                                stroke={burst.secondaryHex}
                                strokeWidth="1.2"
                                strokeOpacity="0.7"
                            />
                            <line
                                x1="70"
                                y1="132"
                                x2="110"
                                y2="92"
                                stroke={burst.secondaryHex}
                                strokeWidth="1.2"
                                strokeOpacity="0.7"
                            />
                            <line
                                x1="70"
                                y1="132"
                                x2="30"
                                y2="92"
                                stroke={burst.secondaryHex}
                                strokeWidth="1.2"
                                strokeOpacity="0.7"
                            />
                        </svg>
                        <span
                            className="absolute text-3xl font-black tracking-tight text-white"
                            style={{
                                textShadow: `0 0 14px ${burst.colorHex}, 0 0 6px ${burst.secondaryHex}`,
                            }}
                        >
                            {burst.title}
                        </span>
                    </div>
                    {burst.subtitle && (
                        <span
                            className="mt-1 rounded-full border px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white"
                            style={{
                                borderColor: `${burst.colorHex}bb`,
                                backgroundColor: 'rgba(8,12,20, 0.86)',
                                boxShadow: `0 0 14px ${burst.colorHex}55`,
                            }}
                        >
                            {burst.subtitle}
                        </span>
                    )}
                </div>
            )}

            {/* Summon / Spell / Trigger / Land / Treasure Magical Banner */}
            {burst.kind !== 'combat' && burst.kind !== 'd20' && burst.title && (
                <div
                    className="pointer-events-none absolute top-[43%] left-1/2 flex items-center gap-3 rounded-lg border px-4 py-2.5 backdrop-blur-md"
                    style={{
                        borderColor: `${burst.colorHex}cc`,
                        background: `linear-gradient(135deg, rgba(8,12,20, 0.9) 0%, rgba(15,23,38, 0.85) 100%)`,
                        boxShadow: `0 0 26px ${burst.colorHex}55, inset 0 0 16px ${burst.secondaryHex}22`,
                        animation: 'vfxBannerPop 1020ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                    }}
                >
                    {/* Glowing Arcane Sigil Emblem */}
                    <svg
                        viewBox="0 0 40 40"
                        className={isCompactManaPulse ? 'h-6 w-6 shrink-0' : 'h-8 w-8 shrink-0'}
                        style={{ filter: `drop-shadow(0 0 8px ${burst.colorHex})` }}
                        aria-hidden="true"
                    >
                        <circle cx="20" cy="20" r="16" fill="none" stroke={burst.colorHex} strokeWidth="1.8" />
                        <polygon
                            points="20,5 33,20 20,35 7,20"
                            fill="none"
                            stroke={burst.secondaryHex}
                            strokeWidth="1.5"
                        />
                        <circle cx="20" cy="20" r="4" fill={burst.secondaryHex} />
                    </svg>
                    <div className="min-w-0">
                        <p
                            className={`font-bold uppercase tracking-[0.14em] text-white ${
                                isCompactManaPulse ? 'text-xs' : 'text-sm'
                            }`}
                            style={{ textShadow: `0 0 12px ${burst.colorHex}` }}
                        >
                            {burst.title}
                        </p>
                        {burst.subtitle && (
                            <p
                                className="truncate text-[10px] font-semibold uppercase tracking-wider"
                                style={{ color: burst.secondaryHex }}
                            >
                                {burst.subtitle}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export function AmbientLeylineCircle() {
    return (
        <div
            className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
            aria-hidden="true"
        >
            <div className="relative h-[460px] w-[460px] opacity-[0.18] sm:h-[560px] sm:w-[560px]">
                <svg
                    viewBox="0 0 400 400"
                    className="absolute inset-0 h-full w-full"
                    style={{
                        animation: 'vfxLeylineSpin 75s linear infinite',
                        filter: 'drop-shadow(0 0 12px rgba(217,178,106, 0.35))',
                    }}
                >
                    <defs>
                        <radialGradient id="leyline-core" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#d9b26a" stopOpacity="0.24" />
                            <stop offset="55%" stopColor="#d9b26a" stopOpacity="0.08" />
                            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
                        </radialGradient>
                    </defs>
                    <circle cx="200" cy="200" r="185" fill="url(#leyline-core)" />
                    <circle
                        cx="200"
                        cy="200"
                        r="182"
                        fill="none"
                        stroke="#d9b26a"
                        strokeWidth="1.2"
                        strokeDasharray="12 8 3 8"
                    />
                    <circle
                        cx="200"
                        cy="200"
                        r="152"
                        fill="none"
                        stroke="#d9b26a"
                        strokeWidth="1"
                        strokeOpacity="0.8"
                    />
                    <polygon
                        points="200,26 350,113 350,287 200,374 50,287 50,113"
                        fill="none"
                        stroke="#d9b26a"
                        strokeWidth="1"
                        strokeOpacity="0.65"
                    />
                    {Array.from({ length: 12 }, (_, idx) => {
                        const rad = (idx * 30 * Math.PI) / 180;
                        const x1 = 200 + Math.cos(rad) * 152;
                        const y1 = 200 + Math.sin(rad) * 152;
                        const x2 = 200 + Math.cos(rad) * 182;
                        const y2 = 200 + Math.sin(rad) * 182;
                        return (
                            <line
                                key={idx}
                                x1={x1}
                                y1={y1}
                                x2={x2}
                                y2={y2}
                                stroke="#ecd19c"
                                strokeWidth="1.1"
                                strokeOpacity="0.7"
                            />
                        );
                    })}
                </svg>

                <svg
                    viewBox="0 0 400 400"
                    className="absolute inset-0 h-full w-full"
                    style={{ animation: 'vfxLeylineSpinReverse 110s linear infinite' }}
                >
                    <circle
                        cx="200"
                        cy="200"
                        r="116"
                        fill="none"
                        stroke="#a855f7"
                        strokeWidth="1"
                        strokeDasharray="5 7"
                        strokeOpacity="0.75"
                    />
                    <polygon
                        points="200,84 300,258 100,258"
                        fill="none"
                        stroke="#ecd19c"
                        strokeWidth="0.9"
                        strokeOpacity="0.65"
                    />
                    <polygon
                        points="200,316 300,142 100,142"
                        fill="none"
                        stroke="#d9b26a"
                        strokeWidth="0.9"
                        strokeOpacity="0.65"
                    />
                </svg>
            </div>
        </div>
    );
}

export function ZoneCornerBrackets({ accentColor = '#d9b26a' }: { accentColor?: string }) {
    const cornerBase = 'pointer-events-none absolute h-3.5 w-3.5 transition-opacity';
    const glowStyle: React.CSSProperties = {
        borderColor: accentColor,
        filter: `drop-shadow(0 0 6px ${accentColor})`,
    };

    return (
        <>
            <span
                aria-hidden="true"
                className={`${cornerBase} -top-[1px] -left-[1px] rounded-tl border-t-2 border-l-2`}
                style={glowStyle}
            />
            <span
                aria-hidden="true"
                className={`${cornerBase} -top-[1px] -right-[1px] rounded-tr border-t-2 border-r-2`}
                style={glowStyle}
            />
            <span
                aria-hidden="true"
                className={`${cornerBase} -bottom-[1px] -left-[1px] rounded-bl border-b-2 border-l-2`}
                style={glowStyle}
            />
            <span
                aria-hidden="true"
                className={`${cornerBase} -bottom-[1px] -right-[1px] rounded-br border-b-2 border-r-2`}
                style={glowStyle}
            />
        </>
    );
}

interface SpellVfxLayerProps {
    bursts: VfxBurst[];
}

export function SpellVfxLayer({ bursts }: SpellVfxLayerProps) {
    return (
        <>
            <style>{VFX_KEYFRAMES}</style>
            <div className="pointer-events-none fixed inset-0 z-45 overflow-hidden" aria-hidden="true">
                {bursts.map((burst) => (
                    <BurstEffect key={burst.id} burst={burst} />
                ))}
            </div>
        </>
    );
}
