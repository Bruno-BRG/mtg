import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Loader2, Lock, Unlock, Wand2, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { catalogImageUrl } from '../lib/cardArt';
import { WaveformSlider } from './WaveformSlider';
import type { analyzeDeck } from '../lib/deckAnalytics';
import type { Card, Deck, DeckCardWithCard } from '../types/mtg';
import { cardName } from '../lib/cardWords';
import { serverText } from '../lib/serverText';
import { t } from '../lib/i18n';

type DeckAnalytics = ReturnType<typeof analyzeDeck>;

// Shapes from DeckWizardController /tune and /commander.
interface TuneAdd {
    card: Card;
    quantity: number;
    role: string;
    reason: string;
    synergy: number | null;
    inclusion: number | null;
    game_changer: boolean;
}
interface TuneRemove {
    card_id: number;
    name: string;
    quantity: number;
    role: string;
    reason: string;
}
interface TuneResponse {
    adds: TuneAdd[];
    removes: TuneRemove[];
    current: Record<string, number>;
    scores: { synergy: number; edhrec_share: number };
    game_changers: number;
    source: 'edhrec' | 'catalog';
}
interface Theme {
    slug: string;
    label: string;
    count: number;
}

type GoalKey = 'lands' | 'ramp' | 'draw' | 'removal' | 'wipes';

interface Goal {
    key: GoalKey;
    label: string;
    /** What the count includes, when the label alone does not say it. */
    hint?: string;
    role: string;
    min: number;
    max: number;
    rec: [number, number];
    color: string;
    gradient: string;
}

const GOALS: Goal[] = [
    {
        key: 'lands',
        label: t('Lands'),
        role: 'Lands',
        min: 28,
        max: 44,
        rec: [35, 38],
        color: '#a3e635',
        gradient: 'linear-gradient(90deg,#facc15,#a3e635)',
    },
    {
        key: 'ramp',
        label: t('Ramp'),
        role: 'Ramp',
        min: 0,
        max: 24,
        rec: [8, 12],
        color: '#4ade80',
        gradient: 'linear-gradient(90deg,#16a34a,#4ade80)',
    },
    {
        key: 'draw',
        label: t('Card draw'),
        role: 'Card Draw',
        min: 0,
        max: 22,
        rec: [8, 12],
        color: '#38bdf8',
        gradient: 'linear-gradient(90deg,#0284c7,#38bdf8)',
    },
    {
        key: 'removal',
        // The backend's Removal role holds spot removal and counterspells together.
        label: t('Interaction'),
        hint: t('Spot removal and counterspells'),
        role: 'Removal',
        min: 0,
        max: 24,
        rec: [8, 14],
        color: '#fb923c',
        gradient: 'linear-gradient(90deg,#ea580c,#fb923c)',
    },
    {
        key: 'wipes',
        label: t('Board wipes'),
        role: 'Board Wipes',
        min: 0,
        max: 8,
        rec: [1, 3],
        color: '#f87171',
        gradient: 'linear-gradient(90deg,#dc2626,#f87171)',
    },
];

const BRACKET_NAMES = [t('Exhibition'), t('Core'), t('Upgraded'), t('Optimized'), 'cEDH'];

interface DeckWizardPanelProps {
    deck: Deck;
    cards: DeckCardWithCard[];
    analytics: DeckAnalytics;
    canEdit: boolean;
    onChanged: () => void;
    onToast: (msg: string) => void;
}

/**
 * The deck page's live Wizard. Each slider is a goal; moving one asks the backend for a swap proposal
 * ranked by EDHREC for the deck's commander, which the panel previews and (with Auto on) applies at once.
 * The deck keeps its size: every card in comes with one out.
 */
export const DeckWizardPanel: React.FC<DeckWizardPanelProps> = ({
    deck,
    cards,
    analytics,
    canEdit,
    onChanged,
    onToast,
}) => {
    const commander = cards.find((c) => c.zone === 'commander')?.card ?? null;
    const mainboard = useMemo(() => cards.filter((c) => c.zone === 'mainboard'), [cards]);
    const deckPayload = useMemo(
        () => mainboard.map((c) => ({ card_id: c.card_id, quantity: c.quantity })),
        [mainboard],
    );

    const [baseline, setBaseline] = useState<TuneResponse | null>(null);
    const [targets, setTargets] = useState<Partial<Record<GoalKey, number>>>({});
    const [locked, setLocked] = useState<Partial<Record<GoalKey, boolean>>>({});
    const [bracket, setBracket] = useState(3);
    const [lean, setLean] = useState(50);
    const [themes, setThemes] = useState<Theme[]>([]);
    const [activeThemes, setActiveThemes] = useState<string[]>([]);
    const [auto, setAuto] = useState(false);
    const [proposal, setProposal] = useState<TuneResponse | null>(null);
    const [thinking, setThinking] = useState(false);
    const [applying, setApplying] = useState(false);
    const [settledBracket, setSettledBracket] = useState(3);
    const request = useRef(0);

    // The commander's EDHREC themes, once.
    useEffect(() => {
        if (!commander) return;
        api.get<{ themes: Theme[]; brackets: Record<string, number> }>(`/api/decks/wizard/commander?id=${commander.id}`)
            .then((info) => {
                setThemes(info.themes ?? []);
                if (info.themes?.[0]) setActiveThemes([info.themes[0].slug]);
            })
            .catch((err) => onToast(errorMessage(err, t('The commander themes could not be loaded.'))));
    }, [commander?.id, onToast]);

    const callTune = useCallback(
        async (body: Record<string, unknown>) => {
            if (!commander) return null;
            return api.post<TuneResponse>('/api/decks/wizard/tune', {
                commander_id: commander.id,
                cards: deckPayload,
                themes: activeThemes,
                lean,
                bracket,
                ...body,
            });
        },
        [commander, deckPayload, activeThemes, lean, bracket],
    );

    // Baseline: the deck's own counts by the backend's role rules, re-read after every change to the deck.
    useEffect(() => {
        if (!commander) return;
        let cancelled = false;
        api.post<TuneResponse>('/api/decks/wizard/tune', {
            commander_id: commander.id,
            cards: deckPayload,
            themes: activeThemes,
            bracket: 5,
        })
            .then((res) => {
                if (cancelled) return;
                setBaseline(res);
                setTargets({});
                setProposal(null);
            })
            .catch((err) => {
                if (!cancelled) onToast(errorMessage(err, t('The deck could not be read.')));
            });
        return () => {
            cancelled = true;
        };
    }, [commander?.id, deckPayload, activeThemes, onToast]);

    // The deck's bracket by the same rule as the bracket badge (DeckPower.bracketFor): Game Changers, mass land denial,
    // extra turns, two-card wins and the power score, not the Game Changer count alone.
    useEffect(() => {
        setBracket(analytics.bracket);
        setSettledBracket(analytics.bracket);
    }, [analytics.bracket]);

    const current = (g: Goal) => baseline?.current[g.role] ?? 0;
    const value = (g: Goal) => targets[g.key] ?? current(g);
    const dirty =
        GOALS.some((g) => targets[g.key] !== undefined && targets[g.key] !== current(g)) || bracket !== settledBracket;

    // Ask for a proposal shortly after the sliders stop moving.
    useEffect(() => {
        if (!baseline || !dirty) {
            setProposal(null);
            return;
        }
        const id = ++request.current;
        setThinking(true);
        const timer = window.setTimeout(() => {
            const body: Record<string, unknown> = {};
            for (const g of GOALS) {
                if (targets[g.key] !== undefined) body[g.key] = targets[g.key];
                else if (locked[g.key]) body[g.key] = current(g);
            }
            callTune(body)
                .then((res) => {
                    if (id !== request.current || !res) return;
                    setProposal(res);
                    if (auto && canEdit) void apply(res);
                })
                .catch((err) => onToast(errorMessage(err, t('The Wizard could not tune the deck.'))))
                .finally(() => id === request.current && setThinking(false));
        }, 550);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targets, bracket, lean, activeThemes, baseline]);

    async function apply(p: TuneResponse) {
        if (applying) return;
        setApplying(true);
        try {
            for (const r of p.removes) {
                let left = r.quantity;
                for (const item of mainboard.filter((m) => m.card.name === r.name)) {
                    if (left <= 0) break;
                    if (item.quantity > left) {
                        await api.patch(`/api/decks/${deck.id}/cards/${item.id}`, { quantity: item.quantity - left });
                        left = 0;
                    } else {
                        await api.del(`/api/decks/${deck.id}/cards/${item.id}`);
                        left -= item.quantity;
                    }
                }
            }
            for (const a of p.adds) {
                const existing = mainboard.find((m) => m.card.name === a.card.name);
                if (existing) {
                    await api.patch(`/api/decks/${deck.id}/cards/${existing.id}`, {
                        quantity: existing.quantity + a.quantity,
                    });
                } else {
                    await api.post(`/api/decks/${deck.id}/cards`, {
                        scryfall_id: a.card.scryfall_id,
                        quantity: a.quantity,
                        zone: 'mainboard',
                    });
                }
            }
            onToast(
                t('Wizard: +{added} in, −{removed} out.', {
                    added: p.adds.reduce((s, a) => s + a.quantity, 0),
                    removed: p.removes.reduce((s, r) => s + r.quantity, 0),
                }),
            );
            setProposal(null);
            onChanged();
        } catch (err) {
            onToast(errorMessage(err, t('Some swaps could not be applied.')));
            onChanged();
        } finally {
            setApplying(false);
        }
    }

    if (!commander) {
        return (
            <section className="rounded-lg border border-line bg-surface-1 p-5 text-xs text-ink-faint">
                <h2 className="section-title mb-1">{t('Deck Wizard')}</h2>
                {t('Set a commander to tune this deck with the Wizard.')}
            </section>
        );
    }

    const synergyPct = Math.round((baseline?.scores.synergy ?? 0) * 100);
    const sharePct = Math.round((baseline?.scores.edhrec_share ?? 0) * 100);
    const gcCap = bracket <= 2 ? 0 : bracket === 3 ? 3 : null;

    return (
        <section
            className={`wiz-rise rounded-lg border bg-surface-1 p-5 transition-colors ${dirty ? 'wiz-glow border-violet-300/40' : 'border-line'}`}
        >
            <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                    <h2 className="flex items-center gap-1.5 font-display text-base font-semibold text-ink">
                        <Wand2 className="h-4 w-4 text-violet-300" />
                        {t('Deck Wizard')}
                    </h2>
                    <p className="text-[11px] text-ink-faint">
                        {auto ? t('Auto: moving a goal swaps cards right away') : t('Move a goal to preview swaps')}
                    </p>
                </div>
                {canEdit && (
                    <button
                        type="button"
                        role="switch"
                        aria-checked={auto}
                        onClick={() => setAuto((v) => !v)}
                        title={t('Apply swaps automatically')}
                        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${auto ? 'bg-emerald-400' : 'bg-surface-3'}`}
                    >
                        <span
                            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${auto ? 'left-[18px]' : 'left-0.5'}`}
                        />
                    </button>
                )}
            </div>

            {/* Synergy meter */}
            <div className="mb-5">
                <div className="flex items-baseline justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-ink">
                        <span className="h-2 w-2 rounded-full bg-violet-400" />
                        {` ${t('Synergy')}`}
                    </span>
                    <span className="font-display text-lg text-ink tabular-nums">
                        {baseline ? synergyPct : '–'}
                        <span className="ml-1.5 text-[10px] text-ink-faint">
                            ·{' '}
                            {baseline
                                ? `${sharePct}% ${baseline.source === 'edhrec' ? 'from EDHREC' : 'on plan'}`
                                : t('reading the deck')}
                        </span>
                    </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-300 transition-all duration-700"
                        style={{ width: `${Math.min(100, synergyPct * 2)}%` }}
                    />
                </div>
            </div>

            {/* Role goals */}
            <div className="space-y-4">
                {GOALS.map((g) => {
                    const v = value(g);
                    const now = current(g);
                    const off = baseline !== null && (v < g.rec[0] || v > g.rec[1]);
                    return (
                        <div
                            key={g.key}
                            className={targets[g.key] !== undefined && targets[g.key] !== now ? 'wiz-pop' : ''}
                        >
                            <div className="mb-0.5 flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5 text-ink" title={g.hint}>
                                    <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />
                                    {g.label}
                                    {g.hint && <span className="text-[10px] text-ink-faint">{g.hint}</span>}
                                </span>
                                <span className="flex items-center gap-2 tabular-nums">
                                    <span className={`font-display text-base ${off ? 'text-amber-300' : 'text-ink'}`}>
                                        {baseline ? v : '–'}
                                    </span>
                                    {v !== now && (
                                        <span className="flex items-center text-[10px] text-ink-faint">
                                            {v > now ? (
                                                <ArrowUp className="h-3 w-3" />
                                            ) : (
                                                <ArrowDown className="h-3 w-3" />
                                            )}
                                            {t('from {now}', { now })}
                                        </span>
                                    )}
                                    <span className="text-[10px] text-ink-faint">
                                        {g.rec[0]}–{g.rec[1]}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setLocked((l) => ({ ...l, [g.key]: !l[g.key] }))}
                                        title={
                                            locked[g.key]
                                                ? t('Locked: other goals will not change it')
                                                : t('Lock this count')
                                        }
                                        className="text-ink-faint hover:text-ink"
                                    >
                                        {locked[g.key] ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                                    </button>
                                </span>
                            </div>
                            <WaveformSlider
                                value={v}
                                min={g.min}
                                max={g.max}
                                valueLabel=""
                                accentColor={g.color}
                                trackGradient={g.gradient}
                                disabled={!canEdit || applying || !baseline}
                                onChange={(val) => setTargets((t) => ({ ...t, [g.key]: val }))}
                            />
                        </div>
                    );
                })}
            </div>

            {/* Goals: bracket, lean, themes */}
            <div className="mt-5 space-y-4 border-t border-line pt-4">
                <WaveformSlider
                    label={t('Bracket')}
                    value={bracket}
                    min={1}
                    max={5}
                    valueLabel={t('Bracket {bracket}', { bracket })}
                    valueDetail={BRACKET_NAMES[bracket - 1]}
                    accentColor="#818cf8"
                    trackGradient="linear-gradient(90deg,#2dd4bf,#60a5fa,#a855f7,#f97316)"
                    disabled={!canEdit || applying}
                    onChange={setBracket}
                />
                <p className="-mt-2 text-[11px] text-ink-faint">
                    {t('{value} Game Changers in deck{value2}', {
                        value: baseline ? baseline.game_changers : '–',
                        value2:
                            gcCap !== null
                                ? ` ${t('· bracket {bracket} allows {value}', { bracket, value: gcCap === 0 ? t('none') : gcCap })}`
                                : ` ${t('· no limit')}`,
                    })}
                </p>
                <WaveformSlider
                    label={t('Wizard lean')}
                    value={lean}
                    min={0}
                    max={100}
                    step={10}
                    valueLabel={lean < 35 ? t('Staples') : lean > 65 ? t('Synergy') : t('Balanced')}
                    accentColor="#c4b5fd"
                    trackGradient="linear-gradient(90deg,#94a3b8,#c4b5fd)"
                    disabled={!canEdit || applying}
                    onChange={setLean}
                />
                {themes.length > 0 && (
                    <div>
                        <p className="mb-1.5 text-xs font-semibold text-ink">{t('Strategies')}</p>
                        <div className="flex flex-wrap gap-1.5">
                            {themes.slice(0, 10).map((t) => {
                                const on = activeThemes.includes(t.slug);
                                return (
                                    <button
                                        key={t.slug}
                                        type="button"
                                        onClick={() =>
                                            setActiveThemes((prev) =>
                                                on
                                                    ? prev.length > 1
                                                        ? prev.filter((s) => s !== t.slug)
                                                        : prev
                                                    : [...prev, t.slug],
                                            )
                                        }
                                        className={`rounded-full border px-2.5 py-1 text-[11px] transition-all duration-200 ${
                                            on
                                                ? 'scale-[1.03] border-[#e8dcb5] bg-[#e8dcb5]/15 text-ink'
                                                : 'border-line text-ink-muted hover:text-ink'
                                        }`}
                                    >
                                        {t.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Proposal */}
            {(thinking || proposal) && dirty && (
                <div className="wiz-rise mt-5 rounded-lg border border-line bg-void/60 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">
                            {thinking
                                ? t('The Wizard is thinking…')
                                : t('{value} in · {value2} out', {
                                      value: proposal?.adds.length ?? 0,
                                      value2: proposal?.removes.length ?? 0,
                                  })}
                        </span>
                        {thinking && <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-300" />}
                    </div>
                    {thinking && !proposal && <div className="wiz-shimmer h-16 rounded" />}
                    {proposal && (
                        <div
                            className={`max-h-72 space-y-1 overflow-y-auto pr-1 transition-opacity ${thinking ? 'opacity-50' : ''}`}
                        >
                            {proposal.adds.map((a, i) => (
                                <div
                                    key={`a${a.card.id}`}
                                    className="wiz-swap-in flex items-center gap-2 rounded-md bg-emerald-400/5 px-1.5 py-1"
                                    style={{ animationDelay: `${i * 40}ms` }}
                                >
                                    <img
                                        src={catalogImageUrl(a.card.scryfall_id, 'art_crop')}
                                        alt=""
                                        className="h-7 w-9 shrink-0 rounded object-cover"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-[11px] font-semibold text-emerald-300">
                                            + {a.quantity > 1 ? `${a.quantity}× ` : ''}
                                            {cardName(a.card.name)}
                                        </p>
                                        <p className="truncate text-[10px] text-ink-faint">
                                            {serverText(a.reason)}
                                            {a.inclusion != null &&
                                                ` ${t('· in {value}% of decks', { value: Math.round(a.inclusion * 100) })}`}
                                        </p>
                                    </div>
                                    {a.game_changer && (
                                        <span className="text-[9px] font-black text-amber-300">{t('GC')}</span>
                                    )}
                                </div>
                            ))}
                            {proposal.removes.map((r, i) => (
                                <div
                                    key={`r${r.card_id}`}
                                    className="wiz-swap-out flex items-center gap-2 rounded-md bg-rose-400/5 px-1.5 py-1"
                                    style={{ animationDelay: `${(proposal.adds.length + i) * 40}ms` }}
                                >
                                    <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded bg-surface-2 text-rose-300">
                                        −
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-[11px] font-semibold text-rose-300 line-through decoration-rose-300/40">
                                            {r.quantity > 1 ? `${r.quantity}× ` : ''}
                                            {cardName(r.name)}
                                        </p>
                                        <p className="truncate text-[10px] text-ink-faint">{serverText(r.reason)}</p>
                                    </div>
                                </div>
                            ))}
                            {proposal.adds.length === 0 && proposal.removes.length === 0 && (
                                <p className="text-[11px] text-ink-faint">{t('Nothing to swap for these goals.')}</p>
                            )}
                        </div>
                    )}
                    {canEdit && proposal && !auto && (proposal.adds.length > 0 || proposal.removes.length > 0) && (
                        <div className="mt-3 flex gap-2">
                            <button
                                type="button"
                                disabled={applying || thinking}
                                onClick={() => void apply(proposal)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#f3ead3] py-2 text-xs font-semibold text-[#1a1408] hover:bg-white disabled:opacity-50"
                            >
                                {applying ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Check className="h-3.5 w-3.5" />
                                )}
                                {applying ? t('Swapping…') : t('Apply swaps')}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setTargets({});
                                    setBracket(settledBracket);
                                    setProposal(null);
                                }}
                                className="flex items-center justify-center rounded-full border border-line px-3 text-xs text-ink-muted hover:text-ink"
                                title={t('Reset goals')}
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
};
