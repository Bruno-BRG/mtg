import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Check, FileText, Layers, Loader2, RefreshCw, Search, Sparkles, Wand2, X } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { catalogImageUrl } from '../lib/cardArt';
import { CardImage } from './CardImage';
import { WaveformSlider } from './WaveformSlider';
import type { Card, Deck } from '../types/mtg';
import { cardName, cardSearchLanguage, cardTitle } from '../lib/cardWords';
import { serverText } from '../lib/serverText';
import { formatLocale, t } from '../lib/i18n';

// Shapes from ConstructedWizardController.
interface Archetype {
    id: number;
    meta: number;
    name: string;
    category: string;
    share: number;
    key_card: Card | null;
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
    { id: 'W', name: t('White'), bg: '#f8f4dc', fg: '#3b3420' },
    { id: 'U', name: t('Blue'), bg: '#5aa9e6', fg: '#06223a' },
    { id: 'B', name: t('Black'), bg: '#4b4453', fg: '#efe8f5' },
    { id: 'R', name: t('Red'), bg: '#e8613c', fg: '#2a0a02' },
    { id: 'G', name: t('Green'), bg: '#4caf6d', fg: '#052611' },
];

// Each plan shows a card that stands for it, found by name in the local catalog.
const PLANS = [
    { id: 'aggro', label: t('Aggro'), emoji: '⚔️', hint: t('Fast creatures that hit early'), card: 'Goblin Guide' },
    {
        id: 'burn',
        label: t('Burn'),
        emoji: '🔥',
        hint: t('Direct damage, straight at the face'),
        card: 'Lightning Bolt',
    },
    { id: 'midrange', label: t('Midrange'), emoji: '⚖️', hint: t('Solid threats and answers'), card: 'Thragtusk' },
    {
        id: 'control',
        label: t('Control'),
        emoji: '🛡️',
        hint: t('Counters and removal, win late'),
        card: 'Counterspell',
    },
    { id: 'tokens', label: t('Tokens'), emoji: '🪙', hint: t('Go wide with small bodies'), card: 'Hero of Bladehold' },
    { id: 'ramp', label: t('Ramp'), emoji: '🌋', hint: t('Big mana, bigger spells'), card: 'Primeval Titan' },
    { id: 'flyers', label: t('Flyers'), emoji: '🪶', hint: t('Win in the air'), card: 'Serra Angel' },
    {
        id: 'spells',
        label: t('Spells / Prowess'),
        emoji: '✨',
        hint: t('Cheap spells, big turns'),
        card: 'Monastery Swiftspear',
    },
    { id: 'artifacts', label: t('Artifacts'), emoji: '⚙️', hint: t('Artifact synergies'), card: 'Wurmcoil Engine' },
    {
        id: 'enchantments',
        label: t('Enchantments'),
        emoji: '🔮',
        hint: t('Auras and enchantment value'),
        card: 'Rhystic Study',
    },
    { id: 'graveyard', label: t('Graveyard'), emoji: '💀', hint: t('Recur and reanimate'), card: 'Reanimate' },
    { id: 'sacrifice', label: t('Sacrifice'), emoji: '🩸', hint: t('Trade bodies for value'), card: 'Blood Artist' },
    {
        id: 'counters',
        label: t('+1/+1 Counters'),
        emoji: '➕',
        hint: t('Counters on everything'),
        card: 'Hardened Scales',
    },
    { id: 'lifegain', label: t('Lifegain'), emoji: '💖', hint: t('Gain life, win through it'), card: 'Soul Warden' },
    { id: 'mill', label: t('Mill'), emoji: '📚', hint: t('Empty their library'), card: 'Glimpse the Unthinkable' },
];

const CATEGORY_STYLE: Record<string, { color: string; icon: string }> = {
    Aggro: { color: '#ef4444', icon: '⚔️' },
    Control: { color: '#38bdf8', icon: '🛡️' },
    Combo: { color: '#c084fc', icon: '♾️' },
    Other: { color: '#94a3b8', icon: '✦' },
};

const BUDGETS = [50, 100, 200, 400, 800, null] as const;
const FIRST_ROWS = 10;

function Segmented<T extends string>({
    options,
    value,
    onChange,
}: {
    options: readonly (readonly [T, string])[];
    value: T;
    onChange: (v: T) => void;
}) {
    return (
        <div className="flex rounded-full border border-line bg-surface-1 p-0.5 text-xs">
            {options.map(([id, label]) => (
                <button
                    key={id}
                    type="button"
                    onClick={() => onChange(id)}
                    className={`rounded-full px-3 py-1 font-medium transition ${
                        value === id ? 'bg-surface-3 font-semibold text-ink' : 'text-ink-muted hover:text-ink'
                    }`}
                >
                    {label}
                </button>
            ))}
        </div>
    );
}

/** The art of a tile: the card when it is known, a shimmer while it is being read, a tinted mark otherwise. */
function TileArt({ card, tint, emoji, waiting }: { card: Card | null; tint: string; emoji: string; waiting: boolean }) {
    if (card) {
        return (
            <CardImage
                card={card}
                size="art_crop"
                alt={cardName(card.name)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
        );
    }
    return (
        <div
            className={`flex h-full w-full items-center justify-center text-3xl ${waiting ? 'wiz-shimmer' : ''}`}
            style={waiting ? undefined : { background: `linear-gradient(150deg, ${tint}33, transparent 75%)` }}
        >
            <span className="opacity-60">{emoji}</span>
        </div>
    );
}

export function ConstructedWizard({ format }: { format: ConstructedFormat }) {
    const navigate = useNavigate();
    const hasMeta = format !== 'casual';
    const formatName = format[0].toUpperCase() + format.slice(1);
    const [view, setView] = useState<'home' | 'custom'>('home');

    // Metagame
    const [archetypes, setArchetypes] = useState<Archetype[]>([]);
    const [loadingMeta, setLoadingMeta] = useState(false);
    const [metaError, setMetaError] = useState<string | null>(null);
    const [artPending, setArtPending] = useState(false);
    const [metaFilter, setMetaFilter] = useState('');
    const [category, setCategory] = useState('All');
    const [showAll, setShowAll] = useState(false);
    const [chosen, setChosen] = useState<Archetype | null>(null);
    const [mode, setMode] = useState<'consensus' | 'tournament'>('consensus');
    const [withSideboard, setWithSideboard] = useState(true);

    // Casual: a card for each plan
    const [planCards, setPlanCards] = useState<Record<string, Card>>({});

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

    // The archetypes of the format. Their cards are read in the background, so ask again until they are in.
    useEffect(() => {
        setBuilt(null);
        setChosen(null);
        setView('home');
        setCategory('All');
        setMetaFilter('');
        setShowAll(false);
        setArtPending(false);
        if (format === 'casual') {
            setArchetypes([]);
            return;
        }
        let cancelled = false;
        let timer = 0;
        let tries = 0;
        const load = (first: boolean) => {
            if (first) {
                setLoadingMeta(true);
                setMetaError(null);
            }
            api.get<{ archetypes: Archetype[]; pending: boolean }>(
                `/api/decks/wizard/constructed/archetypes?format=${format}`,
            )
                .then((r) => {
                    if (cancelled) return;
                    setArchetypes(r.archetypes ?? []);
                    setArtPending(r.pending);
                    if (r.pending && tries++ < 45) timer = window.setTimeout(() => load(false), 8000);
                })
                .catch((failure: unknown) => {
                    if (cancelled || !first) return;
                    setArchetypes([]);
                    setMetaError(errorMessage(failure));
                })
                .finally(() => !cancelled && first && setLoadingMeta(false));
        };
        load(true);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [format]);

    // Casual has no metagame, so its landing shows a card for each plan.
    useEffect(() => {
        if (format !== 'casual') return;
        let cancelled = false;
        void Promise.all(
            PLANS.map((p) =>
                api
                    .get<{ data: Card[] }>(`/api/cards/search?q=${encodeURIComponent(p.card)}&per_page=8`)
                    .then(
                        (r) =>
                            [p.id, (r.data ?? []).find((c) => c.name.toLowerCase() === p.card.toLowerCase())] as const,
                    )
                    .catch(() => [p.id, undefined] as const),
            ),
        ).then((pairs) => {
            if (cancelled) return;
            const found: Record<string, Card> = {};
            for (const [id, card] of pairs) if (card) found[id] = card;
            setPlanCards(found);
        });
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
            api.get<{ data: Card[] }>(`/api/cards/search?q=${encodeURIComponent(q)}&per_page=12${cardSearchLanguage()}`)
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

    const categories = useMemo(() => ['All', ...new Set(archetypes.map((a) => a.category))], [archetypes]);
    const filtered = useMemo(
        () =>
            archetypes.filter(
                (a) =>
                    (category === 'All' || a.category === category) &&
                    (!metaFilter || a.name.toLowerCase().includes(metaFilter.toLowerCase())),
            ),
        [archetypes, category, metaFilter],
    );
    const searching = category !== 'All' || metaFilter.trim() !== '';
    const shown = showAll || searching ? filtered : filtered.slice(0, FIRST_ROWS);
    const maxShare = Math.max(1, ...archetypes.map((a) => a.share));

    // Three cards fan out behind the hero, as on the Commander page.
    const heroCards: Card[] = hasMeta
        ? archetypes.flatMap((a) => (a.key_card ? [a.key_card] : [])).slice(0, 3)
        : ['burn', 'control', 'tokens'].flatMap((id) => (planCards[id] ? [planCards[id]] : []));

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
            setError(errorMessage(err, t('The Wizard could not build this deck.')));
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

    // A plan sets how many lands and how high the curve goes; the sliders can change both after.
    function choosePlan(id: string) {
        setPlan(id);
        setLands(
            ['aggro', 'burn', 'tokens', 'flyers'].includes(id)
                ? 22
                : ['control', 'ramp', 'mill'].includes(id)
                  ? 26
                  : 24,
        );
        setCurve(['aggro', 'burn'].includes(id) ? 3 : ['control', 'ramp'].includes(id) ? 7 : 5);
    }

    async function save() {
        if (!built || saving) return;
        setSaving(true);
        try {
            const created = await api.post<{ deck: Deck }>('/api/decks', {
                name: deckName.trim() || built.name,
                format,
                description: t('Built with the Deck Wizard · {value}', {
                    value: built.source === 'mtgtop8' ? `MTGTop8 ${mode}` : 'catalog',
                }),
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
            void navigate(`/decks/${created.deck.id}`);
        } catch (err) {
            setError(errorMessage(err, t('Could not save the deck.')));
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
                                {mainCount >= 60 ? t('Complete') : t('{value} left', { value: 60 - mainCount })}
                            </span>
                        </div>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
                            <div
                                className="h-full bg-emerald-400 transition-all duration-700"
                                style={{ width: `${Math.min(100, (mainCount / 60) * 100)}%` }}
                            />
                        </div>
                        {sideCount > 0 && (
                            <p className="mt-1 text-xs text-ink-faint">
                                {t('Sideboard {sideCount} / 15', { sideCount })}
                            </p>
                        )}
                    </div>
                    {built.total_price != null && (
                        <div className="flex justify-between text-sm">
                            <span className="text-ink-muted">{t('Price')}</span>
                            <span className="font-semibold text-ink">
                                ~${Math.round(built.total_price).toLocaleString(formatLocale())}
                            </span>
                        </div>
                    )}
                    <div className="border-t border-line pt-4">
                        <p className="mb-2 text-xs font-semibold text-ink">{t('Mana curve')}</p>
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
                            <p key={n}>{serverText(n)}</p>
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
                            {saving ? t('Saving deck…') : t('Save to My Decks')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setBuilt(null)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-line py-2 text-xs text-ink-muted hover:text-ink"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            {` ${t('Change the brief')}`}
                        </button>
                    </div>
                </aside>
                <div className="min-w-0 space-y-10">
                    {sections.map((s) => (
                        <section key={s.title}>
                            <div className="mb-3 flex items-baseline gap-2">
                                <h2 className="font-display text-lg font-semibold text-ink">{t(s.title)}</h2>
                                <span className="text-xs text-ink-faint">
                                    {t('{reduce} cards', { reduce: s.items.reduce((n, e) => n + e.quantity, 0) })}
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
                                            <CardImage
                                                card={e.card}
                                                size="normal"
                                                alt={cardName(e.card.name)}
                                                className="aspect-[63/88] w-full object-cover"
                                            />
                                            <span className="absolute bottom-2 left-2 rounded-full bg-void/90 px-2 py-0.5 text-xs font-bold text-ink">
                                                ×{e.quantity}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setEntries((prev) => prev.filter((x) => x !== e))}
                                                title={t('Remove {name}', { name: cardName(e.card.name) })}
                                                className="absolute top-2 right-2 rounded-full bg-void/90 p-1 text-ink-muted opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 hover:text-red-400"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                        <p className="mt-1.5 truncate text-xs font-semibold text-ink">
                                            {cardName(e.card.name)}
                                        </p>
                                        <p className="truncate text-[11px] text-ink-faint">
                                            {e.inclusion != null
                                                ? t('in {value}% of lists', { value: Math.round(e.inclusion * 100) })
                                                : serverText(e.role)}
                                            {e.average_copies != null &&
                                                ` ${t('· avg {value}', { value: e.average_copies.toFixed(1) })}`}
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

    // ------------------------------------------------------------------ build your own idea
    if (view === 'custom') {
        return (
            <div className="mx-auto max-w-6xl space-y-8 pb-24">
                <button
                    type="button"
                    onClick={() => setView('home')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {t('Create a deck')}
                </button>

                {error && (
                    <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
                        {error}
                    </p>
                )}

                <div>
                    <h1 className="font-display text-4xl font-semibold tracking-wide text-ink">
                        {t('Build your own idea')}
                    </h1>
                    <p className="mt-1 text-sm text-ink-muted">
                        {t(
                            'Colours, a plan, a tribe or one card to build around. The Wizard keeps it legal in {format}.',
                            { format },
                        )}
                    </p>
                </div>

                <section className="wiz-rise">
                    <p className="mb-3 text-sm font-semibold text-ink">{t('Colours')}</p>
                    <div className="flex gap-3">
                        {COLORS.map((c) => {
                            const on = colors.includes(c.id);
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    title={cardName(c.name)}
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
                    <p className="mb-3 text-sm font-semibold text-ink">{t('Plan')}</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                        {PLANS.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => choosePlan(p.id)}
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
                            {`${t('Tribe')} `}
                            <span className="font-normal text-ink-faint">
                                {t('· optional, e.g. Goblin, Elf, Vampire')}
                            </span>
                        </p>
                        <input
                            value={tribe}
                            onChange={(e) => setTribe(e.target.value)}
                            placeholder={t('Any creature type')}
                            className="w-full rounded-lg border border-line bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:outline-none"
                        />
                    </div>
                    <div>
                        <p className="mb-2 text-sm font-semibold text-ink">
                            {`${t('Build around')} `}
                            <span className="font-normal text-ink-faint">{t('· optional, one card you love')}</span>
                        </p>
                        {keyCard ? (
                            <div className="flex items-center gap-2 rounded-lg border border-violet-300/50 bg-violet-400/10 px-3 py-2 text-sm text-ink">
                                <img
                                    src={catalogImageUrl(keyCard.scryfall_id, 'art_crop')}
                                    alt=""
                                    className="h-7 w-9 rounded object-cover"
                                />
                                <span className="flex-1 truncate">{cardName(keyCard.name)}</span>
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
                                    placeholder={t('Search a card')}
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
                                                {cardTitle(c)}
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
                        label={t('Lands')}
                        value={lands}
                        min={16}
                        max={28}
                        valueLabel={t('{lands} lands', { lands })}
                        accentColor="#a3e635"
                        trackGradient="linear-gradient(90deg,#facc15,#a3e635)"
                        onChange={setLands}
                    />
                    <WaveformSlider
                        label={t('Curve top')}
                        subtitle={t('Highest mana value the Wizard plays')}
                        value={curve}
                        min={2}
                        max={8}
                        valueLabel={t('MV {value}', { value: curve })}
                        valueDetail={curve <= 3 ? t('Fast') : curve >= 6 ? t('Big') : t('Middle')}
                        accentColor="#c084fc"
                        trackGradient="linear-gradient(90deg,#ef4444,#a855f7,#38bdf8)"
                        onChange={setCurve}
                    />
                    <WaveformSlider
                        label={t('Budget')}
                        value={budgetIdx}
                        min={0}
                        max={5}
                        valueLabel={BUDGETS[budgetIdx] == null ? t('Unlimited') : `$${BUDGETS[budgetIdx]}`}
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
                            {building ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                            {building ? t('Building 60 cards…') : t('Build my deck')}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ------------------------------------------------------------------ create a deck
    const startRows = [
        {
            icon: Sparkles,
            title: t('Build my own idea'),
            text: t('Colours, a plan, a tribe or one card to build around'),
            to: null,
        },
        { icon: FileText, title: t('Paste a list'), text: t('Moxfield, Archidekt or MTGGoldfish text'), to: '/decks' },
        { icon: Layers, title: t('Browse the card catalog'), text: t('Search every card'), to: '/cards' },
    ];

    return (
        <div className="mx-auto max-w-6xl space-y-10">
            {error && (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>
            )}
            <div>
                <h1 className="font-display text-4xl font-semibold tracking-wide text-ink">{t('Create a deck')}</h1>
                <p className="mt-1 text-sm text-ink-muted">
                    {hasMeta
                        ? t(
                              'Let the Wizard build a full 60 for {name} from what is winning, or start from your own idea.',
                              { name: formatName },
                          )
                        : t('Let the Wizard build a full 60 around a plan, or start from a blank list.')}
                </p>
            </div>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <div className="relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-2xl border border-line bg-surface-1 p-7">
                    {heroCards.length >= 3 && (
                        <div
                            aria-hidden
                            className="pointer-events-none absolute inset-x-5 top-4 grid grid-cols-3 gap-3 opacity-70"
                        >
                            {heroCards.map((card, i) => (
                                <div
                                    key={card.id}
                                    className="overflow-hidden rounded-xl border border-white/10 shadow-2xl"
                                    style={{ transform: `rotate(${(i - 1) * 4}deg) translateY(${i === 1 ? -6 : 6}px)` }}
                                >
                                    <CardImage
                                        card={card}
                                        size="normal"
                                        className="aspect-[63/88] w-full object-cover"
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-1 via-surface-1/90 to-transparent"
                    />
                    <div className="relative z-10">
                        <p className="text-[10px] font-bold tracking-[0.2em] text-ink-faint uppercase">
                            {t('Recommended')}
                        </p>
                        <h2 className="mt-1 font-display text-3xl font-semibold text-ink">
                            {t('Build with the Wizard')}
                        </h2>
                        <p className="mt-2 max-w-md text-sm text-ink-muted">
                            {hasMeta
                                ? t(
                                      'Pick an archetype from what is winning in {name}. You get all 60 cards and a sideboard, each at the count real top-8 lists play it.',
                                      { name: formatName },
                                  )
                                : t(
                                      'Pick a plan and a few colours. You get all 60 cards, with the mana base and curve set for you.',
                                  )}
                        </p>
                        <button
                            type="button"
                            onClick={() =>
                                hasMeta
                                    ? document.getElementById('archetypes')?.scrollIntoView({ behavior: 'smooth' })
                                    : setView('custom')
                            }
                            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f3ead3] px-5 py-2.5 text-sm font-semibold text-[#1a1408] hover:bg-white"
                        >
                            <Wand2 className="h-4 w-4" />
                            {t('Start the Wizard')}
                        </button>
                    </div>
                </div>
                <div className="rounded-2xl border border-line bg-surface-1 p-7">
                    <h2 className="font-display text-xl font-semibold text-ink">{t('Start blank')}</h2>
                    <p className="mt-1 text-sm text-ink-muted">
                        {t('Build it yourself, with the Wizard alongside to suggest cards.')}
                    </p>
                    <div className="mt-4 divide-y divide-line">
                        {startRows.map((row) => {
                            const inner = (
                                <>
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted">
                                        <row.icon className="h-4 w-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-semibold text-ink">{row.title}</span>
                                        <span className="block text-xs text-ink-faint">{row.text}</span>
                                    </span>
                                </>
                            );
                            const cls = 'flex w-full items-center gap-3 py-3.5 text-left transition hover:opacity-80';
                            return row.to ? (
                                <Link key={row.title} to={row.to} className={cls}>
                                    {inner}
                                </Link>
                            ) : (
                                <button key={row.title} type="button" onClick={() => setView('custom')} className={cls}>
                                    {inner}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {hasMeta ? (
                <section id="archetypes" className="scroll-mt-24">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                            <h3 className="font-display text-base font-semibold text-ink">
                                {t('What is winning in {name}', { name: formatName })}
                            </h3>
                            <span className="text-xs text-ink-faint">{t('on MTGTop8')}</span>
                            {(loadingMeta || artPending) && <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />}
                        </div>
                        {categories.length > 2 && (
                            <Segmented
                                options={categories.map((c) => [c, t(c)] as const)}
                                value={category}
                                onChange={(c) => {
                                    setCategory(c);
                                    setShowAll(false);
                                }}
                            />
                        )}
                    </div>
                    <div className="mb-4 flex flex-wrap items-center gap-3">
                        <div className="relative w-full max-w-xs">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                            <input
                                value={metaFilter}
                                onChange={(e) => setMetaFilter(e.target.value)}
                                placeholder={t('Find an archetype')}
                                className="w-full rounded-full border border-line bg-surface-1 py-1.5 pr-3 pl-8 text-xs text-ink placeholder:text-ink-faint focus:outline-none"
                            />
                        </div>
                        <Segmented
                            options={
                                [
                                    ['consensus', t('Consensus')],
                                    ['tournament', t('Tournament list')],
                                ] as const
                            }
                            value={mode}
                            onChange={setMode}
                        />
                        <label className="flex items-center gap-1.5 text-xs text-ink-muted">
                            <input
                                type="checkbox"
                                checked={withSideboard}
                                onChange={(e) => setWithSideboard(e.target.checked)}
                            />
                            {t('Sideboard')}
                        </label>
                    </div>
                    {loadingMeta && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                            {Array.from({ length: 10 }, (_, i) => (
                                <div key={i} className="wiz-shimmer aspect-[4/3] rounded-lg border border-line" />
                            ))}
                        </div>
                    )}
                    {!loadingMeta && archetypes.length === 0 && (
                        <p className="rounded-lg border border-line p-6 text-center text-xs text-ink-faint">
                            {metaError ?? t('MTGTop8 could not be reached. Use “Build my own idea” instead.')}
                        </p>
                    )}
                    {!loadingMeta && archetypes.length > 0 && filtered.length === 0 && (
                        <p className="rounded-lg border border-line p-6 text-center text-xs text-ink-faint">
                            {t('No archetype matches that.')}
                        </p>
                    )}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                        {shown.map((a, i) => {
                            const style = CATEGORY_STYLE[a.category] ?? CATEGORY_STYLE.Other;
                            return (
                                <button
                                    key={a.id}
                                    type="button"
                                    disabled={building}
                                    onClick={() => buildMeta(a)}
                                    style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}
                                    className="wiz-rise group flex flex-col text-left disabled:opacity-60"
                                >
                                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-void transition group-hover:border-gold">
                                        <TileArt
                                            card={a.key_card}
                                            tint={style.color}
                                            emoji={style.icon}
                                            waiting={artPending && i < 12}
                                        />
                                        <div
                                            aria-hidden
                                            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent"
                                        />
                                        <span
                                            className="absolute top-1.5 right-1.5 rounded-full bg-void/85 px-2 py-0.5 text-[10px] font-bold tabular-nums"
                                            style={{ color: style.color }}
                                        >
                                            {a.share > 0 ? `${a.share}%` : '<1%'}
                                        </span>
                                        <div
                                            aria-hidden
                                            className="absolute bottom-0 left-0 h-0.5"
                                            style={{
                                                width: `${(a.share / maxShare) * 100}%`,
                                                background: style.color,
                                            }}
                                        />
                                        {building && chosen?.id === a.id && (
                                            <div className="absolute inset-0 flex items-center justify-center bg-void/70">
                                                <Loader2
                                                    className="h-6 w-6 animate-spin"
                                                    style={{ color: style.color }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                    <p className="mt-2 line-clamp-1 text-sm font-semibold text-ink group-hover:text-gold-soft">
                                        {a.name}
                                    </p>
                                    <p className="truncate text-xs text-ink-faint">
                                        {t(a.category)}
                                        {a.key_card ? ` · ${a.key_card.name.split(/[,/]/)[0].trim()}` : ''}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                    {!searching && filtered.length > FIRST_ROWS && (
                        <div className="mt-4 flex justify-center">
                            <button
                                type="button"
                                onClick={() => setShowAll((v) => !v)}
                                className="rounded-full border border-line px-4 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                            >
                                {showAll
                                    ? t('Show less')
                                    : t('+ See more · {value}', { value: filtered.length - FIRST_ROWS })}
                            </button>
                        </div>
                    )}
                    {building && (
                        <p className="wiz-rise mt-4 text-center text-xs text-ink-faint">
                            {t(
                                'Reading the latest top-8 lists. The first build of an archetype takes about 20 seconds, then it is cached for a day.',
                            )}
                        </p>
                    )}
                </section>
            ) : (
                <section id="plans">
                    <div className="mb-3 flex items-baseline gap-2">
                        <h3 className="font-display text-base font-semibold text-ink">{t('Pick a plan')}</h3>
                        <span className="text-xs text-ink-faint">
                            {t('Casual has no card pool, so anything can play')}
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                        {PLANS.map((p, i) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                    choosePlan(p.id);
                                    setView('custom');
                                }}
                                style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}
                                className="wiz-rise group flex flex-col text-left"
                            >
                                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-void transition group-hover:border-gold">
                                    <TileArt
                                        card={planCards[p.id] ?? null}
                                        tint="#94a3b8"
                                        emoji={p.emoji}
                                        waiting={Object.keys(planCards).length === 0}
                                    />
                                    <div
                                        aria-hidden
                                        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent"
                                    />
                                    <span className="absolute top-1.5 right-1.5 rounded-full bg-void/85 px-2 py-0.5 text-sm">
                                        {p.emoji}
                                    </span>
                                </div>
                                <p className="mt-2 line-clamp-1 text-sm font-semibold text-ink group-hover:text-gold-soft">
                                    {p.label}
                                </p>
                                <p className="truncate text-xs text-ink-faint">{p.hint}</p>
                            </button>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
