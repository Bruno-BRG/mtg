import React from 'react';

type ManaColorKey = 'W' | 'U' | 'B' | 'R' | 'G' | 'C' | 'T';

interface ManaPalette {
    disc: string;
    ink: string;
}

const MANA_PALETTES: Record<ManaColorKey, ManaPalette> = {
    W: { disc: '#f8f4df', ink: '#1d1a14' },
    U: { disc: '#aae0fa', ink: '#0b2838' },
    B: { disc: '#cbc2bf', ink: '#181316' },
    R: { disc: '#f9aa8f', ink: '#260f0a' },
    G: { disc: '#ecd19c', ink: '#0f2918' },
    C: { disc: '#cbc6c0', ink: '#1b1b1e' },
    T: { disc: '#cbc6c0', ink: '#1b1b1e' },
};

const NEUTRAL_PALETTE: ManaPalette = {
    disc: '#cbc6c0',
    ink: '#1b1b1e',
};

const DISC_SHADOW = '-0.5px 1px 0 rgba(0,0,0,0.65)';

function getPaletteForSymbol(sym: string): ManaPalette {
    if (sym in MANA_PALETTES) {
        return MANA_PALETTES[sym as ManaColorKey];
    }
    return NEUTRAL_PALETTE;
}

function renderGlyphSvg(sym: string, ink: string, pxSize: number): React.ReactNode {
    switch (sym) {
        case 'W':
            return (
                <svg
                    viewBox="0 0 24 24"
                    width={pxSize}
                    height={pxSize}
                    className="block shrink-0 pointer-events-none"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="4.2" fill={ink} />
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                        <polygon
                            key={angle}
                            points="12,1.5 13.4,6.4 10.6,6.4"
                            fill={ink}
                            transform={`rotate(${angle} 12 12)`}
                        />
                    ))}
                </svg>
            );

        case 'U':
            return (
                <svg
                    viewBox="0 0 24 24"
                    width={pxSize}
                    height={pxSize}
                    className="block shrink-0 pointer-events-none"
                    aria-hidden="true"
                >
                    <path
                        d="M12 2.4 C12 2.4 5.8 10.4 5.8 14.8 C5.8 18.4 8.55 21.2 12 21.2 C15.45 21.2 18.2 18.4 18.2 14.8 C18.2 10.4 12 2.4 12 2.4 Z"
                        fill={ink}
                    />
                    <path
                        d="M9.6 13.2 C8.8 14.6 8.9 16.6 10.2 17.8"
                        fill="none"
                        stroke="#aae0fa"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                    />
                </svg>
            );

        case 'B':
            return (
                <svg
                    viewBox="0 0 24 24"
                    width={pxSize}
                    height={pxSize}
                    className="block shrink-0 pointer-events-none"
                    aria-hidden="true"
                >
                    <path
                        d="M12 3 C7.4 3 4.6 6.2 4.6 10.3 C4.6 12.6 5.6 14.3 7.2 15.5 L7.6 19.6 C7.6 20.3 8.1 20.8 8.8 20.8 L15.2 20.8 C15.9 20.8 16.4 20.3 16.4 19.6 L16.8 15.5 C18.4 14.3 19.4 12.6 19.4 10.3 C19.4 6.2 16.6 3 12 3 Z"
                        fill={ink}
                    />
                    <ellipse cx="9.1" cy="11.2" rx="2.05" ry="2.35" transform="rotate(-10 9.1 11.2)" fill="#cbc2bf" />
                    <ellipse cx="14.9" cy="11.2" rx="2.05" ry="2.35" transform="rotate(10 14.9 11.2)" fill="#cbc2bf" />
                    <path d="M12 13.5 L10.9 15.9 L13.1 15.9 Z" fill="#cbc2bf" />
                    <rect x="9.5" y="18.1" width="1.15" height="2.7" fill="#cbc2bf" />
                    <rect x="11.42" y="18.1" width="1.15" height="2.7" fill="#cbc2bf" />
                    <rect x="13.35" y="18.1" width="1.15" height="2.7" fill="#cbc2bf" />
                </svg>
            );

        case 'R':
            return (
                <svg
                    viewBox="0 0 24 24"
                    width={pxSize}
                    height={pxSize}
                    className="block shrink-0 pointer-events-none"
                    aria-hidden="true"
                >
                    <path
                        d="M13.5 2.4 C13.9 5.5 11.5 7.4 10.6 9.6 C9.9 11.2 10.8 12.8 12.1 13.1 C12 11.1 13.3 9.4 15.1 8.5 C14.6 10.4 15.7 11.8 16.7 13.2 C18.1 15.1 17.6 18.6 14.7 20.2 C12.4 21.4 9.1 20.9 7.4 18.8 C5.5 16.5 5.8 12.8 7.5 10.2 C8.9 8.1 10.8 6.4 11.2 3.8 C12.1 3.1 12.8 2.6 13.5 2.4 Z"
                        fill={ink}
                    />
                    <path
                        d="M11.6 14.8 C10.4 15.7 10.3 17.5 11.5 18.4 C12.8 19.3 14.5 18.4 14.6 16.8 C14.7 15.6 13.7 14.7 13 13.9 C12.6 14.4 12.1 14.5 11.6 14.8 Z"
                        fill="#f9aa8f"
                    />
                </svg>
            );

        case 'G':
            return (
                <svg
                    viewBox="0 0 24 24"
                    width={pxSize}
                    height={pxSize}
                    className="block shrink-0 pointer-events-none"
                    aria-hidden="true"
                >
                    <path
                        d="M12 2.7 C9.8 2.7 8.1 4.1 7.7 6 C5.7 6.3 4.3 8 4.5 10 C4.6 11.8 6 13.1 7.7 13.4 C8.4 14.2 9.5 14.6 10.6 14.5 L10.3 18.1 L7.4 20.5 L10.4 20.1 L12 21.2 L13.6 20.1 L16.6 20.5 L13.7 18.1 L13.4 14.5 C14.5 14.6 15.6 14.2 16.3 13.4 C18 13.1 19.4 11.8 19.5 10 C19.7 8 18.3 6.3 16.3 6 C15.9 4.1 14.2 2.7 12 2.7 Z"
                        fill={ink}
                    />
                </svg>
            );

        case 'C':
            return (
                <svg
                    viewBox="0 0 24 24"
                    width={pxSize}
                    height={pxSize}
                    className="block shrink-0 pointer-events-none"
                    aria-hidden="true"
                >
                    <path
                        d="M12 2.6 Q13.3 10.7 21.4 12 Q13.3 13.3 12 21.4 Q10.7 13.3 2.6 12 Q10.7 10.7 12 2.6 Z"
                        fill={ink}
                    />
                    <path
                        d="M12 8.2 Q12.5 11.5 15.8 12 Q12.5 12.5 12 15.8 Q11.5 12.5 8.2 12 Q11.5 11.5 12 8.2 Z"
                        fill="#cbc6c0"
                    />
                </svg>
            );

        case 'T':
            return (
                <svg
                    viewBox="0 0 24 24"
                    width={pxSize}
                    height={pxSize}
                    className="block shrink-0 pointer-events-none"
                    aria-hidden="true"
                >
                    <path
                        d="M6.4 16.8 A6.4 6.4 0 1 1 17.5 13.2"
                        fill="none"
                        stroke={ink}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                    />
                    <polygon points="19.8,11.8 13.4,12.2 17.2,17.4" fill={ink} />
                </svg>
            );

        default:
            return (
                <span
                    className="font-card font-bold leading-none select-none pointer-events-none"
                    style={{ color: ink }}
                >
                    {sym}
                </span>
            );
    }
}

export function parseManaCost(manaCost: string): string[] {
    if (!manaCost) return [];
    const matches = manaCost.match(/\{[^}]+\}/g);
    return matches ? matches.map((m) => m.slice(1, -1)) : [];
}

export const ManaPip: React.FC<{ symbol: string; size?: 'xs' | 'sm' | 'md' }> = ({
    symbol,
    size = 'sm',
}) => {
    const clean = symbol.trim().toUpperCase();
    const isHybrid = clean.includes('/');

    const dims =
        size === 'xs'
            ? 'w-[15px] h-[15px] text-[10px]'
            : size === 'md'
              ? 'w-[22px] h-[22px] text-[13.5px]'
              : 'w-[18px] h-[18px] text-[11.5px]';

    const glyphPx = size === 'xs' ? 11 : size === 'md' ? 16 : 13;
    const hybridGlyphPx = size === 'xs' ? 7 : size === 'md' ? 10 : 8;

    if (isHybrid) {
        const [leftRaw, rightRaw] = clean.split('/');
        const leftKey = leftRaw || 'C';
        const rightKey = rightRaw || 'C';
        const leftPalette = getPaletteForSymbol(leftKey);
        const rightPalette = getPaletteForSymbol(rightKey);

        return (
            <span
                title={`{${clean}}`}
                className={`relative inline-flex items-center justify-center overflow-hidden rounded-full shrink-0 border border-surface-2/60 ${dims}`}
                style={{
                    background: `linear-gradient(135deg, ${leftPalette.disc} 50%, ${rightPalette.disc} 50%)`,
                    boxShadow: DISC_SHADOW,
                }}
            >
                <span className="absolute top-[1px] left-[1px] flex h-[54%] w-[54%] items-center justify-center text-[0.68em] leading-none">
                    {renderGlyphSvg(leftKey, leftPalette.ink, hybridGlyphPx)}
                </span>
                <span className="absolute right-[1px] bottom-[1px] flex h-[54%] w-[54%] items-center justify-center text-[0.68em] leading-none">
                    {renderGlyphSvg(rightKey, rightPalette.ink, hybridGlyphPx)}
                </span>
            </span>
        );
    }

    const palette = getPaletteForSymbol(clean);

    return (
        <span
            title={`{${clean}}`}
            className={`inline-flex items-center justify-center rounded-full shrink-0 border border-surface-2/55 ${dims}`}
            style={{
                backgroundColor: palette.disc,
                boxShadow: DISC_SHADOW,
            }}
        >
            {renderGlyphSvg(clean, palette.ink, glyphPx)}
        </span>
    );
};

export const ManaCost: React.FC<{ cost: string; size?: 'xs' | 'sm' | 'md' }> = ({
    cost,
    size = 'sm',
}) => {
    const symbols = parseManaCost(cost);
    if (symbols.length === 0) return null;

    return (
        <span className="inline-flex items-center gap-0.5 shrink-0">
            {symbols.map((sym, idx) => (
                <ManaPip key={`${sym}-${idx}`} symbol={sym} size={size} />
            ))}
        </span>
    );
};

export const ColorIdentityPips: React.FC<{ identity: string; size?: 'xs' | 'sm' }> = ({
    identity,
    size = 'xs',
}) => {
    const colors = identity
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

    if (colors.length === 0) {
        return <ManaPip symbol="C" size={size} />;
    }

    return (
        <span className="inline-flex items-center gap-1 shrink-0">
            {colors.map((c) => (
                <ManaPip key={c} symbol={c} size={size} />
            ))}
        </span>
    );
};
