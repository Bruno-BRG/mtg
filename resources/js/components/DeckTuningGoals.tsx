import { useId, useState } from 'react';
import type { AdjustInput } from '../lib/adjustDeck';
import type { DeckCardWithCard } from '../types/mtg';
import { DeckAdjustments } from './DeckAdjustments';

export interface SuggestionPreferences {
    pace: number;
    presence: number;
    lean: number;
}

export const DEFAULT_SUGGESTION_PREFERENCES: SuggestionPreferences = { pace: 1, presence: 1, lean: 1 };

function GoalRange({
    label,
    value,
    min = 0,
    max = 2,
    display,
    onChange,
}: {
    label: string;
    value: number;
    min?: number;
    max?: number;
    display: string;
    onChange: (value: number) => void;
}) {
    const id = useId();
    const peak = ((value - min) / (max - min)) * 28;
    return (
        <div className="space-y-1">
            <label className="block text-xs font-semibold text-ink" htmlFor={id}>
                {label}
            </label>
            <div className="bracket-wave" aria-hidden="true">
                {Array.from({ length: 29 }, (_, i) => (
                    <span
                        key={i}
                        data-crest={Math.abs(i - peak) <= 2 ? '' : undefined}
                        style={{
                            height: 3 + 21 * Math.exp(-((i - peak) ** 2) / 32),
                            opacity: 0.2 + 0.8 * Math.exp(-((i - peak) ** 2) / 60),
                        }}
                    />
                ))}
            </div>
            <input
                className="bracket-range"
                type="range"
                id={id}
                min={min}
                max={max}
                value={value}
                aria-valuetext={display}
                onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
            />
            <output htmlFor={id} className="block text-center text-sm font-semibold text-gold-soft">
                {display}
            </output>
        </div>
    );
}

const BUDGETS = [25, 50, 100, 200, 500, null];
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

export function DeckTuningGoals({
    deckId,
    identity,
    cards,
    canEdit,
    lands,
    landRange,
    tapped,
    coverage,
    preferences,
    onPreferences,
    onChanged,
}: {
    deckId: number;
    identity: string;
    cards: DeckCardWithCard[];
    canEdit: boolean;
    lands: number;
    landRange: { min: number; max: number };
    tapped: number;
    coverage: { name: string; count: number; keyword: string }[];
    preferences: SuggestionPreferences;
    onPreferences: (preferences: SuggestionPreferences) => void;
    /** Called after a proposal is applied to the deck, so the deck can be reloaded. */
    onChanged?: () => void;
}) {
    const [landGoal, setLandGoal] = useState<number | null>(null);
    const [themeGoals, setThemeGoals] = useState<Record<string, number>>({});
    const [quality, setQuality] = useState(1);
    const [budget, setBudget] = useState(5);
    const [estimate, setEstimate] = useState('');
    const ceiling = BUDGETS[budget];
    const gap = ceiling != null && estimate !== '' ? ceiling - Number(estimate) : null;
    const landMax = Math.max(60, lands);
    // Start from the format's range: a deck already inside it is at target, otherwise the gap is to the nearest edge.
    const targetLands = landGoal ?? Math.min(Math.max(lands, landRange.min), landRange.max);
    const tappedLimit = Math.floor(targetLands * [0.25, 0.15, 0.05][quality]);
    const landGap = targetLands - lands;
    const budgetNote =
        gap === null
            ? 'Prices are not available in the catalog. Enter your own estimate to compare.'
            : gap < 0
              ? `${usd.format(-gap)} over budget.`
              : `${usd.format(gap)} left in the budget.`;

    const adjustInput: AdjustInput = {
        cards,
        identity,
        landTarget: targetLands,
        themes: coverage,
        themeGoals,
        quality,
        preferences,
    };
    const resetSliders = () => {
        setLandGoal(null);
        setThemeGoals({});
        onPreferences(DEFAULT_SUGGESTION_PREFERENCES);
    };

    return (
        <div className="mt-4 divide-y divide-line border-t border-line">
            {coverage.length > 0 && (
                <section className="space-y-3 py-4" aria-label="Strategy targets">
                    <h3 className="font-display font-semibold text-ink">Strategy targets</h3>
                    {coverage.map(({ name, count }) => {
                        const target = themeGoals[name] ?? count;
                        return (
                            <GoalRange
                                key={name}
                                label={name}
                                value={target}
                                max={Math.max(30, count)}
                                display={`${count} in deck / ${target} target`}
                                onChange={(value) => setThemeGoals((goals) => ({ ...goals, [name]: value }))}
                            />
                        );
                    })}
                </section>
            )}
            <section className="space-y-2 py-4" aria-label="Budget planning">
                <GoalRange
                    label="Budget ceiling"
                    value={budget}
                    max={5}
                    display={ceiling == null ? 'Unlimited' : usd.format(ceiling)}
                    onChange={setBudget}
                />
                {ceiling != null && (
                    <label className="block text-xs text-ink-muted">
                        Your deck estimate (USD)
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={estimate}
                            onChange={(e) => setEstimate(e.target.value)}
                            className="mt-1 block w-full rounded border border-line bg-void px-2 py-1 text-sm text-ink"
                        />
                    </label>
                )}
                {ceiling != null && (
                    <p className="text-xs text-ink-muted" aria-live="polite">
                        {budgetNote}
                    </p>
                )}
            </section>
            <section className="space-y-2 py-4" aria-label="Mana base targets">
                <GoalRange
                    label="Mana base quality"
                    value={quality}
                    display={['Flexible', 'Balanced', 'Fast'][quality]}
                    onChange={setQuality}
                />
                <p className="text-xs text-ink-muted">
                    Tapped-land guideline: up to {tappedLimit} of {targetLands} target lands. {tapped} detected in your
                    deck.
                </p>
                <GoalRange
                    label="Land count"
                    value={targetLands}
                    max={landMax}
                    display={`${targetLands} lands`}
                    onChange={setLandGoal}
                />
                <p className="text-xs text-ink-muted">
                    {lands} now.{' '}
                    {landGap === 0
                        ? 'At target.'
                        : `${landGap > 0 ? 'Add' : 'Trim'} ${Math.abs(landGap)} to reach target.`}
                </p>
            </section>
            <section className="space-y-3 py-4" aria-label="Playstyle">
                <h3 className="font-display font-semibold text-ink">Playstyle</h3>
                <GoalRange
                    label="Pace"
                    value={preferences.pace}
                    display={['Fast', 'Midrange', 'Late game'][preferences.pace]}
                    onChange={(pace) => onPreferences({ ...preferences, pace })}
                />
                <GoalRange
                    label="Table presence"
                    value={preferences.presence}
                    display={['Proactive', 'Balanced', 'Reactive'][preferences.presence]}
                    onChange={(presence) => onPreferences({ ...preferences, presence })}
                />
            </section>
            <section className="pt-4" aria-label="Wizard lean">
                <GoalRange
                    label="Wizard lean"
                    value={preferences.lean}
                    display={['Ignore theme', 'Balanced', 'Prioritize theme'][preferences.lean]}
                    onChange={(lean) => onPreferences({ ...preferences, lean })}
                />
                <p className="mt-2 text-xs text-ink-muted">
                    Pace, table presence and theme set the order of the cards proposed below and in the bracket tool.
                </p>
            </section>
            <DeckAdjustments
                deckId={deckId}
                input={adjustInput}
                canEdit={canEdit}
                onApplied={resetSliders}
                onChanged={onChanged}
            />
        </div>
    );
}
