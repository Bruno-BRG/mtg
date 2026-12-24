import { useEffect, useMemo, useState } from 'react';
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
import { SxPips } from '../../components/SxPips';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { WaveformSlider } from '../../components/WaveformSlider';
import { api, errorMessage } from '../../lib/api';
import { CardImage } from '../../components/CardImage';
import { usePageTitle } from '../../lib/useApi';
import { useSession } from '../../lib/session';
import type { Card, Deck } from '../../types/mtg';
import { ConstructedWizard, type ConstructedFormat } from '../../components/ConstructedWizard';
import { cardName, cardSearchLanguage, cardTitle, cardType } from '../../lib/cardWords';
import { serverText } from '../../lib/serverText';
import { formatLocale, t } from '../../lib/i18n';

const FORMAT_TABS: { id: 'commander' | ConstructedFormat; label: string; size: string }[] = [
    { id: 'commander', label: t('Commander'), size: '100' },
    { id: 'standard', label: t('Standard|format'), size: '60' },
    { id: 'pioneer', label: t('Pioneer'), size: '60' },
    { id: 'modern', label: t('Modern'), size: '60' },
    { id: 'pauper', label: t('Pauper'), size: '60' },
    { id: 'casual', label: t('Casual'), size: '60' },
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
    { slug: 'artifacts', label: t('Artifacts'), count: 0 },
    { slug: 'tokens', label: t('Tokens'), count: 0 },
    { slug: 'spellslinger', label: t('Spellslinger'), count: 0 },
    { slug: 'blink', label: t('Blink'), count: 0 },
    { slug: 'voltron', label: t('Voltron'), count: 0 },
    { slug: 'aristocrats', label: t('Aristocrats'), count: 0 },
    { slug: 'lifegain', label: t('Lifegain'), count: 0 },
    { slug: 'landfall', label: t('Landfall'), count: 0 },
    { slug: 'graveyard', label: t('Graveyard'), count: 0 },
    { slug: 'counters', label: t('+1/+1 Counters'), count: 0 },
    { slug: 'control', label: t('Control'), count: 0 },
];

const BRACKETS = [
    { n: 1, name: t('Exhibition'), text: t('Ultra-casual. No Game Changers, no combos, no tutors to speak of.') },
    { n: 2, name: t('Core'), text: t('Precon level. No Game Changers, no two-card infinites, no mass land denial.') },
    {
        n: 3,
        name: t('Upgraded'),
        text: t('Up to three Game Changers. No two-card infinites before the late game. No mass land denial.'),
    },
    { n: 4, name: t('Optimized'), text: t('No limits on Game Changers. Fast mana, tutors and combos are fair game.') },
    { n: 5, name: 'cEDH', text: t('Tournament power. The strongest list the commander can run.') },
];
const BUDGETS = [
    { label: t('Budget'), detail: t('up to ~$50') },
    { label: t('Casual'), detail: t('up to ~$150') },
    { label: t('Focused'), detail: t('up to ~$500') },
    { label: t('Collector'), detail: t('up to ~$2,000') },
    { label: t('Unlimited'), detail: t('no ceiling') },
];
const MANA_BASES = [
    { label: t('Basics'), detail: t('Mostly basic lands') },
    { label: t('Budget'), detail: t('Guildgates and tapped duals') },
    { label: t('Balanced'), detail: t('Shocks and pain lands, no fetches') },
    { label: t('Optimized'), detail: t('Fetches, shocks, triomes') },
];
const PACES = ['Aggro', 'Midrange', 'Control'] as const;
const PACE_TEXT = {
    Aggro: t('Low curve, early pressure. Wins before the table sets up.'),
    Midrange: t('Flexible threats and answers. Play your own game.'),
    Control: t('Answers first, a few big finishers late.'),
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
        name: t('Turbo aggro'),
        blurb: t('Fast creatures, haste and evasion. Win by turn 7.'),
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
        name: t('Midrange value'),
        blurb: t('Solid threats, answers and card advantage.'),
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
        name: t('Draw-go control'),
        blurb: t('Counters, wipes, instant speed. Win late.'),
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
        name: t('Combo engine'),
        blurb: t('Tutors, protection and the pieces to go off.'),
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
        name: t('Big mana'),
        blurb: t('Ramp hard, cast huge spells, overwhelm.'),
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
        name: t('Voltron'),
        blurb: t('Suit up the commander, protect it, swing.'),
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
        name: t('Politics'),
        blurb: t('Deals, goad and table-wide effects.'),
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
        name: t('Stax & lock'),
        blurb: t('Tax and restrict the table, win slowly.'),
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
        name: t('Recursion'),
        blurb: t('Sacrifice, mill and bring it all back.'),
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
        name: t('Spellslinger'),
        blurb: t('Instants and sorceries, copy and storm.'),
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
    { id: 'creature-heavy', label: t('Creature heavy'), hint: t('Board presence first') },
    { id: 'spell-heavy', label: t('Spell heavy'), hint: t('Instants and sorceries') },
    { id: 'low-curve', label: t('Low curve'), hint: t('Cheap cards') },
    { id: 'big-spells', label: t('Big spells'), hint: t('Six-drops and up') },
    { id: 'instant-speed', label: t('Instant speed'), hint: t('Flash and instants') },
    { id: 'evasion', label: t('Evasion'), hint: t('Flying, trample, unblockable') },
    { id: 'protection', label: t('Protection'), hint: t('Hexproof, indestructible') },
    { id: 'tutors', label: t('Tutors'), hint: t('Find key pieces') },
    { id: 'recursion', label: t('Recursion'), hint: t('Get cards back') },
    { id: 'politics', label: t('Politics'), hint: t('Goad, votes, deals') },
    { id: 'stax', label: t('Stax'), hint: t('Taxes and locks') },
    { id: 'graveyard-hate', label: t('Graveyard hate'), hint: t('Exile graveyards') },
    { id: 'no-infinites', label: t('No infinites'), hint: t('Fair games only') },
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
    return n >= 1000 ? t('{value}k decks', { value: (n / 1000).toFixed(1) }) : t('{count} decks', { count: n });
}

function shortName(name: string) {
    return name.split(/[,/]/)[0].trim();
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
    usePageTitle(t('Deck Wizard — ManaForge'));
    const navigate = useNavigate();
    const { showToast } = useSession();

    const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
    const [deckFormat, setDeckFormat] = useState<'commander' | ConstructedFormat>('commander');
    const isCommander = deckFormat === 'commander';
    const formatTabs = (
        <div className="sx-row sx-wfmt-row">
            <span className="sx-caps">{t('Format')}</span>
            {FORMAT_TABS.map((f) => (
                <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                        setDeckFormat(f.id);
                        setStep(0);
                    }}
                    className={`sx-wfmt${deckFormat === f.id ? ' on' : ''}`}
                >
                    {f.label}
                    <small>{f.size}</small>
                </button>
            ))}
        </div>
    );

    // Commander choice
    const [search, setSearch] = useState('');
    const [trendTab, setTrendTab] = useState<'week' | 'month' | 'year'>('week');
    const [trending, setTrending] = useState<TrendingCommander[]>([]);
    const [results, setResults] = useState<Card[]>([]);
    const [trendingError, setTrendingError] = useState<string | null>(null);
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
        setTrendingError(null);
        api.get<TrendingCommander[]>(`/api/decks/wizard/trending?window=${trendTab}`)
            .then((res) => !cancelled && setTrending(res ?? []))
            .catch((failure: unknown) => {
                if (cancelled) return;
                setTrending([]);
                setTrendingError(errorMessage(failure));
            })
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
            api.get<{ data: Card[] }>(`/api/cards/search?q=${encodeURIComponent(q)}&per_page=60${cardSearchLanguage()}`)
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
        setDeckName(shortName(cardName(card.name)));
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
                    setDeckName(`${shortName(cardName(card.name))} ${first.label}`);
                }
                if (res.average_lands) setLandCount(Math.max(30, Math.min(40, res.average_lands)));
                const top = Object.entries(res.brackets).sort((a, b) => b[1] - a[1])[0];
                if (top) setBracket(Math.max(1, Math.min(5, Number(top[0]))));
            })
            .catch((failure: unknown) => {
                setInfo(null);
                showToast(errorMessage(failure));
            })
            .finally(() => setLoadingInfo(false));
    }

    const themeOptions = info && info.themes.length > 0 ? info.themes : FALLBACK_THEMES;
    const themeLabel = (slug: string) => serverText(themeOptions.find((t) => t.slug === slug)?.label ?? slug);

    function toggleTheme(slug: string) {
        setThemes((prev) => {
            const next = prev.includes(slug) ? prev.filter((t) => t !== slug) : [...prev, slug];
            const kept = next.length === 0 ? prev : next;
            if (commander) setDeckName(`${shortName(cardName(commander.name))} ${themeLabel(kept[0])}`);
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
            showToast(errorMessage(err, t('Could not assemble deck.')));
        } finally {
            setBuilding(false);
        }
    }

    async function saveToMyDecks() {
        if (!commander || saving) return;
        setSaving(true);
        try {
            const created = await api.post<{ deck: Deck }>('/api/decks', {
                name: deckName.trim() || t('{name} Deck', { name: cardName(commander.name) }),
                format: 'commander',
                description: t('Built with the Deck Wizard · {value} · {pace} · Bracket {bracket}', {
                    value: themes.map(themeLabel).join(', '),
                    pace,
                    bracket,
                }),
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
            showToast(t('Deck saved!'));
            void navigate(`/decks/${deckId}`);
        } catch (err) {
            showToast(errorMessage(err, t('Could not save deck.')));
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
            t('High synergy'),
            t('Cards that show up far more with this commander than elsewhere'),
            (e) => nonland(e) && (e.synergy ?? 0) >= 0.25,
        );
        add(t('Staples'), t('What most decks for this commander run'), (e) => nonland(e) && (e.inclusion ?? 0) >= 0.45);
        add(t('Ramp'), t('Mana rocks, dorks and land search'), (e) => e.role === 'Ramp');
        add(t('Card draw'), t('Keeps the hand full'), (e) => e.role === 'Card Draw');
        add(t('Removal'), t('Spot answers and counterspells'), (e) => e.role === 'Removal');
        add(t('Board wipes'), t('Resets for when you fall behind'), (e) => e.role === 'Board Wipes');
        add(t('Strategy'), t('The rest of the game plan'), (e) => nonland(e));
        add(t('Lands'), t('Utility lands, fixing and basics'), () => true);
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
        <div className="sx-tiles">
            {list.map((t) => (
                <button
                    key={t.card.id}
                    type="button"
                    onClick={() => pickCommander(t.card)}
                    className="sx-tile"
                    style={{ border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }}
                >
                    <CardImage card={t.card} size="art_crop" alt={cardName(t.card.name)} className="" />
                    <span className="sx-tfade" />
                    <span className="sx-rank">#{t.rank}</span>
                    <span className="sx-tinfo">
                        <b className="sx-tname">{cardName(t.card.name)}</b>
                        <small>{fmtDecks(t.num_decks)}</small>
                    </span>
                </button>
            ))}
        </div>
    );

    const trendingBlock = (
        <section className="sx-trend">
            <div className="sx-row sx-between">
                <div className="sx-row">
                    <h3 className="sx-h3">{t('Trending commanders')}</h3>
                    <span className="sx-small sx-muted">{t('on EDHREC')}</span>
                    {loadingCommanders && <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />}
                </div>
                <Segmented
                    options={
                        [
                            ['week', t('Top trending')],
                            ['month', t('This month')],
                            ['year', t('Classic')],
                        ] as const
                    }
                    value={trendTab}
                    onChange={setTrendTab}
                />
            </div>
            {!loadingCommanders && trending.length === 0 ? (
                <p className="sx-panel sx-muted">
                    {trendingError ?? t('EDHREC could not be reached. Search for a commander above.')}
                </p>
            ) : (
                <>
                    {commanderGrid(showAllTrending ? trending : trending.slice(0, 10))}
                    {trending.length > 10 && (
                        <div className="sx-more-wrap">
                            <button
                                type="button"
                                onClick={() => setShowAllTrending((v) => !v)}
                                className="sx-more-btn"
                                style={{ border: 0, background: 'none', cursor: 'pointer' }}
                            >
                                {showAllTrending
                                    ? t('Show less')
                                    : t('+ See more · {value}', { value: trending.length - 10 })}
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
                    alt={cardName(commander.name)}
                    className="aspect-[63/88] w-full object-cover"
                />
            </div>
            <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{t('Commander')}</p>
                <p className="font-display text-base font-semibold text-ink">{cardName(commander.name)}</p>
                {info?.num_decks ? (
                    <p className="text-xs text-ink-faint">
                        {t('{value} decks on EDHREC{value2}', {
                            value: info.num_decks.toLocaleString(formatLocale()),
                            value2: info.rank ? ` ${t('· rank #{rank}', { rank: info.rank })}` : '',
                        })}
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
                    {t('Change')}
                </button>
            </div>
        </aside>
    );

    // ------------------------------------------------------------------ layout

    return (
        <AppLayout>
            <div className="sx-wtop">
                {step === 0 ? (
                    <Link to="/decks" className="sx-backpill" style={{ textDecoration: 'none' }}>
                        <ArrowLeft className="h-3.5 w-3.5" />
                        {t('My Decks')}
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={() => setStep(step === 1 ? 0 : step === 2 ? 1 : 2)}
                        className="sx-backpill"
                        style={{ border: 0, cursor: 'pointer' }}
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        {step === 1 ? t('Create a deck') : step === 2 ? t('Commander') : t('Wizard')}
                    </button>
                )}
                {isCommander && step > 0 && (
                    <div className="sx-wpills">
                        {(
                            [
                                [1, t('Commander')],
                                [2, t('Wizard')],
                                [3, t('Your deck')],
                            ] as const
                        ).map(([n, label]) => {
                            const enabled = n === 1 || (n === 2 && commander) || (n === 3 && entries.length > 0);
                            return (
                                <button
                                    key={n}
                                    type="button"
                                    disabled={!enabled}
                                    onClick={() => setStep(n)}
                                    className={`${step === n ? 'on' : ''}${enabled ? '' : ' off'}`}
                                    style={{
                                        border: 0,
                                        background: step === n ? undefined : 'none',
                                        color: 'inherit',
                                        font: 'inherit',
                                        cursor: enabled ? 'pointer' : 'default',
                                    }}
                                >
                                    <i>{n}</i>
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
                <div className="sx-col" style={{ gap: 16 }}>
                    <div className="sx-col sx-head">
                        <h1 className="sx-h1">{t('Create a deck')}</h1>
                        <p className="sx-muted" style={{ margin: 0 }}>
                            {t('Let the Wizard build a full 100 around a commander, or start from a blank list.')}
                        </p>
                    </div>
                    <div className="sx-split">
                        <div className="sx-panel sx-recommend">
                            {trending.slice(0, 3).map((t, i) => (
                                <div
                                    key={t.card.id}
                                    aria-hidden
                                    className="sx-fan-card"
                                    style={{
                                        left: `calc(50% - 84px + ${(i - 1) * 96}px)`,
                                        transform: `rotate(${(i - 1) * 4}deg) translateY(${i === 1 ? -6 : 6}px)`,
                                    }}
                                >
                                    <CardImage card={t.card} size="normal" className="" />
                                </div>
                            ))}
                            <div aria-hidden className="sx-fade" />
                            <div className="sx-rec-body">
                                <span className="sx-kick">{t('Recommended')}</span>
                                <h2 className="sx-h2">{t('Build with the Wizard')}</h2>
                                <p className="sx-muted sx-wide" style={{ margin: 0 }}>
                                    {t(
                                        'Pick a commander and set a short brief. You get all 100 cards with the reason each one is in, a bracket check and a mana base, from what thousands of real decks run.',
                                    )}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="sx-btn-p"
                                    style={{ width: 170 }}
                                >
                                    <Wand2 className="h-4 w-4" />
                                    {t('Start the Wizard')}
                                </button>
                            </div>
                        </div>
                        <div className="sx-panel sx-col">
                            <h2 className="sx-h2">{t('Start blank')}</h2>
                            <p className="sx-muted sx-small" style={{ margin: 0 }}>
                                {t('Build it yourself, with the Wizard alongside to suggest cards.')}
                            </p>
                            <div>
                                {[
                                    {
                                        icon: Sparkles,
                                        title: t('Choose a commander'),
                                        text: t('Pick a legendary creature and let the Wizard fill the 99'),
                                        to: null,
                                    },
                                    {
                                        icon: FileText,
                                        title: t('Paste a list'),
                                        text: t('Moxfield, Archidekt or MTGGoldfish text'),
                                        to: '/decks',
                                    },
                                    {
                                        icon: Layers,
                                        title: t('Browse the card catalog'),
                                        text: t('Search every card'),
                                        to: '/cards',
                                    },
                                ].map((row) => {
                                    const inner = (
                                        <>
                                            <span className="sx-ring-i">
                                                <row.icon className="h-4 w-4" />
                                            </span>
                                            <span className="sx-col sx-grow" style={{ gap: 2 }}>
                                                <b>{row.title}</b>
                                                <small className="sx-muted sx-small">{row.text}</small>
                                            </span>
                                            <ChevronRight className="h-3.5 w-3.5" />
                                        </>
                                    );
                                    const cls = 'sx-listrow sx-listbtn';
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
                <div className="sx-col" style={{ gap: 16 }}>
                    <div className="sx-col sx-head">
                        <h1 className="sx-h1">{t('Who leads the deck?')}</h1>
                        <p className="sx-muted" style={{ margin: 0 }}>
                            {t('Search any legendary creature in the catalog.')}
                        </p>
                    </div>
                    <label className="sx-bigsearch">
                        <Search className="h-4 w-4" />
                        <input
                            type="text"
                            autoFocus
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={t('Commander name…')}
                            aria-label={t('Commander name')}
                        />
                    </label>
                    {search.trim() ? (
                        <div className="sx-results">
                            {results.length === 0 ? (
                                <p className="sx-muted" style={{ padding: 24, margin: 0, textAlign: 'center' }}>
                                    {t('No commanders found for “{search}”.', { search })}
                                </p>
                            ) : (
                                results.map((card) => (
                                    <button
                                        key={card.id}
                                        type="button"
                                        onClick={() => pickCommander(card)}
                                        className="sx-result sx-listbtn"
                                    >
                                        <CardImage card={card} size="art_crop" className="" />
                                        <span className="sx-col sx-grow" style={{ gap: 2 }}>
                                            <b className="clip">{cardTitle(card)}</b>
                                            <small className="clip">{cardType(card)}</small>
                                        </span>
                                        <SxPips identity={card.color_identity} />
                                        <ChevronRight className="h-3.5 w-3.5" />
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
                                {t('Suggested from the commander and strategy. Rename anytime.')}
                            </p>
                        </div>

                        <section>
                            <SectionLabel
                                title={t('Strategy')}
                                text={
                                    info?.available
                                        ? t('Pick any number, at least one. EDHREC deck counts for {shortName}.', {
                                              shortName: shortName(cardName(commander.name)),
                                          })
                                        : t('Pick any number, at least one.')
                                }
                            />
                            {loadingInfo ? (
                                <div className="flex items-center gap-2 text-xs text-ink-faint">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    {` ${t('Reading EDHREC…')}`}
                                </div>
                            ) : (
                                <>
                                    <div className="relative mb-3 max-w-xs">
                                        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                                        <input
                                            value={themeFilter}
                                            onChange={(e) => setThemeFilter(e.target.value)}
                                            placeholder={t('Search strategies, e.g. tokens')}
                                            className="w-full rounded-full border border-line bg-surface-1 py-1.5 pr-3 pl-8 text-xs text-ink placeholder:text-ink-faint focus:outline-none"
                                        />
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {themesShown.map((theme) => {
                                            const on = themes.includes(theme.slug);
                                            return (
                                                <button
                                                    key={theme.slug}
                                                    type="button"
                                                    onClick={() => toggleTheme(theme.slug)}
                                                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                                                        on
                                                            ? 'border-[#e8dcb5] bg-[#e8dcb5]/15 text-ink'
                                                            : 'border-line bg-surface-1 text-ink-muted hover:text-ink'
                                                    }`}
                                                >
                                                    {serverText(theme.label)}
                                                    {theme.count > 0 && (
                                                        <span className="ml-1.5 text-ink-faint">
                                                            {t('{count} decks', { count: theme.count })}
                                                        </span>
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
                                                {showAllThemes
                                                    ? t('Less')
                                                    : t('+ {value} more', { value: visibleThemes.length - 8 })}
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                            <div className="mt-6 max-w-md">
                                <WaveformSlider
                                    label={t('Wizard lean')}
                                    subtitle={t('Ranks every card from staples to {value}.', {
                                        value: themes.map(themeLabel).join(' / ') || 'synergy',
                                    })}
                                    value={lean}
                                    min={0}
                                    max={100}
                                    step={5}
                                    valueLabel={lean < 35 ? t('Staples') : lean > 65 ? t('Synergy') : t('Balanced')}
                                    accentColor="#c4b5fd"
                                    trackGradient="linear-gradient(90deg, #94a3b8, #c4b5fd)"
                                    onChange={setLean}
                                />
                            </div>
                        </section>

                        <section className="wiz-rise border-t border-line pt-7">
                            <SectionLabel
                                title={t('Archetype')}
                                text={t('One click sets pace, win plan, role targets and lands. Tune anything after.')}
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
                                    {`${t('Style switches')} `}
                                    <span className="font-normal text-ink-faint">
                                        {t('· any number, they nudge every pick')}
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
                                    title={t('Playstyle')}
                                    text={t('Sets the curve, the interaction and the land count.')}
                                />
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-ink-faint">{t('Win plan')}</span>
                                    <Segmented
                                        options={
                                            [
                                                ['Combat', t('Combat')],
                                                ['Combo', t('Combo')],
                                                ['Control', t('Control')],
                                            ] as const
                                        }
                                        value={winPlan}
                                        onChange={setWinPlan}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                                <WaveformSlider
                                    label={t('Pace')}
                                    value={paceVal}
                                    min={1}
                                    max={3}
                                    valueLabel={t(pace)}
                                    accentColor="#c084fc"
                                    trackGradient="linear-gradient(90deg, #ef4444, #a855f7, #38bdf8)"
                                    onChange={setPaceVal}
                                />
                                <WaveformSlider
                                    label={t('Table presence')}
                                    value={presenceVal}
                                    min={1}
                                    max={3}
                                    valueLabel={t(presence)}
                                    accentColor="#cbd5e1"
                                    trackGradient="linear-gradient(90deg, #eab308, #94a3b8, #ef4444)"
                                    onChange={setPresenceVal}
                                />
                            </div>
                            <p className="mt-3 text-xs text-ink-muted">{PACE_TEXT[pace]}</p>
                        </section>

                        <section className="border-t border-line pt-7">
                            <WaveformSlider
                                label={t('Bracket')}
                                subtitle={t('Your target. The build keeps Game Changers inside it.')}
                                value={bracket}
                                min={1}
                                max={5}
                                valueLabel={t('Bracket {bracket}', { bracket })}
                                valueDetail={bracketInfo.name}
                                accentColor="#818cf8"
                                trackGradient="linear-gradient(90deg, #2dd4bf, #60a5fa, #a855f7, #f97316)"
                                onChange={setBracket}
                            />
                            <div className="mt-3 flex flex-wrap items-start justify-between gap-4 text-xs">
                                <p className="max-w-md text-ink-muted">
                                    <span className="font-semibold text-ink">
                                        {t('Bracket {bracket} · {name}.', { bracket, name: bracketInfo.name })}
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
                                            {t('{value}% of {shortName} decks play Bracket {bracket}. EDHREC.', {
                                                value: Math.round(((bracketShare ?? 0) / bracketTotal) * 100),
                                                shortName: shortName(cardName(commander.name)),
                                                bracket,
                                            })}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>

                        <section className="grid grid-cols-1 gap-8 border-t border-line pt-7 sm:grid-cols-2">
                            <WaveformSlider
                                label={t('Budget')}
                                subtitle={t("Pulls from EDHREC's budget or expensive lists.")}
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
                                label={t('Mana base')}
                                subtitle={t('How many nonbasic lands the Wizard may use.')}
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
                                    <span className="font-display text-sm font-semibold text-ink">
                                        {t('More options')}
                                    </span>
                                    <span className="ml-2 text-xs text-ink-faint">
                                        {t(
                                            '{landCount} lands · ramp {rampTarget} · draw {drawTarget} · removal {removalTarget} · wipes {wipeTarget}',
                                            { landCount, rampTarget, drawTarget, removalTarget, wipeTarget },
                                        )}
                                    </span>
                                </span>
                                <ChevronDown
                                    className={`h-4 w-4 text-ink-faint transition ${moreOpen ? 'rotate-180' : ''}`}
                                />
                            </button>
                            {moreOpen && (
                                <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                    <WaveformSlider
                                        label={t('Lands')}
                                        subtitle={
                                            info?.average_lands
                                                ? t('EDHREC average is {average_lands}.', {
                                                      average_lands: info.average_lands,
                                                  })
                                                : undefined
                                        }
                                        value={landCount}
                                        min={30}
                                        max={42}
                                        valueLabel={t('{lands} lands', { lands: landCount })}
                                        accentColor="#34d399"
                                        trackGradient="linear-gradient(90deg, #fbbf24, #34d399)"
                                        onChange={setLandCount}
                                    />
                                    <WaveformSlider
                                        label={t('Ramp')}
                                        value={rampTarget}
                                        min={4}
                                        max={18}
                                        valueLabel={t('{count} cards', { count: rampTarget })}
                                        accentColor="#4ade80"
                                        trackGradient="linear-gradient(90deg, #22c55e, #86efac)"
                                        onChange={setRampTarget}
                                    />
                                    <WaveformSlider
                                        label={t('Card draw')}
                                        value={drawTarget}
                                        min={4}
                                        max={16}
                                        valueLabel={t('{count} cards', { count: drawTarget })}
                                        accentColor="#38bdf8"
                                        trackGradient="linear-gradient(90deg, #0284c7, #7dd3fc)"
                                        onChange={setDrawTarget}
                                    />
                                    <WaveformSlider
                                        label={t('Removal')}
                                        value={removalTarget}
                                        min={3}
                                        max={14}
                                        valueLabel={t('{count} cards', { count: removalTarget })}
                                        accentColor="#fb923c"
                                        trackGradient="linear-gradient(90deg, #ea580c, #fdba74)"
                                        onChange={setRemovalTarget}
                                    />
                                    <WaveformSlider
                                        label={t('Board wipes')}
                                        value={wipeTarget}
                                        min={0}
                                        max={6}
                                        valueLabel={t('{count} cards', { count: wipeTarget })}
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
                                    title={t('Known combos')}
                                    text={t('What {shortName} players combo with', {
                                        shortName: shortName(cardName(commander.name)),
                                    })}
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
                                        {t('Bracket {bracket} keeps early two-card infinites out of the build.', {
                                            bracket,
                                        })}
                                    </p>
                                )}
                            </section>
                        )}
                    </div>

                    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-void/90 backdrop-blur">
                        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
                            <p className="truncate text-xs text-ink-faint">
                                {shortName(cardName(commander.name))} · {themes.map(themeLabel).join(' + ') || t('Any')}{' '}
                                · {pace} · B{bracket} · {BUDGETS[budgetVal - 1].label}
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
                                {building ? t('Building 100 cards…') : t('Build my deck')}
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
                                {t('Bracket {bracket} · {name}', { bracket, name: bracketInfo.name })}
                            </p>
                            <p className="text-xs text-ink-faint">
                                {gameChangers === 1
                                    ? t('{gameChangers} Game Changer{value}', {
                                          gameChangers,
                                          value:
                                              bracket <= 3
                                                  ? bracket <= 2
                                                      ? ` ${t('(Bracket {bracket} allows none)', { bracket })}`
                                                      : ` ${t('(Bracket {bracket} allows three)', { bracket })}`
                                                  : '',
                                      })
                                    : t('{gameChangers} Game Changers{value}', {
                                          gameChangers,
                                          value:
                                              bracket <= 3
                                                  ? bracket <= 2
                                                      ? ` ${t('(Bracket {bracket} allows none)', { bracket })}`
                                                      : ` ${t('(Bracket {bracket} allows three)', { bracket })}`
                                                  : '',
                                      })}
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
                                    {totalCount === 100
                                        ? t('Complete')
                                        : t('{value} left', { value: 100 - totalCount })}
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
                            {Object.entries(typeCounts).map(([type, n]) => (
                                <div key={type} className="flex justify-between">
                                    <span className="text-ink-muted">
                                        {t(type === 'Sorcery' ? 'Sorceries' : `${type}s`)}
                                    </span>
                                    <span className="font-semibold text-ink tabular-nums">{n}</span>
                                </div>
                            ))}
                        </div>
                        <div className="border-t border-line pt-4">
                            <div className="mb-2 flex justify-between text-xs">
                                <span className="font-semibold text-ink">{t('Mana curve')}</span>
                                <span className="text-ink-faint">
                                    {t('avg MV {value}', { value: curve.avg.toFixed(2) })}
                                </span>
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
                            <p className="text-xs font-semibold text-ink">{t('Roles')}</p>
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
                                                {t(role)}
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
                                    <p key={n}>{serverText(n)}</p>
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
                                {saving ? t('Saving deck…') : t('Save to My Decks')}
                            </button>
                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-line py-2 text-xs text-ink-muted hover:text-ink"
                            >
                                <RefreshCw className="h-3.5 w-3.5" />
                                {t('Adjust brief and rebuild')}
                            </button>
                        </div>
                    </aside>

                    <div className="min-w-0 space-y-10">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <p className="text-xs text-ink-faint">
                                    {t('Your deck · {totalCount}/100{value}', {
                                        totalCount,
                                        value:
                                            built.source === 'edhrec' && built.num_decks
                                                ? ` ${t('· from {value} EDHREC decks', { value: built.num_decks.toLocaleString(formatLocale()) })}`
                                                : '',
                                    })}
                                </p>
                                <h1 className="font-display text-3xl font-semibold text-ink">
                                    {t('Picked for {shortName}', { shortName: shortName(cardName(commander.name)) })}
                                </h1>
                                <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                                    {t(
                                        'Each card shows how often {shortName} decks run it and its synergy. Remove anything you don’t want; the gap shows on the counter.',
                                        { shortName: shortName(cardName(commander.name)) },
                                    )}
                                </p>
                            </div>
                            <Segmented
                                options={
                                    [
                                        ['sections', t('Cards')],
                                        ['list', t('List')],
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
                                        {t('{reduce} in deck · {text}', {
                                            reduce: section.items.reduce((s, e) => s + e.quantity, 0),
                                            text: section.text,
                                        })}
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
                                                        alt={cardName(e.card.name)}
                                                        className="aspect-[63/88] w-full object-cover"
                                                    />
                                                    {e.quantity > 1 && (
                                                        <span className="absolute bottom-2 left-2 rounded-full bg-void/90 px-2 py-0.5 text-xs font-bold text-ink">
                                                            ×{e.quantity}
                                                        </span>
                                                    )}
                                                    {e.game_changer && (
                                                        <span className="absolute top-2 left-2 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                                                            {t('GC')}
                                                        </span>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => removeEntry(e.card.id)}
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
                                                    {e.synergy != null && (
                                                        <span className={e.synergy > 0 ? 'text-violet-300' : ''}>
                                                            {e.synergy > 0
                                                                ? t('+{value} syn', {
                                                                      value: Math.round(e.synergy * 100),
                                                                  })
                                                                : t('{value} syn', {
                                                                      value: Math.round(e.synergy * 100),
                                                                  })}
                                                        </span>
                                                    )}
                                                    {e.inclusion != null &&
                                                        ` ${t('· in {value}%', { value: Math.round(e.inclusion * 100) })}`}
                                                    {e.synergy == null &&
                                                        e.inclusion == null &&
                                                        t(e.category ?? e.role)}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="divide-y divide-line rounded-xl border border-line">
                                        {section.items.map((e) => (
                                            <div
                                                key={e.card.id}
                                                className="group flex items-center gap-3 px-3 py-1.5 text-sm"
                                            >
                                                <span className="w-6 text-right text-ink-faint tabular-nums">
                                                    {e.quantity}
                                                </span>
                                                <span className="flex-1 truncate text-ink">
                                                    {cardName(e.card.name)}
                                                </span>
                                                {e.game_changer && (
                                                    <span className="text-[10px] font-bold text-amber-400">
                                                        {t('GC')}
                                                    </span>
                                                )}
                                                <span className="w-20 text-right text-xs text-ink-faint">
                                                    {e.inclusion != null
                                                        ? `${Math.round(e.inclusion * 100)}%`
                                                        : t(e.role)}
                                                </span>
                                                <span className="w-16 text-right text-xs text-ink-faint">
                                                    {e.card.mana_cost}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => removeEntry(e.card.id)}
                                                    className="text-ink-faint opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 hover:text-red-400"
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
