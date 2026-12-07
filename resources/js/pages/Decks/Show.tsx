import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
    ArrowLeftRight,
    ChevronDown,
    Cog,
    Crown,
    FlaskConical,
    Gem,
    Layers,
    LayoutGrid,
    List,
    Mountain,
    Palette,
    Play,
    Plus,
    Search,
    CircleDashed,
    Swords,
    Target,
    Trash2,
    X,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { ProxyCard } from '../../components/ProxyCard';
import { TiltCard } from '../../components/TiltCard';
import { BracketGoalPanel } from '../../components/BracketGoalPanel';
import { DeckCompositionPanel } from '../../components/DeckCompositionPanel';
import { DeckProfilePanel, deckRevision } from '../../components/DeckProfilePanel';
import { DEFAULT_SUGGESTION_PREFERENCES } from '../../components/DeckTuningGoals';
import { deckStrategyCoverage } from '../../lib/bracketGoal';
import { ColorIdentityPips, ManaCost, ManaPip } from '../../components/ManaSymbols';
import { SleeveBack } from '../../components/SleeveBack';
import { BracketSummaryCard, DeckAnalyticsPanel } from '../../components/DeckAnalyticsPanel';
import { analyzeDeck, type DeckRole } from '../../lib/deckAnalytics';
import { FINISH_OPTIONS, PLAYMAT_OPTIONS, SLEEVE_OPTIONS } from '../../lib/cosmetics';
import { playmatStyle } from '../../lib/cosmeticArt';
import { DeckWizardPanel } from '../../components/DeckWizardPanel';
import { ConstructedTunePanel } from '../../components/ConstructedTunePanel';
import { ApiError, api, errorMessage } from '../../lib/api';
import { catalogImageUrl, fallBackToScryfallImage } from '../../lib/cardArt';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { useApi, usePageTitle } from '../../lib/useApi';
import ErrorPage from '../Error';
import type { Card, CardFinish, Deck, DeckCardWithCard, DeckDetail, DeckLegality, GameTable } from '../../types/mtg';

function renderOracleText(text: string): React.ReactNode {
    if (!text) return null;
    const parts = text.split(/(\{[^}]+\})/g);
    return parts.map((part, idx) => {
        if (part.startsWith('{') && part.endsWith('}')) {
            return (
                <span key={idx} className="inline-flex align-middle mx-0.5 -translate-y-[1px]">
                    <ManaPip symbol={part.slice(1, -1)} size="sm" />
                </span>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

const DECK_ZONES: DeckCardWithCard['zone'][] = ['commander', 'mainboard', 'sideboard', 'maybeboard'];

const isDeckZone = (value: string): value is DeckCardWithCard['zone'] => (DECK_ZONES as string[]).includes(value);

function getListGroupName(item: DeckCardWithCard, zoneFilter: string): string {
    if (item.zone === 'commander') return 'Commander';
    if (zoneFilter === 'all') {
        if (item.zone === 'sideboard') return 'Sideboard';
        if (item.zone === 'maybeboard') return 'Maybeboard';
    }
    const t = item.card.type_line.toLowerCase();
    if (t.includes('creature')) return 'Creatures';
    if (t.includes('planeswalker')) return 'Planeswalkers';
    if (t.includes('instant')) return 'Instants';
    if (t.includes('sorcery')) return 'Sorceries';
    if (t.includes('artifact')) return 'Artifacts';
    if (t.includes('enchantment')) return 'Enchantments';
    if (t.includes('land')) return 'Lands';
    return 'Other';
}

const LIST_GROUP_ORDER = [
    'Commander',
    'Creatures',
    'Planeswalkers',
    'Instants',
    'Sorceries',
    'Artifacts',
    'Enchantments',
    'Lands',
    'Other',
    'Sideboard',
    'Maybeboard',
];

const TYPE_ICONS: Record<string, LucideIcon> = {
    Commander: Crown,
    Creatures: Swords,
    Planeswalkers: CircleDashed,
    Instants: Zap,
    Sorceries: FlaskConical,
    Artifacts: Cog,
    Enchantments: Gem,
    Lands: Mountain,
};

const TYPE_ROWS = ['Creatures', 'Planeswalkers', 'Instants', 'Sorceries', 'Artifacts', 'Enchantments', 'Lands'].map(
    (name) => ({ name, icon: TYPE_ICONS[name] }),
);

const isLand = (item: DeckCardWithCard) => item.card.type_line.toLowerCase().includes('land');

const ROLE_LABELS: Record<DeckRole, string> = {
    lands: 'Lands',
    ramp: 'Ramp',
    draw: 'Card Draw',
    removal: 'Targeted Removal',
    wipes: 'Board Wipes',
    tutors: 'Tutors',
    counters: 'Counterspells',
};

/** Loads the deck named by the route. The view reloads it after each change. */
export default function DeckShow() {
    const { id = '' } = useParams();
    const detail = useApi<DeckDetail>(`/api/decks/${encodeURIComponent(id)}`);

    if (detail.error) {
        const notFound = detail.error instanceof ApiError && detail.error.status === 404;
        return (
            <ErrorPage
                status={notFound ? 404 : 500}
                message={notFound ? 'Deck not found' : errorMessage(detail.error, 'The deck could not be loaded.')}
            />
        );
    }
    if (!detail.data) {
        return (
            <AppLayout>
                <p className="py-16 text-center text-sm text-ink-muted">Loading deck…</p>
            </AppLayout>
        );
    }

    const { deck, cards, owner_name, can_edit, legality } = detail.data;
    return (
        <DeckView
            key={deck.id}
            deck={deck}
            cards={cards}
            ownerName={owner_name}
            canEdit={can_edit}
            legality={legality}
            reload={detail.reload}
        />
    );
}

interface DeckViewProps {
    deck: Deck;
    cards: DeckCardWithCard[];
    ownerName: string;
    canEdit: boolean;
    legality: DeckLegality | null;
    reload: () => void;
}

function DeckView({ deck, cards, ownerName, canEdit, legality, reload }: DeckViewProps) {
    usePageTitle(`${deck.name} — ManaForge`);
    const navigate = useNavigate();
    const { showToast } = useSession();

    /** Runs a change, then reloads the deck so the view shows what the server kept. */
    const mutate = (request: Promise<unknown>, after?: () => void) => {
        request
            .then(() => {
                after?.();
                reload();
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The change could not be saved.')));
    };
    const [cmcFilter, setCmcFilter] = useState<number | null>(null);
    const [roleFilter, setRoleFilter] = useState<DeckRole | null>(null);
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [filterText, setFilterText] = useState('');
    const [sortMode, setSortMode] = useState<'mv' | 'name'>('mv');
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
    const [viewMode, setViewMode] = useState<'grid' | 'curve' | 'list'>('grid');
    const [selectedItem, setSelectedItem] = useState<DeckCardWithCard | null>(null);
    const [showCosmetics, setShowCosmetics] = useState(false);
    const [pickingCommander, setPickingCommander] = useState(false);

    const analytics = useMemo(() => analyzeDeck(cards, deck.format), [cards, deck.format]);

    // Quick Scryfall Search to Add Cards
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<Card[]>([]);
    const [searching, setSearching] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [addZone, setAddZone] = useState<'mainboard' | 'commander' | 'sideboard'>('mainboard');

    const cosmeticsForm = useForm({
        name: deck.name,
        format: deck.format,
        description: deck.description,
        commander_name: deck.commander_name ?? '',
        sleeve_style: deck.sleeve_style,
        playmat_style: deck.playmat_style,
        is_public: deck.is_public,
    });

    const totalCards = useMemo(() => cards.reduce((acc, item) => acc + item.quantity, 0), [cards]);

    const manaCurve = useMemo(() => {
        const buckets = [0, 0, 0, 0, 0, 0, 0, 0];
        for (const item of cards) {
            if (item.card.type_line.toLowerCase().includes('land')) continue;
            const idx = Math.min(7, Math.max(0, Math.round(item.card.cmc)));
            buckets[idx] += item.quantity;
        }
        return buckets;
    }, [cards]);

    const maxCurve = Math.max(1, ...manaCurve);

    const typeCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const item of cards) {
            const group = getListGroupName(item, 'all');
            counts[group] = (counts[group] ?? 0) + item.quantity;
        }
        return counts;
    }, [cards]);

    const filteredCards = useMemo(() => {
        const needle = filterText.trim().toLowerCase();
        return cards.filter((item) => {
            if (typeFilter !== 'all' && getListGroupName(item, 'all') !== typeFilter) return false;
            if (cmcFilter !== null) {
                if (isLand(item)) return false;
                if (Math.min(7, Math.max(0, Math.round(item.card.cmc))) !== cmcFilter) return false;
            }
            if (roleFilter !== null && !(analytics.cardRoles[item.card.id] ?? []).includes(roleFilter)) return false;
            if (needle) {
                const haystack = `${item.card.name} ${item.card.type_line} ${item.card.oracle_text}`.toLowerCase();
                if (!haystack.includes(needle)) return false;
            }
            return true;
        });
    }, [cards, typeFilter, cmcFilter, roleFilter, filterText, analytics.cardRoles]);

    const groupedCards = useMemo(() => {
        const groups = new Map<string, DeckCardWithCard[]>();
        for (const item of filteredCards) {
            const group = getListGroupName(item, 'all');
            groups.set(group, [...(groups.get(group) ?? []), item]);
        }
        return LIST_GROUP_ORDER.filter((name) => groups.has(name)).map((name) => {
            const items = (groups.get(name) ?? [])
                .slice()
                .sort((a, b) =>
                    sortMode === 'mv' && a.card.cmc !== b.card.cmc
                        ? a.card.cmc - b.card.cmc
                        : a.card.name.localeCompare(b.card.name),
                );
            const qty = items.reduce((sum, i) => sum + i.quantity, 0);
            const spells = items.filter((i) => !isLand(i));
            const spellQty = spells.reduce((sum, i) => sum + i.quantity, 0);
            const avgMv = spellQty ? spells.reduce((sum, i) => sum + i.card.cmc * i.quantity, 0) / spellQty : 0;
            return { name, items, qty, avgMv };
        });
    }, [filteredCards, sortMode]);

    const toggleGroup = (name: string) =>
        setCollapsed((prev) => {
            const next = new Set(prev);
            if (next.has(name)) next.delete(name);
            else next.add(name);
            return next;
        });

    const commanderItem = cards.find((item) => item.zone === 'commander') ?? null;
    const [suggestionPreferences, setSuggestionPreferences] = useState(DEFAULT_SUGGESTION_PREFERENCES);
    const coverage = useMemo(() => deckStrategyCoverage(cards), [cards]);
    const commanderCandidates = cards.filter((item) => {
        const t = item.card.type_line.toLowerCase();
        const legendaryCreature = t.includes('legendary') && t.includes('creature');
        return (
            item.id !== commanderItem?.id &&
            (legendaryCreature || item.card.oracle_text.toLowerCase().includes('can be your commander'))
        );
    });

    const setCommander = (item: DeckCardWithCard) => {
        const demote = commanderItem
            ? api.patch(`/api/decks/${deck.id}/cards/${commanderItem.id}`, {
                  quantity: commanderItem.quantity,
                  zone: 'mainboard',
                  finish: commanderItem.finish,
              })
            : Promise.resolve();
        mutate(
            demote.then(() =>
                api.patch(`/api/decks/${deck.id}/cards/${item.id}`, {
                    quantity: item.quantity,
                    zone: 'commander',
                    finish: item.finish,
                }),
            ),
            () => setPickingCommander(false),
        );
    };
    const targetSize = analytics.isCommanderFormat ? 100 : 60;

    const handleSearchCards = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        setSearching(true);
        try {
            const body = await api.get<{ data: Card[] }>(
                `/api/cards/search?q=${encodeURIComponent(searchQuery)}&per_page=12`,
            );
            setSearchResults(body.data);
            setSearchOpen(true);
        } catch (failure) {
            showToast(errorMessage(failure, 'Card search failed.'));
        } finally {
            setSearching(false);
        }
    };

    const addCardToDeck = (card: Card) => {
        mutate(
            api.post(`/api/decks/${deck.id}/cards`, {
                scryfall_id: card.scryfall_id,
                quantity: 1,
                zone: addZone,
                finish: addZone === 'commander' ? 'foil' : 'standard',
            }),
        );
    };

    const updateCardFinish = (item: DeckCardWithCard, finish: CardFinish) => {
        mutate(
            api.patch(`/api/decks/${deck.id}/cards/${item.id}`, {
                quantity: item.quantity,
                zone: item.zone,
                finish,
            }),
            () => setSelectedItem({ ...item, finish }),
        );
    };

    const updateCardZone = (item: DeckCardWithCard, zone: DeckCardWithCard['zone']) => {
        mutate(
            api.patch(`/api/decks/${deck.id}/cards/${item.id}`, {
                quantity: item.quantity,
                zone,
                finish: item.finish,
            }),
            () => setSelectedItem({ ...item, zone }),
        );
    };

    const updateCardQty = (item: DeckCardWithCard, nextQty: number) => {
        if (nextQty <= 0) {
            mutate(api.del(`/api/decks/${deck.id}/cards/${item.id}`), () => {
                if (selectedItem?.id === item.id) setSelectedItem(null);
            });
            return;
        }
        mutate(
            api.patch(`/api/decks/${deck.id}/cards/${item.id}`, {
                quantity: nextQty,
                zone: item.zone,
                finish: item.finish,
            }),
            () => {
                if (selectedItem?.id === item.id) setSelectedItem({ ...item, quantity: nextQty });
            },
        );
    };

    const launchPlaytest = () => {
        api.post<{ table: GameTable }>('/api/tables', { name: `Playtest • ${deck.name}`, format: deck.format })
            .then(({ table }) => navigate(`/tables/${table.code}`, { state: { playerDeckId: deck.id } }))
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The table could not be created.')));
    };

    const deleteDeck = () => {
        if (!window.confirm(`Delete "${deck.name}" and all of its cards? This cannot be undone.`)) return;
        api.del(`/api/decks/${deck.id}`)
            .then(() => navigate('/decks'))
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The deck could not be deleted.')));
    };

    const saveCosmetics = (e: React.FormEvent) => {
        e.preventDefault();
        const { name, format, description, sleeve_style, playmat_style, is_public } = cosmeticsForm.data;
        void cosmeticsForm.patch(`/api/decks/${deck.id}`, {
            body: { name, format, description, sleeve_style, playmat_style, is_public },
            onSuccess: () => {
                setShowCosmetics(false);
                reload();
            },
        });
    };

    const featuredCard = useMemo(() => {
        const commander = cards.find((item) => item.zone === 'commander' && item.card.scryfall_id);
        if (commander) return commander;

        const rarityRank: Record<string, number> = {
            mythic: 4,
            rare: 3,
            uncommon: 2,
            common: 1,
        };

        let best: DeckCardWithCard | null = null;
        let bestScore = -1;

        for (const item of cards) {
            if (!item.card.scryfall_id) continue;
            const rank = rarityRank[item.card.rarity?.toLowerCase() ?? ''] ?? 0;
            const isNonLand = item.card.type_line.toLowerCase().includes('land') ? 0 : 1;
            const score = rank * 100 + isNonLand * 10 + Math.min(9, Math.round(item.card.cmc));
            if (score > bestScore) {
                best = item;
                bestScore = score;
            }
        }
        return best;
    }, [cards]);

    const showcaseItem = commanderItem ?? featuredCard;

    const hasActiveFilters =
        cmcFilter !== null || roleFilter !== null || typeFilter !== 'all' || filterText.trim() !== '';

    return (
        <AppLayout backdropArt={featuredCard ? catalogImageUrl(featuredCard.card.scryfall_id, 'art_crop') : null}>
            <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
                <div className="min-w-0">
                    <h1 className="font-display text-4xl font-medium uppercase leading-tight tracking-[0.06em] text-ink [overflow-wrap:anywhere]">
                        {deck.name}
                    </h1>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-muted">
                        <ColorIdentityPips identity={deck.color_identity} size="sm" />
                        <span>by {ownerName}</span>
                        <span className="text-ink-faint">·</span>
                        <span className="capitalize">{deck.format}</span>
                        <span className="text-ink-faint">·</span>
                        <span className="tabular-nums">
                            {totalCards} {totalCards === 1 ? 'card' : 'cards'}
                        </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                            href="#bracket-goal"
                            className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-1/80 px-3 py-1 text-sm font-medium text-ink transition-colors hover:border-gold"
                        >
                            <span
                                className={`h-2 w-2 rounded-full ${analytics.bracket >= 4 ? 'bg-danger' : 'bg-gold'}`}
                            />
                            Bracket {analytics.bracketRoman} · {analytics.bracketLabel}
                        </a>
                        {analytics.gameChangers.length > 0 && (
                            <span className="chip border-gold/40 text-gold-soft">
                                GC {analytics.gameChangers.length}
                            </span>
                        )}
                        {legality && (
                            <span
                                className={`chip ${legality.legal ? 'border-ready/40 text-ready' : 'border-danger/40 text-danger'}`}
                            >
                                {legality.legal
                                    ? `Legal ${deck.format}`
                                    : `${legality.problems.length} rule ${legality.problems.length === 1 ? 'problem' : 'problems'}`}
                            </span>
                        )}
                    </div>
                    {legality && !legality.legal && (
                        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-danger" aria-label="Rule problems">
                            {legality.problems.map((problem, index) => (
                                <li key={index}>{problem}</li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {canEdit && (
                        <button
                            type="button"
                            onClick={() => setShowCosmetics(!showCosmetics)}
                            className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-1/80 px-4 py-2 text-sm text-ink transition-colors hover:border-ink-faint"
                        >
                            <Palette className="h-4 w-4" strokeWidth={1.75} />
                            Sleeves &amp; playmat
                        </button>
                    )}
                    {canEdit && (
                        <button
                            type="button"
                            onClick={deleteDeck}
                            className="inline-flex items-center gap-2 rounded-full border border-[#ef4444]/40 bg-[#ef4444]/10 px-4 py-2 text-sm font-medium text-[#f87171] transition-colors hover:bg-[#ef4444]/20"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete deck
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={launchPlaytest}
                        className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-1/80 px-4 py-2 text-sm text-ink transition-colors hover:border-ink-faint"
                    >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Playtest
                    </button>
                    <a
                        href="#bracket-goal"
                        className="btn-primary inline-flex items-center gap-2 rounded px-5 py-2 text-sm font-semibold"
                    >
                        <Target className="h-4 w-4" strokeWidth={2} />
                        Tune deck
                    </a>
                </div>
            </header>

            {/* Optional Deck Cosmetics Panel */}
            {showCosmetics && canEdit && (
                <form
                    onSubmit={saveCosmetics}
                    className="mb-6 space-y-5 rounded-md border border-line bg-surface-1 p-5"
                >
                    <div className="flex items-center justify-between">
                        <h2 className="section-title text-xs">Customize Deck Appearance</h2>
                        <button
                            type="button"
                            onClick={() => setShowCosmetics(false)}
                            aria-label="Close appearance settings"
                            className="rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted transition hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-2 block text-xs font-medium text-ink-muted">Deck Sleeve</label>
                            <div className="grid grid-cols-4 gap-2">
                                {SLEEVE_OPTIONS.map((s) => (
                                    <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => cosmeticsForm.setData('sleeve_style', s.id)}
                                        className={`rounded-md border p-2 text-center transition ${
                                            cosmeticsForm.data.sleeve_style === s.id
                                                ? 'border-gold bg-gold/10'
                                                : 'border-line bg-surface-2 hover:border-line-strong'
                                        }`}
                                    >
                                        <SleeveBack sleeveId={s.id} compact />
                                        <span className="mt-1 block truncate text-xs text-ink">{s.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium text-ink-muted">Deck Playmat</label>
                            <div className="grid grid-cols-2 gap-2">
                                {PLAYMAT_OPTIONS.map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => cosmeticsForm.setData('playmat_style', m.id)}
                                        className={`rounded-md border p-3 text-left transition ${
                                            cosmeticsForm.data.playmat_style === m.id
                                                ? 'border-gold ring-1 ring-gold'
                                                : 'border-line hover:border-line-strong'
                                        }`}
                                        style={playmatStyle(m.id)}
                                    >
                                        <span className="text-xs font-medium text-ink">{m.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={cosmeticsForm.processing}
                            className="rounded-md bg-gold px-4 py-2 text-sm font-semibold text-gold-ink transition hover:bg-gold-soft disabled:opacity-50"
                        >
                            Save Deck Appearance
                        </button>
                    </div>
                </form>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
                <aside className="space-y-4">
                    <section className="pb-1">
                        {showcaseItem ? (
                            <button
                                type="button"
                                onClick={() => setSelectedItem(showcaseItem)}
                                className="relative mx-auto block w-[280px]"
                                aria-label={`Inspect ${showcaseItem.card.name}`}
                            >
                                <img
                                    src={catalogImageUrl(showcaseItem.card.scryfall_id, 'art_crop')}
                                    onError={(event) =>
                                        fallBackToScryfallImage(event, showcaseItem.card.scryfall_id, 'art_crop')
                                    }
                                    alt=""
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-6 h-[calc(100%-3rem)] w-[calc(100%-3rem)] scale-110 rounded-full object-cover opacity-60 blur-3xl"
                                />
                                <TiltCard max={8}>
                                    <ProxyCard
                                        card={showcaseItem.card}
                                        finish={showcaseItem.finish}
                                        sleeveId={deck.sleeve_style}
                                        size="lg"
                                        interactive={false}
                                    />
                                </TiltCard>
                            </button>
                        ) : (
                            <div className="mx-auto w-[200px]">
                                <SleeveBack sleeveId={deck.sleeve_style} />
                            </div>
                        )}

                        <div className="mt-6 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                {!commanderItem && (
                                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                                        No commander set
                                    </p>
                                )}
                                <h2 className="font-display text-xl font-medium uppercase leading-tight tracking-[0.06em] text-ink">
                                    {commanderItem ? commanderItem.card.name : (showcaseItem?.card.name ?? deck.name)}
                                </h2>
                            </div>
                            <ColorIdentityPips identity={deck.color_identity} size="sm" />
                        </div>

                        {coverage.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {coverage.map(({ name }, i) => (
                                    <span
                                        key={name}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-2.5 py-1 text-xs text-ink"
                                    >
                                        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-gold-soft">
                                            {i === 0 ? 'Primary' : 'Secondary'}
                                        </span>
                                        {name}
                                    </span>
                                ))}
                            </div>
                        )}

                        {canEdit && commanderCandidates.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setPickingCommander(true)}
                                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-line-strong py-2 text-sm text-ink-muted transition-colors hover:border-gold hover:text-ink"
                            >
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                                {commanderItem ? 'Change commander' : 'Choose commander'}
                            </button>
                        )}
                    </section>

                    <BracketSummaryCard analytics={analytics} format={deck.format} />
                    <DeckProfilePanel deckId={deck.id} revision={deckRevision(cards)} />
                    <div id="bracket-goal" className="scroll-mt-20">
                        <BracketGoalPanel
                            deck={deck}
                            cards={cards}
                            analytics={analytics}
                            canEdit={canEdit}
                            preferences={suggestionPreferences}
                            onChanged={reload}
                        />
                    </div>

                    <DeckCompositionPanel
                        deckId={deck.id}
                        identity={deck.color_identity}
                        canEdit={canEdit}
                        onChanged={reload}
                        cards={cards}
                        analytics={analytics}
                        coverage={coverage}
                        preferences={suggestionPreferences}
                        onPreferences={setSuggestionPreferences}
                    />

                    <section className="rounded-lg border border-line bg-surface-1 p-5">
                        <div className="flex items-baseline justify-between">
                            <p className="font-display text-3xl text-ink tabular-nums">
                                {totalCards}
                                <span className="ml-1 font-sans text-sm text-ink-faint">/ {targetSize}</span>
                            </p>
                            <span
                                className={`text-sm font-medium ${
                                    totalCards === targetSize ? 'text-ready' : 'text-gold-soft'
                                }`}
                            >
                                {totalCards === targetSize
                                    ? 'Complete'
                                    : totalCards < targetSize
                                      ? `${targetSize - totalCards} to go`
                                      : `${totalCards - targetSize} over`}
                            </span>
                        </div>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3">
                            <div
                                className={`h-full rounded-full ${totalCards === targetSize ? 'bg-ready' : 'bg-gold'}`}
                                style={{ width: `${Math.min(100, (totalCards / targetSize) * 100)}%` }}
                            />
                        </div>

                        <ul className="mt-4 divide-y divide-line/70 border-t border-line/70">
                            {TYPE_ROWS.map(({ name, icon: Icon }) => {
                                const count = typeCounts[name] ?? 0;
                                const active = typeFilter === name;
                                return (
                                    <li key={name}>
                                        <button
                                            type="button"
                                            disabled={count === 0}
                                            onClick={() => setTypeFilter(active ? 'all' : name)}
                                            className={`flex w-full items-center gap-3 py-2 text-left text-sm transition-colors disabled:cursor-default ${
                                                active ? 'text-gold-soft' : 'text-ink-muted enabled:hover:text-ink'
                                            }`}
                                        >
                                            <Icon className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.75} />
                                            <span className="flex-1">{name}</span>
                                            <span
                                                className={`font-display text-base tabular-nums ${count ? 'text-ink' : 'text-ink-faint'}`}
                                            >
                                                {count}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    {deck.format.toLowerCase() === 'commander' ? (
                        <DeckWizardPanel
                            deck={deck}
                            cards={cards}
                            analytics={analytics}
                            canEdit={canEdit}
                            onChanged={reload}
                            onToast={showToast}
                        />
                    ) : (
                        <ConstructedTunePanel
                            deck={deck}
                            cards={cards}
                            canEdit={canEdit}
                            onChanged={reload}
                            onToast={showToast}
                        />
                    )}

                    <section className="rounded-lg border border-line bg-surface-1 p-5">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="section-title">Mana curve</h2>
                            <span className="text-xs text-ink-faint tabular-nums">
                                avg {analytics.averageCmc.toFixed(2)}
                            </span>
                        </div>
                        <div className="grid grid-cols-8 gap-1.5">
                            {manaCurve.map((count, cmc) => {
                                const active = cmcFilter === cmc;
                                return (
                                    <button
                                        key={cmc}
                                        type="button"
                                        onClick={() => setCmcFilter(active ? null : cmc)}
                                        className="group flex flex-col items-center"
                                        title={`Mana value ${cmc === 7 ? '7+' : cmc}: ${count}`}
                                    >
                                        <div className="flex h-20 w-full flex-col items-center justify-end gap-1">
                                            <span
                                                className={`text-xs tabular-nums ${active ? 'text-gold' : count ? 'text-ink-muted' : 'text-ink-faint'}`}
                                            >
                                                {count}
                                            </span>
                                            <div
                                                style={{
                                                    height:
                                                        count === 0
                                                            ? 3
                                                            : Math.max(6, Math.round((count / maxCurve) * 60)),
                                                }}
                                                className={`w-full rounded-t-sm ${
                                                    active
                                                        ? 'bg-gold'
                                                        : count
                                                          ? 'bg-line-strong group-hover:bg-ink-faint'
                                                          : 'bg-line'
                                                }`}
                                            />
                                        </div>
                                        <span
                                            className={`mt-1.5 text-xs tabular-nums ${active ? 'text-gold-soft' : 'text-ink-faint'}`}
                                        >
                                            {cmc === 7 ? '7+' : cmc}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <DeckAnalyticsPanel
                        cards={cards}
                        format={deck.format}
                        analytics={analytics}
                        activeRoleFilter={roleFilter}
                        onSelectRoleFilter={setRoleFilter}
                        includeBracketSummary={false}
                    />
                </aside>

                <section className="min-w-0 space-y-5">
                    {canEdit && (
                        <div className="relative">
                            <form onSubmit={handleSearchCards} className="flex flex-wrap items-center gap-2">
                                <div className="relative min-w-[220px] flex-1">
                                    <Plus className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gold" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Add a card by name, e.g. Sol Ring"
                                        className="w-full rounded-full border border-line bg-surface-1/90 py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint focus:border-gold-deep focus:outline-none"
                                    />
                                </div>
                                <select
                                    value={addZone}
                                    onChange={(e) =>
                                        setAddZone(e.target.value as 'mainboard' | 'commander' | 'sideboard')
                                    }
                                    aria-label="Zone for added cards"
                                    className="rounded-full border border-line bg-surface-1/90 px-4 py-2.5 text-sm text-ink focus:border-gold-deep focus:outline-none"
                                >
                                    <option value="mainboard">To mainboard</option>
                                    <option value="commander">To commander</option>
                                    <option value="sideboard">To sideboard</option>
                                </select>
                                <button
                                    type="submit"
                                    disabled={searching}
                                    className="btn-primary rounded px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                                >
                                    {searching ? 'Searching…' : 'Find'}
                                </button>
                            </form>

                            {searchOpen && (
                                <div className="mt-2 rounded-lg border border-line bg-surface-1 p-3">
                                    <div className="mb-2 flex items-center justify-between px-1">
                                        <span className="text-xs text-ink-muted">
                                            {searchResults.length > 0
                                                ? `${searchResults.length} results · adding to ${addZone}`
                                                : `No cards found for "${searchQuery}"`}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setSearchOpen(false)}
                                            className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                            Close
                                        </button>
                                    </div>
                                    {searchResults.length > 0 && (
                                        <div className="grid max-h-72 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                                            {searchResults.map((c) => (
                                                <div
                                                    key={c.id}
                                                    className="flex items-center justify-between gap-2.5 rounded-md border border-line bg-surface-2 px-3 py-2"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <p className="truncate text-sm text-ink">{c.name}</p>
                                                            {c.mana_cost && <ManaCost cost={c.mana_cost} size="sm" />}
                                                        </div>
                                                        <p className="truncate text-xs text-ink-faint">{c.type_line}</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => addCardToDeck(c)}
                                                        className="shrink-0 rounded-full border border-gold/40 px-3 py-1 text-xs font-medium text-gold-soft hover:bg-gold/15"
                                                    >
                                                        Add
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-2 rounded-full border border-line bg-surface-1/90 py-1 pl-4 pr-1">
                            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
                                Type
                            </span>
                            <select
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value)}
                                className="rounded-full bg-transparent py-1.5 pr-2 text-sm font-medium text-ink focus:outline-none"
                            >
                                <option value="all">All</option>
                                {LIST_GROUP_ORDER.filter((g) => typeCounts[g]).map((g) => (
                                    <option key={g} value={g}>
                                        {g}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <div className="relative min-w-[200px] flex-1">
                            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                            <input
                                type="search"
                                value={filterText}
                                onChange={(e) => setFilterText(e.target.value)}
                                placeholder="Search this deck, e.g. draw a card"
                                className="w-full rounded-full border border-line bg-surface-1/90 py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint focus:border-gold-deep focus:outline-none"
                            />
                        </div>

                        <label className="flex items-center gap-2 rounded-full border border-line bg-surface-1/90 py-1 pl-4 pr-1">
                            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
                                Sort
                            </span>
                            <select
                                value={sortMode}
                                onChange={(e) => setSortMode(e.target.value as 'mv' | 'name')}
                                className="rounded-full bg-transparent py-1.5 pr-2 text-sm font-medium text-ink focus:outline-none"
                            >
                                <option value="mv">Mana value</option>
                                <option value="name">Name</option>
                            </select>
                        </label>

                        <div className="flex items-center rounded-full border border-line bg-surface-1/90 p-1">
                            {(
                                [
                                    ['grid', 'Cards', LayoutGrid],
                                    ['curve', 'Curve', Layers],
                                    ['list', 'List', List],
                                ] as const
                            ).map(([mode, label, Icon]) => (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => setViewMode(mode)}
                                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                                        viewMode === mode ? 'bg-surface-3 text-ink' : 'text-ink-muted hover:text-ink'
                                    }`}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {hasActiveFilters && (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-ink-faint">
                                Showing {filteredCards.reduce((n, i) => n + i.quantity, 0)} of {totalCards}
                            </span>
                            {cmcFilter !== null && (
                                <button
                                    type="button"
                                    onClick={() => setCmcFilter(null)}
                                    className="chip hover:text-ink"
                                >
                                    MV {cmcFilter === 7 ? '7+' : cmcFilter} <X className="h-3 w-3" />
                                </button>
                            )}
                            {roleFilter !== null && (
                                <button
                                    type="button"
                                    onClick={() => setRoleFilter(null)}
                                    className="chip hover:text-ink"
                                >
                                    {ROLE_LABELS[roleFilter]} <X className="h-3 w-3" />
                                </button>
                            )}
                            {typeFilter !== 'all' && (
                                <button
                                    type="button"
                                    onClick={() => setTypeFilter('all')}
                                    className="chip hover:text-ink"
                                >
                                    {typeFilter} <X className="h-3 w-3" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setTypeFilter('all');
                                    setCmcFilter(null);
                                    setRoleFilter(null);
                                    setFilterText('');
                                }}
                                className="text-ink-muted underline-offset-2 hover:text-ink hover:underline"
                            >
                                Clear all
                            </button>
                        </div>
                    )}

                    {groupedCards.length === 0 ? (
                        <div className="rounded-lg border border-line bg-surface-1 px-6 py-14 text-center">
                            <p className="text-sm text-ink">No cards here.</p>
                            <p className="mt-1 text-xs text-ink-faint">
                                {hasActiveFilters ? 'Try clearing the filters.' : 'Add cards with the bar above.'}
                            </p>
                        </div>
                    ) : viewMode === 'curve' ? (
                        <div className="flex items-start gap-3 overflow-x-auto pb-8">
                            {(['Lands', '0–1', '2', '3', '4', '5', '6+'] as const).map((bucket) => {
                                const bucketItems = filteredCards.filter((item) => {
                                    const isLand = item.card.type_line.toLowerCase().includes('land');
                                    if (bucket === 'Lands') return isLand;
                                    if (isLand) return false;
                                    const mv = Math.round(item.card.cmc ?? 0);
                                    if (bucket === '0–1') return mv <= 1;
                                    if (bucket === '6+') return mv >= 6;
                                    return mv === Number(bucket);
                                });
                                if (bucketItems.length === 0) return null;
                                const count = bucketItems.reduce((n, i) => n + i.quantity, 0);
                                return (
                                    <div key={bucket} className="flex w-[156px] shrink-0 flex-col">
                                        <div className="mb-2 flex items-center justify-between border-b border-line pb-1 text-xs font-semibold">
                                            <span className="text-gold-soft">{bucket}</span>
                                            <span className="text-ink-faint tabular-nums">{count}</span>
                                        </div>
                                        <div className="flex flex-col">
                                            {bucketItems.map((item, idx) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => setSelectedItem(item)}
                                                    className={`relative text-left transition-transform duration-150 hover:z-30 hover:-translate-y-2 ${
                                                        idx === 0 ? '' : '-mt-[168px]'
                                                    }`}
                                                >
                                                    <ProxyCard
                                                        card={item.card}
                                                        finish={item.finish}
                                                        sleeveId={deck.sleeve_style}
                                                        size="sm"
                                                        interactive={false}
                                                        quantityBadge={item.quantity}
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        groupedCards.map((group) => {
                            const Icon = TYPE_ICONS[group.name] ?? Layers;
                            const open = !collapsed.has(group.name);
                            return (
                                <div key={group.name}>
                                    <button
                                        type="button"
                                        onClick={() => toggleGroup(group.name)}
                                        className="mb-3 flex w-full items-center gap-2.5 text-left"
                                    >
                                        <ChevronDown
                                            className={`h-4 w-4 text-ink-faint transition-transform ${open ? '' : '-rotate-90'}`}
                                        />
                                        <Icon className="h-4 w-4 text-gold" strokeWidth={1.75} />
                                        <span className="text-base font-semibold text-ink">{group.name}</span>
                                        <span className="text-sm text-ink-faint tabular-nums">
                                            {group.qty} · avg MV {group.avgMv.toFixed(1)}
                                        </span>
                                    </button>

                                    {open &&
                                        (viewMode === 'grid' ? (
                                            <div className="flex flex-wrap gap-x-3 gap-y-5">
                                                {group.items.map((item) => (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        onClick={() => setSelectedItem(item)}
                                                        className="deck-grid-item group flex w-[154px] flex-col text-left"
                                                    >
                                                        <TiltCard>
                                                            <ProxyCard
                                                                card={item.card}
                                                                finish={item.finish}
                                                                sleeveId={deck.sleeve_style}
                                                                size="sm"
                                                                interactive={false}
                                                                quantityBadge={item.quantity}
                                                            />
                                                        </TiltCard>
                                                        <span className="mt-2 block w-[154px]">
                                                            <span className="block text-[13px] font-medium leading-snug text-ink group-hover:text-gold-soft">
                                                                {item.card.name}
                                                            </span>
                                                            <span className="block text-xs text-ink-faint tabular-nums">
                                                                {isLand(item) ? 'Land' : `Mana value ${item.card.cmc}`}
                                                            </span>
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="overflow-x-auto rounded-lg border border-line bg-surface-1/90">
                                                <table className="w-full min-w-[560px] text-sm">
                                                    <thead>
                                                        <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                                                            <th className="w-10 px-3 py-2 font-medium">#</th>
                                                            <th className="px-3 py-2 font-medium">Card</th>
                                                            <th className="hidden px-3 py-2 font-medium md:table-cell">
                                                                Type
                                                            </th>
                                                            <th className="px-3 py-2 font-medium">Cost</th>
                                                            <th className="w-12 px-3 py-2 text-right font-medium">
                                                                MV
                                                            </th>
                                                            <th className="w-24 px-3 py-2 text-right font-medium">
                                                                Qty
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-line/60">
                                                        {group.items.map((item, idx) => (
                                                            <tr
                                                                key={item.id}
                                                                onClick={() => setSelectedItem(item)}
                                                                className="cursor-pointer transition-colors hover:bg-surface-2"
                                                            >
                                                                <td className="px-3 py-2 text-ink-faint tabular-nums">
                                                                    {idx + 1}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                    <span className="flex items-center gap-3">
                                                                        <img
                                                                            src={catalogImageUrl(
                                                                                item.card.scryfall_id,
                                                                                'art_crop',
                                                                            )}
                                                                            onError={(event) =>
                                                                                fallBackToScryfallImage(
                                                                                    event,
                                                                                    item.card.scryfall_id,
                                                                                    'art_crop',
                                                                                )
                                                                            }
                                                                            alt=""
                                                                            loading="lazy"
                                                                            className="h-8 w-11 shrink-0 rounded-[3px] border border-line object-cover"
                                                                        />
                                                                        <span className="font-medium text-ink">
                                                                            {item.card.name}
                                                                        </span>
                                                                        {item.finish !== 'standard' && (
                                                                            <span className="chip capitalize">
                                                                                {item.finish}
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                </td>
                                                                <td className="hidden px-3 py-2 text-ink-muted md:table-cell">
                                                                    {item.card.type_line}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                    {item.card.mana_cost && (
                                                                        <ManaCost
                                                                            cost={item.card.mana_cost}
                                                                            size="sm"
                                                                        />
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2 text-right text-ink-muted tabular-nums">
                                                                    {isLand(item) ? '—' : item.card.cmc}
                                                                </td>
                                                                <td
                                                                    className="px-3 py-2"
                                                                    onClick={(e) => e.stopPropagation()}
                                                                >
                                                                    <span className="flex items-center justify-end gap-1">
                                                                        {canEdit && (
                                                                            <button
                                                                                type="button"
                                                                                aria-label={`Remove one ${item.card.name}`}
                                                                                onClick={() =>
                                                                                    updateCardQty(
                                                                                        item,
                                                                                        item.quantity - 1,
                                                                                    )
                                                                                }
                                                                                className="h-6 w-6 rounded-full border border-line text-ink-muted hover:border-line-strong hover:text-ink"
                                                                            >
                                                                                −
                                                                            </button>
                                                                        )}
                                                                        <span className="w-6 text-center text-ink tabular-nums">
                                                                            {item.quantity}
                                                                        </span>
                                                                        {canEdit && (
                                                                            <button
                                                                                type="button"
                                                                                aria-label={`Add one ${item.card.name}`}
                                                                                onClick={() =>
                                                                                    updateCardQty(
                                                                                        item,
                                                                                        item.quantity + 1,
                                                                                    )
                                                                                }
                                                                                className="h-6 w-6 rounded-full border border-line text-ink-muted hover:border-line-strong hover:text-ink"
                                                                            >
                                                                                +
                                                                            </button>
                                                                        )}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ))}
                                </div>
                            );
                        })
                    )}
                </section>
            </div>

            {pickingCommander && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
                    onClick={() => setPickingCommander(false)}
                >
                    <div
                        className="w-full max-w-md rounded-xl border border-line bg-surface-1 p-5"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="section-title">Choose commander</h2>
                            <button
                                type="button"
                                onClick={() => setPickingCommander(false)}
                                aria-label="Close"
                                className="text-ink-faint hover:text-ink"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <ul className="max-h-[60vh] space-y-1 overflow-y-auto">
                            {commanderCandidates.map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        onClick={() => setCommander(item)}
                                        className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-surface-2"
                                    >
                                        <img
                                            src={catalogImageUrl(item.card.scryfall_id, 'art_crop')}
                                            onError={(event) =>
                                                fallBackToScryfallImage(event, item.card.scryfall_id, 'art_crop')
                                            }
                                            alt=""
                                            loading="lazy"
                                            className="h-9 w-12 shrink-0 rounded-[3px] object-cover"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm text-ink">{item.card.name}</span>
                                            <span className="block text-xs text-ink-faint">{item.card.type_line}</span>
                                        </span>
                                        {item.card.mana_cost && <ManaCost cost={item.card.mana_cost} size="sm" />}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}

            {/* Card Inspector & Deck Controls Modal */}
            {selectedItem && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
                    onClick={() => setSelectedItem(null)}
                >
                    <div
                        className="relative grid w-full max-w-4xl grid-cols-1 gap-6 rounded-md border border-line bg-surface-1 p-6 md:grid-cols-[310px_1fr] md:gap-8 md:p-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setSelectedItem(null)}
                            aria-label="Close card inspector"
                            className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted transition hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <div className="flex items-start justify-center md:items-center">
                            <ProxyCard
                                card={selectedItem.card}
                                finish={selectedItem.finish}
                                sleeveId={deck.sleeve_style}
                                size="xl"
                            />
                        </div>

                        <div className="flex min-w-0 flex-col justify-between gap-5">
                            <div className="space-y-4">
                                <div className="pr-8">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-gold">
                                        <span>
                                            {selectedItem.card.set_name || selectedItem.card.set_code?.toUpperCase()}
                                            {selectedItem.card.set_code
                                                ? ` (${selectedItem.card.set_code.toUpperCase()})`
                                                : ''}
                                        </span>
                                        {selectedItem.card.collector_number && (
                                            <span className="text-ink-faint">
                                                #{selectedItem.card.collector_number}
                                            </span>
                                        )}
                                        {selectedItem.card.rarity && (
                                            <>
                                                <span className="text-line-strong">·</span>
                                                <span className="capitalize text-ink-muted">
                                                    {selectedItem.card.rarity}
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                                        <h2 className="text-2xl font-semibold text-ink">{selectedItem.card.name}</h2>
                                        {selectedItem.card.mana_cost && (
                                            <ManaCost cost={selectedItem.card.mana_cost} size="md" />
                                        )}
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-medium text-ink-muted">
                                            {selectedItem.card.type_line}
                                        </p>
                                        {selectedItem.card.power !== null &&
                                        selectedItem.card.toughness !== null &&
                                        selectedItem.card.power !== '' &&
                                        selectedItem.card.toughness !== '' ? (
                                            <span className="rounded border border-line bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-ink tabular-nums">
                                                {selectedItem.card.power} / {selectedItem.card.toughness}
                                            </span>
                                        ) : selectedItem.card.loyalty ? (
                                            <span className="rounded border border-line bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-gold tabular-nums">
                                                Loyalty {selectedItem.card.loyalty}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>

                                <div className="rounded-md border border-line bg-void p-5">
                                    {selectedItem.card.oracle_text ? (
                                        <p className="font-card text-[15px] leading-relaxed whitespace-pre-line text-ink">
                                            {renderOracleText(selectedItem.card.oracle_text)}
                                        </p>
                                    ) : (
                                        <p className="font-card text-sm italic text-ink-faint">No oracle text.</p>
                                    )}
                                    {selectedItem.card.flavor_text && (
                                        <p className="font-card mt-4 border-t border-line pt-3 text-sm italic leading-relaxed text-ink-muted">
                                            &ldquo;{selectedItem.card.flavor_text}&rdquo;
                                        </p>
                                    )}
                                </div>

                                {selectedItem.card.artist && (
                                    <p className="text-xs text-ink-faint">Illustrated by {selectedItem.card.artist}</p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-4">
                                <div className="flex flex-wrap items-center gap-2">
                                    <label className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-2 px-2.5 py-1.5 text-xs text-ink-muted">
                                        <span>Finish</span>
                                        <select
                                            value={selectedItem.finish}
                                            disabled={!canEdit}
                                            onChange={(e) =>
                                                updateCardFinish(selectedItem, e.target.value as CardFinish)
                                            }
                                            aria-label="Card Finish"
                                            className="cursor-pointer bg-transparent font-medium text-ink focus:outline-none disabled:cursor-default disabled:opacity-70"
                                        >
                                            {FINISH_OPTIONS.map((f) => (
                                                <option key={f.id} value={f.id} className="bg-surface-1 text-ink">
                                                    {f.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    <label className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-2 px-2.5 py-1.5 text-xs text-ink-muted">
                                        <span>Zone</span>
                                        <select
                                            value={selectedItem.zone}
                                            disabled={!canEdit}
                                            onChange={(e) =>
                                                isDeckZone(e.target.value) &&
                                                updateCardZone(selectedItem, e.target.value)
                                            }
                                            aria-label="Card Zone"
                                            className="cursor-pointer bg-transparent font-medium text-ink focus:outline-none disabled:cursor-default disabled:opacity-70"
                                        >
                                            <option value="mainboard" className="bg-surface-1 text-ink">
                                                Mainboard
                                            </option>
                                            <option value="commander" className="bg-surface-1 text-ink">
                                                Commander
                                            </option>
                                            <option value="sideboard" className="bg-surface-1 text-ink">
                                                Sideboard
                                            </option>
                                            <option value="maybeboard" className="bg-surface-1 text-ink">
                                                Maybeboard
                                            </option>
                                        </select>
                                    </label>
                                </div>

                                {canEdit && (
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-xs text-ink-muted">Copies</span>
                                            <button
                                                type="button"
                                                onClick={() => updateCardQty(selectedItem, selectedItem.quantity - 1)}
                                                className="h-7 w-7 rounded border border-line-strong bg-surface-2 text-xs font-semibold text-ink hover:bg-surface-3"
                                            >
                                                -
                                            </button>
                                            <span className="w-5 text-center text-xs font-semibold text-ink tabular-nums">
                                                {selectedItem.quantity}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => updateCardQty(selectedItem, selectedItem.quantity + 1)}
                                                className="h-7 w-7 rounded border border-line-strong bg-surface-2 text-xs font-semibold text-ink hover:bg-surface-3"
                                            >
                                                +
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => updateCardQty(selectedItem, 0)}
                                            className="inline-flex items-center gap-1.5 rounded border border-[#ef4444]/40 bg-[#ef4444]/10 px-2.5 py-1.5 text-sm font-medium text-[#f87171] transition hover:bg-[#ef4444]/20"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Remove
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
