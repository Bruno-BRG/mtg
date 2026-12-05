import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Loader2, Target } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { catalogImageUrl, fallBackToScryfallImage } from '../lib/cardArt';
import { useSession } from '../lib/session';
import {
    ROMAN,
    currentPosition,
    deckTheme,
    planSwaps,
    roleQuery,
    subTier,
    synergy,
    upgradeQuery,
    type BracketGoal,
    type SubTier,
    type SwapPlan,
    type SwapRole,
} from '../lib/bracketGoal';
import { classifyCardRoles, type BracketNumber, type DeckAnalyticsResult } from '../lib/deckAnalytics';
import type { SuggestionPreferences } from './DeckTuningGoals';
import type { Card, Deck, DeckCardWithCard } from '../types/mtg';

const BRACKETS: BracketNumber[] = [1, 2, 3, 4, 5];
const TIERS: SubTier[] = ['low', 'mid', 'high'];
const LABELS: Record<BracketNumber, string> = { 1: 'Exhibition', 2: 'Core', 3: 'Upgraded', 4: 'Optimized', 5: 'cEDH' };
const ROLE_NAMES: Record<SwapRole, string> = {
    ramp: 'ramp',
    draw: 'card draw',
    removal: 'removal',
    wipes: 'a board wipe',
    counters: 'a counterspell',
    creature: 'a creature',
    power: 'power',
};

interface Option {
    card: Card;
    synergy: number;
}

interface Props {
    deck: Deck;
    cards: DeckCardWithCard[];
    analytics: DeckAnalyticsResult;
    canEdit: boolean;
    preferences: SuggestionPreferences;
    /** Called after a swap is saved, so the deck can be reloaded. */
    onChanged?: () => void;
}

async function searchCards(q: string): Promise<Card[]> {
    try {
        const body = await api.get<{ data: Card[] }>(`/api/cards/search?q=${encodeURIComponent(q)}&per_page=40`);
        return body.data;
    } catch {
        return [];
    }
}

const titleCase = (t: SubTier) => t.charAt(0).toUpperCase() + t.slice(1);

function BracketGoalPanelView({ deck, cards, analytics, canEdit, preferences, onChanged }: Props) {
    const { showToast } = useSession();
    const now = currentPosition(analytics);
    const [goal, setGoal] = useState<BracketGoal>(now);
    const [plan, setPlan] = useState<SwapPlan | null>(null);
    const [options, setOptions] = useState<Record<number, Option[]>>({});
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [done, setDone] = useState<Set<number>>(new Set());

    const theme = useMemo(() => deckTheme(cards), [cards]);
    const inDeck = useMemo(() => new Set(cards.map((c) => c.card.name.toLowerCase())), [cards]);
    const step = (goal.bracket - 1) * TIERS.length + TIERS.indexOf(goal.tier);
    const currentStep = (now.bracket - 1) * TIERS.length + TIERS.indexOf(now.tier);
    const sameAsNow = step === currentStep;
    const preview = useMemo(
        () => (step < currentStep ? planSwaps(cards, deck.format, goal) : null),
        [cards, deck.format, goal, step, currentStep],
    );
    const chooseStep = (value: number) => {
        setGoal({ bracket: BRACKETS[Math.floor(value / TIERS.length)], tier: TIERS[value % TIERS.length] });
        setPlan(null);
        setFailed(false);
    };

    const rank = (found: Card[]): Option[] =>
        found
            .filter((c) => !inDeck.has(c.name.toLowerCase()))
            .map((card, i) => {
                const themeScore = synergy(card, theme);
                const roles = classifyCardRoles(card);
                const reactive = roles.some((role) => role === 'removal' || role === 'counters' || role === 'wipes');
                const proactive =
                    !reactive &&
                    (roles.includes('ramp') ||
                        card.type_line
                            .toLowerCase()
                            .split(/[^a-z]+/)
                            .includes('creature'));
                const presence = (preferences.presence === 0 && proactive) || (preferences.presence === 2 && reactive);
                const pace = Math.min(7, card.cmc) * (preferences.pace - 1);
                return {
                    card,
                    synergy: themeScore,
                    score: themeScore * preferences.lean + pace * 4 + (presence ? 12 : 0),
                    i,
                };
            })
            .sort((a, b) => b.score - a.score || a.i - b.i)
            .map(({ card, synergy: s }) => ({ card, synergy: s }));

    const buildPlan = async () => {
        setLoading(true);
        setFailed(false);
        setDone(new Set());
        try {
            const goingUp = goal.bracket * 3 + TIERS.indexOf(goal.tier) > now.bracket * 3 + TIERS.indexOf(now.tier);
            if (goingUp) {
                const upgrades = rank(await searchCards(upgradeQuery(deck.color_identity, goal.bracket)));
                const next = planSwaps(
                    cards,
                    deck.format,
                    goal,
                    upgrades.map((o) => o.card),
                );
                setPlan(next);
                setOptions(
                    Object.fromEntries(
                        next.swaps.map((s) => [s.out.id, upgrades.filter((o) => o.card.id === s.incoming?.id)]),
                    ),
                );
                return;
            }

            const next = planSwaps(cards, deck.format, goal);
            setPlan(next);

            const roles = [...new Set(next.swaps.map((s) => s.role))].filter(
                (r): r is Exclude<SwapRole, 'power'> => r !== 'power',
            );
            const found = await Promise.all(
                roles.map(async (role) => {
                    const maxMv = Math.max(
                        3,
                        ...next.swaps.filter((s) => s.role === role).map((s) => Math.ceil(s.out.card.cmc) + 1),
                    );
                    return [role, rank(await searchCards(roleQuery(role, deck.color_identity, maxMv)))] as const;
                }),
            );
            const byRole = new Map(found);
            const taken = new Set<number>();
            setOptions(
                Object.fromEntries(
                    next.swaps.map((s) => {
                        const pool = (byRole.get(s.role as Exclude<SwapRole, 'power'>) ?? []).filter(
                            (o) => o.card.cmc <= Math.ceil(s.out.card.cmc) + 1 && !taken.has(o.card.id),
                        );
                        const picks = pool.slice(0, 3);
                        if (picks[0]) taken.add(picks[0].card.id);
                        return [s.out.id, picks];
                    }),
                ),
            );
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    };

    const applySwap = (out: DeckCardWithCard, incoming: Card) => {
        api.post(`/api/decks/${deck.id}/cards`, {
            scryfall_id: incoming.scryfall_id,
            quantity: 1,
            zone: 'mainboard',
            finish: 'standard',
        })
            .then(() =>
                out.quantity > 1
                    ? api.patch(`/api/decks/${deck.id}/cards/${out.id}`, {
                          quantity: out.quantity - 1,
                          zone: out.zone,
                          finish: out.finish,
                      })
                    : api.del(`/api/decks/${deck.id}/cards/${out.id}`),
            )
            .then(() => {
                setDone((d) => new Set(d).add(out.id));
                onChanged?.();
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The swap could not be saved.')));
    };

    return (
        <section className="rounded-lg border border-line bg-surface-1 p-5">
            <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-gold" strokeWidth={1.75} />
                <h2 className="section-title">Bracket goal</h2>
            </div>
            <p className="mt-1.5 text-[13px] text-ink-muted">
                Plays like Bracket {ROMAN[now.bracket]} · {titleCase(now.tier)}. Pick where it should play.
            </p>

            <div className="mt-4">
                <label htmlFor="bracket-goal" className="sr-only">
                    Target bracket
                </label>
                <div className="bracket-wave" aria-hidden="true">
                    {Array.from({ length: 29 }, (_, i) => (
                        <span
                            key={i}
                            data-crest={Math.abs(i - step * 2) <= 2 ? '' : undefined}
                            style={{
                                height: 3 + 24 * Math.exp(-((i - step * 2) ** 2) / 32),
                                opacity: 0.2 + 0.8 * Math.exp(-((i - step * 2) ** 2) / 60),
                            }}
                        />
                    ))}
                </div>
                <input
                    id="bracket-goal"
                    className="bracket-range"
                    type="range"
                    min={0}
                    max={14}
                    step={1}
                    value={step}
                    disabled={loading}
                    aria-valuetext={`Bracket ${ROMAN[goal.bracket]} · ${titleCase(goal.tier)}`}
                    onChange={(e) => chooseStep(e.currentTarget.valueAsNumber)}
                />
                <div className="flex justify-between px-1 text-xs tabular-nums" aria-label="Bracket shortcuts">
                    {BRACKETS.map((b, index) => (
                        <button
                            key={b}
                            type="button"
                            disabled={loading}
                            onClick={() => chooseStep(index * 3 + 1)}
                            aria-label={`Set goal to Bracket ${ROMAN[b]} Mid`}
                            aria-pressed={goal.bracket === b}
                            className={`min-h-7 min-w-7 rounded px-1 hover:text-ink ${goal.bracket === b ? 'font-bold text-gold-soft' : 'text-ink-muted'}`}
                        >
                            {ROMAN[b]}
                        </button>
                    ))}
                </div>
                <p className="mt-2 text-center text-sm font-semibold text-ink" aria-live="polite">
                    Bracket {ROMAN[goal.bracket]} · {LABELS[goal.bracket]} · {titleCase(goal.tier)}
                </p>
            </div>

            {!plan && preview && preview.swaps.length > 0 && (
                <div className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">
                    <p className="mb-1 font-semibold text-ink">Candidates to replace</p>
                    <ul className="space-y-1">
                        {preview.swaps.slice(0, 3).map((swap) => (
                            <li key={swap.out.id}>
                                {swap.out.card.name} · {swap.reason}
                            </li>
                        ))}
                    </ul>
                    {preview.swaps.length > 3 && (
                        <p className="mt-1">+{preview.swaps.length - 3} more in the swap plan</p>
                    )}
                </div>
            )}

            <button
                type="button"
                disabled={sameAsNow || loading}
                onClick={buildPlan}
                className="btn-primary mt-3 inline-flex w-full items-center justify-center gap-2 rounded py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {sameAsNow ? 'Already there' : loading ? 'Finding swaps…' : 'Suggest swaps'}
            </button>

            {failed && <p className="mt-3 text-xs text-danger">Could not reach the card search. Try again.</p>}

            {plan && !loading && (
                <div className="mt-4 border-t border-line/70 pt-4">
                    {plan.swaps.length === 0 ? (
                        <p className="text-[13px] text-ink-muted">
                            {plan.direction === 'up'
                                ? 'No upgrades found in these colours.'
                                : 'No eligible power pieces were found for this goal. Review the deck’s mana curve and speed manually.'}
                        </p>
                    ) : (
                        <>
                            <p className="text-[13px] text-ink-muted">
                                {plan.swaps.length} swap{plan.swaps.length > 1 ? 's' : ''} →{' '}
                                <span className="text-ink">
                                    Bracket {ROMAN[plan.final.bracket]} ·{' '}
                                    {titleCase(subTier(plan.final.bracket, plan.final.score))}
                                </span>{' '}
                                <span className="text-ink-faint">(score {plan.final.score})</span>
                            </p>
                            {!plan.reached && (
                                <p className="mt-1 text-xs text-gold-soft">
                                    Gets as close as these swaps allow; the rest comes from the curve.
                                </p>
                            )}
                            <ol className="mt-3 space-y-3">
                                {plan.swaps.map((swap) => {
                                    const opts = options[swap.out.id] ?? [];
                                    const swapped = done.has(swap.out.id);
                                    return (
                                        <li key={swap.out.id} className={swapped ? 'opacity-50' : ''}>
                                            <div className="flex items-baseline justify-between gap-2">
                                                <span className="text-sm text-ink">
                                                    <span className="text-danger">−</span> {swap.out.card.name}
                                                </span>
                                                <span className="shrink-0 text-[11px] text-ink-faint">
                                                    {swap.reason}
                                                </span>
                                            </div>
                                            {swap.role !== 'power' && (
                                                <p className="text-[11px] text-ink-faint">
                                                    In its place: {ROLE_NAMES[swap.role]}
                                                </p>
                                            )}
                                            <div className="mt-1.5 space-y-1">
                                                {opts.length === 0 && (
                                                    <p className="text-xs text-ink-faint">
                                                        No match found in these colours.
                                                    </p>
                                                )}
                                                {opts.map((o) => (
                                                    <div
                                                        key={o.card.id}
                                                        className="flex items-center gap-2.5 rounded-md bg-surface-2/70 px-2 py-1.5"
                                                    >
                                                        <img
                                                            src={catalogImageUrl(o.card.scryfall_id, 'art_crop')}
                                                            onError={(event) =>
                                                                fallBackToScryfallImage(
                                                                    event,
                                                                    o.card.scryfall_id,
                                                                    'art_crop',
                                                                )
                                                            }
                                                            alt=""
                                                            loading="lazy"
                                                            className="h-7 w-9 shrink-0 rounded-[3px] object-cover"
                                                        />
                                                        <span className="min-w-0 flex-1 text-[13px] leading-snug text-ink">
                                                            {o.card.name}
                                                        </span>
                                                        {o.synergy > 0 && (
                                                            <span
                                                                className="shrink-0 rounded-full bg-gold/15 px-1.5 py-0.5 text-[11px] text-gold-soft"
                                                                title="Synergy with what this deck already does"
                                                            >
                                                                +{o.synergy}
                                                            </span>
                                                        )}
                                                        {canEdit && !swapped && (
                                                            <button
                                                                type="button"
                                                                onClick={() => applySwap(swap.out, o.card)}
                                                                title={`Swap ${swap.out.card.name} for ${o.card.name}`}
                                                                aria-label={`Swap ${swap.out.card.name} for ${o.card.name}`}
                                                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong text-ink-muted hover:border-gold hover:text-gold"
                                                            >
                                                                <ArrowRight className="h-3 w-3" />
                                                            </button>
                                                        )}
                                                        {swapped && <Check className="h-3.5 w-3.5 text-ready" />}
                                                    </div>
                                                ))}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ol>
                        </>
                    )}
                </div>
            )}
        </section>
    );
}

// Memoized: the deck page re-renders on every search keystroke, and these props rarely change.
export const BracketGoalPanel = React.memo(BracketGoalPanelView);
