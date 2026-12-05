import { memo } from 'react';
import type { DeckAnalyticsResult } from '../lib/deckAnalytics';
import type { DeckCardWithCard } from '../types/mtg';
import { DeckTuningGoals, type SuggestionPreferences } from './DeckTuningGoals';

interface DeckCompositionPanelProps {
    deckId: number;
    identity: string;
    canEdit: boolean;
    cards: DeckCardWithCard[];
    analytics: DeckAnalyticsResult;
    coverage: { name: string; count: number; keyword: string }[];
    preferences: SuggestionPreferences;
    onPreferences: (preferences: SuggestionPreferences) => void;
    onChanged?: () => void;
}

function DeckCompositionPanelView({
    deckId,
    identity,
    canEdit,
    cards,
    analytics,
    coverage,
    preferences,
    onPreferences,
    onChanged,
}: DeckCompositionPanelProps) {
    let basics = 0;
    let fetches = 0;
    let tapped = 0;

    for (const { card, quantity, zone } of cards) {
        const type = card.type_line.split('//')[0];
        if (zone !== 'mainboard' || !/\bLand\b/i.test(type)) continue;
        if (/\bBasic\b/i.test(type)) basics += quantity;
        if (
            /search your library for[^.\n]*(?:\bland\b|\bPlains\b|\bIsland\b|\bSwamp\b|\bMountain\b|\bForest\b)/i.test(
                card.oracle_text,
            )
        ) {
            fetches += quantity;
        }
        const firstAbility = card.oracle_text.split('\n')[0];
        if (/\benters(?: the battlefield)? tapped\.$/i.test(firstAbility)) tapped += quantity;
    }

    const { landCount, earlyPlayCount, probEarlyPlayT2, librarySize } = analytics.openingHand;
    const landTarget = analytics.roleGauges.find(({ role }) => role === 'lands');
    const groups = [
        {
            title: 'Strategy coverage',
            note: 'Estimated from card types and rules text. One card can fit more than one theme.',
            rows: coverage.map(({ name, count }) => [name, count] as const),
        },
        {
            title: 'Mana base',
            note: landTarget
                ? `General target for this format: ${landTarget.minTarget}–${landTarget.maxTarget} lands.`
                : undefined,
            rows: [
                ['Library lands', landCount],
                ['Basic lands', basics],
                ['Nonbasic lands', Math.max(0, landCount - basics)],
                ['Land-search lands', fetches],
                ['Enter tapped (first ability)', tapped],
            ] as const,
        },
        {
            title: 'Pace & interaction',
            note: 'Opening-hand odds are before mulligans and don’t check mana colors.',
            rows: [
                ['Nonland cards at mana value 0–2', earlyPlayCount],
                ['Open with a land and a cheap spell', librarySize >= 7 ? `${probEarlyPlayT2.toFixed(0)}%` : '—'],
                ['Ramp', analytics.roleCounts.ramp],
                ['Targeted removal', analytics.roleCounts.removal],
                ['Counterspells', analytics.roleCounts.counters],
                ['Board wipes', analytics.roleCounts.wipes],
            ] as const,
        },
    ];

    return (
        <section className="rounded-lg border border-line bg-surface-1 p-5" aria-label="Deck composition">
            <h2 className="section-title">Deck composition</h2>
            <div className="mt-3 divide-y divide-line">
                {groups.map(({ title, note, rows }) => (
                    <section key={title} className="py-3 first:pt-0 last:pb-0">
                        <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
                        {note && <p className="mt-1 text-xs leading-relaxed text-ink-muted">{note}</p>}
                        {rows.length > 0 ? (
                            <dl className="mt-2 space-y-1.5 text-xs">
                                {rows.map(([label, value]) => (
                                    <div key={label} className="flex items-baseline justify-between gap-3">
                                        <dt className="text-ink-muted">{label}</dt>
                                        <dd className="shrink-0 font-semibold text-ink tabular-nums">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        ) : (
                            <p className="mt-2 text-xs text-ink-muted">No recurring themes detected yet.</p>
                        )}
                    </section>
                ))}
            </div>
            <DeckTuningGoals
                deckId={deckId}
                identity={identity}
                cards={cards}
                canEdit={canEdit}
                lands={landCount}
                landRange={{ min: landTarget?.minTarget ?? landCount, max: landTarget?.maxTarget ?? landCount }}
                tapped={tapped}
                coverage={coverage}
                preferences={preferences}
                onPreferences={onPreferences}
                onChanged={onChanged}
            />
        </section>
    );
}

// Memoized: the deck page re-renders on every search keystroke, and these props rarely change.
export const DeckCompositionPanel = memo(DeckCompositionPanelView);
