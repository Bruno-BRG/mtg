import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { Card } from '../../types/mtg';
import { ManaPip } from '../ManaSymbols';

export type ManaColor = 'W' | 'U' | 'B' | 'R' | 'G' | 'C';

export type ManaPool = Record<ManaColor, number>;

export const MANA_COLORS: ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];

export const EMPTY_MANA_POOL: ManaPool = {
    W: 0,
    U: 0,
    B: 0,
    R: 0,
    G: 0,
    C: 0,
};

const COLOR_LABELS: Record<ManaColor, string> = {
    W: 'White',
    U: 'Blue',
    B: 'Black',
    R: 'Red',
    G: 'Green',
    C: 'Colorless',
};

const BASIC_LAND_MAP: Array<[string, ManaColor]> = [
    ['plains', 'W'],
    ['island', 'U'],
    ['swamp', 'B'],
    ['mountain', 'R'],
    ['forest', 'G'],
    ['wastes', 'C'],
];

function firstColorFromIdentity(identity?: string | null): ManaColor {
    if (!identity) return 'C';
    const tokens = identity
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter((c): c is ManaColor => c === 'W' || c === 'U' || c === 'B' || c === 'R' || c === 'G');
    return tokens[0] ?? 'C';
}

export function getManaForPermanent(card: Card, commanderColorIdentity?: string | null): Partial<ManaPool> {
    const nameLower = (card.name || '').toLowerCase();
    const typeLower = (card.type_line || '').toLowerCase();
    const oracleLower = (card.oracle_text || '').toLowerCase();

    const isLand = typeLower.includes('land');
    const isManaRockOrDork =
        oracleLower.includes('add ') ||
        oracleLower.includes('adicione ') ||
        nameLower.includes('sol ring') ||
        nameLower.includes('signet') ||
        nameLower.includes('talisman') ||
        nameLower.includes('tesouro') ||
        nameLower.includes('treasure') ||
        nameLower.includes('birds of paradise');

    if (!isLand && !isManaRockOrDork) {
        return {};
    }

    if (nameLower.includes('sol ring') || oracleLower.includes('{c}{c}')) {
        return { C: 2 };
    }

    for (const [landName, color] of BASIC_LAND_MAP) {
        if (nameLower.includes(landName)) {
            return { [color]: 1 };
        }
    }

    if (
        nameLower.includes('command tower') ||
        nameLower.includes('arcane signet') ||
        nameLower.includes('birds of paradise') ||
        nameLower.includes('tesouro') ||
        nameLower.includes('treasure') ||
        oracleLower.includes('any color') ||
        oracleLower.includes('qualquer cor')
    ) {
        const chosen = firstColorFromIdentity(commanderColorIdentity || card.color_identity);
        return { [chosen]: 1 };
    }

    const addMatch = card.oracle_text?.match(/(?:Add|Adicione)\s+([^\n.]+)/i);
    if (addMatch) {
        const symbols = addMatch[1].match(/\{(W|U|B|R|G|C)\}/gi);
        if (symbols && symbols.length > 0) {
            // If oracle offers an "or" choice, grant 1 of the first listed color
            if (/\bor\b|\bou\b/i.test(addMatch[1])) {
                const sym = symbols[0].slice(1, -1).toUpperCase() as ManaColor;
                return { [sym]: 1 };
            }
            const poolDelta: Partial<ManaPool> = {};
            for (const raw of symbols) {
                const sym = raw.slice(1, -1).toUpperCase() as ManaColor;
                poolDelta[sym] = (poolDelta[sym] ?? 0) + 1;
            }
            return poolDelta;
        }
    }

    const fallback = firstColorFromIdentity(card.color_identity || card.colors);
    if (fallback !== 'C') {
        return { [fallback]: 1 };
    }

    return isLand ? { C: 1 } : {};
}

interface ManaPoolBarProps {
    manaPool: ManaPool;
    onAdjust?: (color: ManaColor, delta: number) => void;
    onClear?: () => void;
}

/** The mana floating now, as pips with their counts. Renders nothing when none floats, so an empty pool takes no room. */
export function FloatingMana({ manaPool, className = '' }: { manaPool: ManaPool; className?: string }) {
    const floating = MANA_COLORS.filter((color) => (manaPool[color] || 0) > 0);
    if (floating.length === 0) return null;
    return (
        <div
            className={`flex flex-wrap items-center gap-2 rounded border border-gold-deep/60 bg-surface-2 px-2 py-1 ${className}`}
            title="Mana floating now"
            data-floating-mana=""
        >
            <span className="text-[10px] font-semibold tracking-wider text-gold-soft uppercase">Pool</span>
            {floating.map((color) => (
                <span key={color} className="flex items-center gap-1 text-xs font-bold text-ink tabular-nums">
                    <ManaPip symbol={color} size="sm" />
                    {manaPool[color]}
                </span>
            ))}
        </div>
    );
}

export const ManaPoolBar: React.FC<ManaPoolBarProps> = ({ manaPool, onAdjust, onClear }) => {
    const totalMana = MANA_COLORS.reduce((sum, c) => sum + (manaPool[c] || 0), 0);

    return (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface-1 px-3 py-2">
            <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Mana Pool</span>
                <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                        totalMana > 0 ? 'border-gold bg-gold text-gold-ink' : 'border-line bg-surface-2 text-ink-faint'
                    }`}
                >
                    {totalMana}
                </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
                {MANA_COLORS.map((color) => {
                    const count = manaPool[color] || 0;
                    return (
                        <div
                            key={color}
                            className={`flex items-center gap-1 rounded border px-1.5 py-1 transition ${
                                count > 0
                                    ? 'border-gold-deep bg-surface-2'
                                    : 'border-line bg-void hover:border-line-strong'
                            }`}
                        >
                            <button
                                type="button"
                                disabled={!onAdjust}
                                onClick={() => onAdjust?.(color, 1)}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    onAdjust?.(color, -1);
                                }}
                                title={
                                    onAdjust
                                        ? `${COLOR_LABELS[color]}: left-click +1 • right-click -1`
                                        : COLOR_LABELS[color]
                                }
                                className="flex items-center gap-1.5 rounded px-1 py-0.5 text-xs font-bold text-ink"
                            >
                                <ManaPip symbol={color} size="sm" />
                                <span
                                    className={`min-w-[14px] text-center font-mono text-xs ${
                                        count > 0 ? 'text-ink' : 'text-ink-faint'
                                    }`}
                                >
                                    {count}
                                </span>
                            </button>
                            {onAdjust && count > 0 && (
                                <button
                                    type="button"
                                    onClick={() => onAdjust?.(color, -1)}
                                    title={`Remove 1 ${COLOR_LABELS[color]}`}
                                    className="rounded px-1 text-[10px] font-bold text-ink-muted hover:bg-[#2a1215] hover:text-[#fda4af]"
                                >
                                    -
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            <button
                type="button"
                onClick={onClear}
                disabled={!onClear || totalMana === 0}
                className="flex items-center gap-1 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-[11px] font-semibold text-ink transition hover:border-[#7f1d1d] hover:bg-[#2a1215] hover:text-[#fda4af] disabled:cursor-not-allowed disabled:opacity-40"
            >
                <RotateCcw className="h-3 w-3" />
                Clear Mana
            </button>
        </div>
    );
};
