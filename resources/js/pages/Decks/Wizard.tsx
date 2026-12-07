import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
    ArrowLeft,
    Check,
    ChevronDown,
    ChevronRight,
    FileText,
    Infinity as InfinityIcon,
    Layers,
    Loader2,
    RefreshCw,
    Search,
    Sparkles,
    Wand2,
    X,
} from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { WaveformSlider } from '../../components/WaveformSlider';
import { api, errorMessage } from '../../lib/api';
import { catalogImageUrl, scryfallImageUrl } from '../../lib/cardArt';
import { usePageTitle } from '../../lib/useApi';
import { useSession } from '../../lib/session';
import type { Card, Deck } from '../../types/mtg';
import { ConstructedWizard, type ConstructedFormat } from '../../components/ConstructedWizard';

const FORMAT_TABS: { id: 'commander' | ConstructedFormat; label: string; size: string }[] = [
    { id: 'commander', label: 'Commander', size: '100' },
    { id: 'standard', label: 'Standard', size: '60' },
    { id: 'pioneer', label: 'Pioneer', size: '60' },
    { id: 'modern', label: 'Modern', size: '60' },
    { id: 'pauper', label: 'Pauper', size: '60' },
    { id: 'casual', label: 'Casual', size: '60' },
];

// ------------------------------------------------------------------ API shapes (see DeckWizardController)

type Role = 'Synergy' | 'Ramp' | 'Card Draw' | 'Removal' | 'Board Wipes' | 'Lands';

interface BuiltEntry {
    card: Card;
    quantity: number;
    role: Role;
    category: string | null;
    synergy: number | null;
    inclusion: number | null;
    num_decks: number | null;
    game_changer: boolean;
}

interface Theme {
    slug: string;
    label: string;
    count: number;
}

interface Combo {
    cards: string;
    results: string[];
    decks: number;
}

interface BuildResponse {
    entries: BuiltEntry[];
    source: 'edhrec' | 'catalog';
    num_decks: number | null;
    themes: Theme[];
    combos: Combo[];
    curve: Record<string, number>;
    notes: string[];
}

interface CommanderInfo {
    slug: string;
    num_decks: number | null;
    rank: number | null;
    themes: Theme[];
    brackets: Record<string, number>;
    average_lands: number | null;
    combos: Combo[];
    available: boolean;
}

interface TrendingCommander {
    card: Card;
    num_decks: number;
    rank: number;
}

// Used when EDHREC has no page for the commander.
const FALLBACK_THEMES: Theme[] = [
    { slug: 'artifacts', label: 'Artifacts', count: 0 },
    { slug: 'tokens', label: 'Tokens', count: 0 },
    { slug: 'spellslinger', label: 'Spellslinger', count: 0 },
    { slug: 'blink', label: 'Blink', count: 0 },
    { slug: 'voltron', label: 'Voltron', count: 0 },
    { slug: 'aristocrats', label: 'Aristocrats', count: 0 },
    { slug: 'lifegain', label: 'Lifegain', count: 0 },
    { slug: 'landfall', label: 'Landfall', count: 0 },
    { slug: 'graveyard', label: 'Graveyard', count: 0 },
    { slug: 'counters', label: '+1/+1 Counters', count: 0 },
    { slug: 'control', label: 'Control', count: 0 },
];

const BRACKETS = [
    { n: 1, name: 'Exhibition', text: 'Ultra-casual. No Game Changers, no combos, no tutors to speak of.' },
    { n: 2, name: 'Core', text: 'Precon level. No Game Changers, no two-card infinites, no mass land denial.' },
    {
        n: 3,
        name: 'Upgraded',
        text: 'Up to three Game Changers. No two-card infinites before the late game. No mass land denial.',
    },
    { n: 4, name: 'Optimized', text: 'No limits on Game Changers. Fast mana, tutors and combos are fair game.' },
    { n: 5, name: 'cEDH', text: 'Tournament power. The strongest list the commander can run.' },
];
const BUDGETS = [
    { label: 'Budget', detail: 'up to ~$50' },
    { label: 'Casual', detail: 'up to ~$150' },
    { label: 'Focused', detail: 'up to ~$500' },
    { label: 'Collector', detail: 'up to ~$2,000' },
    { label: 'Unlimited', detail: 'no ceiling' },
];
const MANA_BASES = [
    { label: 'Basics', detail: 'Mostly basic lands' },
    { label: 'Budget', detail: 'Guildgates and tapped duals' },
    { label: 'Balanced', detail: 'Shocks and pain lands, no fetches' },
    { label: 'Optimized', detail: 'Fetches, shocks, triomes' },
];
const PACES = ['Aggro', 'Midrange', 'Control'] as const;
const PACE_TEXT = {
    Aggro: 'Low curve, early pressure. Wins before the table sets up.',
    Midrange: 'Flexible threats and answers. Play your own game.',
    Control: 'Answers first, a few big finishers late.',
};
const PRESENCES = ['Low-key', 'Straight up', 'Archenemy'] as const;

/** Archetype presets: one click sets pace, win plan, role targets, lands and style switches. */
interface Archetype {
    id: string;
    name: string;
    blurb: string;
    emoji: string;
    pace: 1 | 2 | 3;
    winPlan: 'Combat' | 'Combo' | 'Control';
    lands: number;
    ramp: number;
    draw: number;
    removal: number;
    wipes: number;
    styles: string[];
    tint: string;
}
const ARCHETYPES: Archetype[] = [
    {
        id: 'turbo',
        name: 'Turbo aggro',
        blurb: 'Fast creatures, haste and evasion. Win by turn 7.',
        emoji: '⚔️',
        pace: 1,
        winPlan: 'Combat',
        lands: 33,
        ramp: 9,
        draw: 8,
        removal: 6,
        wipes: 0,
        styles: ['creature-heavy', 'low-curve', 'evasion'],
        tint: '#ef4444',
    },
    {
        id: 'midrange',
        name: 'Midrange value',
        blurb: 'Solid threats, answers and card advantage.',
        emoji: '⚖️',
        pace: 2,
        winPlan: 'Combat',
        lands: 36,
        ramp: 10,
        draw: 10,
        removal: 8,
        wipes: 2,
        styles: ['recursion'],
        tint: '#a855f7',
    },
    {
        id: 'control',
        name: 'Draw-go control',
        blurb: 'Counters, wipes, instant speed. Win late.',
        emoji: '🛡️',
        pace: 3,
        winPlan: 'Control',
        lands: 37,
        ramp: 10,
        draw: 13,
        removal: 11,
        wipes: 4,
        styles: ['instant-speed', 'spell-heavy'],
        tint: '#38bdf8',
    },
    {
        id: 'combo',
        name: 'Combo engine',
        blurb: 'Tutors, protection and the pieces to go off.',
        emoji: '♾️',
        pace: 2,
        winPlan: 'Combo',
        lands: 34,
        ramp: 12,
        draw: 12,
        removal: 6,
        wipes: 1,
        styles: ['tutors', 'protection'],
        tint: '#c084fc',
    },
    {
        id: 'bigmana',
        name: 'Big mana',
        blurb: 'Ramp hard, cast huge spells, overwhelm.',
        emoji: '🌋',
        pace: 3,
        winPlan: 'Combat',
        lands: 38,
        ramp: 16,
        draw: 9,
        removal: 6,
        wipes: 2,
        styles: ['big-spells'],
        tint: '#22c55e',
    },
    {
        id: 'voltron',
        name: 'Voltron',
        blurb: 'Suit up the commander, protect it, swing.',
        emoji: '🗡️',
        pace: 1,
        winPlan: 'Combat',
        lands: 35,
        ramp: 10,
        draw: 8,
        removal: 6,
        wipes: 1,
        styles: ['protection', 'evasion'],
        tint: '#f59e0b',
    },
    {
        id: 'grouphug',
        name: 'Politics',
        blurb: 'Deals, goad and table-wide effects.',
        emoji: '🤝',
        pace: 2,
        winPlan: 'Control',
        lands: 36,
        ramp: 10,
        draw: 11,
        removal: 7,
        wipes: 2,
        styles: ['politics'],
        tint: '#2dd4bf',
    },
    {
        id: 'stax',
        name: 'Stax & lock',
        blurb: 'Tax and restrict the table, win slowly.',
        emoji: '🔒',
        pace: 3,
        winPlan: 'Control',
        lands: 35,
        ramp: 12,
        draw: 10,
        removal: 8,
        wipes: 2,
        styles: ['stax', 'protection'],
        tint: '#94a3b8',
    },
    {
        id: 'graveyard',
        name: 'Recursion',
        blurb: 'Sacrifice, mill and bring it all back.',
        emoji: '💀',
        pace: 2,
        winPlan: 'Combat',
        lands: 35,
        ramp: 10,
        draw: 10,
        removal: 7,
        wipes: 2,
        styles: ['recursion'],
        tint: '#64748b',
    },
    {
        id: 'spells',
        name: 'Spellslinger',
        blurb: 'Instants and sorceries, copy and storm.',
        emoji: '✨',
        pace: 2,
        winPlan: 'Combo',
        lands: 34,
        ramp: 10,
        draw: 12,
        removal: 9,
        wipes: 2,
        styles: ['spell-heavy', 'instant-speed'],
        tint: '#f472b6',
    },
];

const STYLE_SWITCHES: { id: string; label: string; hint: string }[] = [
    { id: 'creature-heavy', label: 'Creature heavy', hint: 'Board presence first' },
    { id: 'spell-heavy', label: 'Spell heavy', hint: 'Instants and sorceries' },
    { id: 'low-curve', label: 'Low curve', hint: 'Cheap cards' },
    { id: 'big-spells', label: 'Big spells', hint: 'Six-drops and up' },
    { id: 'instant-speed', label: 'Instant speed', hint: 'Flash and instants' },
    { id: 'evasion', label: 'Evasion', hint: 'Flying, trample, unblockable' },
    { id: 'protection', label: 'Protection', hint: 'Hexproof, indestructible' },
    { id: 'tutors', label: 'Tutors', hint: 'Find key pieces' },
    { id: 'recursion', label: 'Recursion', hint: 'Get cards back' },
    { id: 'politics', label: 'Politics', hint: 'Goad, votes, deals' },
    { id: 'stax', label: 'Stax', hint: 'Taxes and locks' },
    { id: 'graveyard-hate', label: 'Graveyard hate', hint: 'Exile graveyards' },
    { id: 'no-infinites', label: 'No infinites', hint: 'Fair games only' },
];
const ROLE_COLORS: Record<Role, string> = {
    Synergy: '#c084fc',
    Ramp: '#4ade80',
    'Card Draw': '#38bdf8',
    Removal: '#fb923c',
    'Board Wipes': '#f87171',
    Lands: '#a8a29e',
};

function fmtDecks(n: number | null | undefined): string {
    if (!n) return '';
    return n >= 1000 ? `${(n / 1000).toFixed(1)}k decks` : `${n} decks`;
}

function shortName(name: string) {
    return name.split(/[,/]/)[0].trim();
}

/** A card or art image from the backend cache, falling back to Scryfall's file, then to a dark placeholder. */
function CardImage({
    card,
    size,
    className = '',
    alt = '',
}: {
    card: Card;
    size: 'normal' | 'art_crop';
    className?: string;
    alt?: string;
}) {
    const sources = useMemo(
        () =>
            [catalogImageUrl(card.scryfall_id, size), scryfallImageUrl(card.scryfall_id, size)].filter(
                (u): u is string => Boolean(u),
            ),
        [card.scryfall_id, size],
    );
    const [index, setIndex] = useState(0);
    useEffect(() => setIndex(0), [sources]);
    if (index >= sources.length) {
        return (
            <div
                className={`flex items-center justify-center bg-surface-2 p-2 text-center text-[10px] text-ink-faint ${className}`}
            >
                {card.name}
            </div>
        );
    }
    return (
        <img
            src={sources[index]}
            alt={alt}
            loading="lazy"
            onError={() => setIndex((i) => i + 1)}
            className={className}
        />
    );
}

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

function SectionLabel({ title, text }: { title: string; text?: string }) {
    return (
        <div className="mb-3">
            <span className="font-display text-sm font-semibold text-ink">{title}</span>
            {text && <span className="ml-2 text-xs text-ink-faint">{text}</span>}
        </div>
    );
}

// ------------------------------------------------------------------ page

export default function DeckWizard() {
    usePageTitle('Deck Wizard — ManaForge');
    const navigate = useNavigate();
    const { showToast } = useSession();

    const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
    const [deckFormat, setDeckFormat] = useState<'commander' | ConstructedFormat>('commander');
    const isCommander = deckFormat === 'commander';
    const formatTabs = (
        <div className="wiz-rise mx-auto mb-8 flex max-w-6xl flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold tracking-[0.14em] text-ink-faint uppercase">Format</span>
            {FORMAT_TABS.map((f) => (
                <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                        setDeckFormat(f.id);
                        setStep(0);
                    }}
                    className={`rounded-full border px-4 py-1.5 text-sm transition-all duration-200 ${
                        deckFormat === f.id
                            ? 'scale-[1.03] border-[#e8dcb5] bg-[#e8dcb5]/10 font-semibold text-ink shadow-[0_0_20px_-6px_#e8dcb5]'
                            : 'border-line text-ink-muted hover:text-ink'
                    }`}
                >
                    {f.label}
                    <span className="ml-1.5 text-[10px] text-ink-faint">{f.size}</span>
                </button>
            ))}
        </div>
    );

    // Commander choice
    const [search, setSearch] = useState('');
    const [trendTab, setTrendTab] = useState<'week' | 'month' | 'year'>('week');
    const [trending, setTrending] = useState<TrendingCommander[]>([]);
    const [results, setResults] = useState<Card[]>([]);
    const [loadingCommanders, setLoadingCommanders] = useState(true);
    const [showAllTrending, setShowAllTrending] = useState(false);
    const [commander, setCommander] = useState<Card | null>(null);
    const [info, setInfo] = useState<CommanderInfo | null>(null);
    const [loadingInfo, setLoadingInfo] = useState(false);

    // Brief
    const [deckName, setDeckName] = useState('');
    const [themes, setThemes] = useState<string[]>([]);
    const [themeFilter, setThemeFilter] = useState('');
    const [showAllThemes, setShowAllThemes] = useState(false);
    const [winPlan, setWinPlan] = useState<'Combat' | 'Combo' | 'Control'>('Combat');
    const [paceVal, setPaceVal] = useState(2);
    const [presenceVal, setPresenceVal] = useState(2);
    const [bracket, setBracket] = useState(3);
    const [budgetVal, setBudgetVal] = useState(4);
    const [manaBaseVal, setManaBaseVal] = useState(3);
    const [lean, setLean] = useState(50);
    const [landCount, setLandCount] = useState(36);
    const [rampTarget, setRampTarget] = useState(10);
    const [drawTarget, setDrawTarget] = useState(10);
    const [removalTarget, setRemovalTarget] = useState(8);
    const [wipeTarget, setWipeTarget] = useState(2);
    const [moreOpen, setMoreOpen] = useState(false);
    const [archetype, setArchetype] = useState<string | null>(null);
    const [styles, setStyles] = useState<string[]>([]);

    function pickArchetype(a: Archetype) {
        setArchetype(a.id);
        setPaceVal(a.pace);
        setWinPlan(a.winPlan);
        setLandCount(a.lands);
        setRampTarget(a.ramp);
        setDrawTarget(a.draw);
        setRemovalTarget(a.removal);
        setWipeTarget(a.wipes);
        setStyles(a.styles);
    }
    function toggleStyle(id: string) {
        setArchetype(null);
        setStyles((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
    }
    const pace = PACES[paceVal - 1];
    const presence = PRESENCES[presenceVal - 1];

    // Result
    const [building, setBuilding] = useState(false);
    const [saving, setSaving] = useState(false);
    const [built, setBuilt] = useState<BuildResponse | null>(null);
    const [entries, setEntries] = useState<BuiltEntry[]>([]);
    const [view, setView] = useState<'sections' | 'list'>('sections');

    // Trending commanders from EDHREC
    useEffect(() => {
        let cancelled = false;
        setLoadingCommanders(true);
        api.get<TrendingCommander[]>(`/api/decks/wizard/trending?window=${trendTab}`)
            .then((res) => !cancelled && setTrending(res ?? []))
            .catch(() => !cancelled && setTrending([]))
            .finally(() => !cancelled && setLoadingCommanders(false));
        return () => {
            cancelled = true;
        };
    }, [trendTab]);

    // Commander search in the local catalog
    useEffect(() => {
        const q = search.trim();
        if (!q) {
            setResults([]);
            return;
        }
        let cancelled = false;
        const timer = window.setTimeout(() => {
            api.get<{ data: Card[] }>(`/api/cards/search?q=${encodeURIComponent(q)}&per_page=60`)
                .then((res) => {
                    if (cancelled) return;
                    const seen = new Set<string>();
                    const list = (res.data ?? []).filter((c) => {
                        const t = c.type_line.toLowerCase();
                        const o = (c.oracle_text ?? '').toLowerCase();
                        const ok =
                            (t.includes('legendary') && (t.includes('creature') || t.includes('vehicle'))) ||
                            o.includes('can be your commander');
                        if (!ok || seen.has(c.name)) return false;
                        seen.add(c.name);
                        return true;
                    });
                    setResults(list.slice(0, 20));
                })
                .catch(() => !cancelled && setResults([]));
        }, 220);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [search]);

    function pickCommander(card: Card) {
        setCommander(card);
        setDeckName(shortName(card.name));
        setThemes([]);
        setInfo(null);
        setBuilt(null);
        setEntries([]);
        setStep(2);
        setLoadingInfo(true);
        api.get<CommanderInfo>(`/api/decks/wizard/commander?id=${card.id}`)
            .then((res) => {
                setInfo(res);
                const first = res.themes[0];
                if (first) {
                    setThemes([first.slug]);
                    setDeckName(`${shortName(card.name)} ${first.label}`);
                }
                if (res.average_lands) setLandCount(Math.max(30, Math.min(40, res.average_lands)));
                const top = Object.entries(res.brackets).sort((a, b) => b[1] - a[1])[0];
                if (top) setBracket(Math.max(1, Math.min(5, Number(top[0]))));
            })
            .catch(() => setInfo(null))
            .finally(() => setLoadingInfo(false));
    }

    const themeOptions = info?.available && info.themes.length > 0 ? info.themes : FALLBACK_THEMES;
    const themeLabel = (slug: string) => themeOptions.find((t) => t.slug === slug)?.label ?? slug;

    function toggleTheme(slug: string) {
        setThemes((prev) => {
            const next = prev.includes(slug) ? prev.filter((t) => t !== slug) : [...prev, slug];
            const kept = next.length === 0 ? prev : next;
            if (commander) setDeckName(`${shortName(commander.name)} ${themeLabel(kept[0])}`);
            return kept;
        });
    }

    async function buildDeck() {
        if (!commander) return;
        setBuilding(true);
        try {
            const res = await api.post<BuildResponse>('/api/decks/wizard/build', {
                commander_id: commander.id,
                strategy: themes[0] ?? null,
                themes,
                pace,
                win_plan: winPlan,
                bracket,
                budget: budgetVal,
                mana_base: manaBaseVal,
                lean,
                style: [...styles, presenceVal === 1 ? 'politics' : presenceVal === 3 ? 'evasion' : '']
                    .filter(Boolean)
                    .join(','),
                land_count: landCount,
                ramp_target: rampTarget,
                draw_target: drawTarget,
                removal_target: removalTarget,
                wipe_target: wipeTarget,
            });
            setBuilt(res);
            setEntries(res.entries ?? []);
            setStep(3);
            window.scrollTo({ top: 0 });
        } catch (err) {
            showToast(errorMessage(err, 'Could not assemble deck.'));
        } finally {
            setBuilding(false);
        }
    }

    async function saveToMyDecks() {
        if (!commander || saving) return;
        setSaving(true);
        try {
            const created = await api.post<{ deck: Deck }>('/api/decks', {
                name: deckName.trim() || `${commander.name} Deck`,
                format: 'commander',
                description: `Built with the Deck Wizard · ${themes.map(themeLabel).join(', ')} · ${pace} · Bracket ${bracket}`,
            });
            const deckId = created.deck.id;
            await api.post(`/api/decks/${deckId}/cards`, {
                scryfall_id: commander.scryfall_id,
                quantity: 1,
                zone: 'commander',
            });
            const batchSize = 8;
            for (let i = 0; i < entries.length; i += batchSize) {
                await Promise.all(
                    entries.slice(i, i + batchSize).map((entry) =>
                        api
                            .post(`/api/decks/${deckId}/cards`, {
                                scryfall_id: entry.card.scryfall_id,
                                quantity: entry.quantity,
                                zone: 'mainboard',
                            })
                            .catch(() => undefined),
                    ),
                );
            }
            showToast('Deck saved!');
            navigate(`/decks/${deckId}`);
        } catch (err) {
            showToast(errorMessage(err, 'Could not save deck.'));
        } finally {
            setSaving(false);
        }
    }

    // ------------------------------------------------------------------ derived deck stats

    const totalCount = useMemo(
        () => (commander ? 1 : 0) + entries.reduce((s, e) => s + e.quantity, 0),
        [commander, entries],
    );

    const typeCounts = useMemo(() => {
        const types = ['Creature', 'Planeswalker', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Land'];
        const out: Record<string, number> = Object.fromEntries(types.map((t) => [t, 0]));
        for (const e of entries) {
            const t = e.card.type_line;
            const match = types.find((ty) => t.includes(ty));
            if (match) out[match] += e.quantity;
        }
        return out;
    }, [entries]);

    const roleCounts = useMemo(() => {
        const out: Record<string, number> = {};
        for (const e of entries) out[e.role] = (out[e.role] ?? 0) + e.quantity;
        return out;
    }, [entries]);

    const curve = useMemo(() => {
        const buckets = [0, 0, 0, 0, 0, 0, 0, 0];
        let sum = 0;
        let n = 0;
        for (const e of entries) {
            if (e.card.type_line.includes('Land')) continue;
            const mv = Math.round(e.card.cmc ?? 0);
            buckets[Math.min(7, Math.max(0, mv))] += e.quantity;
            sum += mv * e.quantity;
            n += e.quantity;
        }
        return { buckets, avg: n ? sum / n : 0 };
    }, [entries]);
    const maxCurve = Math.max(1, ...curve.buckets);

    const gameChangers = entries.filter((e) => e.game_changer).length;

    const sections = useMemo(() => {
        const used = new Set<number>();
        const out: { title: string; text: string; items: BuiltEntry[] }[] = [];
        const add = (title: string, text: string, pick: (e: BuiltEntry) => boolean) => {
            const items = entries.filter((e) => !used.has(e.card.id) && pick(e));
            items.forEach((e) => used.add(e.card.id));
            if (items.length) out.push({ title, text, items });
        };
        const nonland = (e: BuiltEntry) => e.role !== 'Lands';
        add(
            'High synergy',
            'Cards that show up far more with this commander than elsewhere',
            (e) => nonland(e) && (e.synergy ?? 0) >= 0.25,
        );
        add('Staples', 'What most decks for this commander run', (e) => nonland(e) && (e.inclusion ?? 0) >= 0.45);
        add('Ramp', 'Mana rocks, dorks and land search', (e) => e.role === 'Ramp');
        add('Card draw', 'Keeps the hand full', (e) => e.role === 'Card Draw');
        add('Removal', 'Spot answers and counterspells', (e) => e.role === 'Removal');
        add('Board wipes', 'Resets for when you fall behind', (e) => e.role === 'Board Wipes');
        add('Strategy', 'The rest of the game plan', (e) => nonland(e));
        add('Lands', 'Utility lands, fixing and basics', () => true);
        return out;
    }, [entries]);

    function removeEntry(id: number) {
        setEntries((prev) => prev.filter((e) => e.card.id !== id));
    }

    const bracketInfo = BRACKETS[bracket - 1];
    const bracketShare = info?.brackets?.[String(bracket)];
    const bracketTotal = info ? Object.values(info.brackets).reduce((a, b) => a + b, 0) : 0;
    const visibleThemes = themeOptions.filter(
        (t) => !themeFilter.trim() || t.label.toLowerCase().includes(themeFilter.trim().toLowerCase()),
    );
    const themesShown = showAllThemes || themeFilter.trim() ? visibleThemes : visibleThemes.slice(0, 8);

    // ------------------------------------------------------------------ render pieces

    const commanderGrid = (list: TrendingCommander[]) => (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {list.map((t) => (
                <button
                    key={t.card.id}
                    type="button"
                    onClick={() => pickCommander(t.card)}
                    className="group flex flex-col text-left"
                >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-void transition group-hover:border-gold">
                        <CardImage
                            card={t.card}
                            size="art_crop"
                            alt={t.card.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute top-1.5 right-1.5 rounded-full bg-void/85 px-2 py-0.5 text-[10px] font-bold text-emerald-300 tabular-nums">
                            #{t.rank}
                        </span>
                    </div>
                    <p className="mt-2 line-clamp-1 text-sm font-semibold text-ink group-hover:text-gold-soft">
                        {t.card.name}
                    </p>
                    <p className="text-xs text-ink-faint">{fmtDecks(t.num_decks)}</p>
                </button>
            ))}
        </div>
    );

    const trendingBlock = (
        <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                    <h3 className="font-display text-base font-semibold text-ink">Trending commanders</h3>
                    <span className="text-xs text-ink-faint">on EDHREC</span>
                    {loadingCommanders && <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />}
                </div>
                <Segmented
                    options={
                        [
                            ['week', 'Top trending'],
                            ['month', 'This month'],
                            ['year', 'Classic'],
                        ] as const
                    }
                    value={trendTab}
                    onChange={setTrendTab}
                />
            </div>
            {!loadingCommanders && trending.length === 0 ? (
                <p className="rounded-lg border border-line p-6 text-center text-xs text-ink-faint">
                    EDHREC could not be reached. Search for a commander above.
                </p>
            ) : (
                <>
                    {commanderGrid(showAllTrending ? trending : trending.slice(0, 10))}
                    {trending.length > 10 && (
                        <div className="mt-4 flex justify-center">
                            <button
                                type="button"
                                onClick={() => setShowAllTrending((v) => !v)}
                                className="rounded-full border border-line px-4 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                            >
                                {showAllTrending ? 'Show less' : `+ See more · ${trending.length - 10}`}
                            </button>
                        </div>
                    )}
                </>
            )}
        </section>
    );

    const commanderAside = commander && (
        <aside className="flex flex-col gap-3 self-start lg:sticky lg:top-20">
            <div className="overflow-hidden rounded-[14px] shadow-2xl shadow-black/60">
                <CardImage
                    card={commander}
                    size="normal"
                    alt={commander.name}
                    className="aspect-[63/88] w-full object-cover"
                />
            </div>
            <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">Commander</p>
                <p className="font-display text-base font-semibold text-ink">{commander.name}</p>
                {info?.num_decks ? (
                    <p className="text-xs text-ink-faint">
                        {info.num_decks.toLocaleString()} decks on EDHREC{info.rank ? ` · rank #${info.rank}` : ''}
                    </p>
                ) : null}
            </div>
            <div className="flex items-center justify-between">
                <ColorIdentityPips identity={commander.color_identity} size="sm" />
                <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-muted hover:text-ink"
                >
                    Change
                </button>
            </div>
        </aside>
    );

    // ------------------------------------------------------------------ layout

    return (
        <AppLayout>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                {step === 0 ? (
                    <Link
                        to="/decks"
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        My Decks
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={() => setStep(step === 1 ? 0 : step === 2 ? 1 : 2)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        {step === 1 ? 'Create a deck' : step === 2 ? 'Commander' : 'Wizard'}
                    </button>
                )}
                {isCommander && step > 0 && (
                    <div className="flex items-center gap-1 rounded-full border border-line bg-surface-1 p-1 text-xs">
                        {(
                            [
                                [1, 'Commander'],
                                [2, 'Wizard'],
                                [3, 'Your deck'],
                            ] as const
                        ).map(([n, label]) => {
                            const enabled = n === 1 || (n === 2 && commander) || (n === 3 && entries.length > 0);
                            return (
                                <button
                                    key={n}
                                    type="button"
                                    disabled={!enabled}
                                    onClick={() => setStep(n)}
                                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition disabled:opacity-40 ${
                                        step === n ? 'bg-surface-3 text-ink' : 'text-ink-muted hover:text-ink'
                                    }`}
                                >
                                    <span
                                        className={`flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                                            step === n ? 'border-ink bg-ink text-void' : 'border-line'
                                        }`}
                                    >
                                        {n}
                                    </span>
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* STEP 0 — Create a deck */}
            {(!isCommander || step === 0) && formatTabs}
            {!isCommander && <ConstructedWizard format={deckFormat as ConstructedFormat} />}
            {isCommander && step === 0 && (
                <div className="mx-auto max-w-6xl space-y-10">
                    <div>
                        <h1 className="font-display text-4xl font-semibold tracking-wide text-ink">Create a deck</h1>
                        <p className="mt-1 text-sm text-ink-muted">
                            Let the Wizard build a full 100 around a commander, or start from a blank list.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                        <div className="relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-2xl border border-line bg-surface-1 p-7">
                            {trending.length >= 3 && (
                                <div
                                    aria-hidden
                                    className="pointer-events-none absolute inset-x-5 top-4 grid grid-cols-3 gap-3 opacity-70"
                                >
                                    {trending.slice(0, 3).map((t, i) => (
                                        <div
                                            key={t.card.id}
                                            className="overflow-hidden rounded-xl border border-white/10 shadow-2xl"
                                            style={{
                                                transform: `rotate(${(i - 1) * 4}deg) translateY(${i === 1 ? -6 : 6}px)`,
                                            }}
                                        >
                                            <CardImage
                                                card={t.card}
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
                                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-faint">
                                    Recommended
                                </p>
                                <h2 className="mt-1 font-display text-3xl font-semibold text-ink">
                                    Build with the Wizard
                                </h2>
                                <p className="mt-2 max-w-md text-sm text-ink-muted">
                                    Pick a commander and set a short brief. You get all 100 cards with the reason each
                                    one is in, a bracket check and a mana base, from what thousands of real decks run.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f3ead3] px-5 py-2.5 text-sm font-semibold text-[#1a1408] hover:bg-white"
                                >
                                    <Wand2 className="h-4 w-4" />
                                    Start the Wizard
                                </button>
                            </div>
                        </div>
                        <div className="rounded-2xl border border-line bg-surface-1 p-7">
                            <h2 className="font-display text-xl font-semibold text-ink">Start blank</h2>
                            <p className="mt-1 text-sm text-ink-muted">
                                Build it yourself, with the Wizard alongside to suggest cards.
                            </p>
                            <div className="mt-4 divide-y divide-line">
                                {[
                                    {
                                        icon: Sparkles,
                                        title: 'Choose a commander',
                                        text: 'Pick a legendary creature and let the Wizard fill the 99',
                                        to: null,
                                    },
                                    {
                                        icon: FileText,
                                        title: 'Paste a list',
                                        text: 'Moxfield, Archidekt or MTGGoldfish text',
                                        to: '/decks',
                                    },
                                    {
                                        icon: Layers,
                                        title: 'Browse the card catalog',
                                        text: 'Search every card',
                                        to: '/cards',
                                    },
                                ].map((row) => {
                                    const inner = (
                                        <>
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted">
                                                <row.icon className="h-4 w-4" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-sm font-semibold text-ink">
                                                    {row.title}
                                                </span>
                                                <span className="block text-xs text-ink-faint">{row.text}</span>
                                            </span>
                                            <ChevronRight className="h-4 w-4 text-ink-faint" />
                                        </>
                                    );
                                    const cls =
                                        'flex w-full items-center gap-3 py-3.5 text-left transition hover:opacity-80';
                                    return row.to ? (
                                        <Link key={row.title} to={row.to} className={cls}>
                                            {inner}
                                        </Link>
                                    ) : (
                                        <button
                                            key={row.title}
                                            type="button"
                                            onClick={() => setStep(1)}
                                            className={cls}
                                        >
                                            {inner}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                    {trendingBlock}
                </div>
            )}

            {/* STEP 1 — Who leads the deck? */}
            {isCommander && step === 1 && (
                <div className="mx-auto max-w-5xl space-y-8">
                    <div>
                        <h1 className="font-display text-4xl font-semibold tracking-wide text-ink">
                            Who leads the deck?
                        </h1>
                        <p className="mt-1 text-sm text-ink-muted">Search any legendary creature in the catalog.</p>
                    </div>
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                        <input
                            type="text"
                            autoFocus
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Commander name…"
                            className="w-full rounded-xl border-2 border-[#c9b98a]/70 bg-surface-1 py-4 pr-4 pl-11 text-base text-ink placeholder:text-ink-faint focus:border-[#e8dcb5] focus:outline-none"
                        />
                    </div>
                    {search.trim() ? (
                        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface-1">
                            {results.length === 0 ? (
                                <p className="p-6 text-center text-xs text-ink-faint">
                                    No commanders found for “{search}”.
                                </p>
                            ) : (
                                results.map((card) => (
                                    <button
                                        key={card.id}
                                        type="button"
                                        onClick={() => pickCommander(card)}
                                        className="group flex w-full items-center gap-4 px-4 py-2.5 text-left transition hover:bg-surface-2"
                                    >
                                        <CardImage
                                            card={card}
                                            size="art_crop"
                                            className="h-12 w-16 shrink-0 rounded object-cover"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-ink">{card.name}</p>
                                            <p className="truncate text-xs text-ink-faint">{card.type_line}</p>
                                        </div>
                                        <ColorIdentityPips identity={card.color_identity} size="xs" />
                                        <ChevronRight className="h-4 w-4 text-ink-faint" />
                                    </button>
                                ))
                            )}
                        </div>
                    ) : (
                        trendingBlock
                    )}
                </div>
            )}

            {/* STEP 2 — Brief */}
            {isCommander && step === 2 && commander && (
                <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-[260px_minmax(0,1fr)]">
                    {commanderAside}
                    <div className="space-y-8 pb-24">
                        <div>
                            <input
                                value={deckName}
                                onChange={(e) => setDeckName(e.target.value)}
                                className="w-full border-b border-transparent bg-transparent font-display text-4xl font-semibold tracking-wide text-ink hover:border-line focus:border-line focus:outline-none"
                            />
                            <p className="mt-1 text-xs text-ink-faint">
                                Suggested from the commander and strategy. Rename anytime.
                            </p>
                        </div>

                        <section>
                            <SectionLabel
                                title="Strategy"
                                text={
                                    info?.available
                                        ? `Pick any number, at least one. EDHREC deck counts for ${shortName(commander.name)}.`
                                        : 'Pick any number, at least one.'
                                }
                            />
                            {loadingInfo ? (
                                <div className="flex items-center gap-2 text-xs text-ink-faint">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Reading EDHREC…
                                </div>
                            ) : (
                                <>
                                    <div className="relative mb-3 max-w-xs">
                                        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                                        <input
                                            value={themeFilter}
                                            onChange={(e) => setThemeFilter(e.target.value)}
                                            placeholder="Search strategies, e.g. tokens"
                                            className="w-full rounded-full border border-line bg-surface-1 py-1.5 pr-3 pl-8 text-xs text-ink placeholder:text-ink-faint focus:outline-none"
                                        />
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {themesShown.map((t) => {
                                            const on = themes.includes(t.slug);
                                            return (
                                                <button
                                                    key={t.slug}
                                                    type="button"
                                                    onClick={() => toggleTheme(t.slug)}
                                                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                                                        on
                                                            ? 'border-[#e8dcb5] bg-[#e8dcb5]/15 text-ink'
                                                            : 'border-line bg-surface-1 text-ink-muted hover:text-ink'
                                                    }`}
                                                >
                                                    {t.label}
                                                    {t.count > 0 && (
                                                        <span className="ml-1.5 text-ink-faint">{t.count} decks</span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                        {!themeFilter.trim() && visibleThemes.length > 8 && (
                                            <button
                                                type="button"
                                                onClick={() => setShowAllThemes((v) => !v)}
                                                className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-muted hover:text-ink"
                                            >
                                                {showAllThemes ? 'Less' : `+ ${visibleThemes.length - 8} more`}
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                            <div className="mt-6 max-w-md">
                                <WaveformSlider
                                    label="Wizard lean"
                                    subtitle={`Ranks every card from staples to ${themes.map(themeLabel).join(' / ') || 'synergy'}.`}
                                    value={lean}
                                    min={0}
                                    max={100}
                                    step={5}
                                    valueLabel={lean < 35 ? 'Staples' : lean > 65 ? 'Synergy' : 'Balanced'}
                                    accentColor="#c4b5fd"
                                    trackGradient="linear-gradient(90deg, #94a3b8, #c4b5fd)"
                                    onChange={setLean}
                                />
                            </div>
                        </section>

                        <section className="wiz-rise border-t border-line pt-7">
                            <SectionLabel
                                title="Archetype"
                                text="One click sets pace, win plan, role targets and lands. Tune anything after."
                            />
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                                {ARCHETYPES.map((a, i) => {
                                    const on = archetype === a.id;
                                    return (
                                        <button
                                            key={a.id}
                                            type="button"
                                            onClick={() => pickArchetype(a)}
                                            style={{
                                                animationDelay: `${i * 35}ms`,
                                                borderColor: on ? a.tint : undefined,
                                                background: on
                                                    ? `linear-gradient(160deg, ${a.tint}26, transparent 70%)`
                                                    : undefined,
                                                boxShadow: on ? `0 8px 30px -10px ${a.tint}99` : undefined,
                                            }}
                                            className={`wiz-rise group relative overflow-hidden rounded-xl border border-line bg-surface-1 p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong ${on ? 'scale-[1.02]' : ''}`}
                                        >
                                            <span className="block text-xl transition-transform duration-300 group-hover:scale-110">
                                                {a.emoji}
                                            </span>
                                            <span className="mt-1 block text-sm font-semibold text-ink">{a.name}</span>
                                            <span className="mt-0.5 block text-[11px] leading-snug text-ink-faint">
                                                {a.blurb}
                                            </span>
                                            {on && (
                                                <Check
                                                    className="absolute top-2.5 right-2.5 h-4 w-4"
                                                    style={{ color: a.tint }}
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="mt-5">
                                <p className="mb-2 text-xs font-semibold text-ink">
                                    Style switches{' '}
                                    <span className="font-normal text-ink-faint">
                                        · any number, they nudge every pick
                                    </span>
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {STYLE_SWITCHES.map((s) => {
                                        const on = styles.includes(s.id);
                                        return (
                                            <button
                                                key={s.id}
                                                type="button"
                                                title={s.hint}
                                                onClick={() => toggleStyle(s.id)}
                                                className={`rounded-full border px-3 py-1.5 text-xs transition-all duration-200 ${
                                                    on
                                                        ? 'wiz-pop border-violet-300/70 bg-violet-400/15 text-ink'
                                                        : 'border-line bg-surface-1 text-ink-muted hover:text-ink'
                                                }`}
                                            >
                                                {on && <Check className="mr-1 inline h-3 w-3" />}
                                                {s.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        <section className="border-t border-line pt-7">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                <SectionLabel
                                    title="Playstyle"
                                    text="Sets the curve, the interaction and the land count."
                                />
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-ink-faint">Win plan</span>
                                    <Segmented
                                        options={
                                            [
                                                ['Combat', 'Combat'],
                                                ['Combo', 'Combo'],
                                                ['Control', 'Control'],
                                            ] as const
                                        }
                                        value={winPlan}
                                        onChange={setWinPlan}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                                <WaveformSlider
                                    label="Pace"
                                    value={paceVal}
                                    min={1}
                                    max={3}
                                    valueLabel={pace}
                                    accentColor="#c084fc"
                                    trackGradient="linear-gradient(90deg, #ef4444, #a855f7, #38bdf8)"
                                    onChange={setPaceVal}
                                />
                                <WaveformSlider
                                    label="Table presence"
                                    value={presenceVal}
                                    min={1}
                                    max={3}
                                    valueLabel={presence}
                                    accentColor="#cbd5e1"
                                    trackGradient="linear-gradient(90deg, #eab308, #94a3b8, #ef4444)"
                                    onChange={setPresenceVal}
                                />
                            </div>
                            <p className="mt-3 text-xs text-ink-muted">{PACE_TEXT[pace]}</p>
                        </section>

                        <section className="border-t border-line pt-7">
                            <WaveformSlider
                                label="Bracket"
                                subtitle="Your target. The build keeps Game Changers inside it."
                                value={bracket}
                                min={1}
                                max={5}
                                valueLabel={`Bracket ${bracket}`}
                                valueDetail={bracketInfo.name}
                                accentColor="#818cf8"
                                trackGradient="linear-gradient(90deg, #2dd4bf, #60a5fa, #a855f7, #f97316)"
                                onChange={setBracket}
                            />
                            <div className="mt-3 flex flex-wrap items-start justify-between gap-4 text-xs">
                                <p className="max-w-md text-ink-muted">
                                    <span className="font-semibold text-ink">
                                        Bracket {bracket} · {bracketInfo.name}.
                                    </span>{' '}
                                    {bracketInfo.text}
                                </p>
                                {bracketTotal > 0 && (
                                    <div className="w-64">
                                        <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-2">
                                            {[1, 2, 3, 4, 5].map((b) => (
                                                <div
                                                    key={b}
                                                    style={{
                                                        width: `${((info?.brackets[String(b)] ?? 0) / bracketTotal) * 100}%`,
                                                        background: b === bracket ? '#818cf8' : '#3f3f46',
                                                    }}
                                                />
                                            ))}
                                        </div>
                                        <p className="mt-1 text-ink-faint">
                                            {Math.round(((bracketShare ?? 0) / bracketTotal) * 100)}% of{' '}
                                            {shortName(commander.name)} decks play Bracket {bracket}. EDHREC.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>

                        <section className="grid grid-cols-1 gap-8 border-t border-line pt-7 sm:grid-cols-2">
                            <WaveformSlider
                                label="Budget"
                                subtitle="Pulls from EDHREC's budget or expensive lists."
                                value={budgetVal}
                                min={1}
                                max={5}
                                valueLabel={BUDGETS[budgetVal - 1].label}
                                valueDetail={BUDGETS[budgetVal - 1].detail}
                                accentColor="#fbbf24"
                                trackGradient="linear-gradient(90deg, #34d399, #60a5fa, #c084fc, #fbbf24)"
                                onChange={setBudgetVal}
                            />
                            <WaveformSlider
                                label="Mana base"
                                subtitle="How many nonbasic lands the Wizard may use."
                                value={manaBaseVal}
                                min={1}
                                max={4}
                                valueLabel={MANA_BASES[manaBaseVal - 1].label}
                                valueDetail={MANA_BASES[manaBaseVal - 1].detail}
                                accentColor="#f59e0b"
                                trackGradient="linear-gradient(90deg, #94a3b8, #38bdf8, #fbbf24)"
                                onChange={setManaBaseVal}
                            />
                        </section>

                        <section className="border-t border-line pt-5">
                            <button
                                type="button"
                                onClick={() => setMoreOpen((v) => !v)}
                                className="flex w-full items-center justify-between text-left"
                            >
                                <span>
                                    <span className="font-display text-sm font-semibold text-ink">More options</span>
                                    <span className="ml-2 text-xs text-ink-faint">
                                        {landCount} lands · ramp {rampTarget} · draw {drawTarget} · removal{' '}
                                        {removalTarget} · wipes {wipeTarget}
                                    </span>
                                </span>
                                <ChevronDown
                                    className={`h-4 w-4 text-ink-faint transition ${moreOpen ? 'rotate-180' : ''}`}
                                />
                            </button>
                            {moreOpen && (
                                <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                    <WaveformSlider
                                        label="Lands"
                                        subtitle={
                                            info?.average_lands ? `EDHREC average is ${info.average_lands}.` : undefined
                                        }
                                        value={landCount}
                                        min={30}
                                        max={42}
                                        valueLabel={`${landCount} lands`}
                                        accentColor="#34d399"
                                        trackGradient="linear-gradient(90deg, #fbbf24, #34d399)"
                                        onChange={setLandCount}
                                    />
                                    <WaveformSlider
                                        label="Ramp"
                                        value={rampTarget}
                                        min={4}
                                        max={18}
                                        valueLabel={`${rampTarget} cards`}
                                        accentColor="#4ade80"
                                        trackGradient="linear-gradient(90deg, #22c55e, #86efac)"
                                        onChange={setRampTarget}
                                    />
                                    <WaveformSlider
                                        label="Card draw"
                                        value={drawTarget}
                                        min={4}
                                        max={16}
                                        valueLabel={`${drawTarget} cards`}
                                        accentColor="#38bdf8"
                                        trackGradient="linear-gradient(90deg, #0284c7, #7dd3fc)"
                                        onChange={setDrawTarget}
                                    />
                                    <WaveformSlider
                                        label="Removal"
                                        value={removalTarget}
                                        min={3}
                                        max={14}
                                        valueLabel={`${removalTarget} cards`}
                                        accentColor="#fb923c"
                                        trackGradient="linear-gradient(90deg, #ea580c, #fdba74)"
                                        onChange={setRemovalTarget}
                                    />
                                    <WaveformSlider
                                        label="Board wipes"
                                        value={wipeTarget}
                                        min={0}
                                        max={6}
                                        valueLabel={`${wipeTarget} cards`}
                                        accentColor="#f87171"
                                        trackGradient="linear-gradient(90deg, #dc2626, #fca5a5)"
                                        onChange={setWipeTarget}
                                    />
                                </div>
                            )}
                        </section>

                        {info && info.combos.length > 0 && (
                            <section className="border-t border-line pt-7">
                                <SectionLabel
                                    title="Known combos"
                                    text={`What ${shortName(commander.name)} players combo with`}
                                />
                                <div className="divide-y divide-line rounded-xl border border-line">
                                    {info.combos.slice(0, 4).map((c) => (
                                        <div key={c.cards} className="flex items-center gap-3 px-4 py-2.5">
                                            <InfinityIcon className="h-4 w-4 shrink-0 text-violet-300" />
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-ink">{c.cards}</p>
                                                <p className="truncate text-xs text-ink-faint">
                                                    {c.results.join(' · ')}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                {bracket <= 3 && (
                                    <p className="mt-2 text-xs text-ink-faint">
                                        Bracket {bracket} keeps early two-card infinites out of the build.
                                    </p>
                                )}
                            </section>
                        )}
                    </div>

                    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-void/90 backdrop-blur">
                        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
                            <p className="truncate text-xs text-ink-faint">
                                {shortName(commander.name)} · {themes.map(themeLabel).join(' + ') || 'Any'} · {pace} · B
                                {bracket} · {BUDGETS[budgetVal - 1].label}
                            </p>
                            <button
                                type="button"
                                disabled={building || themes.length === 0}
                                onClick={() => void buildDeck()}
                                className="inline-flex items-center gap-2 rounded-full bg-[#f3ead3] px-6 py-2.5 text-sm font-semibold text-[#1a1408] hover:bg-white disabled:opacity-50"
                            >
                                {building ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Wand2 className="h-4 w-4" />
                                )}
                                {building ? 'Building 100 cards…' : 'Build my deck'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 3 — Your deck */}
            {isCommander && step === 3 && commander && built && (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
                    <aside className="flex flex-col gap-5 self-start lg:sticky lg:top-20">
                        <div className="flex items-center gap-3">
                            <CardImage
                                card={commander}
                                size="art_crop"
                                className="h-14 w-14 shrink-0 rounded-lg object-cover"
                            />
                            <div className="min-w-0">
                                <p className="truncate font-display text-base font-semibold text-ink">{deckName}</p>
                                <div className="mt-1 flex flex-wrap gap-1">
                                    {themes.map((t) => (
                                        <span
                                            key={t}
                                            className="rounded-full border border-line px-2 py-0.5 text-[10px] text-ink-muted"
                                        >
                                            {themeLabel(t)}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-ink">
                                <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-indigo-400" />
                                Bracket {bracket} · {bracketInfo.name}
                            </p>
                            <p className="text-xs text-ink-faint">
                                {gameChangers} Game Changer{gameChangers === 1 ? '' : 's'}
                                {bracket <= 3 ? ` (Bracket ${bracket} allows ${bracket <= 2 ? 'none' : 'three'})` : ''}
                            </p>
                        </div>
                        <div>
                            <div className="flex items-baseline justify-between">
                                <span className="font-display text-4xl font-semibold text-ink tabular-nums">
                                    {totalCount}
                                    <span className="text-base text-ink-faint"> / 100</span>
                                </span>
                                <span
                                    className={`text-xs font-semibold ${totalCount === 100 ? 'text-emerald-400' : 'text-amber-400'}`}
                                >
                                    {totalCount === 100 ? 'Complete' : `${100 - totalCount} left`}
                                </span>
                            </div>
                            <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
                                <div
                                    className="h-full bg-emerald-400"
                                    style={{ width: `${Math.min(100, totalCount)}%` }}
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5 text-sm">
                            {Object.entries(typeCounts).map(([t, n]) => (
                                <div key={t} className="flex justify-between">
                                    <span className="text-ink-muted">{t === 'Sorcery' ? 'Sorceries' : `${t}s`}</span>
                                    <span className="font-semibold text-ink tabular-nums">{n}</span>
                                </div>
                            ))}
                        </div>
                        <div className="border-t border-line pt-4">
                            <div className="mb-2 flex justify-between text-xs">
                                <span className="font-semibold text-ink">Mana curve</span>
                                <span className="text-ink-faint">avg MV {curve.avg.toFixed(2)}</span>
                            </div>
                            <div className="flex h-24 items-end gap-1.5">
                                {curve.buckets.map((count, mv) => (
                                    <div key={mv} className="flex flex-1 flex-col items-center gap-1">
                                        <span className="text-[10px] text-ink-muted tabular-nums">{count}</span>
                                        <div
                                            className="w-full rounded-t bg-stone-500/70"
                                            style={{ height: `${Math.max(3, (count / maxCurve) * 64)}px` }}
                                        />
                                        <span className="text-[10px] text-ink-faint">{mv === 7 ? '7+' : mv}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-2 border-t border-line pt-4">
                            <p className="text-xs font-semibold text-ink">Roles</p>
                            {(
                                [
                                    ['Ramp', rampTarget],
                                    ['Card Draw', drawTarget],
                                    ['Removal', removalTarget],
                                    ['Board Wipes', wipeTarget],
                                ] as const
                            ).map(([role, target]) => {
                                const n = roleCounts[role] ?? 0;
                                return (
                                    <div key={role}>
                                        <div className="flex justify-between text-xs">
                                            <span className="text-ink-muted">
                                                <span
                                                    className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full"
                                                    style={{ background: ROLE_COLORS[role] }}
                                                />
                                                {role}
                                            </span>
                                            <span className="text-ink tabular-nums">
                                                {n} <span className="text-ink-faint">/ {target}</span>
                                            </span>
                                        </div>
                                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-2">
                                            <div
                                                className="h-full"
                                                style={{
                                                    width: `${Math.min(100, (n / Math.max(1, target)) * 100)}%`,
                                                    background: ROLE_COLORS[role],
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {built.notes.length > 0 && (
                            <div className="space-y-1 border-t border-line pt-4 text-[11px] text-ink-faint">
                                {built.notes.map((n) => (
                                    <p key={n}>{n}</p>
                                ))}
                            </div>
                        )}
                        <div className="sticky bottom-3 space-y-2">
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => void saveToMyDecks()}
                                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#f3ead3] py-3 text-sm font-semibold text-[#1a1408] hover:bg-white disabled:opacity-60"
                            >
                                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                {saving ? 'Saving deck…' : 'Save to My Decks'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-line py-2 text-xs text-ink-muted hover:text-ink"
                            >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Adjust brief and rebuild
                            </button>
                        </div>
                    </aside>

                    <div className="min-w-0 space-y-10">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <p className="text-xs text-ink-faint">
                                    Your deck · {totalCount}/100
                                    {built.source === 'edhrec' && built.num_decks
                                        ? ` · from ${built.num_decks.toLocaleString()} EDHREC decks`
                                        : ''}
                                </p>
                                <h1 className="font-display text-3xl font-semibold text-ink">
                                    Picked for {shortName(commander.name)}
                                </h1>
                                <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                                    Each card shows how often {shortName(commander.name)} decks run it and its synergy.
                                    Remove anything you don&rsquo;t want; the gap shows on the counter.
                                </p>
                            </div>
                            <Segmented
                                options={
                                    [
                                        ['sections', 'Cards'],
                                        ['list', 'List'],
                                    ] as const
                                }
                                value={view}
                                onChange={setView}
                            />
                        </div>

                        {built.combos.length > 0 && (
                            <div className="flex gap-3 overflow-x-auto pb-1">
                                {built.combos.slice(0, 6).map((c) => (
                                    <div
                                        key={c.cards}
                                        className="min-w-[260px] rounded-xl border border-line bg-surface-1 px-4 py-3"
                                    >
                                        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                                            <InfinityIcon className="h-3.5 w-3.5 text-violet-300" />
                                            {c.cards}
                                        </p>
                                        <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-faint">
                                            {c.results.join(' · ')}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}

                        {sections.map((section) => (
                            <section key={section.title}>
                                <div className="mb-3 flex items-baseline gap-2">
                                    <h2 className="font-display text-lg font-semibold text-ink">{section.title}</h2>
                                    <span className="text-xs text-ink-faint">
                                        {section.items.reduce((s, e) => s + e.quantity, 0)} in deck · {section.text}
                                    </span>
                                </div>
                                {view === 'sections' ? (
                                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                                        {section.items.map((e, idx) => (
                                            <div
                                                key={e.card.id}
                                                className="wiz-rise group relative"
                                                style={{ animationDelay: `${Math.min(idx, 12) * 30}ms` }}
                                            >
                                                <div
                                                    className="relative overflow-hidden rounded-[10px] shadow-lg shadow-black/50 ring-1 transition group-hover:-translate-y-1"
                                                    style={{
                                                        ['--tw-ring-color' as string]: `${ROLE_COLORS[e.role]}66`,
                                                    }}
                                                >
                                                    <CardImage
                                                        card={e.card}
                                                        size="normal"
                                                        alt={e.card.name}
                                                        className="aspect-[63/88] w-full object-cover"
                                                    />
                                                    {e.quantity > 1 && (
                                                        <span className="absolute bottom-2 left-2 rounded-full bg-void/90 px-2 py-0.5 text-xs font-bold text-ink">
                                                            ×{e.quantity}
                                                        </span>
                                                    )}
                                                    {e.game_changer && (
                                                        <span className="absolute top-2 left-2 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                                                            GC
                                                        </span>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => removeEntry(e.card.id)}
                                                        title={`Remove ${e.card.name}`}
                                                        className="absolute top-2 right-2 rounded-full bg-void/90 p-1 text-ink-muted opacity-0 transition group-hover:opacity-100 hover:text-red-400"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                                <p className="mt-1.5 truncate text-xs font-semibold text-ink">
                                                    {e.card.name}
                                                </p>
                                                <p className="truncate text-[11px] text-ink-faint">
                                                    {e.synergy != null && (
                                                        <span className={e.synergy > 0 ? 'text-violet-300' : ''}>
                                                            {e.synergy > 0 ? '+' : ''}
                                                            {Math.round(e.synergy * 100)} syn
                                                        </span>
                                                    )}
                                                    {e.inclusion != null && ` · in ${Math.round(e.inclusion * 100)}%`}
                                                    {e.synergy == null && e.inclusion == null && (e.category ?? e.role)}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="divide-y divide-line rounded-xl border border-line">
                                        {section.items.map((e, idx) => (
                                            <div
                                                key={e.card.id}
                                                className="group flex items-center gap-3 px-3 py-1.5 text-sm"
                                            >
                                                <span className="w-6 text-right text-ink-faint tabular-nums">
                                                    {e.quantity}
                                                </span>
                                                <span className="flex-1 truncate text-ink">{e.card.name}</span>
                                                {e.game_changer && (
                                                    <span className="text-[10px] font-bold text-amber-400">GC</span>
                                                )}
                                                <span className="w-20 text-right text-xs text-ink-faint">
                                                    {e.inclusion != null ? `${Math.round(e.inclusion * 100)}%` : e.role}
                                                </span>
                                                <span className="w-16 text-right text-xs text-ink-faint">
                                                    {e.card.mana_cost}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => removeEntry(e.card.id)}
                                                    className="text-ink-faint opacity-0 group-hover:opacity-100 hover:text-red-400"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        ))}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
