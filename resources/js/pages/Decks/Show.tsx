import { CustomSelect } from '../../components/CustomSelect';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import {
    ArrowLeft,
    ArrowLeftRight,
    ChevronDown,
    Cog,
    Copy,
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
import { DeckProfilePanel, deckRevision } from '../../components/DeckProfilePanel';
import { deckStrategyCoverage } from '../../lib/bracketGoal';
import { frontFace, isLandType } from '../../lib/cardType';
import { ManaCost } from '../../components/ManaSymbols';
import { SxPips } from '../../components/SxPips';
import { SleeveBack } from '../../components/SleeveBack';
import { BracketSummaryCard, DeckAnalyticsPanel } from '../../components/DeckAnalyticsPanel';
import { analyzeDeck, useKnownCombos } from '../../lib/deckAnalytics';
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
import { cardName, cardSearchLanguage, cardType } from '../../lib/cardWords';
import { serverText } from '../../lib/serverText';
import { t } from '../../lib/i18n';
import { codeName } from '../../lib/labels';

const DECK_ZONES: DeckCardWithCard['zone'][] = ['commander', 'mainboard', 'sideboard', 'maybeboard'];

const isDeckZone = (value: string): value is DeckCardWithCard['zone'] => (DECK_ZONES as string[]).includes(value);

function getListGroupName(item: DeckCardWithCard, zoneFilter: string): string {
    if (item.zone === 'commander') return 'Commander';
    if (zoneFilter === 'all') {
        if (item.zone === 'sideboard') return 'Sideboard';
        if (item.zone === 'maybeboard') return 'Maybeboard';
    }
    // Front face only, and lands first, so a manland groups with the lands it counts as.
    if (isLandType(item.card.type_line)) return 'Lands';
    const t = frontFace(item.card.type_line);
    if (t.includes('creature')) return 'Creatures';
    if (t.includes('planeswalker')) return 'Planeswalkers';
    if (t.includes('instant')) return 'Instants';
    if (t.includes('sorcery')) return 'Sorceries';
    if (t.includes('artifact')) return 'Artifacts';
    if (t.includes('enchantment')) return 'Enchantments';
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

const isLand = (item: DeckCardWithCard) => isLandType(item.card.type_line);

/** Loads the deck named by the route. The view reloads it after each change. */
export default function DeckShow() {
    const { id = '' } = useParams();
    const detail = useApi<DeckDetail>(`/api/decks/${encodeURIComponent(id)}`);

    if (detail.error) {
        const notFound = detail.error instanceof ApiError && detail.error.status === 404;
        return (
            <ErrorPage
                status={notFound ? 404 : 500}
                message={
                    notFound ? t('Deck not found') : errorMessage(detail.error, t('The deck could not be loaded.'))
                }
            />
        );
    }
    if (!detail.data) {
        return (
            <AppLayout>
                <p className="py-16 text-center text-sm text-ink-muted">{t('Loading deck…')}</p>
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
    usePageTitle(t('{name} — ManaForge', { name: deck.name }));
    const navigate = useNavigate();
    const location = useLocation();
    const { user, showToast } = useSession();
    const canCopy = Boolean(user) && !canEdit;
    const [copying, setCopying] = useState(false);

    /** Runs a change, then reloads the deck so the view shows what the server kept. */
    const mutate = (request: Promise<unknown>, after?: () => void) => {
        request
            .then(() => {
                after?.();
                reload();
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The change could not be saved.'))));
    };
    const [cmcFilter, setCmcFilter] = useState<number | null>(null);
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [filterText, setFilterText] = useState('');
    const [sortMode, setSortMode] = useState<'mv' | 'name'>('mv');
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
    const [viewMode, setViewMode] = useState<'grid' | 'curve' | 'list'>('grid');
    const [selectedItem, setSelectedItem] = useState<DeckCardWithCard | null>(null);
    const [showCosmetics, setShowCosmetics] = useState(false);
    const [pickingCommander, setPickingCommander] = useState(false);

    // The printings of the inspected card, so its owner can pick the art. Loaded once per card name: switching to
    // another art of the same card keeps the list it has.
    const [printings, setPrintings] = useState<{ name: string; cards: Card[] } | null>(null);
    const inspectedName = selectedItem?.card.name ?? null;
    const inspectedId = selectedItem?.card.scryfall_id ?? null;
    useEffect(() => {
        if (!inspectedName || !inspectedId) return;
        let live = true;
        api.get<{ data: Card[] }>(`/api/cards/${encodeURIComponent(inspectedId)}/printings`)
            .then((body) => {
                if (live) setPrintings({ name: inspectedName, cards: body.data });
            })
            .catch(() => {
                if (live) setPrintings({ name: inspectedName, cards: [] });
            });
        return () => {
            live = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inspectedName]);
    const inspectedPrintings = printings && printings.name === inspectedName ? printings.cards : [];

    const combos = useKnownCombos();
    const analytics = useMemo(() => {
        // Recompute once the combo list chunk has loaded.
        void combos;
        return analyzeDeck(cards, deck.format);
    }, [cards, deck.format, combos]);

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
            if (isLandType(item.card.type_line)) continue;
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
            if (needle) {
                const haystack =
                    `${item.card.name} ${cardName(item.card.name)} ${item.card.type_line} ${cardType(item.card)} ${item.card.oracle_text}`.toLowerCase();
                if (!haystack.includes(needle)) return false;
            }
            return true;
        });
    }, [cards, typeFilter, cmcFilter, filterText]);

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
    const targetSize = analytics.isCommanderFormat ? 100 : deck.format === 'limited' ? 40 : 60;
    const deckSize = cards.reduce(
        (sum, item) => (item.zone === 'mainboard' || item.zone === 'commander' ? sum + item.quantity : sum),
        0,
    );

    const handleSearchCards = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        setSearching(true);
        try {
            const body = await api.get<{ data: Card[] }>(
                `/api/cards/search?q=${encodeURIComponent(searchQuery)}&per_page=12${cardSearchLanguage()}`,
            );
            setSearchResults(body.data);
            setSearchOpen(true);
        } catch (failure) {
            showToast(errorMessage(failure, t('Card search failed.')));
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

    /** Switches the line to another printing of the same card: only the art changes, never the card. */
    const updateCardPrinting = (item: DeckCardWithCard, printing: Card) => {
        if (printing.scryfall_id === item.card.scryfall_id) return;
        mutate(
            api.patch(`/api/decks/${deck.id}/cards/${item.id}`, {
                quantity: item.quantity,
                zone: item.zone,
                finish: item.finish,
                scryfall_id: printing.scryfall_id,
            }),
            () => setSelectedItem({ ...item, card_id: printing.id, card: printing }),
        );
    };

    const launchPlaytest = () => {
        api.post<{ table: GameTable }>('/api/tables', {
            name: t('Playtest • {name}', { name: deck.name }),
            format: deck.format,
        })
            .then(({ table }) => navigate(`/tables/${table.code}`, { state: { playerDeckId: deck.id } }))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The table could not be created.'))));
    };

    const goBack = () => {
        if (location.key && location.key !== 'default') {
            void navigate(-1);
            return;
        }
        const from = (location.state as { from?: string } | null)?.from;
        void navigate(from && from.startsWith('/decks') ? from : '/decks');
    };

    const deleteDeck = () => {
        if (!window.confirm(t('Delete "{name}" and all of its cards? This cannot be undone.', { name: deck.name })))
            return;
        api.del(`/api/decks/${deck.id}`)
            .then(() => navigate('/decks'))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The deck could not be deleted.'))));
    };

    const copyDeck = () => {
        if (copying) return;
        setCopying(true);
        api.post<{ deck: Deck }>(`/api/decks/${deck.id}/copy`)
            .then(({ deck: copy }) => {
                showToast(t('Saved "{name}" to your decks.', { name: copy.name }));
                void navigate(`/decks/${copy.id}`);
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The deck could not be copied.'))))
            .finally(() => setCopying(false));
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
            const isNonLand = isLandType(item.card.type_line) ? 0 : 1;
            const score = rank * 100 + isNonLand * 10 + Math.min(9, Math.round(item.card.cmc));
            if (score > bestScore) {
                best = item;
                bestScore = score;
            }
        }
        return best;
    }, [cards]);

    const showcaseItem = commanderItem ?? featuredCard;

    const hasActiveFilters = cmcFilter !== null || typeFilter !== 'all' || filterText.trim() !== '';

    return (
        <AppLayout>
            <header className="sx-dhead">
                <div className="sx-col sx-dhead-main" style={{ gap: 8 }}>
                    <button type="button" onClick={goBack} className="sx-btn-s" style={{ width: 'fit-content' }}>
                        <ArrowLeft className="h-3.5 w-3.5" />
                        {t('Back')}
                    </button>
                    <h1 className="sx-h1 sx-dtitle" style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                        {deck.name}
                    </h1>
                    <div className="sx-row sx-meta">
                        <SxPips identity={deck.color_identity} />
                        <span>{t('by {ownerName}', { ownerName })}</span>
                        <span className="sx-faint">·</span>
                        <span>{deck.format}</span>
                        <span className="sx-faint">·</span>
                        <span className="tabular-nums">
                            {totalCards === 1
                                ? t('{totalCards} card', { totalCards })
                                : t('{totalCards} cards', { totalCards })}
                        </span>
                    </div>
                    <div className="sx-row wrap">
                        <a href="#bracket-goal" className="sx-chip" style={{ textDecoration: 'none' }}>
                            <i
                                className="sx-dot gold"
                                style={
                                    analytics.bracket >= 4
                                        ? { background: '#ff4d6a', boxShadow: '0 0 8px #ff4d6a' }
                                        : undefined
                                }
                            />
                            {t('Bracket {bracketRoman} · {bracketLabel}', {
                                bracketRoman: analytics.bracketRoman,
                                bracketLabel: analytics.bracketLabel,
                            })}
                        </a>
                        {analytics.gameChangers.length > 0 && (
                            <span className="sx-chip gold">
                                {t('GC {count}', { count: analytics.gameChangers.length })}
                            </span>
                        )}
                        {legality && (
                            <span className={`sx-chip ${legality.legal ? 'ok' : 'sx-pill danger'}`}>
                                {legality.legal
                                    ? t('Legal {format}', { format: deck.format })
                                    : legality.problems.length === 1
                                      ? t('{count} rule problem', { count: legality.problems.length })
                                      : t('{count} rule problems', { count: legality.problems.length })}
                            </span>
                        )}
                    </div>
                    {legality && !legality.legal && (
                        <ul
                            className="mt-3 list-disc space-y-1 pl-5 text-xs text-danger"
                            aria-label={t('Rule problems')}
                        >
                            {legality.problems.map((problem, index) => (
                                <li key={index}>{serverText(problem)}</li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="sx-dhead-actions">
                    {canCopy && (
                        <button type="button" onClick={copyDeck} disabled={copying} className="sx-btn-p">
                            <Copy className="h-4 w-4" strokeWidth={2} />
                            {copying ? t('Copying…') : t('Copy to my decks')}
                        </button>
                    )}
                    {canEdit && (
                        <button type="button" onClick={() => setShowCosmetics(!showCosmetics)} className="sx-btn-s">
                            <Palette className="h-4 w-4" strokeWidth={1.75} />
                            {t('Sleeves & playmat')}
                        </button>
                    )}
                    {canEdit && (
                        <button type="button" onClick={deleteDeck} className="sx-btn-s sx-btn-danger">
                            <Trash2 className="h-3.5 w-3.5" />
                            {t('Delete deck')}
                        </button>
                    )}
                    <button type="button" onClick={launchPlaytest} className="sx-btn-s">
                        <Play className="h-3.5 w-3.5 fill-current" />
                        {t('Playtest')}
                    </button>
                    <a href="#bracket-goal" className={canCopy ? 'sx-btn-s' : 'sx-btn-p'}>
                        <Target className="h-4 w-4" strokeWidth={2} />
                        {t('Tune deck')}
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
                        <h2 className="section-title text-xs">{t('Customize Deck Appearance')}</h2>
                        <button
                            type="button"
                            onClick={() => setShowCosmetics(false)}
                            aria-label={t('Close appearance settings')}
                            className="rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted transition hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label className="mb-2 block text-xs font-medium text-ink-muted">{t('Deck Sleeve')}</label>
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
                            <label className="mb-2 block text-xs font-medium text-ink-muted">{t('Deck Playmat')}</label>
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
                                        style={playmatStyle(m.id, cosmeticsForm.data.sleeve_style)}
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
                            {t('Save Deck Appearance')}
                        </button>
                    </div>
                </form>
            )}

            <div className="sx-dcols">
                <aside className="sx-aside">
                    <section className="sx-showcase">
                        {showcaseItem ? (
                            <button
                                type="button"
                                onClick={() => setSelectedItem(showcaseItem)}
                                className="relative mx-auto block w-[280px]"
                                aria-label={t('Inspect {name}', { name: cardName(showcaseItem.card.name) })}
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

                        <div className="sx-row sx-between sx-showname">
                            <div className="min-w-0">
                                {!commanderItem && (
                                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                                        {t('No commander set')}
                                    </p>
                                )}
                                <h2 className="sx-showtitle">
                                    {commanderItem ? commanderItem.card.name : (showcaseItem?.card.name ?? deck.name)}
                                </h2>
                            </div>
                            <SxPips identity={deck.color_identity} />
                        </div>

                        {coverage.length > 0 && (
                            <div className="sx-row wrap sx-mt">
                                {coverage.map(({ name }, i) => (
                                    <span key={name} className={`sx-chip${i === 0 ? ' gold' : ''}`}>
                                        <b className="sx-kpk">{i === 0 ? t('Primary') : t('Secondary')}</b>
                                        {name}
                                    </span>
                                ))}
                            </div>
                        )}

                        {canEdit && commanderCandidates.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setPickingCommander(true)}
                                className="sx-btn-s sx-block sx-mt"
                            >
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                                {commanderItem ? t('Change commander') : t('Choose commander')}
                            </button>
                        )}
                    </section>

                    <BracketSummaryCard analytics={analytics} format={deck.format} />
                    <section className="sx-panel sx-col">
                        <div className="sx-row sx-between">
                            <b className="sx-count-n">
                                {deckSize} <small>/ {targetSize}</small>
                            </b>
                            <span className={`sx-pill ${deckSize === targetSize ? 'ok' : 'warn'}`}>
                                {deckSize === targetSize
                                    ? t('Complete')
                                    : deckSize < targetSize
                                      ? t('{value} to go', { value: targetSize - deckSize })
                                      : t('{value} over', { value: deckSize - targetSize })}
                            </span>
                        </div>
                        <div className="sx-progress">
                            <i
                                style={{
                                    background: deckSize === targetSize ? '#4ade80' : '#f2c46d',
                                    width: `${Math.min(100, (deckSize / targetSize) * 100)}%`,
                                }}
                            />
                        </div>

                        <ul className="sx-tlist">
                            {TYPE_ROWS.map(({ name }) => {
                                const count = typeCounts[name] ?? 0;
                                const active = typeFilter === name;
                                return (
                                    <li key={name} className="min-w-0">
                                        <button
                                            type="button"
                                            disabled={count === 0}
                                            onClick={() => setTypeFilter(active ? 'all' : name)}
                                            className={`sx-trow${count ? '' : ' faint'}`}
                                            style={{
                                                width: '100%',
                                                border: 0,
                                                cursor: count ? 'pointer' : 'default',
                                                color: active ? '#ffe2a3' : undefined,
                                            }}
                                        >
                                            <span className="clip">{t(name)}</span>
                                            <b>{count}</b>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    <div id="bracket-goal" className="scroll-mt-20">
                        {deck.format.toLowerCase() === 'commander' ? (
                            <DeckWizardPanel
                                deck={deck}
                                cards={cards}
                                analytics={analytics}
                                canEdit={canEdit}
                                onChanged={reload}
                                onToast={showToast}
                            />
                        ) : deck.format.toLowerCase() === 'limited' ? null : (
                            <ConstructedTunePanel
                                deck={deck}
                                cards={cards}
                                canEdit={canEdit}
                                onChanged={reload}
                                onToast={showToast}
                            />
                        )}
                    </div>

                    <section className="sx-panel sx-col">
                        <div className="sx-row sx-between">
                            <h3 className="sx-sectitle">{t('Mana curve')}</h3>
                            <span className="sx-small sx-faint">
                                {t('avg {value}', { value: analytics.averageCmc.toFixed(2) })}
                            </span>
                        </div>
                        <div className="sx-bars">
                            {manaCurve.map((count, cmc) => {
                                const active = cmcFilter === cmc;
                                return (
                                    <button
                                        key={cmc}
                                        type="button"
                                        onClick={() => setCmcFilter(active ? null : cmc)}
                                        className="sx-bar"
                                        style={{
                                            border: 0,
                                            background: 'none',
                                            padding: 0,
                                            cursor: 'pointer',
                                            opacity: cmcFilter === null || active ? 1 : 0.45,
                                        }}
                                        title={t('Mana value {value}: {count}', {
                                            value: cmc === 7 ? '7+' : cmc,
                                            count,
                                        })}
                                    >
                                        <em>{count}</em>
                                        <i style={{ height: Math.max(4, Math.round((count / maxCurve) * 100)) }} />
                                        <small>{cmc === 7 ? '7+' : cmc}</small>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <DeckAnalyticsPanel
                        cards={cards}
                        format={deck.format}
                        analytics={analytics}
                        includeBracketSummary={false}
                        sections={['hand']}
                    />

                    <DeckProfilePanel deckId={deck.id} revision={deckRevision(cards)} compact />

                    <DeckAnalyticsPanel
                        cards={cards}
                        format={deck.format}
                        analytics={analytics}
                        includeBracketSummary={false}
                        sections={['notes']}
                    />
                </aside>

                <section className="sx-dright">
                    {canEdit && (
                        <div className="relative">
                            <form onSubmit={handleSearchCards} className="flex flex-wrap items-center gap-2">
                                <div className="relative min-w-[220px] flex-1">
                                    <Plus className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gold" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder={t('Add a card by name, e.g. Sol Ring')}
                                        className="w-full rounded-full border border-line bg-surface-1/90 py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint focus:border-gold-deep focus:outline-none"
                                    />
                                </div>
                                <CustomSelect
                                    value={String(addZone)}
                                    onChange={(v) => setAddZone(v as 'mainboard' | 'commander' | 'sideboard')}
                                    options={[
                                        { value: 'mainboard', label: t('To mainboard') },
                                        { value: 'commander', label: t('To commander') },
                                        { value: 'sideboard', label: t('To sideboard') },
                                    ]}
                                    label={t('Zone for added cards')}
                                />
                                <button
                                    type="submit"
                                    disabled={searching}
                                    className="btn-primary rounded px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                                >
                                    {searching ? t('Searching…') : t('Find')}
                                </button>
                            </form>

                            {searchOpen && (
                                <div className="mt-2 rounded-lg border border-line bg-surface-1 p-3">
                                    <div className="mb-2 flex items-center justify-between px-1">
                                        <span className="text-xs text-ink-muted">
                                            {searchResults.length > 0
                                                ? t('{count} results · adding to {addZone}', {
                                                      count: searchResults.length,
                                                      addZone: t(addZone),
                                                  })
                                                : t('No cards found for "{searchQuery}"', { searchQuery })}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setSearchOpen(false)}
                                            className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                            {t('Close')}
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
                                                            <p className="truncate text-sm text-ink">
                                                                {cardName(c.name)}
                                                            </p>
                                                            {c.mana_cost && <ManaCost cost={c.mana_cost} size="sm" />}
                                                        </div>
                                                        <p className="truncate text-xs text-ink-faint">{cardType(c)}</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => addCardToDeck(c)}
                                                        className="shrink-0 rounded-full border border-gold/40 px-3 py-1 text-xs font-medium text-gold-soft hover:bg-gold/15"
                                                    >
                                                        {t('Add')}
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
                                {t('Type')}
                            </span>
                            <CustomSelect
                                value={String(typeFilter)}
                                onChange={(v) => setTypeFilter(v)}
                                options={[
                                    { value: 'all', label: t('All') },
                                    ...LIST_GROUP_ORDER.filter((g) => typeCounts[g]).map((g) => ({
                                        value: String(g),
                                        label: t(g),
                                    })),
                                ]}
                            />
                        </label>

                        <div className="relative min-w-[200px] flex-1">
                            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                            <input
                                type="search"
                                value={filterText}
                                onChange={(e) => setFilterText(e.target.value)}
                                placeholder={t('Search this deck, e.g. draw a card')}
                                className="w-full rounded-full border border-line bg-surface-1/90 py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint focus:border-gold-deep focus:outline-none"
                            />
                        </div>

                        <label className="flex items-center gap-2 rounded-full border border-line bg-surface-1/90 py-1 pl-4 pr-1">
                            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
                                {t('Sort')}
                            </span>
                            <CustomSelect
                                value={String(sortMode)}
                                onChange={(v) => setSortMode(v as 'mv' | 'name')}
                                options={[
                                    { value: 'mv', label: t('Mana value') },
                                    { value: 'name', label: t('Name') },
                                ]}
                            />
                        </label>

                        <div className="sx-seg">
                            {(
                                [
                                    ['grid', t('Cards'), LayoutGrid],
                                    ['curve', t('Curve'), Layers],
                                    ['list', t('List'), List],
                                ] as const
                            ).map(([mode, label, Icon]) => (
                                <button
                                    key={mode}
                                    type="button"
                                    onClick={() => setViewMode(mode)}
                                    className={viewMode === mode ? 'on' : undefined}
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
                                {t('Showing {reduce} of {totalCards}', {
                                    reduce: filteredCards.reduce((n, i) => n + i.quantity, 0),
                                    totalCards,
                                })}
                            </span>
                            {cmcFilter !== null && (
                                <button
                                    type="button"
                                    onClick={() => setCmcFilter(null)}
                                    className="chip hover:text-ink"
                                >
                                    {`${t('MV {value}', { value: cmcFilter === 7 ? '7+' : cmcFilter })}  `}
                                    <X className="h-3 w-3" />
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
                                    setFilterText('');
                                }}
                                className="text-ink-muted underline-offset-2 hover:text-ink hover:underline"
                            >
                                {t('Clear all')}
                            </button>
                        </div>
                    )}

                    {groupedCards.length === 0 ? (
                        <div className="rounded-lg border border-line bg-surface-1 px-6 py-14 text-center">
                            <p className="text-sm text-ink">{t('No cards here.')}</p>
                            <p className="mt-1 text-xs text-ink-faint">
                                {hasActiveFilters ? t('Try clearing the filters.') : t('Add cards with the bar above.')}
                            </p>
                        </div>
                    ) : viewMode === 'curve' ? (
                        <div className="flex items-start gap-3 overflow-x-auto pb-8">
                            {(['Lands', '0–1', '2', '3', '4', '5', '6+'] as const).map((bucket) => {
                                const bucketItems = filteredCards.filter((item) => {
                                    const isLand = isLandType(item.card.type_line);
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
                                            <span className="text-gold-soft">{t(bucket)}</span>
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
                                        className="sx-ghead"
                                        style={{
                                            width: '100%',
                                            border: 0,
                                            background: 'none',
                                            padding: 0,
                                            marginBottom: 12,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <ChevronDown
                                            className={`h-4 w-4 text-ink-faint transition-transform ${open ? '' : '-rotate-90'}`}
                                        />
                                        <Icon className="h-4 w-4 text-gold" strokeWidth={1.75} />
                                        <b>{t(group.name)}</b>
                                        <span className="sx-small sx-faint">
                                            {t('{qty} · avg MV {value}', {
                                                qty: group.qty,
                                                value: group.avgMv.toFixed(1),
                                            })}
                                        </span>
                                    </button>

                                    {open &&
                                        (viewMode === 'grid' ? (
                                            <div className="sx-dgrid">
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
                                                            <span className="sx-dname">{cardName(item.card.name)}</span>
                                                            <span className="sx-dmv">
                                                                {isLand(item)
                                                                    ? t('Land')
                                                                    : t('Mana value {cmc}', { cmc: item.card.cmc })}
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
                                                            <th className="px-3 py-2 font-medium">{t('Card')}</th>
                                                            <th className="hidden px-3 py-2 font-medium md:table-cell">
                                                                {t('Type')}
                                                            </th>
                                                            <th className="px-3 py-2 font-medium">{t('Cost')}</th>
                                                            <th className="w-12 px-3 py-2 text-right font-medium">
                                                                {t('MV')}
                                                            </th>
                                                            <th className="w-24 px-3 py-2 text-right font-medium">
                                                                {t('Qty')}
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
                                                                            {cardName(item.card.name)}
                                                                        </span>
                                                                        {item.finish !== 'standard' && (
                                                                            <span className="chip capitalize">
                                                                                {codeName(item.finish)}
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                </td>
                                                                <td className="hidden px-3 py-2 text-ink-muted md:table-cell">
                                                                    {cardType(item.card)}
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
                                                                                aria-label={t('Remove one {name}', {
                                                                                    name: cardName(item.card.name),
                                                                                })}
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
                                                                                aria-label={t('Add one {name}', {
                                                                                    name: cardName(item.card.name),
                                                                                })}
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
                    className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/75 p-4"
                    onClick={() => setPickingCommander(false)}
                >
                    <div
                        className="my-auto w-full max-w-md rounded-xl border border-line bg-surface-1 p-5"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="section-title">{t('Choose commander')}</h2>
                            <button
                                type="button"
                                onClick={() => setPickingCommander(false)}
                                aria-label={t('Close')}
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
                                            <span className="block text-sm text-ink">{cardName(item.card.name)}</span>
                                            <span className="block text-xs text-ink-faint">{cardType(item.card)}</span>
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
                    className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/80 p-4"
                    onClick={() => setSelectedItem(null)}
                >
                    <div
                        className="relative my-auto grid w-full max-w-4xl grid-cols-1 gap-6 rounded-md border border-line bg-surface-1 p-6 md:grid-cols-[310px_1fr] md:gap-8 md:p-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setSelectedItem(null)}
                            aria-label={t('Close card inspector')}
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
                                                    {codeName(selectedItem.card.rarity)}
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                                        <h2 className="text-2xl font-semibold text-ink">
                                            {cardName(selectedItem.card.name)}
                                        </h2>
                                        {selectedItem.card.mana_cost && (
                                            <ManaCost cost={selectedItem.card.mana_cost} size="md" />
                                        )}
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-medium text-ink-muted">
                                            {cardType(selectedItem.card)}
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
                                                {t('Loyalty {loyalty}', { loyalty: selectedItem.card.loyalty })}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>

                                {selectedItem.card.artist && (
                                    <p className="text-xs text-ink-faint">
                                        {t('Illustrated by {artist}', { artist: selectedItem.card.artist })}
                                    </p>
                                )}

                                {inspectedPrintings.length > 1 && (
                                    <div>
                                        <div className="mb-2 flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
                                                {t('Art · {count} printings', { count: inspectedPrintings.length })}
                                            </span>
                                            {!canEdit && (
                                                <span className="text-[11px] text-ink-faint">
                                                    {t('Only the owner can change it')}
                                                </span>
                                            )}
                                        </div>
                                        <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                                            {inspectedPrintings.map((printing) => {
                                                const current = printing.scryfall_id === selectedItem.card.scryfall_id;
                                                const label = `${printing.set_code.toUpperCase()} #${printing.collector_number}`;
                                                return (
                                                    <button
                                                        key={printing.scryfall_id}
                                                        type="button"
                                                        disabled={!canEdit || current}
                                                        aria-pressed={current}
                                                        aria-label={t('Use the {value} art', {
                                                            value: printing.set_name || label,
                                                        })}
                                                        title={`${printing.set_name} (${label})${printing.artist ? ` · ${printing.artist}` : ''}`}
                                                        onClick={() => updateCardPrinting(selectedItem, printing)}
                                                        className={`rounded-md border p-1 text-left transition ${
                                                            current
                                                                ? 'border-gold ring-1 ring-gold'
                                                                : canEdit
                                                                  ? 'border-line hover:border-line-strong'
                                                                  : 'border-line'
                                                        }`}
                                                    >
                                                        <img
                                                            src={catalogImageUrl(printing.scryfall_id, 'art_crop')}
                                                            onError={(event) =>
                                                                fallBackToScryfallImage(
                                                                    event,
                                                                    printing.scryfall_id,
                                                                    'art_crop',
                                                                )
                                                            }
                                                            alt=""
                                                            loading="lazy"
                                                            className="aspect-[4/3] w-full rounded-[3px] object-cover"
                                                        />
                                                        <span className="mt-1 block truncate text-[10px] text-ink-muted">
                                                            {label}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-4">
                                <div className="flex flex-wrap items-center gap-2">
                                    <label className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-2 px-2.5 py-1.5 text-xs text-ink-muted">
                                        <span>{t('Finish')}</span>
                                        <CustomSelect
                                            value={String(selectedItem.finish)}
                                            onChange={(v) => updateCardFinish(selectedItem, v as CardFinish)}
                                            options={FINISH_OPTIONS.map((f) => ({
                                                value: String(f.id),
                                                label: String(f.name),
                                            }))}
                                            label={t('Card Finish')}
                                            disabled={!canEdit}
                                        />
                                    </label>

                                    <label className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-2 px-2.5 py-1.5 text-xs text-ink-muted">
                                        <span>{t('Zone')}</span>
                                        <CustomSelect
                                            value={String(selectedItem.zone)}
                                            onChange={(v) => isDeckZone(v) && updateCardZone(selectedItem, v)}
                                            options={[
                                                { value: 'mainboard', label: t('Mainboard') },
                                                { value: 'commander', label: t('Commander') },
                                                { value: 'sideboard', label: t('Sideboard') },
                                                { value: 'maybeboard', label: t('Maybeboard') },
                                            ]}
                                            label={t('Card Zone')}
                                            disabled={!canEdit}
                                        />
                                    </label>
                                </div>

                                {canEdit && (
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-xs text-ink-muted">{t('Copies')}</span>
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
                                            {t('Remove')}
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
