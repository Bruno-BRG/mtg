import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Card, CardArtMode } from '../types/mtg';
import { cardMotionStrength } from '../lib/cardMotion';
import { plusLabel } from '../lib/counters';
import { catalogImageUrl, scryfallImageUrl, scryfallLargeImageUrl, useCardArtMode } from '../lib/cardArt';
import { ManaCost, ManaPip } from './ManaSymbols';
import { SleeveBack } from './SleeveBack';
import { TokenArt } from './tabletop/TokenArt';

export type ProxyCardArtMode = CardArtMode;

interface ProxyCardProps {
    card: Card;
    finish?: string;
    artMode?: ProxyCardArtMode;
    sleeveId?: string | null;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    interactive?: boolean;
    tapped?: boolean;
    faceDown?: boolean;
    playable?: boolean;
    counters?: number;
    quantityBadge?: number;
    onClick?: () => void;
    onDoubleClick?: () => void;
    className?: string;
}

const SCRYFALL_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isScryfallUuid(id?: string | null): boolean {
    return Boolean(id && SCRYFALL_UUID_REGEX.test(id));
}

interface FramePalette {
    frameBg: string;
    pinline: string;
    barBg: string;
    textBoxBg: string;
    ptBg: string;
    artA: string;
    artB: string;
    artAccent: string;
}

function hashString(input: string): number {
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function getPalette(card: Card): FramePalette {
    const colors = (card.colors || card.color_identity || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
    const typeLower = (card.type_line || '').toLowerCase();

    if (colors.length > 1) {
        return {
            frameBg: '#bfa054',
            pinline: '#8a6f2e',
            barBg: '#ebe3cf',
            textBoxBg: '#ededef',
            ptBg: '#e4dac2',
            artA: '#785a22',
            artB: '#2f2412',
            artAccent: '#f2d98d',
        };
    }

    if (colors.length === 1) {
        switch (colors[0]) {
            case 'W':
                return {
                    frameBg: '#e8e2d0',
                    pinline: '#c8be9d',
                    barBg: '#ededef',
                    textBoxBg: '#f5f1e6',
                    ptBg: '#eae2cf',
                    artA: '#8b8066',
                    artB: '#3b3529',
                    artAccent: '#f7efd8',
                };
            case 'U':
                return {
                    frameBg: '#3a6d8c',
                    pinline: '#264d66',
                    barBg: '#e3e8eb',
                    textBoxBg: '#eaeff2',
                    ptBg: '#dce3e7',
                    artA: '#1d4f6e',
                    artB: '#0f2536',
                    artAccent: '#a8d8f0',
                };
            case 'B':
                return {
                    frameBg: '#2d292a',
                    pinline: '#4a4345',
                    barBg: '#e3dedc',
                    textBoxBg: '#eae6e2',
                    ptBg: '#ddd6d2',
                    artA: '#43383c',
                    artB: '#161214',
                    artAccent: '#c4b8b5',
                };
            case 'R':
                return {
                    frameBg: '#a84432',
                    pinline: '#7a2d20',
                    barBg: '#ede3df',
                    textBoxBg: '#f3eae6',
                    ptBg: '#e5d8d2',
                    artA: '#7f2d1e',
                    artB: '#2d120d',
                    artAccent: '#f0a690',
                };
            case 'G':
                return {
                    frameBg: '#2c5c3f',
                    pinline: '#1d422b',
                    barBg: '#e5e9e3',
                    textBoxBg: '#edf0ea',
                    ptBg: '#dfe4db',
                    artA: '#224a32',
                    artB: '#102217',
                    artAccent: '#9fd1b1',
                };
        }
    }

    if (typeLower.includes('land')) {
        return {
            frameBg: '#6e6353',
            pinline: '#4e4538',
            barBg: '#e9e3d7',
            textBoxBg: '#efe9dc',
            ptBg: '#e2dac8',
            artA: '#544a3c',
            artB: '#241f19',
            artAccent: '#d6cbb8',
        };
    }

    return {
        frameBg: '#7c868e',
        pinline: '#555e66',
        barBg: '#e7eaec',
        textBoxBg: '#eff1f2',
        ptBg: '#dfe3e6',
        artA: '#4e5861',
        artB: '#1e2429',
        artAccent: '#cfd7de',
    };
}

function getRarityColor(rarity: string): string {
    switch (rarity.toLowerCase()) {
        case 'mythic':
            return 'bg-gradient-to-br from-[#f2994a] via-[#d95826] to-[#9b2c19]';
        case 'rare':
            return 'bg-gradient-to-br from-gold-soft via-gold to-gold-deep';
        case 'uncommon':
            return 'bg-gradient-to-br from-[#e2e8f0] via-[#9fb0c2] to-[#64748b]';
        default:
            return 'bg-gradient-to-br from-line-strong to-[#141312]';
    }
}

export function renderOracleWithSymbols(text: string, pipSize: 'xs' | 'sm' = 'xs'): React.ReactNode {
    if (!text) return null;
    const parts = text.split(/(\{[^}]+\})/g);
    return parts.map((part, idx) => {
        if (part.startsWith('{') && part.endsWith('}')) {
            return (
                <span key={idx} className="inline-flex align-middle mx-[1px]">
                    <ManaPip symbol={part.slice(1, -1)} size={pipSize} />
                </span>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

/** Finishes whose overlay animates (see app.css). Static finishes have no overlay animation to pause. */
const ANIMATED_FINISHES: ReadonlySet<string> = new Set(['foil', 'gilded', 'ghost', 'nebula']);

const SIZE_CLASSES: Record<NonNullable<ProxyCardProps['size']>, string> = {
    xs: 'w-[104px]',
    sm: 'w-[154px]',
    md: 'w-[224px]',
    lg: 'w-[280px]',
    xl: 'w-[340px]',
};

const ProxyCardBase: React.FC<ProxyCardProps> = ({
    card,
    finish = 'standard',
    artMode: artModeProp,
    sleeveId,
    size = 'md',
    interactive = true,
    tapped = false,
    faceDown = false,
    playable = false,
    counters = 0,
    quantityBadge,
    onClick,
    onDoubleClick,
    className = '',
}) => {
    const preferredArtMode = useCardArtMode();
    const artMode = artModeProp ?? preferredArtMode;
    const [tilt, setTilt] = useState({
        rx: 0,
        ry: 0,
        gx: 50,
        gy: 50,
        hovering: false,
    });
    const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
    const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(() => new Set());
    // A finish overlay sweeps forever, so it only runs while its card is near the viewport. The sweep resumes
    // where it stopped, so nothing visible changes; off-screen cards just stop costing frames.
    const finishOverlay = useRef<HTMLDivElement>(null);
    const [nearViewport, setNearViewport] = useState(true);
    const animatesFinish = ANIMATED_FINISHES.has(finish) && !faceDown;
    useEffect(() => {
        const el = finishOverlay.current;
        if (!animatesFinish || !el || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(([entry]) => setNearViewport(entry.isIntersecting), {
            rootMargin: '160px',
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [animatesFinish]);

    const palette = useMemo(() => getPalette(card), [card]);
    const seed = useMemo(() => hashString(`${card.name}:${card.scryfall_id}`), [card.name, card.scryfall_id]);
    const hasValidScryfallId = useMemo(() => isScryfallUuid(card.scryfall_id), [card.scryfall_id]);
    const artSize = artMode === 'full' ? 'normal' : 'art_crop';
    const wantLarge = artMode === 'full' && (size === 'lg' || size === 'xl');
    // For large previews/zooms, prefer Scryfall's crisp 672x936 image first, falling back to cached normal.
    const artUrl =
        [
            wantLarge && hasValidScryfallId ? scryfallLargeImageUrl(card.scryfall_id) : null,
            hasValidScryfallId ? catalogImageUrl(card.scryfall_id, artSize) : null,
            hasValidScryfallId ? scryfallImageUrl(card.scryfall_id, artSize) : null,
        ].find((url): url is string => url !== null && !failedUrls.has(url)) ?? null;
    const markFailed = (url: string | null) => {
        if (url) setFailedUrls((previous) => new Set(previous).add(url));
    };
    const imgLoaded = loadedUrl === artUrl;
    // While the large file loads, the catalog's normal image stands in: the table already shows it, so it is usually
    // in the browser's cache and appears at once.
    const standInUrl =
        wantLarge && hasValidScryfallId && artUrl !== catalogImageUrl(card.scryfall_id, 'normal')
            ? catalogImageUrl(card.scryfall_id, 'normal')
            : null;
    const showRealArt = Boolean(artUrl);
    const fullImageShown = artMode === 'full' && showRealArt && imgLoaded;
    const frameless = artMode === 'framed';

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!interactive || cardMotionStrength() < 1) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const ry = Math.round((px - 0.5) * 6);
        const rx = Math.round((0.5 - py) * 6);
        setTilt({ rx, ry, gx: px * 100, gy: py * 100, hovering: true });
    };

    const handleMouseLeave = () => {
        setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
    };

    if (faceDown) {
        return (
            <div
                onClick={onClick}
                onDoubleClick={onDoubleClick}
                className={`${SIZE_CLASSES[size]} transition-transform duration-300 ${
                    tapped ? 'rotate-90' : ''
                } ${className}`}
            >
                <SleeveBack sleeveId={sleeveId} compact={size === 'xs' || size === 'sm'} />
            </div>
        );
    }

    const isCompact = size === 'xs' || size === 'sm';
    const isBorderless = finish === 'borderless';
    const typeLower = (card.type_line || '').toLowerCase();
    const hasStats = (card.power !== null && card.toughness !== null) || Boolean(card.loyalty);

    // Deterministic procedural art coordinates
    const cx = 65 + (seed % 70);
    const cy = 35 + ((seed >>> 5) % 45);
    const ringCount = 2 + (seed % 3);
    const starPoints = Array.from({ length: 14 }, (_, i) => {
        const s = hashString(`${seed}-${i}`);
        return {
            x: 12 + (s % 176),
            y: 10 + ((s >>> 7) % 100),
            r: 0.7 + ((s >>> 13) % 18) / 10,
            o: 0.25 + ((s >>> 17) % 60) / 100,
        };
    });

    const finishClass =
        finish === 'foil'
            ? 'finish-foil'
            : finish === 'gilded'
              ? 'finish-gilded'
              : finish === 'prismatic'
                ? 'finish-prismatic'
                : finish === 'ghost'
                  ? 'finish-ghost'
                  : finish === 'nebula'
                    ? 'finish-nebula'
                    : '';

    const setCodeLabel = (card.set_code || 'MNF').toUpperCase();

    return (
        <div
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            onClick={onClick}
            onDoubleClick={onDoubleClick}
            className={`relative select-none ${SIZE_CLASSES[size]} transition-transform duration-200 ease-out ${
                interactive ? 'cursor-pointer' : ''
            } ${className}`}
            style={{
                transform: tilt.hovering
                    ? `translateY(-3px)${tapped ? ' rotate(90deg)' : ''}`
                    : tapped
                      ? 'rotate(90deg)'
                      : undefined,
            }}
        >
            {/* Outer Printed Black Card Border */}
            <div
                className={`relative aspect-[63/88] w-full overflow-hidden rounded-[4.8%/3.4%] bg-void flex flex-col transition-shadow duration-300 ${
                    frameless ? '' : isCompact ? 'p-[3px]' : 'p-[5px]'
                }`}
                style={{
                    boxShadow: playable
                        ? '0 0 0 1.5px #ecd19c, 0 8px 20px rgba(0,0,0,0.75)'
                        : interactive && tilt.hovering
                          ? `0 0 0 1px rgba(217,178,106,0.45), 0 22px 34px -12px rgba(0,0,0,0.95)`
                          : finish === 'gilded'
                            ? '0 0 0 1.5px #d4af37, 0 0 18px rgba(212,175,55, 0.35), 0 14px 28px -10px rgba(0,0,0,0.9)'
                            : '0 12px 26px -10px rgba(0,0,0,0.88)',
                }}
            >
                {artMode === 'full' && showRealArt ? (
                    !imgLoaded ? (
                        <div className="flex flex-1 items-center justify-center bg-surface-1 px-2 text-center text-[10px] font-medium text-ink-faint">
                            <span className="line-clamp-2">{card.name}</span>
                        </div>
                    ) : null
                ) : frameless ? (
                    <div className={`proxy-bleed proxy-bleed--${size}`}>
                        <div
                            className="proxy-bleed-art"
                            style={{
                                background: `radial-gradient(ellipse at 50% 30%, ${palette.artA}, ${palette.artB} 68%, #080809 100%)`,
                            }}
                        >
                            {showRealArt && (
                                <img
                                    src={artUrl!}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    draggable={false}
                                    onLoad={() => setLoadedUrl(artUrl)}
                                    onError={() => markFailed(artUrl)}
                                />
                            )}
                        </div>
                        <div className="proxy-bleed-title">
                            <span title={card.name}>{card.name}</span>
                            {size !== 'xs' && <ManaCost cost={card.mana_cost} size="xs" />}
                        </div>
                        <div className="proxy-bleed-copy">
                            <div className="proxy-bleed-type">{card.type_line}</div>
                            {size !== 'xs' && card.oracle_text && (
                                <div className="proxy-bleed-rules">
                                    {renderOracleWithSymbols(card.oracle_text, size === 'xl' ? 'sm' : 'xs')}
                                </div>
                            )}
                            <div className="proxy-bleed-footer">
                                <span title={card.artist ?? undefined}>
                                    {setCodeLabel} · PROXY
                                    {!isCompact && card.artist ? ` · ${card.artist}` : ''}
                                </span>
                                {hasStats && (
                                    <strong>
                                        {card.power !== null && card.toughness !== null
                                            ? `${card.power}/${card.toughness}`
                                            : card.loyalty}
                                    </strong>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* M15-style Inner Colored Frame Plate */}
                        <div
                            className={`relative flex-1 min-h-0 flex flex-col rounded-[5px] ${
                                isCompact ? 'p-[3px]' : 'p-[5px]'
                            }`}
                            style={{
                                backgroundColor: palette.frameBg,
                                backgroundImage:
                                    'linear-gradient(175deg, rgba(255,255,255,0.08) 0%, transparent 40%, rgba(0,0,0,0.14) 100%)',
                                border: `1.5px solid ${palette.pinline}`,
                                boxShadow: 'inset 0 0 0 1px rgba(27,27,30,0.45)',
                            }}
                        >
                            {/* Title Bar */}
                            <div
                                className={`relative z-10 flex items-center justify-between gap-1 rounded-[3px] border border-surface-2 ${
                                    isCompact ? 'px-1.5 py-[2px]' : 'px-2 py-[3px]'
                                }`}
                                style={{
                                    backgroundColor: palette.barBg,
                                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55)',
                                }}
                            >
                                <span
                                    className={`font-card font-bold tracking-tight text-surface-1 truncate leading-tight ${
                                        size === 'xs'
                                            ? 'text-[9px]'
                                            : size === 'sm'
                                              ? 'text-[11px]'
                                              : size === 'xl'
                                                ? 'text-[17px]'
                                                : size === 'lg'
                                                  ? 'text-[15px]'
                                                  : 'text-[13.5px]'
                                    }`}
                                >
                                    {card.name}
                                </span>
                                {!isCompact || size === 'sm' ? <ManaCost cost={card.mana_cost} size="xs" /> : null}
                            </div>

                            {/* Artwork Frame */}
                            <div
                                className={`relative z-10 w-full overflow-hidden border-[1.5px] border-[#121110] ${
                                    isCompact ? 'mt-[2px]' : 'mt-[3px]'
                                } ${isBorderless ? 'flex-[1.15]' : 'shrink-0 aspect-[626/457]'}`}
                                style={{
                                    background: `radial-gradient(circle at ${cx}% ${cy}%, ${palette.artA} 0%, ${palette.artB} 72%, #110f0e 100%)`,
                                }}
                            >
                                {/* No printing to draw (a token): its own emblem covers the generic art below. */}
                                {!hasValidScryfallId && (
                                    <TokenArt card={card} className="absolute inset-0 z-[5] h-full w-full" />
                                )}
                                <svg
                                    viewBox="0 0 200 120"
                                    className="h-full w-full"
                                    preserveAspectRatio="xMidYMid slice"
                                    aria-hidden="true"
                                >
                                    <defs>
                                        <radialGradient id={`glow-${seed}`} cx="50%" cy="50%" r="55%">
                                            <stop offset="0%" stopColor={palette.artAccent} stopOpacity="0.45" />
                                            <stop offset="100%" stopColor={palette.artB} stopOpacity="0" />
                                        </radialGradient>
                                    </defs>

                                    <circle cx={cx} cy={cy} r="56" fill={`url(#glow-${seed})`} />

                                    {Array.from({ length: ringCount }, (_, idx) => (
                                        <circle
                                            key={idx}
                                            cx={100}
                                            cy={60}
                                            r={22 + idx * 16}
                                            fill="none"
                                            stroke={palette.artAccent}
                                            strokeOpacity={0.32 - idx * 0.08}
                                            strokeWidth={idx === 0 ? '1.1' : '0.8'}
                                            strokeDasharray={idx % 2 === 1 ? '4 4' : undefined}
                                        />
                                    ))}

                                    {typeLower.includes('land') ? (
                                        <path
                                            d="M0 105 L45 58 L82 88 L128 42 L170 84 L200 66 L200 120 L0 120 Z"
                                            fill={palette.artAccent}
                                            fillOpacity="0.22"
                                            stroke={palette.artAccent}
                                            strokeOpacity="0.6"
                                            strokeWidth="1.2"
                                        />
                                    ) : typeLower.includes('creature') ? (
                                        <g
                                            stroke={palette.artAccent}
                                            strokeOpacity="0.75"
                                            fill={palette.artAccent}
                                            fillOpacity="0.16"
                                        >
                                            <polygon points="100,18 134,60 100,102 66,60" strokeWidth="1.3" />
                                            <polygon
                                                points="100,32 120,60 100,88 80,60"
                                                fillOpacity="0.26"
                                                strokeWidth="1"
                                            />
                                        </g>
                                    ) : typeLower.includes('artifact') ? (
                                        <g stroke={palette.artAccent} strokeOpacity="0.75" fill="none">
                                            <rect
                                                x="74"
                                                y="34"
                                                width="52"
                                                height="52"
                                                transform="rotate(45 100 60)"
                                                strokeWidth="1.4"
                                            />
                                            <rect x="82" y="42" width="36" height="36" strokeWidth="1.2" />
                                        </g>
                                    ) : (
                                        <g
                                            stroke={palette.artAccent}
                                            strokeOpacity="0.72"
                                            fill={palette.artAccent}
                                            fillOpacity="0.14"
                                        >
                                            <path
                                                d="M100 16 L112 48 L146 60 L112 72 L100 104 L88 72 L54 60 L88 48 Z"
                                                strokeWidth="1.2"
                                            />
                                        </g>
                                    )}

                                    {starPoints.map((pt, i) => (
                                        <circle
                                            key={i}
                                            cx={pt.x}
                                            cy={pt.y}
                                            r={pt.r}
                                            fill={palette.artAccent}
                                            fillOpacity={pt.o}
                                        />
                                    ))}
                                </svg>
                            </div>

                            {/* Type Line & Set Jewel */}
                            <div
                                className={`relative z-10 flex items-center justify-between gap-1 rounded-[3px] border border-surface-2 ${
                                    isCompact ? 'mt-[2px] px-1.5 py-[1.5px]' : 'mt-[3px] px-2 py-[2px]'
                                }`}
                                style={{
                                    backgroundColor: palette.barBg,
                                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55)',
                                }}
                            >
                                <span
                                    className={`font-card font-semibold truncate text-surface-1 leading-tight ${
                                        size === 'xs'
                                            ? 'text-[8px]'
                                            : size === 'sm'
                                              ? 'text-[9.5px]'
                                              : size === 'xl'
                                                ? 'text-[14px]'
                                                : size === 'lg'
                                                  ? 'text-[13px]'
                                                  : 'text-[11.5px]'
                                    }`}
                                >
                                    {card.type_line}
                                </span>
                                <span
                                    title={`Rarity: ${card.rarity}`}
                                    className={`shrink-0 rounded-full border border-surface-2 ${
                                        size === 'xs' ? 'h-2 w-2' : 'h-2.5 w-2.5'
                                    } ${getRarityColor(card.rarity)}`}
                                />
                            </div>

                            {/* Rules & Flavor Text Box (Parchment) */}
                            {size !== 'xs' ? (
                                <div
                                    className={`relative z-10 flex-[1.25] min-h-0 border border-surface-2 rounded-b-[2px] ${
                                        size === 'lg' || size === 'xl' ? 'overflow-y-auto' : 'overflow-hidden'
                                    } ${isCompact ? 'mt-[2px] px-1.5 py-1' : 'mt-[3px] px-2.5 py-1.5'} ${
                                        hasStats ? (isCompact ? 'pb-3.5' : 'pb-5') : ''
                                    }`}
                                    style={{
                                        backgroundColor: '#f4f1ea',
                                        boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.14)',
                                    }}
                                >
                                    <p
                                        className={`font-card font-medium text-surface-1 whitespace-pre-line ${
                                            size === 'sm'
                                                ? 'text-[10px] leading-tight line-clamp-4'
                                                : size === 'xl'
                                                  ? 'text-[15.5px] leading-[1.35]'
                                                  : size === 'lg'
                                                    ? 'text-[14px] leading-[1.32]'
                                                    : 'text-[12.5px] leading-[1.28] line-clamp-6'
                                        }`}
                                    >
                                        {renderOracleWithSymbols(card.oracle_text || '—', size === 'xl' ? 'sm' : 'xs')}
                                    </p>
                                    {card.flavor_text && size !== 'sm' && (
                                        <p
                                            className={`font-card font-medium mt-1.5 border-t border-surface-2/25 pt-1 italic leading-[1.25] text-[#3f444c] ${
                                                size === 'xl'
                                                    ? 'text-[13.5px]'
                                                    : size === 'lg'
                                                      ? 'text-[12.5px]'
                                                      : 'text-[11px] line-clamp-2'
                                            }`}
                                        >
                                            {card.flavor_text}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <div className="flex-1 min-h-0" />
                            )}

                            {/* Classic Beveled P/T Box or Loyalty Shield */}
                            {fullImageShown ? null : card.power !== null && card.toughness !== null ? (
                                <div
                                    className={`absolute z-20 rounded-[3px] border border-surface-2 font-card font-bold leading-none text-surface-1 ${
                                        size === 'xs'
                                            ? 'right-[4px] bottom-[3px] px-1 py-[1.5px] text-[7.5px]'
                                            : size === 'sm'
                                              ? 'right-[5px] bottom-[3px] px-1.5 py-[2px] text-[9.5px]'
                                              : size === 'xl'
                                                ? 'right-[7px] bottom-[4px] px-2.5 py-[3.5px] text-[16px]'
                                                : size === 'lg'
                                                  ? 'right-[6px] bottom-[4px] px-2.5 py-[3px] text-[15px]'
                                                  : 'right-[6px] bottom-[4px] px-2 py-[2.5px] text-[13px]'
                                    }`}
                                    style={{
                                        backgroundColor: palette.ptBg,
                                        boxShadow:
                                            'inset 1px 1px 0 rgba(255,255,255,0.65), inset -1px -1px 0 rgba(0,0,0,0.22), 0 1px 2px rgba(0,0,0,0.45)',
                                    }}
                                >
                                    {card.power}/{card.toughness}
                                </div>
                            ) : card.loyalty ? (
                                <div
                                    className={`absolute z-20 rounded-[4px] border border-surface-2 bg-[#1d1b18] font-card font-bold leading-none text-gold ${
                                        size === 'xs'
                                            ? 'right-[4px] bottom-[3px] px-1 py-[1.5px] text-[7.5px]'
                                            : size === 'sm'
                                              ? 'right-[5px] bottom-[3px] px-1.5 py-[2px] text-[9.5px]'
                                              : size === 'xl'
                                                ? 'right-[7px] bottom-[4px] px-2.5 py-[3.5px] text-[16px]'
                                                : size === 'lg'
                                                  ? 'right-[6px] bottom-[4px] px-2.5 py-[3px] text-[15px]'
                                                  : 'right-[6px] bottom-[4px] px-2 py-[2.5px] text-[13px]'
                                    }`}
                                    style={{
                                        boxShadow: 'inset 0 0 0 1px rgba(217,178,106,0.35), 0 1px 2px rgba(0,0,0,0.5)',
                                    }}
                                >
                                    {card.loyalty}
                                </div>
                            ) : null}
                        </div>

                        {/* Printed Black Collector Footer Strip */}
                        <div
                            className={`relative z-10 flex items-center justify-between bg-void px-1 font-sans tracking-[0.08em] text-ink-muted ${
                                isCompact ? 'pt-[2px] text-[5.5px]' : 'pt-[3px] text-[7px]'
                            }`}
                        >
                            <span className="truncate uppercase">{setCodeLabel} • EN • PROXY</span>
                            {!isCompact && card.artist && (
                                <span className="truncate max-w-[48%] text-right text-ink-faint">{card.artist}</span>
                            )}
                        </div>
                    </>
                )}

                {/* Full Proxy Card Image Overlay */}
                {artMode === 'full' && showRealArt && standInUrl && (
                    <img
                        src={standInUrl}
                        alt=""
                        decoding="async"
                        draggable={false}
                        onError={(event) => {
                            event.currentTarget.style.display = 'none';
                        }}
                        className="absolute inset-0 z-[14] h-full w-full object-cover"
                    />
                )}
                {artMode === 'full' && showRealArt && (
                    <img
                        src={artUrl!}
                        alt={card.name}
                        loading={wantLarge ? 'eager' : 'lazy'}
                        decoding="async"
                        draggable={false}
                        onLoad={() => setLoadedUrl(artUrl)}
                        onError={() => markFailed(artUrl)}
                        className={`absolute inset-0 z-[15] h-full w-full object-cover transition-opacity duration-200 ${
                            imgLoaded ? 'opacity-100' : 'opacity-0'
                        }`}
                    />
                )}

                {/* Animated Finish Shader Overlay */}
                {finishClass && (
                    <div
                        ref={finishOverlay}
                        data-paused={animatesFinish && !nearViewport ? '' : undefined}
                        className={`pointer-events-none absolute inset-0 z-20 ${finishClass}`}
                    />
                )}

                {/* Dynamic 3D Specular Glare */}
                {interactive && tilt.hovering && (
                    <div
                        className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-150"
                        style={{
                            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 38%, transparent 68%)`,
                            mixBlendMode: 'soft-light',
                        }}
                    />
                )}
            </div>

            {/* Quantity or +1/+1 Counter Badges */}
            {quantityBadge && quantityBadge > 1 && (
                <div className="absolute -top-2 -right-2 z-40 flex h-6 min-w-6 items-center justify-center rounded-full border border-ink-muted/70 bg-[#1a1815] px-1.5 text-xs font-bold text-ink shadow-lg">
                    {quantityBadge}x
                </div>
            )}
            {counters !== 0 && (
                <div className="absolute bottom-2 left-2 z-40 flex h-6 min-w-6 items-center justify-center rounded-full border border-emerald-400/70 bg-emerald-950/95 px-2 text-xs font-bold text-emerald-200 shadow-lg">
                    {plusLabel(counters)}
                </div>
            )}
        </div>
    );
};

// Memoized: a deck grid re-renders on every filter or search keystroke, and most cards are unchanged.
export const ProxyCard = React.memo(ProxyCardBase);
