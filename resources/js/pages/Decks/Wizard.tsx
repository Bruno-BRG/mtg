import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Check, ChevronRight, FileText, Layers, Loader2, RefreshCw, Search, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { ProxyCard } from '../../components/ProxyCard';
import { WaveformSlider } from '../../components/WaveformSlider';
import { api, errorMessage } from '../../lib/api';
import { catalogImageUrl } from '../../lib/cardArt';
import { usePageTitle } from '../../lib/useApi';
import { useSession } from '../../lib/session';
import type { Card, Deck } from '../../types/mtg';

const STRATEGIES = [
    { id: 'artifacts', label: 'Artifacts', q: 'o:artifact' },
    { id: 'tokens', label: 'Tokens', q: 'o:"create" o:token' },
    { id: 'spellslinger', label: 'Spellslinger', q: '(t:instant or t:sorcery)' },
    { id: 'blink', label: 'Blink', q: 'o:exile o:"return" o:battlefield' },
    { id: 'voltron', label: 'Voltron', q: '(t:equipment or t:aura)' },
    { id: 'aristocrats', label: 'Aristocrats', q: 'o:sacrifice o:dies' },
    { id: 'lifegain', label: 'Lifegain', q: 'o:"gain" o:life' },
    { id: 'ramp', label: 'Big Mana / Ramp', q: 'o:"add {"' },
    { id: 'graveyard', label: 'Graveyard', q: 'o:graveyard' },
    { id: 'aggro', label: 'Aggro / Combat', q: 't:creature (o:haste or o:combat)' },
    { id: 'control', label: 'Control', q: '(o:"counter target" or o:"destroy target")' },
    { id: 'combo', label: 'Combo / Value', q: 'o:"draw a card"' },
] as const;

const BASIC_BY_COLOR: Record<string, string> = {
    W: 'Plains',
    U: 'Island',
    B: 'Swamp',
    R: 'Mountain',
    G: 'Forest',
};

interface BuiltEntry {
    card: Card;
    quantity: number;
    role: 'Synergy' | 'Ramp' | 'Card Draw' | 'Removal' | 'Board Wipes' | 'Lands';
}

function idClause(colorIdentity: string): string {
    const letters = (colorIdentity || '')
        .toUpperCase()
        .replace(/[^WUBRG]/g, '')
        .split('');
    if (letters.length === 0) return 'id<=c';
    return `id<=${[...new Set(letters)].join('')}`;
}

export default function DeckWizard() {
    usePageTitle('Deck Wizard — ManaForge');
    const navigate = useNavigate();
    const { showToast } = useSession();

    const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
    const [search, setSearch] = useState('');
    const [trendTab, setTrendTab] = useState<'trending' | 'new' | 'classic'>('trending');
    const [commanders, setCommanders] = useState<Card[]>([]);
    const [loadingCommanders, setLoadingCommanders] = useState(true);
    const [commander, setCommander] = useState<Card | null>(null);

    // Step 2: Brief
    const [deckName, setDeckName] = useState('');
    const [strategy, setStrategy] = useState<string>('artifacts');
    const [winPlan, setWinPlan] = useState<'Combat' | 'Combo' | 'Control'>('Combat');
    const [paceVal, setPaceVal] = useState<number>(2); // 1=Aggro, 2=Midrange, 3=Control
    const [presenceVal, setPresenceVal] = useState<number>(2); // 1=Low-key, 2=Straight up, 3=Archenemy
    const [bracket, setBracket] = useState<number>(3);
    const [budgetVal, setBudgetVal] = useState<number>(3); // 1=$50, 2=$150, 3=$500, 4=$2000, 5=Unlimited
    const [manaBaseVal, setManaBaseVal] = useState<number>(3); // 1=Basics, 2=Budget, 3=Balanced, 4=Optimized
    const [landCount, setLandCount] = useState<number>(36);
    const [rampTarget, setRampTarget] = useState<number>(12);
    const [drawTarget, setDrawTarget] = useState<number>(10);
    const [removalTarget, setRemovalTarget] = useState<number>(8);
    const [wipeTarget, setWipeTarget] = useState<number>(3);
    const pace = paceVal === 1 ? 'Aggro' : paceVal === 3 ? 'Control' : 'Midrange';
    const presenceLabel = presenceVal === 1 ? 'Low-key' : presenceVal === 3 ? 'Archenemy' : 'Straight up';
    const budgetLabels = ['Budget', 'Casual', 'Focused', 'Collector', 'Unlimited'];
    const budgetDetails = ['up to ~$50', 'up to ~$150', 'up to ~$500', 'up to ~$2,000', 'no ceiling'];
    const manaBaseLabels = ['Basics', 'Budget', 'Balanced', 'Optimized'];
    const manaBaseDetails = ['Mostly basics', 'Guildgates & tapped duals', 'Shocks & pain lands', 'Fetches, shocks, triomes'];

    // Step 3: Built deck
    const [building, setBuilding] = useState(false);
    const [saving, setSaving] = useState(false);
    const [entries, setEntries] = useState<BuiltEntry[]>([]);

    // Fetch trending or searched commanders
    useEffect(() => {
        let cancelled = false;
        setLoadingCommanders(true);
        const defaultQuery =
            trendTab === 'new' ? 'Legendary' : trendTab === 'classic' ? 'Dragon' : 'Legendary';
        const q = search.trim() ? search.trim() : defaultQuery;
        const timer = window.setTimeout(() => {
            api.get<{ data: Card[] }>(`/api/cards/search?q=${encodeURIComponent(q)}&per_page=40`)
                .then((res) => {
                    if (cancelled) return;
                    const raw = res.data ?? [];
                    const onlyCommanders = raw.filter((c) => {
                        const t = c.type_line.toLowerCase();
                        const o = (c.oracle_text ?? '').toLowerCase();
                        return (t.includes('legendary') && t.includes('creature')) || o.includes('can be your commander');
                    });
                    setCommanders((onlyCommanders.length > 0 ? onlyCommanders : raw).slice(0, 24));
                })
                .catch(() => {
                    if (!cancelled) setCommanders([]);
                })
                .finally(() => {
                    if (!cancelled) setLoadingCommanders(false);
                });
        }, search.trim() ? 220 : 0);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [search, trendTab]);

    function pickCommander(card: Card) {
        setCommander(card);
        const stratLabel = STRATEGIES.find((s) => s.id === strategy)?.label ?? 'Commander';
        const shortName = card.name.split(',')[0].trim();
        setDeckName(`${shortName} · ${stratLabel}`);
        setStep(2);
    }

    async function fetchBucket(query: string, limit: number): Promise<Card[]> {
        try {
            const res = await api.get<{ data: Card[] }>(
                `/api/cards/search?q=${encodeURIComponent(query)}&per_page=${limit}`,
            );
            return res.data ?? [];
        } catch {
            return [];
        }
    }

    async function buildDeck() {
        if (!commander) return;
        setBuilding(true);
        try {
            const id = idClause(commander.color_identity);
            const stratObj = STRATEGIES.find((s) => s.id === strategy) ?? STRATEGIES[0];
            const paceClause = pace === 'Aggro' ? 'mv<=4' : pace === 'Control' ? 'mv<=6' : 'mv<=5';

            const [rampCards, drawCards, removalCards, wipeCards, synergyCards, landCards, basicCards] =
                await Promise.all([
                    fetchBucket(`${id} -t:land (o:"add {" or o:"search your library for a basic land") mv<=4`, rampTarget + 12),
                    fetchBucket(`${id} -t:land o:"draw" mv<=5`, drawTarget + 12),
                    fetchBucket(`${id} -t:land (o:"destroy target" or o:"exile target" or o:"counter target") mv<=4`, removalTarget + 12),
                    fetchBucket(`${id} -t:land (o:"destroy all" or o:"exile all" or o:"return all")`, wipeTarget + 8),
                    fetchBucket(`${id} -t:land ${stratObj.q} ${paceClause}`, 50),
                    fetchBucket(`${id} t:land -t:basic`, Math.min(20, landCount)),
                    fetchBucket(`t:basic t:land`, 12),
                ]);

            const used = new Set<string>([commander.name.toLowerCase()]);
            const picked: BuiltEntry[] = [];

            const take = (pool: Card[], max: number, role: BuiltEntry['role']) => {
                let count = 0;
                for (const c of pool) {
                    if (count >= max) break;
                    const key = c.name.toLowerCase();
                    if (used.has(key)) continue;
                    used.add(key);
                    picked.push({ card: c, quantity: 1, role });
                    count++;
                }
            };

            take(rampCards, rampTarget, 'Ramp');
            take(drawCards, drawTarget, 'Card Draw');
            take(removalCards, removalTarget, 'Removal');
            take(wipeCards, wipeTarget, 'Board Wipes');

            const nonlandBudget = 99 - landCount;
            const synergyNeeded = Math.max(0, nonlandBudget - picked.length);
            take(synergyCards, synergyNeeded, 'Synergy');

            // Nonbasic lands up to half the land base
            const nonbasicTarget = Math.min(Math.floor(landCount * 0.45), landCards.length);
            take(landCards, nonbasicTarget, 'Lands');

            // Fill remaining slots to 99 with matching Basic Lands
            const remaining = Math.max(0, 99 - picked.length);
            const colors = (commander.color_identity || '')
                .toUpperCase()
                .replace(/[^WUBRG]/g, '')
                .split('');
            const uniqueColors = [...new Set(colors)];
            const basicNames =
                uniqueColors.length > 0 ? uniqueColors.map((c) => BASIC_BY_COLOR[c]).filter(Boolean) : ['Wastes'];

            if (remaining > 0) {
                const perBasic = Math.floor(remaining / basicNames.length);
                let extra = remaining % basicNames.length;
                for (const bName of basicNames) {
                    const qty = perBasic + (extra > 0 ? 1 : 0);
                    if (extra > 0) extra--;
                    if (qty <= 0) continue;
                    const found = basicCards.find((c) => c.name.toLowerCase() === bName.toLowerCase());
                    if (found) {
                        picked.push({ card: found, quantity: qty, role: 'Lands' });
                    }
                }
            }

            setEntries(picked);
            setStep(3);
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
                description: `Built with Deck Wizard · ${pace} · Bracket ${bracket}`,
            });
            const deckId = created.deck.id;

            // Add commander first
            await api.post(`/api/decks/${deckId}/cards`, {
                card_id: commander.id,
                quantity: 1,
                zone: 'commander',
            });

            // Add all 99 cards in small parallel batches
            const batchSize = 8;
            for (let i = 0; i < entries.length; i += batchSize) {
                const slice = entries.slice(i, i + batchSize);
                await Promise.all(
                    slice.map((entry) =>
                        api
                            .post(`/api/decks/${deckId}/cards`, {
                                card_id: entry.card.id,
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

    const totalCount = useMemo(
        () => (commander ? 1 : 0) + entries.reduce((s, e) => s + e.quantity, 0),
        [commander, entries],
    );

    const groupedEntries = useMemo(() => {
        const order: BuiltEntry['role'][] = ['Synergy', 'Ramp', 'Card Draw', 'Removal', 'Board Wipes', 'Lands'];
        return order
            .map((role) => ({
                role,
                items: entries.filter((e) => e.role === role),
                count: entries.filter((e) => e.role === role).reduce((s, e) => s + e.quantity, 0),
            }))
            .filter((g) => g.items.length > 0);
    }, [entries]);

    const curve = useMemo(() => {
        const buckets = [0, 0, 0, 0, 0, 0, 0];
        for (const e of entries) {
            if (e.card.type_line.toLowerCase().includes('land')) continue;
            const mv = Math.min(6, Math.max(0, Math.round(e.card.cmc ?? 0)));
            buckets[mv] += e.quantity;
        }
        return buckets;
    }, [entries]);
    const maxCurve = Math.max(1, ...curve);

    return (
        <AppLayout>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    {step === 0 ? (
                        <Link
                            to="/decks"
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-line-strong hover:text-ink"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            My Decks
                        </Link>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setStep(step === 1 ? 0 : step === 2 ? 1 : 2)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1 px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-line-strong hover:text-ink"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            {step === 1 ? 'Create a deck' : step === 2 ? 'Commander' : 'Wizard'}
                        </button>
                    )}
                    {step === 0 && <h1 className="font-display text-2xl tracking-wide text-ink">Create a deck</h1>}
                </div>

                {/* Step indicator (shown once inside the Wizard) */}
                {step > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                        {[
                            { n: 1 as const, label: '1 · Commander' },
                            { n: 2 as const, label: '2 · Wizard' },
                            { n: 3 as const, label: '3 · Your Deck' },
                        ].map((s) => (
                            <button
                                key={s.n}
                                type="button"
                                disabled={s.n > step && !(s.n === 2 && commander)}
                                onClick={() => {
                                    if (s.n === 1 || (s.n === 2 && commander) || (s.n === 3 && entries.length > 0)) {
                                        setStep(s.n);
                                    }
                                }}
                                className={`rounded-full border px-3 py-1 font-semibold transition ${
                                    step === s.n
                                        ? 'border-gold bg-gold-dim text-gold-soft'
                                        : 'border-line bg-surface-1 text-ink-faint disabled:opacity-40'
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* STEP 0: CREATE A DECK LANDING */}
            {step === 0 && (
                <div className="space-y-8">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
                        <div className="rune-frame relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-xl border border-line bg-surface-1/90 p-6">
                            {commanders.length >= 3 && (
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-4 top-3 grid grid-cols-3 gap-3 opacity-80"
                                >
                                    {commanders.slice(0, 3).map((c) => {
                                        const art = catalogImageUrl(c.scryfall_id, 'art_crop');
                                        return (
                                            <div
                                                key={c.id}
                                                className="aspect-[5/6] overflow-hidden rounded-lg border border-white/10 bg-void shadow-xl"
                                            >
                                                {art && (
                                                    <img
                                                        src={art}
                                                        alt=""
                                                        className="h-full w-full object-cover object-top"
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-1 via-surface-1/85 to-transparent"
                            />
                            <div className="relative z-10 flex flex-col items-start gap-3">
                                <h2 className="font-display text-2xl font-semibold tracking-wide text-ink">
                                    Build with the Wizard
                                </h2>
                                <p className="max-w-md text-xs text-ink-muted">
                                    Pick a commander and set your brief. You get a full 100-card deck tuned to your playstyle, bracket, and role sliders.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="btn-primary mt-1 inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold shadow-[0_4px_20px_rgba(217,178,106,0.3)]"
                                >
                                    <Wand2 className="h-3.5 w-3.5" />
                                    Start the Wizard
                                </button>
                            </div>
                        </div>

                        <div className="rune-frame flex flex-col justify-between rounded-xl border border-line bg-surface-1/90 p-6">
                            <div>
                                <h2 className="font-display text-lg font-semibold tracking-wide text-ink">
                                    Start blank
                                </h2>
                                <div className="mt-4 divide-y divide-line">
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="group flex w-full items-center gap-3 py-3 text-left transition hover:text-gold-soft"
                                    >
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-gold">
                                            <Sparkles className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-xs font-semibold text-ink group-hover:text-gold-soft">
                                                Choose a commander
                                            </span>
                                            <span className="block text-[11px] text-ink-faint">
                                                Pick any legendary creature and customize the 99
                                            </span>
                                        </span>
                                        <ChevronRight className="h-4 w-4 text-ink-faint group-hover:text-gold" />
                                    </button>
                                    <Link
                                        to="/decks"
                                        className="group flex w-full items-center gap-3 py-3 text-left transition hover:text-gold-soft"
                                    >
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-gold">
                                            <FileText className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-xs font-semibold text-ink group-hover:text-gold-soft">
                                                Paste or import a list
                                            </span>
                                            <span className="block text-[11px] text-ink-faint">
                                                Moxfield, Archidekt, or plain text
                                            </span>
                                        </span>
                                        <ChevronRight className="h-4 w-4 text-ink-faint group-hover:text-gold" />
                                    </Link>
                                    <Link
                                        to="/cards"
                                        className="group flex w-full items-center gap-3 py-3 text-left transition hover:text-gold-soft"
                                    >
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-gold">
                                            <Layers className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-xs font-semibold text-ink group-hover:text-gold-soft">
                                                Browse the card catalog
                                            </span>
                                            <span className="block text-[11px] text-ink-faint">
                                                Search all cards with Scryfall syntax
                                            </span>
                                        </span>
                                        <ChevronRight className="h-4 w-4 text-ink-faint group-hover:text-gold" />
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Trending Commanders on the main Create a Deck screen */}
                    <div>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <h3 className="font-display text-sm font-semibold tracking-wide text-ink">
                                    Trending commanders
                                </h3>
                                {loadingCommanders && <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />}
                            </div>
                            <div className="flex rounded-full border border-line bg-surface-1 p-0.5 text-xs">
                                {(
                                    [
                                        ['trending', 'Top trending'],
                                        ['new', 'New'],
                                        ['classic', 'Classic'],
                                    ] as const
                                ).map(([id, label]) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => setTrendTab(id)}
                                        className={`rounded-full px-3 py-1 font-medium transition ${
                                            trendTab === id
                                                ? 'bg-gold-dim font-semibold text-gold-soft'
                                                : 'text-ink-muted hover:text-ink'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                            {commanders.slice(0, 12).map((card, idx) => {
                                const art = catalogImageUrl(card.scryfall_id, 'art_crop');
                                return (
                                    <button
                                        key={card.id}
                                        type="button"
                                        onClick={() => pickCommander(card)}
                                        className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface-1/90 text-left transition hover:-translate-y-0.5 hover:border-gold"
                                    >
                                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-void">
                                            {art && (
                                                <img
                                                    src={art}
                                                    alt={card.name}
                                                    loading="lazy"
                                                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                                                />
                                            )}
                                            <span className="absolute top-1.5 right-1.5 rounded bg-void/85 px-1.5 py-0.5 text-[10px] font-bold text-gold-soft tabular-nums backdrop-blur-xs">
                                                #{idx + 1}
                                            </span>
                                        </div>
                                        <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5">
                                            <p className="line-clamp-2 text-xs font-semibold text-ink group-hover:text-gold-soft">
                                                {card.name}
                                            </p>
                                            <ColorIdentityPips identity={card.color_identity} size="xs" />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* STEP 1: WHO LEADS THE DECK? */}
            {step === 1 && (
                <div className="mx-auto max-w-4xl space-y-6">
                    <div>
                        <h1 className="font-display text-3xl font-semibold tracking-wide text-ink">
                            Who leads the deck?
                        </h1>
                        <p className="mt-1 text-xs text-ink-muted">
                            Search by commander name, colors (e.g. <code className="text-gold-soft">id:ur</code>), or type.
                        </p>
                    </div>

                    {/* Search bar */}
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                        <input
                            id="wizard-commander-search"
                            type="text"
                            autoFocus
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Commander, colours, theme…"
                            className="w-full rounded-lg border border-gold/60 bg-surface-1/95 py-3.5 pr-4 pl-11 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                        />
                    </div>

                    {/* Ranked Trending Commanders */}
                    <div>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <h3 className="font-display text-sm font-semibold tracking-wide text-ink">
                                    {search.trim() ? 'Matching Commanders' : 'Trending Commanders'}
                                </h3>
                                {loadingCommanders && <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />}
                            </div>
                            {!search.trim() && (
                                <div className="flex rounded-full border border-line bg-surface-1 p-0.5 text-xs">
                                    {(
                                        [
                                            ['trending', 'Top trending'],
                                            ['new', 'New'],
                                            ['classic', 'Classic'],
                                        ] as const
                                    ).map(([id, label]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            onClick={() => setTrendTab(id)}
                                            className={`rounded-full px-3 py-1 font-medium transition ${
                                                trendTab === id
                                                    ? 'bg-gold-dim font-semibold text-gold-soft'
                                                    : 'text-ink-muted hover:text-ink'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        {search.trim() ? (
                            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface-1/90">
                                {commanders.length === 0 && !loadingCommanders ? (
                                    <p className="p-6 text-center text-xs text-ink-faint">
                                        No commanders found for &ldquo;{search}&rdquo;.
                                    </p>
                                ) : (
                                    commanders.map((card) => {
                                        const art = catalogImageUrl(card.scryfall_id, 'art_crop');
                                        return (
                                            <button
                                                key={card.id}
                                                type="button"
                                                onClick={() => pickCommander(card)}
                                                className="group flex w-full items-center gap-3.5 px-4 py-2.5 text-left transition hover:bg-surface-2"
                                            >
                                                <div className="h-12 w-9 shrink-0 overflow-hidden rounded border border-line bg-void">
                                                    {art && (
                                                        <img
                                                            src={art}
                                                            alt=""
                                                            loading="lazy"
                                                            className="h-full w-full object-cover"
                                                        />
                                                    )}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold text-ink group-hover:text-gold-soft">
                                                        {card.name}
                                                    </p>
                                                    <p className="truncate text-xs text-ink-faint">{card.type_line}</p>
                                                </div>
                                                <ColorIdentityPips identity={card.color_identity} size="xs" />
                                                <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint group-hover:text-gold" />
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                                {commanders.map((card, idx) => {
                                    const art = catalogImageUrl(card.scryfall_id, 'art_crop');
                                    return (
                                        <button
                                            key={card.id}
                                            type="button"
                                            onClick={() => pickCommander(card)}
                                            className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface-1/90 text-left transition hover:-translate-y-0.5 hover:border-gold"
                                        >
                                            <div className="relative aspect-[4/3] w-full overflow-hidden bg-void">
                                                {art && (
                                                    <img
                                                        src={art}
                                                        alt={card.name}
                                                        loading="lazy"
                                                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                                                    />
                                                )}
                                                <span className="absolute top-1.5 right-1.5 rounded bg-void/85 px-1.5 py-0.5 text-[10px] font-bold text-gold-soft tabular-nums backdrop-blur-xs">
                                                    #{idx + 1}
                                                </span>
                                            </div>
                                            <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5">
                                                <p className="line-clamp-2 text-xs font-semibold text-ink group-hover:text-gold-soft">
                                                    {card.name}
                                                </p>
                                                <ColorIdentityPips identity={card.color_identity} size="xs" />
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* STEP 2: CONFIGURE BRIEF */}
            {step === 2 && commander && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                    <div className="flex flex-col items-center gap-3 rounded-lg border border-line bg-surface-1/85 p-4">
                        <ProxyCard card={commander} size="md" interactive={false} className="!w-[216px]" />
                        <div className="w-full text-center">
                            <p className="font-display text-sm font-semibold text-ink">{commander.name}</p>
                            <div className="mt-1 flex justify-center">
                                <ColorIdentityPips identity={commander.color_identity} size="sm" />
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="btn-secondary w-full rounded py-1.5 text-xs font-medium"
                        >
                            Change commander
                        </button>
                    </div>

                    <div className="space-y-6 rounded-lg border border-line bg-surface-1/85 p-6">
                        <div>
                            <label className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink-faint">
                                Deck Name
                            </label>
                            <input
                                type="text"
                                value={deckName}
                                onChange={(e) => setDeckName(e.target.value)}
                                className="w-full rounded-md border border-line bg-void px-3.5 py-2 text-sm font-semibold text-ink focus:border-gold focus:outline-none"
                            />
                        </div>

                        <div>
                            <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-ink-faint">
                                Primary Strategy
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {STRATEGIES.map((s) => (
                                    <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => {
                                            setStrategy(s.id);
                                            const shortName = commander.name.split(',')[0].trim();
                                            setDeckName(`${shortName} · ${s.label}`);
                                        }}
                                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                            strategy === s.id
                                                ? 'border-gold bg-gold-dim text-gold-soft'
                                                : 'border-line bg-surface-2 text-ink-muted hover:text-ink'
                                        }`}
                                    >
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Playstyle: Pace, Table Presence, Win Plan */}
                        <div className="border-t border-line pt-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-faint">
                                        Playstyle
                                    </p>
                                    <p className="text-[11px] text-ink-faint">
                                        Sets the mana curve, interaction, and win condition
                                    </p>
                                </div>
                                <div className="flex items-center gap-1 rounded-full border border-line bg-void p-0.5 text-xs">
                                    {(['Combat', 'Combo', 'Control'] as const).map((wp) => (
                                        <button
                                            key={wp}
                                            type="button"
                                            onClick={() => setWinPlan(wp)}
                                            className={`rounded-full px-3 py-1 font-semibold transition ${
                                                winPlan === wp
                                                    ? 'bg-gold-dim text-gold-soft'
                                                    : 'text-ink-muted hover:text-ink'
                                            }`}
                                        >
                                            {wp}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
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
                                    valueLabel={presenceLabel}
                                    accentColor="#94a3b8"
                                    trackGradient="linear-gradient(90deg, #eab308, #94a3b8, #ef4444)"
                                    onChange={setPresenceVal}
                                />
                            </div>
                        </div>

                        {/* Bracket */}
                        <div className="border-t border-line pt-5">
                            <WaveformSlider
                                label="Bracket"
                                subtitle="Your target power level. Adjusts staples and interaction density."
                                value={bracket}
                                min={1}
                                max={5}
                                valueLabel={`Bracket ${bracket}`}
                                valueDetail={
                                    bracket === 1
                                        ? 'Exhibition'
                                        : bracket === 2
                                          ? 'Core'
                                          : bracket === 3
                                            ? 'Upgraded'
                                            : bracket === 4
                                              ? 'Optimized'
                                              : 'cEDH'
                                }
                                accentColor="#60a5fa"
                                trackGradient="linear-gradient(90deg, #2dd4bf, #60a5fa, #a855f7, #f97316)"
                                onChange={setBracket}
                            />
                        </div>

                        {/* Budget & Mana Base */}
                        <div className="grid grid-cols-1 gap-6 border-t border-line pt-5 sm:grid-cols-2">
                            <WaveformSlider
                                label="Budget"
                                subtitle="Target price ceiling for the whole list."
                                value={budgetVal}
                                min={1}
                                max={5}
                                valueLabel={budgetLabels[budgetVal - 1]}
                                valueDetail={budgetDetails[budgetVal - 1]}
                                accentColor="#fbbf24"
                                trackGradient="linear-gradient(90deg, #34d399, #60a5fa, #c084fc, #fbbf24)"
                                onChange={setBudgetVal}
                            />
                            <WaveformSlider
                                label="Mana base"
                                subtitle="Land quality and fixing density."
                                value={manaBaseVal}
                                min={1}
                                max={4}
                                valueLabel={manaBaseLabels[manaBaseVal - 1]}
                                valueDetail={manaBaseDetails[manaBaseVal - 1]}
                                accentColor="#f59e0b"
                                trackGradient="linear-gradient(90deg, #94a3b8, #38bdf8, #fbbf24)"
                                onChange={setManaBaseVal}
                            />
                        </div>

                        {/* Blueprint Role Sliders */}
                        <div className="border-t border-line pt-5">
                            <p className="mb-4 text-xs font-bold uppercase tracking-[0.12em] text-ink-faint">
                                Deck Blueprint Sliders
                            </p>
                            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                <WaveformSlider
                                    label="Lands"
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
                                    min={6}
                                    max={18}
                                    valueLabel={`${rampTarget} cards`}
                                    accentColor="#4ade80"
                                    trackGradient="linear-gradient(90deg, #22c55e, #86efac)"
                                    onChange={setRampTarget}
                                />
                                <WaveformSlider
                                    label="Card Draw"
                                    value={drawTarget}
                                    min={6}
                                    max={16}
                                    valueLabel={`${drawTarget} cards`}
                                    accentColor="#38bdf8"
                                    trackGradient="linear-gradient(90deg, #0284c7, #7dd3fc)"
                                    onChange={setDrawTarget}
                                />
                                <WaveformSlider
                                    label="Removal"
                                    value={removalTarget}
                                    min={4}
                                    max={14}
                                    valueLabel={`${removalTarget} cards`}
                                    accentColor="#fb923c"
                                    trackGradient="linear-gradient(90deg, #ea580c, #fdba74)"
                                    onChange={setRemovalTarget}
                                />
                                <WaveformSlider
                                    label="Board Wipes"
                                    value={wipeTarget}
                                    min={0}
                                    max={6}
                                    valueLabel={`${wipeTarget} cards`}
                                    accentColor="#f87171"
                                    trackGradient="linear-gradient(90deg, #dc2626, #fca5a5)"
                                    onChange={setWipeTarget}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                type="button"
                                disabled={building}
                                onClick={() => void buildDeck()}
                                className="btn-primary inline-flex items-center gap-2 rounded-md px-6 py-2.5 text-sm font-bold"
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

            {/* STEP 3: REVIEW & SAVE */}
            {step === 3 && commander && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                    <aside className="flex flex-col gap-4 rounded-lg border border-line bg-surface-1/85 p-4 self-start sticky top-20">
                        <div className="flex items-center gap-3">
                            <div className="w-14 shrink-0">
                                <ProxyCard card={commander} size="xs" interactive={false} />
                            </div>
                            <div className="min-w-0">
                                <p className="truncate font-display text-sm font-semibold text-ink">{deckName}</p>
                                <p className="text-xs text-ink-muted">Bracket {bracket} · {pace}</p>
                            </div>
                        </div>

                        <div className="flex items-baseline justify-between border-y border-line py-2.5">
                            <span className="font-display text-2xl font-bold text-ink tabular-nums">
                                {totalCount} <span className="text-sm font-normal text-ink-faint">/ 100</span>
                            </span>
                            <span className="text-xs font-semibold text-ready">
                                {totalCount === 100 ? 'Complete' : `${100 - totalCount} left`}
                            </span>
                        </div>

                        {/* Mini Mana Curve */}
                        <div>
                            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                                Mana Curve
                            </p>
                            <div className="flex h-20 items-end gap-1.5">
                                {curve.map((count, mv) => (
                                    <div key={mv} className="flex flex-1 flex-col items-center gap-1">
                                        <span className="text-[10px] text-ink-faint tabular-nums">{count}</span>
                                        <div
                                            className="w-full rounded-t bg-gold/75"
                                            style={{ height: `${Math.max(4, (count / maxCurve) * 48)}px` }}
                                        />
                                        <span className="text-[10px] text-ink-muted">{mv === 6 ? '6+' : mv}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => void saveToMyDecks()}
                            className="btn-primary flex w-full items-center justify-center gap-2 rounded-md py-2.5 text-sm font-bold"
                        >
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                            {saving ? 'Saving deck…' : 'Save to My Decks'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setStep(2)}
                            className="btn-secondary flex w-full items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Adjust Brief & Rebuild
                        </button>
                    </aside>

                    <div className="space-y-6">
                        {groupedEntries.map((group) => (
                            <section key={group.role} className="rounded-lg border border-line bg-surface-1/80 p-4">
                                <div className="mb-3 flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 font-display text-base text-gold-soft">
                                        <Sparkles className="h-4 w-4" />
                                        {group.role}
                                    </h3>
                                    <span className="text-xs font-semibold text-ink-faint tabular-nums">
                                        {group.count} cards
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                                    {group.items.map((entry) => (
                                        <div key={entry.card.id} className="group relative flex flex-col gap-1">
                                            <ProxyCard
                                                card={entry.card}
                                                size="sm"
                                                interactive={false}
                                                quantityBadge={entry.quantity}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEntries((prev) =>
                                                        prev.filter((e) => e.card.id !== entry.card.id),
                                                    )
                                                }
                                                title={`Remove ${entry.card.name}`}
                                                className="absolute top-1.5 right-1.5 z-30 rounded bg-void/90 p-1 text-ink-muted opacity-0 transition group-hover:opacity-100 hover:text-danger"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
