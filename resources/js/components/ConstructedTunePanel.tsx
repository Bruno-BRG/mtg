import { CustomSelect } from './CustomSelect';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Loader2, Wand2, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { catalogImageUrl } from '../lib/cardArt';
import { WaveformSlider } from './WaveformSlider';
import type { Card, Deck, DeckCardWithCard } from '../types/mtg';
import { cardName } from '../lib/cardWords';
import { serverText } from '../lib/serverText';
import { t } from '../lib/i18n';

// Shapes from ConstructedWizardController /tune and /archetypes.
interface TuneAdd {
    card: Card;
    quantity: number;
    role: string;
    reason: string;
    average_copies: number | null;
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
    colors: string;
    average_mv: number;
    archetype_match: number;
}
interface Archetype {
    id: number;
    meta: number;
    name: string;
    category: string;
    share: number;
}

type GoalKey = 'lands' | 'creatures' | 'removal' | 'draw' | 'curve_top';

interface Goal {
    key: GoalKey;
    label: string;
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
        min: 14,
        max: 28,
        rec: [21, 25],
        color: '#a3e635',
        gradient: 'linear-gradient(90deg,#facc15,#a3e635)',
    },
    {
        key: 'creatures',
        label: t('Creatures'),
        role: 'Creatures',
        min: 0,
        max: 36,
        rec: [12, 24],
        color: '#4ade80',
        gradient: 'linear-gradient(90deg,#16a34a,#4ade80)',
    },
    {
        key: 'removal',
        label: t('Removal'),
        role: 'Removal',
        min: 0,
        max: 20,
        rec: [4, 10],
        color: '#fb923c',
        gradient: 'linear-gradient(90deg,#ea580c,#fb923c)',
    },
    {
        key: 'draw',
        label: t('Card draw'),
        role: 'Card draw',
        min: 0,
        max: 16,
        rec: [2, 8],
        color: '#38bdf8',
        gradient: 'linear-gradient(90deg,#0284c7,#38bdf8)',
    },
    {
        key: 'curve_top',
        label: t('Curve top'),
        role: 'Curve top',
        min: 1,
        max: 8,
        rec: [3, 5],
        color: '#c4b5fd',
        gradient: 'linear-gradient(90deg,#818cf8,#c4b5fd)',
    },
];

const METAGAME_FORMATS = ['standard', 'pioneer', 'modern', 'pauper'];

interface Props {
    deck: Deck;
    cards: DeckCardWithCard[];
    canEdit: boolean;
    onChanged: () => void;
    onToast: (msg: string) => void;
}

/**
 * The deck page's Wizard for 60-card decks. Sliders set role counts and the curve top; an optional
 * archetype pulls the deck toward recent top-8 lists. Every card in comes with one out.
 */
export const ConstructedTunePanel: React.FC<Props> = ({ deck, cards, canEdit, onChanged, onToast }) => {
    const format = deck.format.toLowerCase();
    const mainboard = useMemo(() => cards.filter((c) => c.zone === 'mainboard'), [cards]);
    const deckPayload = useMemo(
        () => mainboard.map((c) => ({ card_id: c.card_id, quantity: c.quantity })),
        [mainboard],
    );

    const [baseline, setBaseline] = useState<TuneResponse | null>(null);
    const [targets, setTargets] = useState<Partial<Record<GoalKey, number>>>({});
    const [archetypes, setArchetypes] = useState<Archetype[]>([]);
    const [archetype, setArchetype] = useState<Archetype | null>(null);
    const [auto, setAuto] = useState(false);
    const [proposal, setProposal] = useState<TuneResponse | null>(null);
    const [thinking, setThinking] = useState(false);
    const [applying, setApplying] = useState(false);
    const request = useRef(0);

    useEffect(() => {
        if (!METAGAME_FORMATS.includes(format)) return;
        api.get<{ archetypes: Archetype[] }>(`/api/decks/wizard/constructed/archetypes?format=${format}`)
            .then((r) => setArchetypes(r.archetypes ?? []))
            .catch((err) => onToast(errorMessage(err, t('The archetypes could not be loaded.'))));
    }, [format, onToast]);

    const archetypeId = archetype?.id;
    const archetypeMeta = archetype?.meta;
    const archetypeBody = useMemo(
        () => (archetypeId !== undefined ? { archetype_id: archetypeId, meta: archetypeMeta } : {}),
        [archetypeId, archetypeMeta],
    );

    // Baseline counts, re-read after every change to the deck or the archetype.
    useEffect(() => {
        let cancelled = false;
        api.post<TuneResponse>('/api/decks/wizard/constructed/tune', { format, cards: deckPayload, ...archetypeBody })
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
    }, [format, deckPayload, archetypeBody, onToast]);

    const current = (g: Goal) => baseline?.current[g.role] ?? 0;
    const value = (g: Goal) => targets[g.key] ?? current(g);
    const dirty = GOALS.some((g) => targets[g.key] !== undefined && targets[g.key] !== current(g));
    const size = baseline?.current.Size ?? 0;

    useEffect(() => {
        if (!baseline || !dirty) {
            setProposal(null);
            return;
        }
        const id = ++request.current;
        setThinking(true);
        const timer = window.setTimeout(() => {
            const body: Record<string, unknown> = { format, cards: deckPayload, ...archetypeBody };
            for (const g of GOALS) if (targets[g.key] !== undefined) body[g.key] = targets[g.key];
            api.post<TuneResponse>('/api/decks/wizard/constructed/tune', body)
                .then((res) => {
                    if (id !== request.current) return;
                    setProposal(res);
                    if (auto && canEdit) void apply(res);
                })
                .catch((err) => onToast(errorMessage(err, t('The Wizard could not tune the deck.'))))
                .finally(() => id === request.current && setThinking(false));
        }, 550);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targets, baseline, archetypeBody]);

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

    const matchPct = Math.round((baseline?.archetype_match ?? 0) * 100);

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
                        {t('{size} cards · avg MV {value}{value2}', {
                            size,
                            value: (baseline?.average_mv ?? 0).toFixed(2),
                            value2: baseline?.colors ? ` · ${baseline.colors}` : '',
                        })}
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

            {archetypes.length > 0 && (
                <div className="mb-5">
                    <label className="mb-1 block text-xs font-semibold text-ink" htmlFor="tune-archetype">
                        {t('Tune toward')}
                    </label>
                    <CustomSelect
                        value={String(archetype?.id ?? '')}
                        onChange={(v) => setArchetype(archetypes.find((a) => a.id === Number(v)) ?? null)}
                        options={[
                            { value: '', label: t('No archetype: catalog cards only') },
                            ...archetypes.map((a) => ({
                                value: String(a.id),
                                label: `${a.name} (${a.share > 0 ? `${a.share}%` : '<1%'})`,
                            })),
                        ]}
                        disabled={applying}
                    />
                    {archetype && (
                        <div className="mt-2">
                            <div className="flex items-baseline justify-between text-[11px]">
                                <span className="text-ink-muted">{t('Match with recent top-8 lists')}</span>
                                <span className="font-display text-sm text-ink tabular-nums">{matchPct}%</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-300 transition-all duration-700"
                                    style={{ width: `${matchPct}%` }}
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="space-y-4">
                {GOALS.map((g) => {
                    const v = value(g);
                    const now = current(g);
                    const off = v < g.rec[0] || v > g.rec[1];
                    return (
                        <div
                            key={g.key}
                            className={targets[g.key] !== undefined && targets[g.key] !== now ? 'wiz-pop' : ''}
                        >
                            <div className="mb-0.5 flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5 text-ink">
                                    <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />
                                    {g.label}
                                </span>
                                <span className="flex items-center gap-2 tabular-nums">
                                    <span className={`font-display text-base ${off ? 'text-amber-300' : 'text-ink'}`}>
                                        {v}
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

            {(thinking || proposal) && dirty && (
                <div className="wiz-rise mt-5 rounded-lg border border-line bg-void/60 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">
                            {thinking
                                ? t('The Wizard is thinking…')
                                : t('{value} in · {value2} out', {
                                      value: proposal?.adds.reduce((s, a) => s + a.quantity, 0) ?? 0,
                                      value2: proposal?.removes.reduce((s, r) => s + r.quantity, 0) ?? 0,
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
                                        <p className="truncate text-[10px] text-ink-faint">{serverText(a.reason)}</p>
                                    </div>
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
