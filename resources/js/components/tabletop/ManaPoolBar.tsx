import React from 'react';
import { RotateCcw } from 'lucide-react';
import { ManaPip } from '../ManaSymbols';
import { t } from '../../lib/i18n';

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
    W: t('White'),
    U: t('Blue'),
    B: t('Black'),
    R: t('Red'),
    G: t('Green'),
    C: t('Colorless'),
};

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
            title={t('Mana floating now')}
            data-floating-mana=""
        >
            <span className="text-[10px] font-semibold tracking-wider text-gold-soft uppercase">{t('Pool')}</span>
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
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {t('Mana Pool')}
                </span>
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
                                        ? t('{value}: left-click +1 • right-click -1', { value: COLOR_LABELS[color] })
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
                                    title={t('Remove 1 {value}', { value: COLOR_LABELS[color] })}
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
                {t('Clear Mana')}
            </button>
        </div>
    );
};
