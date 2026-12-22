import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ShieldAlert } from 'lucide-react';
import {
    analyzeDeck,
    type BracketNumber,
    type DeckAnalyticsResult,
    type DeckRole,
    type HealthSeverity,
    type ManaColor,
    useKnownCombos,
} from '../lib/deckAnalytics';
import type { DeckCardWithCard } from '../types/mtg';
import { ManaPip } from './ManaSymbols';
import { t } from '../lib/i18n';

export type DeckAnalyticsSection = 'roles' | 'hand' | 'notes';
const ALL_SECTIONS: DeckAnalyticsSection[] = ['roles', 'hand', 'notes'];

interface DeckAnalyticsPanelProps {
    cards: DeckCardWithCard[];
    format: string;
    activeRoleFilter?: DeckRole | null;
    onSelectRoleFilter?: (role: DeckRole | null) => void;
    analytics?: DeckAnalyticsResult;
    includeBracketSummary?: boolean;
    sections?: DeckAnalyticsSection[];
}

const BRACKET_TIERS: Array<{
    tier: BracketNumber;
    roman: string;
    short: string;
    accentHex: string;
    badgeClass: string;
    dotClass: string;
    activeSegmentClass: string;
}> = [
    {
        tier: 1,
        roman: 'I',
        short: t('Exhibition'),
        accentHex: '#a1a1a8',
        badgeClass: 'border-ink-muted/45 text-ink-muted',
        dotClass: 'bg-ink-muted',
        activeSegmentClass: 'border-ink-muted/65 bg-ink-muted/15 text-ink',
    },
    {
        tier: 2,
        roman: 'II',
        short: t('Core'),
        accentHex: '#d9b26a',
        badgeClass: 'border-gold/50 text-gold-soft',
        dotClass: 'bg-gold',
        activeSegmentClass: 'border-gold/65 bg-gold/15 text-gold-soft',
    },
    {
        tier: 3,
        roman: 'III',
        short: t('Upgraded'),
        accentHex: '#d9b26a',
        badgeClass: 'border-gold/50 text-gold',
        dotClass: 'bg-gold',
        activeSegmentClass: 'border-gold/65 bg-gold/15 text-gold-soft',
    },
    {
        tier: 4,
        roman: 'IV',
        short: t('Optimized'),
        accentHex: '#f59e0b',
        badgeClass: 'border-[#f59e0b]/50 text-[#fbbf24]',
        dotClass: 'bg-[#f59e0b]',
        activeSegmentClass: 'border-[#f59e0b]/65 bg-[#f59e0b]/15 text-[#fbbf24]',
    },
    {
        tier: 5,
        roman: 'V',
        short: 'cEDH',
        accentHex: '#f43f5e',
        badgeClass: 'border-[#f43f5e]/50 text-[#fb7185]',
        dotClass: 'bg-[#f43f5e]',
        activeSegmentClass: 'border-[#f43f5e]/65 bg-[#f43f5e]/15 text-[#fda4af]',
    },
];

const SEVERITY_STYLE: Record<HealthSeverity, { bar: string; text: string; label: string }> = {
    ok: {
        bar: 'bg-gold',
        text: 'text-gold-soft',
        label: t('Healthy'),
    },
    warn: {
        bar: 'bg-[#f59e0b]',
        text: 'text-[#fbbf24]',
        label: t('Adjust'),
    },
    critical: {
        bar: 'bg-[#f43f5e]',
        text: 'text-[#fb7185]',
        label: t('Critical'),
    },
};

const ROLE_COLORS: Partial<Record<DeckRole, string>> = {
    lands: '#8a8a92',
    ramp: '#6cc08f',
    draw: '#6ea8ff',
    removal: '#ef9a5b',
    wipes: '#ef7b86',
    tutors: '#9a86ff',
    counters: '#5fc3d6',
};

const PIP_META: Array<{ color: ManaColor; label: string; barClass: string }> = [
    { color: 'W', label: t('White'), barClass: 'bg-[#facc15]' },
    { color: 'U', label: t('Blue'), barClass: 'bg-gold' },
    { color: 'B', label: t('Black'), barClass: 'bg-[#a855f7]' },
    { color: 'R', label: t('Red'), barClass: 'bg-[#f43f5e]' },
    { color: 'G', label: t('Green'), barClass: 'bg-gold' },
    { color: 'C', label: t('Colorless'), barClass: 'bg-ink-muted' },
];

export const BracketBadge: React.FC<{ analytics: DeckAnalyticsResult }> = ({ analytics }) => {
    const tierStyle = BRACKET_TIERS.find((t) => t.tier === analytics.bracket) ?? BRACKET_TIERS[1];

    return (
        <div className="inline-flex flex-wrap items-center gap-1.5">
            <span
                className={`inline-flex items-center gap-1.5 rounded border bg-surface-2 px-2.5 py-0.5 text-sm font-medium ${tierStyle.badgeClass}`}
            >
                <span className={`h-1.5 w-1.5 rounded-full ${tierStyle.dotClass}`} />
                {t('Bracket {bracketRoman} · {short}', {
                    bracketRoman: analytics.bracketRoman,
                    short: tierStyle.short,
                })}
            </span>
            <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-sm font-medium tabular-nums ${
                    analytics.gameChangers.length > 0
                        ? 'border-[#a855f7]/40 bg-[#a855f7]/10 text-[#c084fc]'
                        : 'border-line bg-surface-2 text-ink-muted'
                }`}
                title={t('Official Game Changers detected in this deck')}
            >
                {t('GC: {count}', { count: analytics.gameChangers.length })}
            </span>
        </div>
    );
};

export const BracketSummaryCard: React.FC<{
    analytics: DeckAnalyticsResult;
    format: string;
}> = ({ analytics, format }) => {
    const activeTier = BRACKET_TIERS.find((t) => t.tier === analytics.bracket) ?? BRACKET_TIERS[1];
    const rows: Array<[string, React.ReactNode]> = [
        [t('Power score'), `${analytics.score} / 100`],
        [t('Game Changers'), analytics.gameChangers.length],
        [t('Fast mana'), analytics.fastMana.length],
        [t('Tutors'), analytics.roleCounts.tutors],
        [t('Two-card combos'), analytics.completeCombos.length],
        [t('Extra-turn cards'), analytics.extraTurns.length],
        [t('Mass land denial'), analytics.massLandDenial.length],
    ];

    return (
        <section className="rounded-lg border border-line bg-surface-1 p-5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className={`h-2 w-2 shrink-0 self-center rounded-full ${activeTier.dotClass}`} />
                <span className="text-base font-semibold text-ink">
                    {t('Bracket {roman}', { roman: activeTier.roman })}
                </span>
                <span className="text-sm text-ink-muted">· {activeTier.short}</span>
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
                {analytics.reasons[0] ?? analytics.playsLike}
            </p>

            <div className="mt-4 grid grid-cols-5 gap-1.5">
                {BRACKET_TIERS.map((tier) => (
                    <div
                        key={tier.tier}
                        title={t('Bracket {roman}: {short}', { roman: tier.roman, short: tier.short })}
                    >
                        <div
                            className="h-1.5 rounded-full"
                            style={{
                                background:
                                    tier.tier <= analytics.bracket ? activeTier.accentHex : 'var(--color-surface-3)',
                                opacity: tier.tier === analytics.bracket ? 1 : tier.tier < analytics.bracket ? 0.55 : 1,
                            }}
                        />
                        <span
                            className={`mt-1.5 block text-center text-[11px] tabular-nums ${
                                tier.tier === analytics.bracket ? 'font-semibold text-ink' : 'text-ink-faint'
                            }`}
                        >
                            {tier.roman}
                        </span>
                    </div>
                ))}
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-ink-muted">
                <span className="text-ink">{t('Plays like')}</span> {analytics.playsLike.charAt(0).toLowerCase()}
                {analytics.playsLike.slice(1)}
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-line/70 pt-4">
                {rows.map(([label, value]) => (
                    <div key={label} className="min-w-0 rounded border border-line bg-surface-2 px-2.5 py-2">
                        <dt className="truncate text-[11px] text-ink-muted">{label}</dt>
                        <dd className="mt-0.5 whitespace-nowrap font-display text-base leading-none text-ink tabular-nums">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>

            <p className="mt-2 text-xs text-ink-faint">
                {analytics.isCommanderFormat
                    ? t('Measured against 100-card Commander')
                    : t('Measured against {format}', { format })}
            </p>
        </section>
    );
};

const DeckAnalyticsPanelView: React.FC<DeckAnalyticsPanelProps> = ({
    cards,
    format,
    activeRoleFilter = null,
    onSelectRoleFilter,
    analytics: precomputed,
    includeBracketSummary = true,
    sections = ALL_SECTIONS,
}) => {
    const show = (section: DeckAnalyticsSection) => sections.includes(section);
    const combos = useKnownCombos();
    const analytics = useMemo(() => {
        if (precomputed) return precomputed;
        // Recompute with the combo list once its chunk has loaded.
        void combos;
        return analyzeDeck(cards, format);
    }, [precomputed, cards, format, combos]);

    const hasAlerts = analytics.completeCombos.length > 0 || analytics.tuningTips.some((tip) => tip.severity !== 'ok');

    return (
        <div className="space-y-4">
            {includeBracketSummary && <BracketSummaryCard analytics={analytics} format={format} />}

            {show('roles') && (
                <div className="rounded-lg border border-line bg-surface-1 p-5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                        <div>
                            <h3 className="section-title">{t('Deck roles')}</h3>
                            {onSelectRoleFilter && (
                                <p className="mt-0.5 text-xs text-ink-faint">
                                    {t('Shaded band is the usual range. Click to filter.')}
                                </p>
                            )}
                        </div>
                        {activeRoleFilter && onSelectRoleFilter && (
                            <button
                                type="button"
                                onClick={() => onSelectRoleFilter(null)}
                                className="rounded border border-line-strong bg-surface-2 px-2 py-1 text-sm font-medium text-ink transition hover:bg-surface-3"
                            >
                                {t('Clear')}
                            </button>
                        )}
                    </div>

                    <div className="space-y-1">
                        {analytics.roleGauges.map((gauge) => {
                            const style = SEVERITY_STYLE[gauge.status];
                            const color = ROLE_COLORS[gauge.role] ?? '#a1a1a8';
                            const scale = Math.max(gauge.maxTarget * 1.6, gauge.count, 1);
                            const at = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;
                            const isSelected = activeRoleFilter === gauge.role;

                            return (
                                <button
                                    key={gauge.role}
                                    type="button"
                                    disabled={!onSelectRoleFilter}
                                    onClick={() => onSelectRoleFilter?.(isSelected ? null : gauge.role)}
                                    title={`${gauge.description} · ${style.label}`}
                                    className={`w-full rounded-md px-2 py-2 text-left transition-colors ${
                                        isSelected ? 'bg-surface-3' : 'hover:bg-surface-2'
                                    } ${onSelectRoleFilter ? 'cursor-pointer' : 'cursor-default'}`}
                                >
                                    <div className="flex items-baseline gap-2">
                                        <span
                                            className="h-1.5 w-1.5 shrink-0 -translate-y-0.5 rounded-full"
                                            style={{ background: color }}
                                        />
                                        <span className="flex-1 text-sm text-ink">{gauge.label}</span>
                                        <span
                                            className={`font-display text-lg leading-none tabular-nums ${style.text}`}
                                        >
                                            {gauge.count}
                                        </span>
                                        <span className="w-12 text-right text-xs text-ink-faint tabular-nums">
                                            {gauge.minTarget}–{gauge.maxTarget}
                                        </span>
                                    </div>
                                    <div className="relative mt-2 h-1.5 rounded-full bg-surface-3">
                                        <div
                                            className="absolute inset-y-0 rounded-full bg-ink/10 ring-1 ring-inset ring-ink/15"
                                            style={{
                                                left: at(gauge.minTarget),
                                                width: `calc(${at(gauge.maxTarget)} - ${at(gauge.minTarget)})`,
                                            }}
                                        />
                                        <div
                                            className="absolute inset-y-0 left-0 rounded-full opacity-70"
                                            style={{ width: at(gauge.count), background: color }}
                                        />
                                        <span
                                            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface-1"
                                            style={{ left: at(gauge.count), background: color }}
                                        />
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {analytics.roleCounts.counters > 0 && (
                        <button
                            type="button"
                            disabled={!onSelectRoleFilter}
                            onClick={() => onSelectRoleFilter?.(activeRoleFilter === 'counters' ? null : 'counters')}
                            className={`mt-2 flex w-full items-center justify-between rounded border px-2.5 py-2 text-xs transition-colors ${
                                activeRoleFilter === 'counters'
                                    ? 'border-gold bg-gold/10 text-gold-soft'
                                    : 'border-line bg-surface-2 text-ink-muted hover:border-line-strong hover:text-ink'
                            }`}
                        >
                            <span>{t('Counterspells')}</span>
                            <span className="font-semibold tabular-nums text-ink">{analytics.roleCounts.counters}</span>
                        </button>
                    )}
                </div>
            )}

            {show('hand') && (
                <div className="space-y-3.5 rounded-lg border border-line bg-surface-1 p-5">
                    <div>
                        <div className="mb-2 flex items-center justify-between">
                            <h3 className="section-title">{t('Opening hand')}</h3>
                            <span className="text-xs text-ink-faint tabular-nums">
                                {t('{librarySize} cards', { librarySize: analytics.openingHand.librarySize })}
                            </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            <div className="rounded border border-gold/25 bg-surface-2 px-2 py-2 text-center transition-colors hover:border-gold/50">
                                <span className="block text-xs text-ink-muted">{t('2+ Lands')}</span>
                                <span className="mt-0.5 block text-sm font-semibold text-gold-soft tabular-nums">
                                    {analytics.openingHand.prob2PlusLands.toFixed(1)}%
                                </span>
                            </div>
                            <div className="rounded border border-[#a855f7]/25 bg-surface-2 px-2 py-2 text-center transition-colors hover:border-[#a855f7]/50">
                                <span className="block text-xs text-ink-muted">{t('3+ Lands')}</span>
                                <span className="mt-0.5 block text-sm font-semibold text-[#c084fc] tabular-nums">
                                    {analytics.openingHand.prob3PlusLands.toFixed(1)}%
                                </span>
                            </div>
                            <div className="rounded border border-gold/25 bg-surface-2 px-2 py-2 text-center transition-colors hover:border-gold/50">
                                <span className="block text-xs text-ink-muted">{t('Turn 1–2 Play')}</span>
                                <span className="mt-0.5 block text-sm font-semibold text-gold tabular-nums">
                                    {analytics.openingHand.probEarlyPlayT2.toFixed(1)}%
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-line pt-3">
                        <div className="mb-2 flex items-center justify-between">
                            <h3 className="section-title">{t('Mana pips')}</h3>
                            <span className="text-xs text-ink-faint tabular-nums">
                                {t('{totalPips} total', { totalPips: analytics.totalPips })}
                            </span>
                        </div>

                        {analytics.totalPips === 0 ? (
                            <p className="text-xs text-ink-faint">{t('No mana pips detected.')}</p>
                        ) : (
                            <div className="space-y-1.5">
                                {PIP_META.map((pip) => {
                                    const count = analytics.pipCounts[pip.color];
                                    const pct =
                                        analytics.totalPips > 0 ? Math.round((count / analytics.totalPips) * 100) : 0;
                                    if (count === 0 && pip.color === 'C') return null;
                                    return (
                                        <div key={pip.color} className="flex items-center gap-2">
                                            <ManaPip symbol={pip.color} size="sm" />
                                            <span className="w-14 text-xs text-ink-muted">{pip.label}</span>
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                                                <div
                                                    className={`h-full rounded-full ${pip.barClass}`}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                            <span className="w-14 text-right text-xs font-medium text-ink tabular-nums">
                                                {count} ({pct}%)
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {show('notes') && (
                <details open={hasAlerts} className="group rounded-lg border border-line bg-surface-1 p-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink">
                        <span className="section-title">{t('Notes & combos')}</span>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-normal text-ink-muted tabular-nums">
                                {t('{count} combos · {count2} notes', {
                                    count: analytics.completeCombos.length,
                                    count2: analytics.tuningTips.length,
                                })}
                            </span>
                            <ChevronDown className="h-4 w-4 text-ink-faint transition-transform group-open:rotate-180" />
                        </div>
                    </summary>

                    <div className="mt-3 space-y-3 border-t border-line pt-3">
                        {/* Game Changers */}
                        <div>
                            <div className="mb-1.5 flex items-center justify-between text-xs">
                                <span className="font-medium text-ink">
                                    {t('Game Changers ({count})', { count: analytics.gameChangers.length })}
                                </span>
                                {analytics.fastMana.length > 0 && (
                                    <span className="text-xs font-medium text-[#fbbf24] tabular-nums">
                                        {t('Fast Mana: {count}', { count: analytics.fastMana.length })}
                                    </span>
                                )}
                            </div>
                            {analytics.gameChangers.length === 0 ? (
                                <p className="text-xs text-ink-faint">{t('No official Game Changers.')}</p>
                            ) : (
                                <div className="flex flex-wrap gap-1">
                                    {analytics.gameChangers.map((name) => (
                                        <span
                                            key={name}
                                            className="rounded border border-[#a855f7]/35 bg-[#a855f7]/10 px-2 py-0.5 text-xs text-[#e9d5ff]"
                                        >
                                            {name}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Combos */}
                        <div className="space-y-1.5">
                            <p className="text-xs font-medium text-ink">
                                {t('Combos ({count} complete{value})', {
                                    count: analytics.completeCombos.length,
                                    value:
                                        analytics.nearCombos.length > 0
                                            ? ` ${t('· {count} near', { count: analytics.nearCombos.length })}`
                                            : '',
                                })}
                            </p>
                            {analytics.completeCombos.length === 0 && analytics.nearCombos.length === 0 ? (
                                <p className="text-xs text-ink-faint">{t('No 2-card combos detected.')}</p>
                            ) : (
                                <div className="space-y-1.5">
                                    {analytics.completeCombos.map(({ combo }) => (
                                        <div
                                            key={combo.name}
                                            className="rounded border border-[#f43f5e]/45 bg-[#f43f5e]/10 p-2.5"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-ink">{combo.name}</span>
                                                <span className="text-xs font-medium text-[#fb7185]">
                                                    {t('Complete')}
                                                </span>
                                            </div>
                                            <p className="mt-0.5 text-xs text-ink">{combo.cards.join(' + ')}</p>
                                        </div>
                                    ))}
                                    {analytics.nearCombos.slice(0, 6).map(({ combo, presentCards, missingCards }) => (
                                        <div
                                            key={combo.name}
                                            className="rounded border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-2.5"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-medium text-ink">{combo.name}</span>
                                                <span className="text-xs text-[#fbbf24]">{t('1 away')}</span>
                                            </div>
                                            <p className="mt-0.5 text-xs text-ink-muted">
                                                {t('Have: {presentCards} · Missing: {missingCards}', {
                                                    presentCards: presentCards.join(', '),
                                                    missingCards: missingCards.join(', '),
                                                })}
                                            </p>
                                        </div>
                                    ))}
                                    {analytics.nearCombos.length > 6 && (
                                        <p className="text-xs text-ink-faint">
                                            {t('+{value} more near combos', { value: analytics.nearCombos.length - 6 })}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Tuning Tips */}
                        <div className="space-y-1.5">
                            <p className="text-xs font-medium text-ink">{t('Tuning Tips')}</p>
                            <div className="space-y-1.5">
                                {analytics.tuningTips.map((tip, idx) => {
                                    const Icon =
                                        tip.severity === 'critical'
                                            ? ShieldAlert
                                            : tip.severity === 'warn'
                                              ? AlertTriangle
                                              : CheckCircle2;
                                    const style =
                                        tip.severity === 'critical'
                                            ? 'border-[#f43f5e]/45 bg-[#f43f5e]/10 text-[#fb7185]'
                                            : tip.severity === 'warn'
                                              ? 'border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#fbbf24]'
                                              : 'border-gold/35 bg-gold/10 text-gold-soft';

                                    return (
                                        <div key={`${tip.title}-${idx}`} className={`rounded border p-2.5 ${style}`}>
                                            <div className="flex items-start gap-2">
                                                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                                <div className="min-w-0">
                                                    <p className="text-xs font-medium text-ink">{tip.title}</p>
                                                    <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                                                        {tip.detail}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </details>
            )}
        </div>
    );
};

// Memoized: the deck page re-renders on every search keystroke, and these props rarely change.
export const DeckAnalyticsPanel = React.memo(DeckAnalyticsPanelView);
