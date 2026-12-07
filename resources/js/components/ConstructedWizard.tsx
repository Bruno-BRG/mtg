import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Check, Loader2, RefreshCw, Search, Swords, Trophy, Wand2, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { catalogImageUrl, scryfallImageUrl } from '../lib/cardArt';
import { WaveformSlider } from './WaveformSlider';
import type { Card, Deck } from '../types/mtg';

// Shapes from ConstructedWizardController.
interface Archetype {
    id: number;
    meta: number;
    name: string;
    category: string;
    share: number;
}
interface Entry {
    card: Card;
    quantity: number;
    zone: 'mainboard' | 'sideboard';
    role: string;
    inclusion: number | null;
    average_copies: number | null;
    price: number | null;
}
interface BuildResponse {
    entries: Entry[];
    source: 'mtgtop8' | 'catalog';
    name: string;
    decks_sampled: number;
    total_price: number | null;
    curve: Record<string, number>;
    notes: string[];
}

export type ConstructedFormat = 'standard' | 'pioneer' | 'modern' | 'pauper' | 'casual';

const COLORS = [
    { id: 'W', name: 'White', bg: '#f8f4dc', fg: '#3b3420' },
    { id: 'U', name: 'Blue', bg: '#5aa9e6', fg: '#06223a' },
    { id: 'B', name: 'Black', bg: '#4b4453', fg: '#efe8f5' },
    { id: 'R', name: 'Red', bg: '#e8613c', fg: '#2a0a02' },
    { id: 'G', name: 'Green', bg: '#4caf6d', fg: '#052611' },
];

const PLANS = [
    { id: 'aggro', label: 'Aggro', emoji: '⚔️' },
    { id: 'burn', label: 'Burn', emoji: '🔥' },
    { id: 'midrange', label: 'Midrange', emoji: '⚖️' },
    { id: 'control', label: 'Control', emoji: '🛡️' },
    { id: 'tokens', label: 'Tokens', emoji: '🪙' },
    { id: 'ramp', label: 'Ramp', emoji: '🌋' },
    { id: 'flyers', label: 'Flyers', emoji: '🪶' },
    { id: 'spells', label: 'Spells / Prowess', emoji: '✨' },
    { id: 'artifacts', label: 'Artifacts', emoji: '⚙️' },
    { id: 'enchantments', label: 'Enchantments', emoji: '🔮' },
    { id: 'graveyard', label: 'Graveyard', emoji: '💀' },
    { id: 'sacrifice', label: 'Sacrifice', emoji: '🩸' },
    { id: 'counters', label: '+1/+1 Counters', emoji: '➕' },
    { id: 'lifegain', label: 'Lifegain', emoji: '💖' },
    { id: 'mill', label: 'Mill', emoji: '📚' },
];

const CATEGORY_STYLE: Record<string, { color: string; icon: string }> = {
    Aggro: { color: '#ef4444', icon: '⚔️' },
    Control: { color: '#38bdf8', icon: '🛡️' },
    Combo: { color: '#c084fc', icon: '♾️' },
    Other: { color: '#94a3b8', icon: '✦' },
};

const BUDGETS = [50, 100, 200, 400, 800, null] as const;

function CardImg({ card, className = '' }: { card: Card; className?: string }) {
    const sources = [catalogImageUrl(card.scryfall_id, 'normal'), scryfallImageUrl(card.scryfall_id, 'normal')].filter(
        (u): u is string => Boolean(u),
    );
    const [i, setI] = useState(0);
    if (i >= sources.length) {
        return (
            <div
                className={`flex items-center justify-center bg-surface-2 p-2 text-center text-[10px] text-ink-faint ${className}`}
            >
                {card.name}
            </div>
        );
    }
    return <img src={sources[i]} alt={card.name} loading="lazy" onError={() => setI(i + 1)} className={className} />;
}

export function ConstructedWizard({ format }: { format: ConstructedFormat }) {
    const navigate = useNavigate();
    const hasMeta = format !== 'casual';
    const [path, setPath] = useState<'meta' | 'custom'>(hasMeta ? 'meta' : 'custom');

    // Metagame
    const [archetypes, setArchetypes] = useState<Archetype[]>([]);
    const [loadingMeta, setLoadingMeta] = useState(false);
    const [metaFilter, setMetaFilter] = useState('');
    const [chosen, setChosen] = useState<Archetype | null>(null);
    const [mode, setMode] = useState<'consensus' | 'tournament'>('consensus');
    const [withSideboard, setWithSideboard] = useState(true);

    // Custom
    const [colors, setColors] = useState<string[]>(['R']);
    const [plan, setPlan] = useState('aggro');
    const [tribe, setTribe] = useState('');
    const [keyQuery, setKeyQuery] = useState('');
    const [keyResults, setKeyResults] = useState<Card[]>([]);
    const [keyCard, setKeyCard] = useState<Card | null>(null);
    const [lands, setLands] = useState(23);
    const [curve, setCurve] = useState(4);
    const [budgetIdx, setBudgetIdx] = useState(5);

    // Result
    const [building, setBuilding] = useState(false);
    const [built, setBuilt] = useState<BuildResponse | null>(null);
    const [entries, setEntries] = useState<Entry[]>([]);
    const [deckName, setDeckName] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        setBuilt(null);
        setChosen(null);
        setPath(format === 'casual' ? 'custom' : 'meta');
        if (format === 'casual') return;
        let cancelled = false;
        setLoadingMeta(true);
        api.get<{ archetypes: Archetype[] }>(`/api/decks/wizard/constructed/archetypes?format=${format}`)
            .then((r) => !cancelled && setArchetypes(r.archetypes ?? []))
            .catch(() => !cancelled && setArchetypes([]))
            .finally(() => !cancelled && setLoadingMeta(false));
        return () => {
            cancelled = true;
        };
    }, [format]);

    useEffect(() => {
        const q = keyQuery.trim();
        if (!q) {
            setKeyResults([]);
            return;
        }
        const t = window.setTimeout(() => {
            api.get<{ data: Card[] }>(`/api/cards/search?q=${encodeURIComponent(q)}&per_page=12`)
                .then((r) => {
                    const seen = new Set<string>();
                    setKeyResults(
                        (r.data ?? [])
                            .filter((c) => !c.type_line.includes('Land') && !seen.has(c.name) && seen.add(c.name))
                            .slice(0, 6),
                    );
                })
                .catch(() => setKeyResults([]));
        }, 220);
        return () => window.clearTimeout(t);
    }, [keyQuery]);

    const grouped = useMemo(() => {
        const cats: Record<string, Archetype[]> = {};
        for (const a of archetypes) {
            if (metaFilter && !a.name.toLowerCase().includes(metaFilter.toLowerCase())) continue;
            (cats[a.category] ??= []).push(a);
        }
        return Object.entries(cats);
    }, [archetypes, metaFilter]);
    const maxShare = Math.max(1, ...archetypes.map((a) => a.share));

    async function build(body: Record<string, unknown>) {
        setBuilding(true);
        setError('');
        try {
            const res = await api.post<BuildResponse>('/api/decks/wizard/constructed/build', {
                format,
                budget: BUDGETS[budgetIdx],
                ...body,
            });
            setBuilt(res);
            setEntries(res.entries);
            setDeckName(res.name);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            setError(errorMessage(err, 'The Wizard could not build this deck.'));
        } finally {
            setBuilding(false);
        }
    }

    function buildMeta(a: Archetype) {
        setChosen(a);
        void build({ archetype_id: a.id, meta: a.meta, archetype_name: a.name, mode, sideboard: withSideboard });
    }

    function buildCustom() {
        void build({
            colors: colors.join(''),
            plan,
            tribe: tribe.trim() || null,
            key_card_id: keyCard?.id ?? null,
            lands,
            curve,
        });
    }

    async function save() {
        if (!built || saving) return;
        setSaving(true);
        try {
            const created = await api.post<{ deck: Deck }>('/api/decks', {
                name: deckName.trim() || built.name,
                format,
                description: `Built with the Deck Wizard · ${built.source === 'mtgtop8' ? `MTGTop8 ${mode}` : 'catalog'}`,
            });
            for (const e of entries) {
                await api
                    .post(`/api/decks/${created.deck.id}/cards`, {
                        scryfall_id: e.card.scryfall_id,
                        quantity: e.quantity,
                        zone: e.zone,
                    })
                    .catch(() => undefined);
            }
            navigate(`/decks/${created.deck.id}`);
        } catch (err) {
            setError(errorMessage(err, 'Could not save the deck.'));
        } finally {
            setSaving(false);
        }
    }

    const main = entries.filter((e) => e.zone === 'mainboard');
    const side = entries.filter((e) => e.zone === 'sideboard');
    const mainCount = main.reduce((s, e) => s + e.quantity, 0);
    const sideCount = side.reduce((s, e) => s + e.quantity, 0);
    const curveVals = Object.values(built?.curve ?? {});
    const curveMax = Math.max(1, ...curveVals);

    // ------------------------------------------------------------------ result
    if (built) {
        const roles = [
            'Creatures',
            'Planeswalkers',
            'Spells',
            'Other spells',
            'Key card',
            'Removal',
            'Card draw',
            'Ramp',
            'Game plan',
            'Lands',
        ];
        const sections = [
            ...roles.map((r) => ({ title: r, items: main.filter((e) => e.role === r) })),
            { title: 'Sideboard', items: side },
        ].filter((s) => s.items.length > 0);
        return (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
                <aside className="wiz-rise flex flex-col gap-5 self-start lg:sticky lg:top-20">
                    <input
                        value={deckName}
                        onChange={(e) => setDeckName(e.target.value)}
                        className="border-b border-transparent bg-transparent font-display text-2xl font-semibold text-ink hover:border-line focus:border-line focus:outline-none"
                    />
                    <div>
                        <div className="flex items-baseline justify-between">
                            <span className="font-display text-4xl font-semibold text-ink tabular-nums">
                                {mainCount}
                                <span className="text-base text-ink-faint"> / 60</span>
                            </span>
                            <span
                                className={`text-xs font-semibold ${mainCount >= 60 ? 'text-emerald-400' : 'text-amber-400'}`}
                            >
                                {mainCount >= 60 ? 'Complete' : `${60 - mainCount} left`}
                            </span>
                        </div>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
                            <div
                                className="h-full bg-emerald-400 transition-all duration-700"
                                style={{ width: `${Math.min(100, (mainCount / 60) * 100)}%` }}
                            />
                        </div>
                        {sideCount > 0 && <p className="mt-1 text-xs text-ink-faint">Sideboard {sideCount} / 15</p>}
                    </div>
                    {built.total_price != null && (
                        <div className="flex justify-between text-sm">
                            <span className="text-ink-muted">Price</span>
                            <span className="font-semibold text-ink">
                                ~${Math.round(built.total_price).toLocaleString()}
                            </span>
                        </div>
                    )}
                    <div className="border-t border-line pt-4">
                        <p className="mb-2 text-xs font-semibold text-ink">Mana curve</p>
                        <div className="flex h-24 items-end gap-1.5">
                            {Object.entries(built.curve).map(([mv, n]) => (
                                <div key={mv} className="flex flex-1 flex-col items-center gap-1">
                                    <span className="text-[10px] text-ink-muted tabular-nums">{n}</span>
                                    <div
                                        className="w-full rounded-t bg-stone-500/70 transition-all duration-700"
                                        style={{ height: `${Math.max(3, (n / curveMax) * 64)}px` }}
                                    />
                                    <span className="text-[10px] text-ink-faint">{mv}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-1 border-t border-line pt-4 text-[11px] text-ink-faint">
                        {built.notes.map((n) => (
                            <p key={n}>{n}</p>
                        ))}
                    </div>
                    {error && <p className="text-xs text-red-400">{error}</p>}
                    <div className="space-y-2">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => void save()}
                            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#f3ead3] py-3 text-sm font-semibold text-[#1a1408] hover:bg-white disabled:opacity-60"
                        >
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                            {saving ? 'Saving deck…' : 'Save to My Decks'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setBuilt(null)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-line py-2 text-xs text-ink-muted hover:text-ink"
                        >
                            <RefreshCw className="h-3.5 w-3.5" /> Change the brief
                        </button>
                    </div>
                </aside>
                <div className="min-w-0 space-y-10">
                    {sections.map((s) => (
                        <section key={s.title}>
                            <div className="mb-3 flex items-baseline gap-2">
                                <h2 className="font-display text-lg font-semibold text-ink">{s.title}</h2>
                                <span className="text-xs text-ink-faint">
                                    {s.items.reduce((n, e) => n + e.quantity, 0)} cards
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                                {s.items.map((e, idx) => (
                                    <div
                                        key={`${e.zone}${e.card.id}`}
                                        className="wiz-rise group relative"
                                        style={{ animationDelay: `${Math.min(idx, 12) * 30}ms` }}
                                    >
                                        <div className="relative overflow-hidden rounded-[10px] shadow-lg shadow-black/50 transition group-hover:-translate-y-1">
                                            <CardImg card={e.card} className="aspect-[63/88] w-full object-cover" />
                                            <span className="absolute bottom-2 left-2 rounded-full bg-void/90 px-2 py-0.5 text-xs font-bold text-ink">
                                                ×{e.quantity}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setEntries((prev) => prev.filter((x) => x !== e))}
                                                title={`Remove ${e.card.name}`}
                                                className="absolute top-2 right-2 rounded-full bg-void/90 p-1 text-ink-muted opacity-0 transition group-hover:opacity-100 hover:text-red-400"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                        <p className="mt-1.5 truncate text-xs font-semibold text-ink">{e.card.name}</p>
                                        <p className="truncate text-[11px] text-ink-faint">
                                            {e.inclusion != null
                                                ? `in ${Math.round(e.inclusion * 100)}% of lists`
                                                : e.role}
                                            {e.average_copies != null && ` · avg ${e.average_copies.toFixed(1)}`}
                                            {e.price != null && ` · $${e.price.toFixed(2)}`}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        );
    }

    // ------------------------------------------------------------------ brief
    return (
        <div className="mx-auto max-w-6xl space-y-8 pb-24">
            {hasMeta && (
                <div className="wiz-rise flex gap-2">
                    {(
                        [
                            ['meta', 'From the metagame', Trophy],
                            ['custom', 'Build my own idea', Swords],
                        ] as const
                    ).map(([id, label, Icon]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setPath(id)}
                            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all ${
                                path === id
                                    ? 'border-[#e8dcb5] bg-[#e8dcb5]/10 text-ink'
                                    : 'border-line text-ink-muted hover:text-ink'
                            }`}
                        >
                            <Icon className="h-4 w-4" /> {label}
                        </button>
                    ))}
                </div>
            )}

            {error && (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>
            )}

            {path === 'meta' && hasMeta && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-display text-2xl font-semibold text-ink">
                                What's winning in {format[0].toUpperCase() + format.slice(1)}
                            </h2>
                            <p className="text-sm text-ink-muted">
                                Recent top-8 archetypes on MTGTop8 with their metagame share. Pick one and the Wizard
                                builds it.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="flex rounded-full border border-line p-0.5 text-xs">
                                {(
                                    [
                                        ['consensus', 'Consensus'],
                                        ['tournament', 'Tournament list'],
                                    ] as const
                                ).map(([id, label]) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => setMode(id)}
                                        title={
                                            id === 'consensus'
                                                ? 'Every card at its average copy count across recent lists'
                                                : 'A real top-8 list, the one closest to the consensus'
                                        }
                                        className={`rounded-full px-3 py-1 ${mode === id ? 'bg-surface-3 font-semibold text-ink' : 'text-ink-muted'}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
                                <input
                                    type="checkbox"
                                    checked={withSideboard}
                                    onChange={(e) => setWithSideboard(e.target.checked)}
                                />
                                Sideboard
                            </label>
                        </div>
                    </div>
                    <div className="relative max-w-sm">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                        <input
                            value={metaFilter}
                            onChange={(e) => setMetaFilter(e.target.value)}
                            placeholder="Find an archetype"
                            className="w-full rounded-full border border-line bg-surface-1 py-2 pr-3 pl-8 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
                        />
                    </div>
                    {loadingMeta && (
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                            {Array.from({ length: 8 }, (_, i) => (
                                <div key={i} className="wiz-shimmer h-20 rounded-xl border border-line" />
                            ))}
                        </div>
                    )}
                    {!loadingMeta && archetypes.length === 0 && (
                        <p className="rounded-xl border border-line p-6 text-center text-sm text-ink-faint">
                            MTGTop8 could not be reached. Use “Build my own idea” instead.
                        </p>
                    )}
                    {grouped.map(([cat, list]) => {
                        const style = CATEGORY_STYLE[cat] ?? CATEGORY_STYLE.Other;
                        return (
                            <section key={cat}>
                                <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-ink">
                                    <span>{style.icon}</span> {cat}
                                </h3>
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                                    {list.map((a, i) => (
                                        <button
                                            key={a.id}
                                            type="button"
                                            disabled={building}
                                            onClick={() => buildMeta(a)}
                                            style={{ animationDelay: `${i * 30}ms` }}
                                            className="wiz-rise group relative overflow-hidden rounded-xl border border-line bg-surface-1 p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong disabled:opacity-60"
                                        >
                                            <div
                                                className="absolute inset-y-0 left-0 opacity-15 transition-all duration-500 group-hover:opacity-25"
                                                style={{
                                                    width: `${(a.share / maxShare) * 100}%`,
                                                    background: style.color,
                                                }}
                                            />
                                            <div className="relative flex items-center justify-between gap-2">
                                                <span className="truncate text-sm font-semibold text-ink">
                                                    {a.name}
                                                </span>
                                                {building && chosen?.id === a.id ? (
                                                    <Loader2
                                                        className="h-4 w-4 animate-spin"
                                                        style={{ color: style.color }}
                                                    />
                                                ) : (
                                                    <span
                                                        className="text-xs font-bold tabular-nums"
                                                        style={{ color: style.color }}
                                                    >
                                                        {a.share > 0 ? `${a.share}%` : '<1%'}
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </section>
                        );
                    })}
                    {building && (
                        <p className="wiz-rise text-center text-xs text-ink-faint">
                            Reading the latest top-8 lists. The first build of an archetype takes about 20 seconds, then
                            it is cached for a day.
                        </p>
                    )}
                </div>
            )}

            {path === 'custom' && (
                <div className="space-y-8">
                    <div>
                        <h2 className="font-display text-2xl font-semibold text-ink">Build your own idea</h2>
                        <p className="text-sm text-ink-muted">
                            Colours, a plan, a tribe or one card to build around. The Wizard keeps it legal in {format}.
                        </p>
                    </div>

                    <section className="wiz-rise">
                        <p className="mb-3 text-sm font-semibold text-ink">Colours</p>
                        <div className="flex gap-3">
                            {COLORS.map((c) => {
                                const on = colors.includes(c.id);
                                return (
                                    <button
                                        key={c.id}
                                        type="button"
                                        title={c.name}
                                        onClick={() =>
                                            setColors((prev) => (on ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                                        }
                                        className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-black transition-all duration-300 ${
                                            on ? 'wiz-pop scale-110' : 'opacity-35 grayscale hover:opacity-70'
                                        }`}
                                        style={{
                                            background: c.bg,
                                            color: c.fg,
                                            boxShadow: on ? `0 0 24px ${c.bg}88` : undefined,
                                        }}
                                    >
                                        {c.id}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <section className="wiz-rise">
                        <p className="mb-3 text-sm font-semibold text-ink">Plan</p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                            {PLANS.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => {
                                        setPlan(p.id);
                                        setLands(
                                            ['aggro', 'burn', 'tokens', 'flyers'].includes(p.id)
                                                ? 22
                                                : ['control', 'ramp', 'mill'].includes(p.id)
                                                  ? 26
                                                  : 24,
                                        );
                                        setCurve(
                                            ['aggro', 'burn'].includes(p.id)
                                                ? 3
                                                : ['control', 'ramp'].includes(p.id)
                                                  ? 7
                                                  : 5,
                                        );
                                    }}
                                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-all duration-200 ${
                                        plan === p.id
                                            ? 'scale-[1.02] border-violet-300/70 bg-violet-400/10 text-ink'
                                            : 'border-line text-ink-muted hover:text-ink'
                                    }`}
                                >
                                    <span className="text-lg">{p.emoji}</span> {p.label}
                                </button>
                            ))}
                        </div>
                    </section>

                    <section className="wiz-rise grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div>
                            <p className="mb-2 text-sm font-semibold text-ink">
                                Tribe{' '}
                                <span className="font-normal text-ink-faint">
                                    · optional, e.g. Goblin, Elf, Vampire
                                </span>
                            </p>
                            <input
                                value={tribe}
                                onChange={(e) => setTribe(e.target.value)}
                                placeholder="Any creature type"
                                className="w-full rounded-lg border border-line bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
                            />
                        </div>
                        <div>
                            <p className="mb-2 text-sm font-semibold text-ink">
                                Build around{' '}
                                <span className="font-normal text-ink-faint">· optional, one card you love</span>
                            </p>
                            {keyCard ? (
                                <div className="flex items-center gap-2 rounded-lg border border-violet-300/50 bg-violet-400/10 px-3 py-2 text-sm text-ink">
                                    <img
                                        src={catalogImageUrl(keyCard.scryfall_id, 'art_crop')}
                                        alt=""
                                        className="h-7 w-9 rounded object-cover"
                                    />
                                    <span className="flex-1 truncate">{keyCard.name}</span>
                                    <button
                                        type="button"
                                        onClick={() => setKeyCard(null)}
                                        className="text-ink-faint hover:text-ink"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            ) : (
                                <div className="relative">
                                    <input
                                        value={keyQuery}
                                        onChange={(e) => setKeyQuery(e.target.value)}
                                        placeholder="Search a card"
                                        className="w-full rounded-lg border border-line bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
                                    />
                                    {keyResults.length > 0 && (
                                        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-line bg-surface-1 shadow-xl">
                                            {keyResults.map((c) => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setKeyCard(c);
                                                        setKeyQuery('');
                                                        const ci = (c.color_identity || '')
                                                            .replace(/[^WUBRG]/g, '')
                                                            .split('')
                                                            .filter(Boolean);
                                                        if (ci.length) setColors(ci);
                                                    }}
                                                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-ink hover:bg-surface-2"
                                                >
                                                    <img
                                                        src={catalogImageUrl(c.scryfall_id, 'art_crop')}
                                                        alt=""
                                                        className="h-6 w-8 rounded object-cover"
                                                    />
                                                    {c.name}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </section>

                    <section className="wiz-rise grid grid-cols-1 gap-8 md:grid-cols-3">
                        <WaveformSlider
                            label="Lands"
                            value={lands}
                            min={16}
                            max={28}
                            valueLabel={`${lands} lands`}
                            accentColor="#a3e635"
                            trackGradient="linear-gradient(90deg,#facc15,#a3e635)"
                            onChange={setLands}
                        />
                        <WaveformSlider
                            label="Curve top"
                            subtitle="Highest mana value the Wizard plays"
                            value={curve}
                            min={2}
                            max={8}
                            valueLabel={`MV ${curve}`}
                            valueDetail={curve <= 3 ? 'Fast' : curve >= 6 ? 'Big' : 'Middle'}
                            accentColor="#c084fc"
                            trackGradient="linear-gradient(90deg,#ef4444,#a855f7,#38bdf8)"
                            onChange={setCurve}
                        />
                        <WaveformSlider
                            label="Budget"
                            value={budgetIdx}
                            min={0}
                            max={5}
                            valueLabel={BUDGETS[budgetIdx] == null ? 'Unlimited' : `$${BUDGETS[budgetIdx]}`}
                            accentColor="#fbbf24"
                            trackGradient="linear-gradient(90deg,#34d399,#60a5fa,#c084fc,#fbbf24)"
                            onChange={setBudgetIdx}
                        />
                    </section>

                    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-void/90 backdrop-blur">
                        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
                            <p className="truncate text-xs text-ink-faint">
                                {format} · {colors.join('') || '—'} · {PLANS.find((p) => p.id === plan)?.label}
                                {tribe && ` · ${tribe}`}
                                {keyCard && ` · ${keyCard.name}`}
                            </p>
                            <button
                                type="button"
                                disabled={building || (colors.length === 0 && !keyCard)}
                                onClick={buildCustom}
                                className="inline-flex items-center gap-2 rounded-full bg-[#f3ead3] px-6 py-2.5 text-sm font-semibold text-[#1a1408] hover:bg-white disabled:opacity-50"
                            >
                                {building ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Wand2 className="h-4 w-4" />
                                )}
                                {building ? 'Building 60 cards…' : 'Build my deck'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
