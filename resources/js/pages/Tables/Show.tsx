import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Ban,
    Bot,
    Cloud,
    CloudOff,
    Copy,
    Crosshair,
    Dices,
    Eye,
    Heart,
    HelpCircle,
    Pin,
    PinOff,
    RefreshCw,
    RotateCcw,
    Search,
    Shield,
    Shuffle,
    Skull,
    Swords,
    Undo2,
    X,
} from 'lucide-react';
import { ManaCost, ManaPip } from '../../components/ManaSymbols';
import { ProxyCard } from '../../components/ProxyCard';
import { SleeveBack } from '../../components/SleeveBack';
import { LibrarySearchModal } from '../../components/tabletop/LibrarySearchModal';
import {
    EMPTY_MANA_POOL,
    ManaPoolBar,
    getManaForPermanent,
    type ManaColor,
    type ManaPool,
} from '../../components/tabletop/ManaPoolBar';
import { OpponentSeat } from '../../components/tabletop/OpponentSeat';
import { TableReadyRoom } from '../../components/tabletop/TableReadyRoom';
import { TableCard } from '../../components/tabletop/TableCard';
import {
    YOU_ID,
    botCard,
    getBotLandManaColors,
    createInitialOpponents,
    defendAgainst,
    eliminateIfOut,
    isEngineOpponent,
    isOut,
    runBotStep,
    sendFromBattlefield,
    type BotEvent,
    type HumanView,
    type OpponentState,
    type PhaseId,
} from '../../lib/botEngine';
import { ScryModal, type TabletopCardItem } from '../../components/tabletop/ScryModal';
import {
    StackOverlay,
    collectGreatHengeTriggerStackItems,
    isGreatHengeTriggerStackItem,
    normalizeStackItems,
    type GreatHengeTriggerStackItem,
    type StackItem,
} from '../../components/tabletop/StackOverlay';
import { resolveGreatHengeEntryTrigger } from '../../lib/cardRules/battlefield-entries';
import { activateFixedMana } from '../../lib/cardRules/fixed-mana';
import {
    activateLandSearch,
    getActivatedLandSearchSpec,
    getEnterLandSearchSpec,
    legalLandSearchChoices,
    resolveLandSearch,
    type LandSearchSpec,
} from '../../lib/cardRules/land-search';
import { activateMana, getLegalManaActivations, isManaActivationCard } from '../../lib/cardRules/mana-activation';
import {
    activateChosenMana,
    findChosenManaSource,
    getChosenManaOptions,
    type ChosenManaColor,
} from '../../lib/cardRules/chosen-mana';
import { getAvatar, getPlaymat } from '../../lib/cosmetics';
import {
    canCreatureAttack,
    canPlayCardNow,
    cardHasKeyword,
    doesAttackTapCard,
    entersTappedInfo,
    getFormatRules,
    getGreatestCreaturePower,
    getTapAbilityLifeGain,
    getTapAbilityMana,
    getTargetingSpec,
    isEquipment,
    isInstantSpeed,
    isPermanentCard,
    isPlaneswalker,
    isTheGreatHenge,
    isTreasure,
    parseCardEffects,
    parseManaCostDetailed,
    parsePhaseTriggers,
    spendMana,
    type ParsedCardEffect,
    type TargetingSpec,
} from '../../lib/mtgRules';
import { STARTER_COMMANDER_DECK } from '../../lib/starterDeck';
import type { Card, CardFinish, Deck, DeckCardWithCard, GameTable, SharedPageProps } from '../../types/mtg';

interface TablesShowProps {
    table: GameTable;
    myDecks?: Deck[];
}

type CardInstance = TabletopCardItem;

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
type ViewMode = 'solo' | 'bots';
type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

interface PendingTargetState {
    sourceName: string;
    spec: TargetingSpec;
}

interface PersistedZones {
    library: CardInstance[];
    hand: CardInstance[];
    battlefield: CardInstance[];
    graveyard: CardInstance[];
    exile: CardInstance[];
    commandZone: CardInstance[];
}

interface ParsedInitialState {
    playmat?: string;
    sleeve?: string;
    host?: {
        name: string;
        avatar_icon: string;
        avatar_color: string;
    };
    deck_id?: number | null;
    deck_cards?: Array<Card & { quantity: number; zone: string; finish: CardFinish }>;
    log?: string[];
    life?: number;
    poison?: number;
    commanderDamageTaken?: Record<string, number>;
    manaPool?: ManaPool;
    opponents?: unknown[];
    viewMode?: ViewMode;
    mulliganDone?: boolean;
    readyRoomDone?: boolean;
    strictRules?: boolean;
    landsPlayedThisTurn?: number;
    commanderCastCount?: number;
    /** Raw persisted entries: older saves stored spells without a `kind` discriminator. */
    stack?: unknown[];
    equippedMap?: Record<string, string>;
    zones?: PersistedZones;
}

interface GameSnapshot {
    hand: CardInstance[];
    library: CardInstance[];
    battlefield: CardInstance[];
    graveyard: CardInstance[];
    exile: CardInstance[];
    commandZone: CardInstance[];
    stack: StackItem[];
    life: number;
    manaPool: ManaPool;
    landsPlayedThisTurn: number;
    commanderCastCount: number;
    opponents: OpponentState[];
    equippedMap: Record<string, string>;
}

const PHASES = [
    { id: 'untap', label: 'Untap' },
    { id: 'upkeep', label: 'Upkeep' },
    { id: 'draw', label: 'Draw' },
    { id: 'main1', label: 'Main 1' },
    { id: 'combat', label: 'Combat' },
    { id: 'main2', label: 'Main 2' },
    { id: 'end', label: 'End Step' },
];

const SHORTCUTS_LIST = [
    { key: 'Space', desc: 'Advance phase / next turn' },
    { key: 'D', desc: 'Draw 1 card' },
    { key: 'U', desc: 'Untap all permanents' },
    { key: 'S', desc: 'Shuffle library' },
    { key: 'Ctrl + Z', desc: 'Undo last action' },
    { key: 'Esc', desc: 'Close modal or cancel mode' },
];

const MANA_COLOR_NAMES: Record<ManaColor, string> = {
    W: 'White',
    U: 'Blue',
    B: 'Black',
    R: 'Red',
    G: 'Green',
    C: 'Colorless',
};

const MAX_UNDO_STEPS = 25;

function shuffleArray<T>(items: T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function getXsrfToken(): string | null {
    if (typeof document === 'undefined') return null;
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    if (!match) return null;
    try {
        return decodeURIComponent(match[1]);
    } catch {
        return match[1];
    }
}

function getInitialBattlefieldCounters(card: Card, currentCounters: number): number {
    if (currentCounters > 0) return currentCounters;
    if (isPlaneswalker(card) && card.loyalty) {
        const parsed = Number.parseInt(card.loyalty, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
            return parsed;
        }
    }
    return currentCounters;
}

function cleanEquippedMap(prev: Record<string, string>, removedUid: string): Record<string, string> {
    const next: Record<string, string> = {};
    for (const [equipUid, targetUid] of Object.entries(prev)) {
        if (equipUid !== removedUid && targetUid !== removedUid) {
            next[equipUid] = targetUid;
        }
    }
    return next;
}

function buildInitialDeck(parsed: ParsedInitialState): {
    library: CardInstance[];
    commandZone: CardInstance[];
} {
    const library: CardInstance[] = [];
    const commandZone: CardInstance[] = [];
    let counter = 1;

    if (parsed.deck_cards && parsed.deck_cards.length > 0) {
        for (const item of parsed.deck_cards) {
            if (item.zone === 'sideboard' || item.zone === 'maybeboard') continue;
            for (let i = 0; i < item.quantity; i++) {
                const inst: CardInstance = {
                    uid: `c-${item.id}-${counter++}`,
                    card: item,
                    finish: (item.finish as CardFinish) || 'standard',
                    tapped: false,
                    counters: 0,
                };
                if (item.zone === 'commander') commandZone.push(inst);
                else library.push(inst);
            }
        }
    } else {
        for (const item of STARTER_COMMANDER_DECK) {
            for (let i = 0; i < item.quantity; i++) {
                const inst: CardInstance = {
                    uid: `s-${item.card.id}-${counter++}`,
                    card: item.card,
                    finish: item.finish,
                    tapped: false,
                    counters: 0,
                };
                if (item.zone === 'commander') commandZone.push(inst);
                else library.push(inst);
            }
        }
    }

    return { library: shuffleArray(library), commandZone };
}

function buildTokenCard(name: string, isTreasureToken: boolean, uid: string): Card {
    if (isTreasureToken) {
        return {
            id: 9991,
            scryfall_id: uid,
            name: 'Treasure',
            mana_cost: '',
            cmc: 0,
            type_line: 'Token Artifact — Treasure',
            oracle_text: '{T}, Sacrifice this artifact: Add one mana of any color.',
            flavor_text: null,
            colors: '',
            color_identity: '',
            power: null,
            toughness: null,
            loyalty: null,
            rarity: 'common',
            set_code: 'TOK',
            set_name: 'Token',
            collector_number: 'T1',
            artist: 'ManaForge',
            keywords: '',
        };
    }

    return {
        id: 9992,
        scryfall_id: uid,
        name: name || 'Spirit Soldier',
        mana_cost: '',
        cmc: 0,
        type_line: `Token Creature — ${name || 'Spirit'}`,
        oracle_text: name === 'Spirit Soldier' ? 'Flying' : '',
        flavor_text: null,
        colors: 'W',
        color_identity: 'W',
        power: '1',
        toughness: '1',
        loyalty: null,
        rarity: 'common',
        set_code: 'TOK',
        set_name: 'Token',
        collector_number: 'T2',
        artist: 'ManaForge',
        keywords: name === 'Spirit Soldier' ? 'Flying' : '',
    };
}

interface EffectsBatchState {
    library: CardInstance[];
    hand: CardInstance[];
    battlefield: CardInstance[];
    life: number;
    opponents: OpponentState[];
    strictRules: boolean;
}

interface HengeTriggerState {
    library: CardInstance[];
    hand: CardInstance[];
    battlefield: CardInstance[];
}

/**
 * Resolves one The Great Henge entry trigger against the battlefield at
 * resolution time. Effects are applied directly here because this table has no
 * priority system: a trigger whose creature has left still draws, but never
 * puts a counter on a permanent that is gone. Triggered abilities never move a
 * card to the graveyard.
 */
function applyGreatHengeEntryTrigger(
    state: HengeTriggerState,
    entry: GreatHengeTriggerStackItem,
): HengeTriggerState & { logs: string[] } {
    const resolution = resolveGreatHengeEntryTrigger({
        trigger: entry.trigger,
        battlefield: state.battlefield.map((permanent) => ({ permanentId: permanent.uid })),
    });

    let library = state.library;
    let hand = state.hand;
    let battlefield = state.battlefield;
    const logs: string[] = [];

    for (const effect of resolution.effects) {
        if (effect.type === 'add_counter') {
            battlefield = battlefield.map((permanent) =>
                permanent.uid === effect.permanentId
                    ? { ...permanent, counters: permanent.counters + effect.amount }
                    : permanent,
            );
            logs.push(`The Great Henge: put a +1/+1 counter on ${entry.enteringCard.name}.`);
        } else {
            const drawn = library.slice(0, effect.amount);
            library = library.slice(effect.amount);
            hand = [...hand, ...drawn];
            logs.push(`The Great Henge: drew ${drawn.length} card(s).`);
        }
    }

    if (!resolution.counterAdded) {
        logs.push(
            `The Great Henge: ${entry.enteringCard.name} already left the battlefield, so only the draw resolves.`,
        );
    }

    return { library, hand, battlefield, logs };
}

function applyEffectsBatch(
    state: EffectsBatchState,
    effects: ParsedCardEffect[],
    sourceName: string,
    deferTargeting = false,
): EffectsBatchState & { openScry: boolean; openTutor: boolean; logs: string[] } {
    let curLibrary = state.library;
    let curHand = state.hand;
    let curBattlefield = state.battlefield;
    let curLife = state.life;
    let curOpponents = state.opponents;
    let openScry = false;
    let openTutor = false;
    const logs: string[] = [];

    for (const effect of effects) {
        switch (effect.kind) {
            case 'draw': {
                const drawn = curLibrary.slice(0, effect.count);
                curLibrary = curLibrary.slice(effect.count);
                curHand = [...curHand, ...drawn];
                logs.push(`${sourceName}: drew ${drawn.length} card(s).`);
                break;
            }
            case 'gain_life': {
                curLife += effect.amount;
                logs.push(`${sourceName}: gained ${effect.amount} life.`);
                break;
            }
            case 'lose_life': {
                curLife -= effect.amount;
                logs.push(`${sourceName}: lost ${effect.amount} life.`);
                break;
            }
            case 'scry': {
                openScry = true;
                logs.push(`${sourceName}: Scry ${effect.count}.`);
                break;
            }
            case 'surveil': {
                openScry = true;
                logs.push(`${sourceName}: Surveil ${effect.count}.`);
                break;
            }
            case 'tutor': {
                openTutor = true;
                logs.push(`${sourceName}: search library for a ${effect.landOnly ? 'land' : 'card'}.`);
                break;
            }
            case 'create_token': {
                const created: CardInstance[] = [];
                for (let i = 0; i < effect.count; i++) {
                    const uid = `tok-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${i}`;
                    const card = buildTokenCard(effect.name, effect.isTreasure, uid);
                    created.push({
                        uid,
                        card,
                        finish: 'foil',
                        tapped: false,
                        counters: 0,
                        summoningSick: state.strictRules && !effect.isTreasure,
                    });
                }
                curBattlefield = [...curBattlefield, ...created];
                logs.push(`${sourceName}: created ${effect.count}x ${effect.name} token(s).`);
                break;
            }
            case 'proliferate': {
                let buffed = 0;
                curBattlefield = curBattlefield.map((c) => {
                    if (c.counters > 0) {
                        buffed += 1;
                        return { ...c, counters: c.counters + 1 };
                    }
                    return c;
                });
                logs.push(`${sourceName}: Proliferated (${buffed} permanent(s) with counters incremented).`);
                break;
            }
            case 'damage': {
                if (deferTargeting) break;
                const targetIdx = curOpponents.findIndex((o) => o.life > 0);
                if (targetIdx >= 0) {
                    const target = curOpponents[targetIdx];
                    curOpponents = curOpponents.map((o, i) =>
                        i === targetIdx ? { ...o, life: o.life - effect.amount } : o,
                    );
                    logs.push(`${sourceName}: dealt ${effect.amount} damage to ${target.name}.`);
                } else {
                    logs.push(`${sourceName}: dealt ${effect.amount} damage.`);
                }
                break;
            }
            case 'destroy_or_exile_target': {
                if (deferTargeting) break;
                logs.push(`${sourceName}: ${effect.description}.`);
                break;
            }
            case 'counter_spell': {
                logs.push(`${sourceName}: counter target spell.`);
                break;
            }
        }
    }

    return {
        library: curLibrary,
        hand: curHand,
        battlefield: curBattlefield,
        life: curLife,
        opponents: curOpponents,
        strictRules: state.strictRules,
        openScry,
        openTutor,
        logs,
    };
}

export default function TablesShow({ table, myDecks = [] }: TablesShowProps) {
    const { props } = usePage<SharedPageProps>();
    const user = props.auth?.user;

    const initialParsed = useMemo<ParsedInitialState>(() => {
        try {
            return JSON.parse(table.state_json || '{}');
        } catch {
            return {};
        }
    }, [table.state_json]);

    const initialDeck = useMemo(() => buildInitialDeck(initialParsed), [initialParsed]);
    const restoredZones = initialParsed.zones;
    const [readyRoomOpen, setReadyRoomOpen] = useState(!(initialParsed.readyRoomDone ?? Boolean(restoredZones)));
    const readyRoomCards = useMemo<DeckCardWithCard[]>(() => {
        const rows = initialParsed.deck_cards?.length
            ? initialParsed.deck_cards.map((card) => ({ ...card, card }))
            : STARTER_COMMANDER_DECK;
        return rows.map(({ card, zone, quantity, finish }, index) => ({
            id: index,
            deck_id: initialParsed.deck_id ?? 0,
            card_id: card.id,
            card,
            zone,
            quantity,
            finish,
            custom_art_seed: null,
        }));
    }, [initialParsed]);

    const [playmatId, setPlaymatId] = useState(initialParsed.playmat || user?.default_playmat || 'obsidian-aether');
    const [sleeveId, setSleeveId] = useState(initialParsed.sleeve || user?.default_sleeve || 'mana-halo');

    const [library, setLibrary] = useState<CardInstance[]>(() =>
        restoredZones ? restoredZones.library : initialDeck.library.slice(7),
    );
    const [hand, setHand] = useState<CardInstance[]>(() =>
        restoredZones ? restoredZones.hand : initialDeck.library.slice(0, 7),
    );
    const [battlefield, setBattlefield] = useState<CardInstance[]>(() =>
        restoredZones ? restoredZones.battlefield : [],
    );
    const [graveyard, setGraveyard] = useState<CardInstance[]>(() => (restoredZones ? restoredZones.graveyard : []));
    const [exile, setExile] = useState<CardInstance[]>(() => (restoredZones ? restoredZones.exile : []));
    const [commandZone, setCommandZone] = useState<CardInstance[]>(() =>
        restoredZones ? restoredZones.commandZone : initialDeck.commandZone,
    );

    const [life, setLife] = useState(initialParsed.life ?? table.starting_life);
    const [poison, setPoison] = useState(initialParsed.poison ?? 0);
    const [commanderDamageTaken, setCommanderDamageTaken] = useState<Record<string, number>>(
        initialParsed.commanderDamageTaken ?? {},
    );
    const [manaPool, setManaPool] = useState<ManaPool>(initialParsed.manaPool ?? EMPTY_MANA_POOL);

    const [turn, setTurn] = useState(table.turn_number || 1);
    const [phaseIdx, setPhaseIdx] = useState(() => {
        const idx = PHASES.findIndex((p) => p.id === table.current_phase);
        return idx >= 0 ? idx : 3;
    });

    const [viewMode, setViewMode] = useState<ViewMode>(
        initialParsed.viewMode ?? (table.max_players > 1 ? 'bots' : 'solo'),
    );
    const [opponents, setOpponents] = useState<OpponentState[]>(() => {
        const saved = initialParsed.opponents;
        return Array.isArray(saved) && saved.length > 0 && saved.every(isEngineOpponent)
            ? saved
            : createInitialOpponents(table.format, table.starting_life, table.code);
    });
    const [activeSeat, setActiveSeat] = useState(table.active_seat || 0);
    const [botTick, setBotTick] = useState(0);

    const [mulliganOpen, setMulliganOpen] = useState(() =>
        restoredZones ? !(initialParsed.mulliganDone ?? true) : true,
    );
    const [mulliganCount, setMulliganCount] = useState(0);

    const [d20Value, setD20Value] = useState<number | null>(null);
    const [rollingDice, setRollingDice] = useState(false);
    const [inspectedCard, setInspectedCard] = useState<CardInstance | null>(null);
    const [zoneModal, setZoneModal] = useState<'graveyard' | 'exile' | null>(null);
    const [opponentZone, setOpponentZone] = useState<{ id: string; zone: 'graveyard' | 'exile' } | null>(null);
    const [scryOpen, setScryOpen] = useState(false);
    const [tutorOpen, setTutorOpen] = useState(false);
    const [landSearch, setLandSearch] = useState<{ spec: LandSearchSpec } | null>(null);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [handFocused, setHandFocused] = useState(false);
    const [handPinned, setHandPinned] = useState(false);
    const [copiedCode, setCopiedCode] = useState(false);
    const [actionLog, setActionLog] = useState<string[]>(
        initialParsed.log?.length ? initialParsed.log : ['Match started. Evaluate your opening hand.'],
    );

    const formatRules = useMemo(() => getFormatRules(table.format), [table.format]);
    const botRules = useMemo(
        () => ({
            commanderTaxStep: formatRules.commanderTaxStep,
            commanderDamageLethal: formatRules.commanderDamageLethal,
        }),
        [formatRules],
    );
    const commanderUids = useMemo(() => new Set(initialDeck.commandZone.map((c) => c.uid)), [initialDeck]);
    const [strictRules, setStrictRules] = useState<boolean>(initialParsed.strictRules ?? true);
    const [landsPlayedThisTurn, setLandsPlayedThisTurn] = useState<number>(initialParsed.landsPlayedThisTurn ?? 0);
    const [commanderCastCount, setCommanderCastCount] = useState<number>(initialParsed.commanderCastCount ?? 0);
    const [stack, setStack] = useState<StackItem[]>(() => normalizeStackItems(initialParsed.stack));
    const [ruleToast, setRuleToast] = useState<string | null>(null);
    const [pendingShockland, setPendingShockland] = useState<CardInstance | null>(null);
    const [pendingTarget, setPendingTarget] = useState<PendingTargetState | null>(null);
    const [pendingEquipUid, setPendingEquipUid] = useState<string | null>(null);
    const [equippedMap, setEquippedMap] = useState<Record<string, string>>(initialParsed.equippedMap ?? {});
    const [selectedBottomUids, setSelectedBottomUids] = useState<string[]>([]);
    const [attackingUids, setAttackingUids] = useState<string[]>([]);
    const [combatTargetId, setCombatTargetId] = useState<string>('');

    const [undoStack, setUndoStack] = useState<GameSnapshot[]>([]);

    const [autoSync, setAutoSync] = useState(true);
    const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
    const [pullingRemote, setPullingRemote] = useState(false);
    const hasMutatedRef = useRef(false);

    const currentPhaseId = PHASES[phaseIdx]?.id ?? 'main1';

    useEffect(() => {
        if (!ruleToast) return;
        const timer = window.setTimeout(() => setRuleToast(null), 3500);
        return () => window.clearTimeout(timer);
    }, [ruleToast]);

    useEffect(() => {
        if (currentPhaseId !== 'combat' && attackingUids.length > 0) {
            setAttackingUids([]);
        }
    }, [currentPhaseId, attackingUids.length]);

    const playmat = getPlaymat(playmatId);
    const playerName = user?.name || initialParsed.host?.name || 'Planeswalker';
    const playerAvatar = getAvatar(user?.avatar_icon || initialParsed.host?.avatar_icon);
    const playerColor = user?.avatar_color || initialParsed.host?.avatar_color || '#d9b26a';

    const commanderColorIdentity = useMemo(() => {
        if (commandZone[0]?.card.color_identity) return commandZone[0].card.color_identity;
        const cmdFromDeck = initialParsed.deck_cards?.find((c) => c.zone === 'commander');
        if (cmdFromDeck?.color_identity) return cmdFromDeck.color_identity;
        const leg = battlefield.find((c) => c.card.type_line.toLowerCase().includes('legendary creature'));
        return leg?.card.color_identity || '';
    }, [commandZone, initialParsed.deck_cards, battlefield]);

    const pendingEquipItem = useMemo(
        () => (pendingEquipUid ? (battlefield.find((c) => c.uid === pendingEquipUid) ?? null) : null),
        [pendingEquipUid, battlefield],
    );

    const equippedNamesByCreature = useMemo(() => {
        const result: Record<string, string[]> = {};
        for (const [equipUid, targetUid] of Object.entries(equippedMap)) {
            const eq = battlefield.find((c) => c.uid === equipUid);
            if (!eq) continue;
            if (!result[targetUid]) result[targetUid] = [];
            result[targetUid].push(eq.card.name);
        }
        return result;
    }, [equippedMap, battlefield]);

    const greatestCreaturePower = useMemo(() => getGreatestCreaturePower(battlefield), [battlefield]);

    const markMutated = () => {
        hasMutatedRef.current = true;
    };

    const pushLog = useCallback((msg: string) => {
        setActionLog((prev) => [msg, ...prev].slice(0, 30));
    }, []);

    const pushUndoSnapshot = useCallback(() => {
        const snapshot: GameSnapshot = {
            hand,
            library,
            battlefield,
            graveyard,
            exile,
            commandZone,
            stack,
            life,
            manaPool: { ...manaPool },
            landsPlayedThisTurn,
            commanderCastCount,
            opponents,
            equippedMap: { ...equippedMap },
        };
        setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_STEPS - 1)), snapshot]);
    }, [
        hand,
        library,
        battlefield,
        graveyard,
        exile,
        commandZone,
        stack,
        life,
        manaPool,
        landsPlayedThisTurn,
        commanderCastCount,
        opponents,
        equippedMap,
    ]);

    const handleUndo = useCallback(() => {
        if (strictRules) return;
        if (undoStack.length === 0) return;
        const last = undoStack[undoStack.length - 1];
        setUndoStack((prev) => prev.slice(0, -1));
        setHand(last.hand);
        setLibrary(last.library);
        setBattlefield(last.battlefield);
        setGraveyard(last.graveyard);
        setExile(last.exile);
        setCommandZone(last.commandZone);
        setStack(last.stack);
        setLife(last.life);
        setManaPool(last.manaPool);
        setLandsPlayedThisTurn(last.landsPlayedThisTurn);
        setCommanderCastCount(last.commanderCastCount);
        setOpponents(last.opponents);
        setEquippedMap(last.equippedMap);
        setAttackingUids([]);
        setPendingShockland(null);
        setPendingTarget(null);
        setPendingEquipUid(null);
        markMutated();
        pushLog('Undid last action.');
    }, [undoStack, pushLog, strictRules]);

    const drawCard = useCallback(
        (count = 1) => {
            if (library.length === 0) {
                pushLog('Your library is empty.');
                return;
            }
            pushUndoSnapshot();
            markMutated();
            const drawn = library.slice(0, count);
            setLibrary(library.slice(count));
            setHand([...hand, ...drawn]);
            pushLog(`Drew ${drawn.length} card(s).`);
        },
        [library, hand, pushUndoSnapshot, pushLog],
    );

    const londonBottomCount = formatRules.freeFirstMulligan ? Math.max(0, mulliganCount - 1) : mulliganCount;

    const handleMulligan = () => {
        pushUndoSnapshot();
        markMutated();
        const allCards = shuffleArray([...library, ...hand]);
        setHand(allCards.slice(0, 7));
        setLibrary(allCards.slice(7));
        setSelectedBottomUids([]);
        setMulliganCount((c) => c + 1);
        pushLog(`Took Mulligan #${mulliganCount + 1} and drew 7 new cards.`);
    };

    const toggleMulliganBottomCard = (uid: string) => {
        if (londonBottomCount <= 0) return;
        setSelectedBottomUids((prev) => {
            if (prev.includes(uid)) {
                return prev.filter((id) => id !== uid);
            }
            if (prev.length >= londonBottomCount) {
                return [...prev.slice(1), uid];
            }
            return [...prev, uid];
        });
    };

    const handleKeepOpeningHand = () => {
        if (strictRules && londonBottomCount > 0 && selectedBottomUids.length !== londonBottomCount) {
            setRuleToast(`London Mulligan: select ${londonBottomCount} card(s) to put on the bottom of your library.`);
            return;
        }

        if (selectedBottomUids.length > 0) {
            pushUndoSnapshot();
            const toBottom = hand.filter((c) => selectedBottomUids.includes(c.uid));
            const keptHand = hand.filter((c) => !selectedBottomUids.includes(c.uid));
            setHand(keptHand);
            setLibrary((prev) => [...prev, ...toBottom]);
            pushLog(
                `London Mulligan: kept ${keptHand.length} cards and put ${toBottom.length} on the bottom of library.`,
            );
        }

        if (strictRules && turn === 1) setPhaseIdx(0);

        markMutated();
        setSelectedBottomUids([]);
        setMulliganOpen(false);
    };

    const shuffleLibrary = useCallback(() => {
        if (strictRules) return;
        pushUndoSnapshot();
        markMutated();
        setLibrary((prev) => shuffleArray(prev));
        pushLog('Shuffled library.');
    }, [pushUndoSnapshot, pushLog, strictRules]);

    const untapAll = useCallback(() => {
        if (strictRules) return;
        pushUndoSnapshot();
        markMutated();
        setBattlefield((prev) => prev.map((c) => ({ ...c, tapped: false })));
        pushLog('Untapped all permanents.');
    }, [pushUndoSnapshot, pushLog, strictRules]);

    const executePhaseTriggers = useCallback(
        (phaseId: 'upkeep' | 'end') => {
            const matchedTriggers: Array<{
                permName: string;
                trigger: ReturnType<typeof parsePhaseTriggers>[number];
            }> = [];

            for (const perm of battlefield) {
                const triggers = parsePhaseTriggers(perm.card).filter((t) => t.phase === phaseId);
                for (const trigger of triggers) {
                    matchedTriggers.push({ permName: perm.card.name, trigger });
                }
            }

            if (matchedTriggers.length === 0) return;

            pushUndoSnapshot();
            markMutated();

            const phaseLabel = phaseId === 'upkeep' ? 'Upkeep' : 'End Step';
            let curLibrary = library;
            let curHand = hand;
            let curBattlefield = battlefield;
            let curLife = life;
            let openScry = false;
            const triggerLogs: string[] = [];

            for (const { permName, trigger } of matchedTriggers) {
                switch (trigger.kind) {
                    case 'proliferate': {
                        let proliferatedCount = 0;
                        curBattlefield = curBattlefield.map((c) => {
                            if (c.counters > 0) {
                                proliferatedCount += 1;
                                return { ...c, counters: c.counters + 1 };
                            }
                            return c;
                        });
                        triggerLogs.push(
                            `Trigger (${phaseLabel}): ${permName} — Proliferated!${
                                proliferatedCount > 0 ? ` (${proliferatedCount} permanent(s) incremented)` : ''
                            }`,
                        );
                        break;
                    }
                    case 'draw': {
                        const drawn = curLibrary.slice(0, trigger.amount);
                        curLibrary = curLibrary.slice(trigger.amount);
                        curHand = [...curHand, ...drawn];
                        triggerLogs.push(`Trigger (${phaseLabel}): ${permName} — Drew ${drawn.length} card(s).`);
                        break;
                    }
                    case 'gain_life': {
                        curLife += trigger.amount;
                        triggerLogs.push(`Trigger (${phaseLabel}): ${permName} — Gained ${trigger.amount} life.`);
                        break;
                    }
                    case 'lose_life': {
                        curLife -= trigger.amount;
                        triggerLogs.push(`Trigger (${phaseLabel}): ${permName} — Lost ${trigger.amount} life.`);
                        break;
                    }
                    case 'scry': {
                        openScry = true;
                        triggerLogs.push(`Trigger (${phaseLabel}): ${permName} — Scry ${trigger.amount}.`);
                        break;
                    }
                }
            }

            setLibrary(curLibrary);
            setHand(curHand);
            setBattlefield(curBattlefield);
            setLife(curLife);
            if (openScry) setScryOpen(true);
            if (triggerLogs.length > 0) {
                setActionLog((prev) => [...[...triggerLogs].reverse(), ...prev].slice(0, 30));
            }
        },
        [battlefield, library, hand, life, pushUndoSnapshot],
    );

    const enterPhaseIndex = useCallback(
        (nextIdx: number) => {
            markMutated();
            setPhaseIdx(nextIdx);
            const nextId = PHASES[nextIdx]?.id;
            if (nextId === 'upkeep' || nextId === 'end') {
                executePhaseTriggers(nextId);
            }
        },
        [executePhaseTriggers],
    );

    const isMyTurn = activeSeat === 0 || viewMode !== 'bots';
    const activeOpponent = isMyTurn ? null : (opponents[activeSeat - 1] ?? null);

    const startHumanTurn = useCallback(() => {
        pushUndoSnapshot();
        markMutated();
        const nextTurn = turn + 1;
        setActiveSeat(0);
        setTurn(nextTurn);
        setPhaseIdx(strictRules ? 0 : 3);
        setLandsPlayedThisTurn(0);
        setAttackingUids([]);
        setManaPool(EMPTY_MANA_POOL);
        setBattlefield((prev) => prev.map((c) => ({ ...c, tapped: false, summoningSick: false })));

        const drawn = strictRules ? [] : library.slice(0, 1);
        if (drawn.length > 0) {
            setLibrary(library.slice(1));
            setHand([...hand, ...drawn]);
        }
        pushLog(`Turn ${nextTurn} — your turn: untapped${drawn.length > 0 ? ', drew 1 card' : ''}.`);
    }, [turn, library, hand, pushUndoSnapshot, pushLog, strictRules]);

    const nextPhase = useCallback(() => {
        if (!isMyTurn || mulliganOpen || readyRoomOpen) return;
        if (strictRules && (stack.length > 0 || pendingTarget || pendingShockland || scryOpen || tutorOpen)) {
            setRuleToast('Resolve the current spell or choice before advancing.');
            return;
        }
        if (strictRules && phaseIdx === PHASES.length - 1 && hand.length > formatRules.maxHandSize) {
            setRuleToast('Discard down to your maximum hand size before ending your turn.');
            return;
        }
        markMutated();
        if (strictRules) setManaPool(EMPTY_MANA_POOL);
        if (phaseIdx < PHASES.length - 1) {
            const nextIdx = phaseIdx + 1;
            const nextId = PHASES[nextIdx]?.id;
            setPhaseIdx(nextIdx);
            if (strictRules && nextId === 'draw') {
                if (turn === 1 && formatRules.firstPlayerSkipsTurn1Draw) {
                    pushLog('The starting player skips their first draw in this format.');
                } else {
                    drawCard(1);
                }
            }
            if (nextId === 'upkeep' || nextId === 'end') {
                executePhaseTriggers(nextId);
            }
            return;
        }

        const firstBot = opponents.findIndex((o) => !o.eliminated);
        if (viewMode === 'bots' && firstBot >= 0) {
            setAttackingUids([]);
            setActiveSeat(firstBot + 1);
            setPhaseIdx(0);
            pushLog(`You pass the turn to ${opponents[firstBot].name}.`);
            return;
        }
        startHumanTurn();
    }, [
        isMyTurn,
        phaseIdx,
        turn,
        viewMode,
        opponents,
        formatRules.firstPlayerSkipsTurn1Draw,
        strictRules,
        drawCard,
        readyRoomOpen,
        mulliganOpen,
        stack,
        pendingTarget,
        pendingShockland,
        scryOpen,
        tutorOpen,
        hand.length,
        formatRules.maxHandSize,
        pushLog,
        executePhaseTriggers,
        startHumanTurn,
    ]);

    const removeOwnPermanent = (uid: string, mode: 'destroy' | 'exile') => {
        const item = battlefield.find((c) => c.uid === uid);
        if (!item) return;
        const reset: CardInstance = { ...item, tapped: false, counters: 0, summoningSick: false };
        setBattlefield((prev) => prev.filter((c) => c.uid !== uid));
        setAttackingUids((prev) => prev.filter((id) => id !== uid));
        setEquippedMap((prev) => cleanEquippedMap(prev, uid));
        if (commanderUids.has(uid)) setCommandZone((prev) => [...prev, reset]);
        else if (mode === 'exile') setExile((prev) => [reset, ...prev]);
        else setGraveyard((prev) => [reset, ...prev]);
    };

    const applyBotEvents = (events: BotEvent[]) => {
        for (const ev of events) {
            if (ev.kind === 'damage_you') {
                setLife((l) => l - ev.amount);
                if (ev.commander && ev.amount > 0) {
                    setCommanderDamageTaken((prev) => ({
                        ...prev,
                        [ev.sourceId]: (prev[ev.sourceId] ?? 0) + ev.amount,
                    }));
                }
            } else {
                removeOwnPermanent(ev.uid, ev.mode);
            }
        }
    };

    const runBotStepNow = () => {
        if (activeSeat === 0) return;
        const bot = opponents[activeSeat - 1];
        const advanceSeat = (opps: OpponentState[]) => {
            const nextIdx = opps.findIndex((o, i) => i > activeSeat - 1 && !o.eliminated);
            if (nextIdx >= 0) {
                setActiveSeat(nextIdx + 1);
                setPhaseIdx(0);
            } else {
                startHumanTurn();
            }
        };

        if (!bot || bot.eliminated) {
            advanceSeat(opponents);
            return;
        }

        const phase = (PHASES[phaseIdx]?.id ?? 'untap') as PhaseId;
        const human: HumanView = {
            name: playerName,
            life,
            alive: life > 0,
            creatures: battlefield
                .filter((c) => c.card.type_line.toLowerCase().includes('creature'))
                .map((c) => ({ uid: c.uid, card: c.card, tapped: c.tapped, counters: c.counters })),
        };
        const res = runBotStep(opponents, bot.id, phase, human, botRules, turn);
        markMutated();
        setOpponents(res.opponents);
        applyBotEvents(res.events);
        if (res.logs.length > 0) {
            setActionLog((prev) => [...[...res.logs].reverse(), ...prev].slice(0, 40));
        }

        if (res.next === 'pass') advanceSeat(res.opponents);
        else if (res.next === phase) setBotTick((t) => t + 1);
        else setPhaseIdx(PHASES.findIndex((p) => p.id === res.next));
    };

    const botStepRef = useRef(runBotStepNow);
    botStepRef.current = runBotStepNow;

    useEffect(() => {
        if (viewMode !== 'bots' || activeSeat === 0 || mulliganOpen) return;
        const phase = PHASES[phaseIdx]?.id;
        const delay = phase === 'untap' || phase === 'upkeep' || phase === 'draw' ? 380 : phase === 'end' ? 650 : 950;
        const timer = window.setTimeout(() => botStepRef.current(), delay);
        return () => window.clearTimeout(timer);
    }, [viewMode, activeSeat, phaseIdx, botTick, mulliganOpen]);

    const rollD20 = () => {
        setRollingDice(true);
        const result = Math.floor(Math.random() * 20) + 1;
        setTimeout(() => {
            setD20Value(result);
            setRollingDice(false);
            markMutated();
            pushLog(`Rolled a d20: ${result}.`);
        }, 500);
    };

    const adjustLife = (delta: number) => {
        if (strictRules) return;
        pushUndoSnapshot();
        markMutated();
        setLife((l) => l + delta);
    };

    const adjustMana = (color: ManaColor, delta: number) => {
        if (strictRules) return;
        pushUndoSnapshot();
        markMutated();
        setManaPool((prev) => ({
            ...prev,
            [color]: Math.max(0, (prev[color] || 0) + delta),
        }));
    };

    const clearManaPool = () => {
        if (strictRules) return;
        const hasAny = Object.values(manaPool).some((v) => v > 0);
        if (!hasAny) return;
        pushUndoSnapshot();
        markMutated();
        setManaPool(EMPTY_MANA_POOL);
        pushLog('Emptied mana pool.');
    };

    const commitEffectsResult = (res: ReturnType<typeof applyEffectsBatch>, baseLogs: string[]) => {
        setLibrary(res.library);
        setHand(res.hand);
        setBattlefield(res.battlefield);
        setLife(res.life);
        setOpponents(eliminateIfOut(res.opponents, botRules));
        if (res.openScry) setScryOpen(true);
        if (res.openTutor) setTutorOpen(true);

        const combined = [...baseLogs, ...res.logs];
        if (combined.length > 0) {
            setActionLog((prev) => [...[...combined].reverse(), ...prev].slice(0, 30));
        }
    };

    const castSpell = (item: CardInstance, source: 'hand' | 'command', nextPool: ManaPool) => {
        pushUndoSnapshot();
        markMutated();

        const nextHand = source === 'hand' ? hand.filter((c) => c.uid !== item.uid) : hand;
        if (source === 'hand') {
            setHand(nextHand);
        } else {
            setCommandZone((prev) => prev.filter((c) => c.uid !== item.uid));
            setCommanderCastCount((c) => c + 1);
        }
        setManaPool(nextPool);

        if (!isPermanentCard(item.card)) {
            const effects = parseCardEffects(item.card);
            const entry: StackItem = {
                kind: 'spell',
                uid: `stk-${item.uid}-${Date.now()}`,
                item: { ...item, tapped: false, summoningSick: false },
                source,
                effects,
            };
            setStack((prev) => [...prev, entry]);
            pushLog(`Cast ${item.card.name} onto the Stack.`);
            return;
        }

        const isCreature = (item.card.type_line || '').toLowerCase().includes('creature');
        const sick = strictRules && isCreature && !cardHasKeyword(item.card, 'Haste');
        const permanentItem: CardInstance = {
            ...item,
            tapped: false,
            counters: getInitialBattlefieldCounters(item.card, item.counters),
            summoningSick: sick,
        };
        const nextBattlefield = [...battlefield, permanentItem];
        // The Great Henge's tap ability is not an enters-the-battlefield effect.
        const etbEffects = isTheGreatHenge(item.card) ? [] : parseCardEffects(item.card);
        const res = applyEffectsBatch(
            {
                library,
                hand: nextHand,
                battlefield: nextBattlefield,
                life,
                opponents,
                strictRules,
            },
            etbEffects,
            item.card.name,
        );

        // The entry trigger joins the human stack; it is not resolved or sent to a graveyard here.
        const triggerItems = collectGreatHengeTriggerStackItems({
            entering: permanentItem,
            board: battlefield,
            controllerId: YOU_ID,
        });

        const castLog =
            source === 'command' ? `Cast Commander ${item.card.name}.` : `Cast ${item.card.name} onto the battlefield.`;
        const castLogs = [castLog];

        if (triggerItems.length > 0) {
            setStack((prev) => [...prev, ...triggerItems]);
            castLogs.push(
                `The Great Henge${triggerItems.length > 1 ? ` (x${triggerItems.length})` : ''}: triggered for ${item.card.name} → Stack.`,
            );
        }

        commitEffectsResult(res, castLogs);
        const enterSearch = strictRules ? getEnterLandSearchSpec(item.card) : null;
        if (enterSearch) setLandSearch({ spec: enterSearch });
    };

    const playFromHand = (item: CardInstance) => {
        if (strictRules && !isMyTurn && !isInstantSpeed(item.card)) {
            setRuleToast(`It's ${activeOpponent?.name ?? 'another player'}'s turn — only instants can be cast now.`);
            return;
        }
        const check = canPlayCardNow({
            card: item.card,
            phaseId: currentPhaseId,
            stackLength: stack.length,
            landsPlayedThisTurn,
            manaPool,
            fromCommandZone: false,
            commanderCastCount,
            format: table.format,
            strictMode: strictRules,
            greatestCreaturePower,
        });

        if (strictRules && !check.playable) {
            setRuleToast(check.reason || `Cannot play ${item.card.name} right now.`);
            return;
        }

        const isLand = (item.card.type_line || '').toLowerCase().includes('land');
        if (isLand) {
            if (strictRules) {
                const tapInfo = entersTappedInfo(item.card);
                if (tapInfo.isShockland) {
                    setPendingShockland(item);
                    return;
                }
                pushUndoSnapshot();
                markMutated();
                setLandsPlayedThisTurn((n) => n + 1);
                setHand((prev) => prev.filter((c) => c.uid !== item.uid));
                setBattlefield((prev) => [...prev, { ...item, tapped: tapInfo.entersTapped, summoningSick: false }]);
                pushLog(
                    tapInfo.entersTapped ? `Played ${item.card.name} (enters tapped).` : `Played ${item.card.name}.`,
                );
                return;
            }

            pushUndoSnapshot();
            markMutated();
            setHand((prev) => prev.filter((c) => c.uid !== item.uid));
            setBattlefield((prev) => [...prev, { ...item, tapped: false, summoningSick: false }]);
            pushLog(`Played ${item.card.name}.`);
            return;
        }

        if (strictRules) {
            const cost = check.cost ?? parseManaCostDetailed(item.card.mana_cost || '');
            const nextPool = spendMana(manaPool, cost);
            if (!nextPool) {
                setRuleToast(check.reason || `Insufficient mana to cast ${item.card.name}.`);
                return;
            }
            castSpell(item, 'hand', nextPool);
            return;
        }

        castSpell(item, 'hand', manaPool);
    };

    const resolveShocklandChoice = (payLife: boolean) => {
        if (!pendingShockland) return;
        pushUndoSnapshot();
        markMutated();
        setLandsPlayedThisTurn((n) => n + 1);
        setHand((prev) => prev.filter((c) => c.uid !== pendingShockland.uid));
        if (payLife) {
            setLife((l) => l - 2);
        }
        setBattlefield((prev) => [...prev, { ...pendingShockland, tapped: !payLife, summoningSick: false }]);
        pushLog(
            payLife
                ? `Played ${pendingShockland.card.name} untapped (paid 2 life).`
                : `Played ${pendingShockland.card.name} tapped.`,
        );
        setPendingShockland(null);
    };

    const playFromCommandZone = (item: CardInstance) => {
        const check = canPlayCardNow({
            card: item.card,
            phaseId: currentPhaseId,
            stackLength: stack.length,
            landsPlayedThisTurn,
            manaPool,
            fromCommandZone: true,
            commanderCastCount,
            format: table.format,
            strictMode: strictRules,
            greatestCreaturePower,
        });

        if (strictRules && !check.playable) {
            setRuleToast(check.reason || `Cannot cast ${item.card.name} right now.`);
            return;
        }

        if (strictRules) {
            const extraTax = commanderCastCount * formatRules.commanderTaxStep;
            const cost = check.cost ?? parseManaCostDetailed(item.card.mana_cost || '', extraTax);
            const nextPool = spendMana(manaPool, cost);
            if (!nextPool) {
                setRuleToast(check.reason || `Insufficient mana to cast ${item.card.name}.`);
                return;
            }
            castSpell(item, 'command', nextPool);
            return;
        }

        castSpell(item, 'command', manaPool);
    };

    const resolveTopOfStack = () => {
        if (stack.length === 0) return;
        pushUndoSnapshot();
        markMutated();

        const top = stack[stack.length - 1];

        if (isGreatHengeTriggerStackItem(top)) {
            // Triggered ability: resolve against the current board, never to the graveyard.
            const next = applyGreatHengeEntryTrigger({ library, hand, battlefield }, top);
            setStack((prev) => prev.slice(0, -1));
            setLibrary(next.library);
            setHand(next.hand);
            setBattlefield(next.battlefield);
            if (next.logs.length > 0) {
                setActionLog((prev) => [...[...next.logs].reverse(), ...prev].slice(0, 30));
            }
            return;
        }

        const targetSpec = getTargetingSpec(top.item.card);

        setStack((prev) => prev.slice(0, -1));
        setGraveyard((prev) => [{ ...top.item, tapped: false, counters: 0, summoningSick: false }, ...prev]);

        const res = applyEffectsBatch(
            {
                library,
                hand,
                battlefield,
                life,
                opponents,
                strictRules,
            },
            top.effects,
            top.item.card.name,
            Boolean(targetSpec),
        );
        commitEffectsResult(res, [`Resolved ${top.item.card.name} → Graveyard.`]);

        if (targetSpec) {
            setPendingEquipUid(null);
            setPendingTarget({ sourceName: top.item.card.name, spec: targetSpec });
        }
    };

    const resolveAllStack = () => {
        if (stack.length === 0) return;
        pushUndoSnapshot();
        markMutated();

        const lifo = [...stack].reverse();
        let curState: EffectsBatchState = {
            library,
            hand,
            battlefield,
            life,
            opponents,
            strictRules,
        };
        let openScry = false;
        let openTutor = false;
        let lastTarget: PendingTargetState | null = null;
        const allLogs: string[] = [];
        const resolvedToGy: CardInstance[] = [];

        for (const entry of lifo) {
            if (isGreatHengeTriggerStackItem(entry)) {
                // Triggered ability: resolved in place, never added to the graveyard pile.
                const step = applyGreatHengeEntryTrigger(
                    {
                        library: curState.library,
                        hand: curState.hand,
                        battlefield: curState.battlefield,
                    },
                    entry,
                );
                curState = {
                    ...curState,
                    library: step.library,
                    hand: step.hand,
                    battlefield: step.battlefield,
                };
                allLogs.push(...step.logs);
                continue;
            }

            const targetSpec = getTargetingSpec(entry.item.card);
            if (targetSpec) {
                lastTarget = { sourceName: entry.item.card.name, spec: targetSpec };
            }
            resolvedToGy.push({
                ...entry.item,
                tapped: false,
                counters: 0,
                summoningSick: false,
            });
            allLogs.push(`Resolved ${entry.item.card.name} → Graveyard.`);
            const step = applyEffectsBatch(curState, entry.effects, entry.item.card.name, Boolean(targetSpec));
            curState = {
                library: step.library,
                hand: step.hand,
                battlefield: step.battlefield,
                life: step.life,
                opponents: step.opponents,
                strictRules: curState.strictRules,
            };
            if (step.openScry) openScry = true;
            if (step.openTutor) openTutor = true;
            allLogs.push(...step.logs);
        }

        setStack([]);
        setGraveyard((prev) => [...resolvedToGy.reverse(), ...prev]);
        setLibrary(curState.library);
        setHand(curState.hand);
        setBattlefield(curState.battlefield);
        setLife(curState.life);
        setOpponents(curState.opponents);
        if (openScry) setScryOpen(true);
        if (openTutor) setTutorOpen(true);
        if (lastTarget) {
            setPendingEquipUid(null);
            setPendingTarget(lastTarget);
        }
        setActionLog((prev) => [...[...allLogs].reverse(), ...prev].slice(0, 30));
    };

    const counterStackItem = (uid: string) => {
        const target = stack.find((s) => s.uid === uid);
        if (!target) return;
        pushUndoSnapshot();
        markMutated();
        setStack((prev) => prev.filter((s) => s.uid !== uid));
        if (isGreatHengeTriggerStackItem(target)) {
            pushLog(`Countered The Great Henge trigger (ability removed from the Stack).`);
            return;
        }
        setGraveyard((prev) => [{ ...target.item, tapped: false, counters: 0, summoningSick: false }, ...prev]);
        pushLog(`Countered ${target.item.card.name} (moved to Graveyard).`);
    };

    const handleTargetOwnPermanent = (item: CardInstance) => {
        if (!pendingTarget) return;
        pushUndoSnapshot();
        markMutated();

        const { sourceName, spec } = pendingTarget;
        const resetItem: CardInstance = {
            ...item,
            tapped: false,
            counters: 0,
            summoningSick: false,
        };

        if (spec.action === 'destroy') {
            setBattlefield((prev) => prev.filter((c) => c.uid !== item.uid));
            setAttackingUids((prev) => prev.filter((id) => id !== item.uid));
            setEquippedMap((prev) => cleanEquippedMap(prev, item.uid));
            setGraveyard((prev) => [resetItem, ...prev]);
            pushLog(`${sourceName}: destroyed ${item.card.name} (moved to Graveyard).`);
        } else if (spec.action === 'exile') {
            setBattlefield((prev) => prev.filter((c) => c.uid !== item.uid));
            setAttackingUids((prev) => prev.filter((id) => id !== item.uid));
            setEquippedMap((prev) => cleanEquippedMap(prev, item.uid));
            setExile((prev) => [resetItem, ...prev]);

            const isSwords = sourceName.toLowerCase().includes('swords to plowshares');
            if (isSwords) {
                const power = Math.max(
                    0,
                    (Number.parseInt(item.card.power || '0', 10) || 0) + Math.max(0, item.counters),
                );
                if (power > 0) {
                    setLife((l) => l + power);
                }
                pushLog(`${sourceName}: exiled ${item.card.name} (gained ${power} life).`);
            } else {
                pushLog(`${sourceName}: exiled ${item.card.name}.`);
            }
        } else if (spec.action === 'bounce') {
            setBattlefield((prev) => prev.filter((c) => c.uid !== item.uid));
            setAttackingUids((prev) => prev.filter((id) => id !== item.uid));
            setEquippedMap((prev) => cleanEquippedMap(prev, item.uid));
            setHand((prev) => [...prev, resetItem]);
            pushLog(`${sourceName}: returned ${item.card.name} to your hand.`);
        } else if (spec.action === 'damage') {
            const dmg = spec.amount ?? 3;
            if (isPlaneswalker(item.card)) {
                const remaining = Math.max(0, item.counters - dmg);
                if (remaining <= 0) {
                    setBattlefield((prev) => prev.filter((c) => c.uid !== item.uid));
                    setEquippedMap((prev) => cleanEquippedMap(prev, item.uid));
                    setGraveyard((prev) => [resetItem, ...prev]);
                    pushLog(`${sourceName}: dealt ${dmg} damage to ${item.card.name} (moved to Graveyard).`);
                } else {
                    setBattlefield((prev) => prev.map((c) => (c.uid === item.uid ? { ...c, counters: remaining } : c)));
                    pushLog(`${sourceName}: dealt ${dmg} damage to ${item.card.name} (${remaining} loyalty left).`);
                }
            } else if ((item.card.type_line || '').toLowerCase().includes('creature')) {
                const baseTough = Number.parseInt(item.card.toughness || '0', 10);
                const effectiveTough = (Number.isFinite(baseTough) ? baseTough : 0) + item.counters;
                if (Number.isFinite(baseTough) && effectiveTough <= dmg) {
                    setBattlefield((prev) => prev.filter((c) => c.uid !== item.uid));
                    setAttackingUids((prev) => prev.filter((id) => id !== item.uid));
                    setEquippedMap((prev) => cleanEquippedMap(prev, item.uid));
                    setGraveyard((prev) => [resetItem, ...prev]);
                    pushLog(`${sourceName}: dealt ${dmg} damage to ${item.card.name} (destroyed).`);
                } else {
                    pushLog(`${sourceName}: dealt ${dmg} damage to ${item.card.name}.`);
                }
            } else {
                pushLog(`${sourceName}: dealt ${dmg} damage to ${item.card.name}.`);
            }
        }

        setPendingTarget(null);
    };

    const handleTargetOpponentPermanent = (opponentId: string, permUid: string) => {
        if (!pendingTarget) return;
        const targetOpp = opponents.find((o) => o.id === opponentId);
        const perm = targetOpp?.battlefield.find((p) => p.uid === permUid);
        if (!targetOpp || !perm) return;

        pushUndoSnapshot();
        markMutated();

        const { sourceName, spec } = pendingTarget;
        const permCard = botCard(perm.key);
        let next: OpponentState = targetOpp;
        let msg = `${sourceName}: targeted ${targetOpp.name}'s ${perm.key}.`;

        if (spec.action === 'destroy') {
            next = sendFromBattlefield(targetOpp, permUid, 'destroy');
            msg = `${sourceName}: destroyed ${targetOpp.name}'s ${perm.key}.`;
        } else if (spec.action === 'exile') {
            const isSwords = sourceName.toLowerCase().includes('swords to plowshares');
            const lifeGain = isSwords ? Math.max(0, Number.parseInt(permCard.power || '0', 10) || 0) : 0;
            next = { ...sendFromBattlefield(targetOpp, permUid, 'exile') };
            next = { ...next, life: next.life + lifeGain };
            msg = `${sourceName}: exiled ${targetOpp.name}'s ${perm.key}${lifeGain > 0 ? ` (they gain ${lifeGain} life)` : ''}.`;
        } else if (spec.action === 'bounce') {
            next = {
                ...targetOpp,
                battlefield: targetOpp.battlefield.filter((p) => p.uid !== permUid),
                hand: [...targetOpp.hand, { uid: perm.uid, key: perm.key }],
            };
            msg = `${sourceName}: returned ${targetOpp.name}'s ${perm.key} to hand.`;
        } else if (spec.action === 'damage') {
            const dmg = spec.amount ?? 3;
            const tough = (Number.parseInt(permCard.toughness || '', 10) || 0) + perm.counters;
            const isCreatureTarget = permCard.type_line.toLowerCase().includes('creature');
            if (isCreatureTarget && tough <= dmg) {
                next = sendFromBattlefield(targetOpp, permUid, 'destroy');
                msg = `${sourceName}: dealt ${dmg} to ${targetOpp.name}'s ${perm.key} (destroyed).`;
            } else {
                msg = `${sourceName}: dealt ${dmg} to ${targetOpp.name}'s ${perm.key}.`;
            }
        }

        setOpponents((prev) => prev.map((o) => (o.id === opponentId ? next : o)));
        pushLog(msg);
        setPendingTarget(null);
    };

    const toggleAttacker = (item: CardInstance) => {
        if (!item.card.type_line.toLowerCase().includes('creature')) return;
        if (attackingUids.includes(item.uid)) {
            setAttackingUids((prev) => prev.filter((id) => id !== item.uid));
            return;
        }

        const atkCheck = canCreatureAttack(item.card, {
            tapped: item.tapped,
            enteredTurn: strictRules && item.summoningSick ? turn : 0,
            currentTurn: turn,
        });
        if (!atkCheck.canAttack) {
            setRuleToast(atkCheck.reason || `${item.card.name} cannot attack.`);
            return;
        }
        setAttackingUids((prev) => [...prev, item.uid]);
    };

    const livingOpponents = useMemo(() => opponents.filter((opp) => !opp.eliminated), [opponents]);
    const selectedCombatTarget = useMemo(
        () => opponents.find((opp) => opp.id === combatTargetId && !opp.eliminated) ?? livingOpponents[0] ?? null,
        [opponents, combatTargetId, livingOpponents],
    );

    const dealCombatDamage = () => {
        if (attackingUids.length === 0 || !selectedCombatTarget) return;
        const attackers = battlefield.filter((c) => attackingUids.includes(c.uid));
        if (attackers.length === 0) return;

        pushUndoSnapshot();
        markMutated();

        const res = defendAgainst(
            selectedCombatTarget,
            attackers.map((atk) => ({
                uid: atk.uid,
                name: atk.card.name,
                power: Math.max(0, (Number.parseInt(atk.card.power || '0', 10) || 0) + atk.counters),
                toughness: (Number.parseInt(atk.card.toughness || '0', 10) || 0) + atk.counters,
                commander: commanderUids.has(atk.uid),
                lifelink: cardHasKeyword(atk.card, 'Lifelink'),
            })),
            YOU_ID,
            botRules,
        );

        setOpponents((prev) => prev.map((o) => (o.id === res.defender.id ? res.defender : o)));
        setBattlefield((prev) =>
            prev.map((c) => (attackingUids.includes(c.uid) && doesAttackTapCard(c.card) ? { ...c, tapped: true } : c)),
        );
        for (const uid of res.deadAttackers) removeOwnPermanent(uid, 'destroy');
        if (res.lifelinkGain > 0) setLife((l) => l + res.lifelinkGain);

        setAttackingUids([]);
        const logs = [
            `Combat: ${attackers.length} attacker(s) dealt ${res.damageDealt} damage to ${selectedCombatTarget.name}${
                res.lifelinkGain > 0 ? ` (+${res.lifelinkGain} life via Lifelink)` : ''
            }.`,
            ...res.logs,
            ...(res.defender.eliminated && !selectedCombatTarget.eliminated
                ? [`${selectedCombatTarget.name} is eliminated!`]
                : []),
        ];
        setActionLog((prev) => [...[...logs].reverse(), ...prev].slice(0, 40));
    };

    const moveCard = (
        item: CardInstance,
        from: 'hand' | 'battlefield' | 'graveyard' | 'exile',
        to: 'hand' | 'battlefield' | 'graveyard' | 'exile' | 'command',
    ) => {
        if (
            strictRules &&
            !(
                from === 'hand' &&
                to === 'graveyard' &&
                isMyTurn &&
                currentPhaseId === 'end' &&
                hand.length > formatRules.maxHandSize
            )
        )
            return;
        pushUndoSnapshot();
        markMutated();
        if (from === 'hand') setHand((p) => p.filter((c) => c.uid !== item.uid));
        if (from === 'battlefield') {
            setBattlefield((p) => p.filter((c) => c.uid !== item.uid));
            setAttackingUids((p) => p.filter((id) => id !== item.uid));
            setEquippedMap((p) => cleanEquippedMap(p, item.uid));
            if (pendingEquipUid === item.uid) setPendingEquipUid(null);
        }
        if (from === 'graveyard') setGraveyard((p) => p.filter((c) => c.uid !== item.uid));
        if (from === 'exile') setExile((p) => p.filter((c) => c.uid !== item.uid));

        const isCreature = (item.card.type_line || '').toLowerCase().includes('creature');
        const resetItem: CardInstance = {
            ...item,
            tapped: false,
            counters: to === 'battlefield' ? getInitialBattlefieldCounters(item.card, item.counters) : 0,
            summoningSick: to === 'battlefield' && strictRules && isCreature && !cardHasKeyword(item.card, 'Haste'),
        };
        if (to === 'hand') setHand((p) => [...p, resetItem]);
        if (to === 'battlefield') setBattlefield((p) => [...p, resetItem]);
        if (to === 'graveyard') setGraveyard((p) => [resetItem, ...p]);
        if (to === 'exile') setExile((p) => [resetItem, ...p]);
        if (to === 'command') setCommandZone((p) => [...p, resetItem]);

        const destNames = {
            hand: 'Hand',
            battlefield: 'Battlefield',
            graveyard: 'Graveyard',
            exile: 'Exile',
            command: 'Command Zone',
        };
        pushLog(`Moved ${item.card.name} to ${destNames[to]}.`);

        if (to === 'battlefield') {
            const triggerItems = collectGreatHengeTriggerStackItems({
                entering: resetItem,
                board: battlefield,
                controllerId: YOU_ID,
            });
            if (triggerItems.length > 0) {
                setStack((prev) => [...prev, ...triggerItems]);
                pushLog(
                    `The Great Henge${triggerItems.length > 1 ? ` (x${triggerItems.length})` : ''}: triggered for ${item.card.name} → Stack.`,
                );
            }
        }
    };

    const chosenManaContext = {
        commanderColorIdentity,
        opponentLands: opponents
            .filter((opponent) => !opponent.eliminated)
            .flatMap((opponent) =>
                opponent.battlefield.map((permanent) => ({ colors: getBotLandManaColors(permanent.key, opponent) })),
            ),
    };

    const activateFilteredSource = (uid: string, abilityId: string, choice?: ManaColor) => {
        const target = battlefield.find((c) => c.uid === uid);
        if (!strictRules || !isMyTurn || !target || !isManaActivationCard(target.card)) return;
        const result = activateMana(target.card, { abilityId, choice }, { tapped: target.tapped, manaPool });
        if (!result.ok) return;
        pushUndoSnapshot();
        markMutated();
        setBattlefield((prev) => prev.map((c) => (c.uid === uid ? { ...c, tapped: result.nextState.tapped } : c)));
        setManaPool(result.nextState.manaPool);
        const lifeLost = result.effects.find((effect) => effect.kind === 'lose-life');
        if (lifeLost?.kind === 'lose-life') setLife((prev) => prev - lifeLost.amount);
        pushLog(
            `${target.card.name}: ${abilityId === 'add-rg' ? 'paid {1} and added {R}{G}' : 'added mana'}${
                lifeLost?.kind === 'lose-life' ? `, dealt ${lifeLost.amount} damage to you` : ''
            }.`,
        );
    };

    const toggleTap = (uid: string, color?: ChosenManaColor) => {
        const target = battlefield.find((c) => c.uid === uid);
        if (!target) return;
        if (strictRules && isManaActivationCard(target.card)) return;
        if (strictRules && findChosenManaSource(target.card)) {
            if (!isMyTurn || !color) return;
            const choice = activateChosenMana(
                target.card,
                {
                    tapped: target.tapped,
                    enteredTurn: target.summoningSick ? turn : turn - 1,
                    currentTurn: turn,
                },
                chosenManaContext,
                color,
            );
            if (!choice.ok) return;
            pushUndoSnapshot();
            markMutated();
            setBattlefield((prev) => prev.map((c) => (c.uid === uid ? { ...c, tapped: choice.nextState.tapped } : c)));
            setManaPool((prev) => ({ ...prev, [color]: prev[color] + (choice.mana[color] ?? 0) }));
            pushLog(`${target.card.name}: added {${color}}.`);
            return;
        }

        if (
            strictRules &&
            (target.tapped ||
                target.summoningSick ||
                !isMyTurn ||
                !Object.values(getManaForPermanent(target.card, commanderColorIdentity)).some((value) => value > 0))
        )
            return;
        pushUndoSnapshot();
        markMutated();

        const willTap = !target.tapped;
        setBattlefield((prev) => prev.map((c) => (c.uid === uid ? { ...c, tapped: willTap } : c)));

        if (willTap) {
            const fixed = activateFixedMana(target.card, {
                tapped: target.tapped,
                enteredTurn: target.summoningSick ? turn : turn - 1,
                currentTurn: turn,
            });
            const parsedTapMana = fixed.ok ? fixed.mana : getTapAbilityMana(target.card);
            const generated = Object.values(parsedTapMana).some((value) => (value ?? 0) > 0)
                ? parsedTapMana
                : getManaForPermanent(target.card, commanderColorIdentity);
            const entries = Object.entries(generated) as Array<[ManaColor, number]>;
            if (entries.length > 0) {
                setManaPool((prev) => {
                    const next = { ...prev };
                    for (const [col, amount] of entries) {
                        next[col] = (next[col] || 0) + amount;
                    }
                    return next;
                });
            }

            const lifeGain = getTapAbilityLifeGain(target.card);
            if (lifeGain > 0) {
                setLife((prev) => prev + lifeGain);
                pushLog(`${target.card.name}: gained ${lifeGain} life from its tap ability.`);
            }
        }
    };

    const adjustCounter = (uid: string, delta: number) => {
        if (strictRules) return;
        pushUndoSnapshot();
        markMutated();
        setBattlefield((prev) => prev.map((c) => (c.uid === uid ? { ...c, counters: c.counters + delta } : c)));
    };

    const adjustLoyalty = (item: CardInstance, delta: number) => {
        if (strictRules) return;
        pushUndoSnapshot();
        markMutated();
        const nextLoyalty = Math.max(0, item.counters + delta);
        setBattlefield((prev) => prev.map((c) => (c.uid === item.uid ? { ...c, counters: nextLoyalty } : c)));
        pushLog(`Loyalty (${item.card.name}): ${delta > 0 ? `+${delta}` : delta} → ${nextLoyalty}.`);
    };

    const sacrificeTreasureForMana = (item: CardInstance) => {
        pushUndoSnapshot();
        markMutated();
        setBattlefield((prev) => prev.filter((c) => c.uid !== item.uid));
        setGraveyard((prev) => [{ ...item, tapped: false, counters: 0, summoningSick: false }, ...prev]);

        const generated = getManaForPermanent(item.card, commanderColorIdentity);
        const entries = Object.entries(generated) as Array<[ManaColor, number]>;
        const [addedColor, addedAmt] = entries[0] ?? (['C', 1] as [ManaColor, number]);

        setManaPool((prev) => ({
            ...prev,
            [addedColor]: (prev[addedColor] || 0) + addedAmt,
        }));
        pushLog(`Sacrificed ${item.card.name} → added ${addedAmt} ${MANA_COLOR_NAMES[addedColor]} mana.`);
    };

    const handleEquipCreature = (creature: CardInstance) => {
        if (strictRules || !pendingEquipUid) return;
        const equipment = battlefield.find((c) => c.uid === pendingEquipUid);
        if (!equipment) {
            setPendingEquipUid(null);
            return;
        }
        pushUndoSnapshot();
        markMutated();
        setEquippedMap((prev) => ({ ...prev, [equipment.uid]: creature.uid }));
        setPendingEquipUid(null);
        pushLog(`Equipped ${equipment.card.name} to ${creature.card.name}.`);
    };

    const createToken = (kind: 'creature' | 'treasure') => {
        if (strictRules) return;
        pushUndoSnapshot();
        markMutated();
        const uid = `tok-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const isCreature = kind === 'creature';
        const tokenCard = buildTokenCard(isCreature ? 'Spirit Soldier' : 'Treasure', !isCreature, uid);

        setBattlefield((prev) => [
            ...prev,
            {
                uid,
                card: tokenCard,
                finish: 'foil',
                tapped: false,
                counters: 0,
                summoningSick: strictRules && isCreature && !cardHasKeyword(tokenCard, 'Haste'),
            },
        ]);
        pushLog(`Created token: ${tokenCard.name}.`);
    };

    const handleApplyScry = ({
        top,
        bottom,
        graveyard: toGy,
        inspectedCount,
    }: {
        top: CardInstance[];
        bottom: CardInstance[];
        graveyard: CardInstance[];
        inspectedCount: number;
    }) => {
        pushUndoSnapshot();
        markMutated();
        const remaining = library.slice(inspectedCount);
        setLibrary([...top, ...remaining, ...bottom]);
        if (toGy.length > 0) {
            setGraveyard((prev) => [...toGy, ...prev]);
        }
        setScryOpen(false);
        pushLog(
            `Scry/Surveil (${inspectedCount}): ${top.length} top, ${bottom.length} bottom, ${toGy.length} graveyard.`,
        );
    };

    const handleTutorToHand = (item: CardInstance) => {
        pushUndoSnapshot();
        markMutated();
        setLibrary((prev) => prev.filter((c) => c.uid !== item.uid));
        setHand((prev) => [...prev, { ...item, tapped: false, counters: 0 }]);
        pushLog(`Tutored ${item.card.name} to hand.`);
    };

    const handleTutorToBattlefield = (item: CardInstance) => {
        pushUndoSnapshot();
        markMutated();
        const isCreature = (item.card.type_line || '').toLowerCase().includes('creature');
        const permanentItem: CardInstance = {
            ...item,
            tapped: false,
            counters: getInitialBattlefieldCounters(item.card, 0),
            summoningSick: strictRules && isCreature && !cardHasKeyword(item.card, 'Haste'),
        };
        setLibrary((prev) => prev.filter((c) => c.uid !== item.uid));
        setBattlefield((prev) => [...prev, permanentItem]);
        pushLog(`Tutored ${item.card.name} onto the battlefield.`);

        const triggerItems = collectGreatHengeTriggerStackItems({
            entering: permanentItem,
            board: battlefield,
            controllerId: YOU_ID,
        });
        if (triggerItems.length > 0) {
            setStack((prev) => [...prev, ...triggerItems]);
            pushLog(
                `The Great Henge${triggerItems.length > 1 ? ` (x${triggerItems.length})` : ''}: triggered for ${item.card.name} → Stack.`,
            );
        }
    };

    const finishLandSearch = (item: CardInstance | null) => {
        if (!landSearch) return;
        const outcome = resolveLandSearch(
            landSearch.spec,
            library.map((c) => c.card),
            item ? library.findIndex((c) => c.uid === item.uid) : null,
        );
        if (!outcome.ok) return;
        pushUndoSnapshot();
        markMutated();
        const found = outcome.found && item ? item : null;
        setLibrary(shuffleArray(found ? library.filter((c) => c.uid !== found.uid) : library));
        if (found) {
            setBattlefield((prev) => [
                ...prev,
                { ...found, tapped: outcome.entersTapped, counters: 0, summoningSick: false },
            ]);
        }
        pushLog(
            `${landSearch.spec.name}: ${found ? `put ${found.card.name} onto the battlefield${outcome.entersTapped ? ' tapped' : ''}` : 'found nothing'}, then shuffled.`,
        );
        setLandSearch(null);
    };

    const sacrificeForLandSearch = (item: CardInstance) => {
        if (!strictRules || landSearch) return;
        const activation = activateLandSearch(item.card, { zone: 'battlefield', controlledByActivator: true });
        if (!activation.ok) return;
        pushUndoSnapshot();
        markMutated();
        setBattlefield((prev) => prev.filter((c) => c.uid !== item.uid));
        setGraveyard((prev) => [{ ...item, tapped: false, counters: 0, summoningSick: false }, ...prev]);
        pushLog(`Sacrificed ${item.card.name}.`);
        setLandSearch({ spec: activation.spec });
    };

    const handleCloseTutorAndShuffle = useCallback(() => {
        setTutorOpen(false);
        markMutated();
        setLibrary((prev) => shuffleArray(prev));
        pushLog('Shuffled library after searching.');
    }, [pushLog]);

    const adjustOpponent = (opponentId: string, change: (o: OpponentState) => OpponentState) => {
        if (strictRules) return;
        markMutated();
        setOpponents((prev) =>
            prev.map((opp) => {
                if (opp.id !== opponentId) return opp;
                const next = change(opp);
                return { ...next, eliminated: isOut(next, botRules) };
            }),
        );
    };
    const handleAdjustOpponentLife = (opponentId: string, delta: number) =>
        adjustOpponent(opponentId, (o) => ({ ...o, life: o.life + delta }));
    const handleAdjustOpponentPoison = (opponentId: string, delta: number) =>
        adjustOpponent(opponentId, (o) => ({ ...o, poison: Math.max(0, o.poison + delta) }));
    const adjustCommanderDamageTaken = (sourceId: string, delta: number) => {
        if (strictRules) return;
        markMutated();
        setCommanderDamageTaken((prev) => ({
            ...prev,
            [sourceId]: Math.max(0, (prev[sourceId] ?? 0) + delta),
        }));
    };

    // Build serialized state payload for PATCH /tables/{code}
    const buildStatePayload = useCallback((): string => {
        const payload: ParsedInitialState = {
            playmat: playmatId,
            sleeve: sleeveId,
            host: initialParsed.host,
            deck_id: initialParsed.deck_id,
            deck_cards: initialParsed.deck_cards,
            log: actionLog,
            life,
            poison,
            commanderDamageTaken,
            manaPool,
            opponents,
            viewMode,
            readyRoomDone: !readyRoomOpen,
            mulliganDone: !mulliganOpen,
            strictRules,
            landsPlayedThisTurn,
            commanderCastCount,
            stack,
            equippedMap,
            zones: {
                library,
                hand,
                battlefield,
                graveyard,
                exile,
                commandZone,
            },
        };
        return JSON.stringify(payload);
    }, [
        playmatId,
        sleeveId,
        initialParsed.host,
        initialParsed.deck_id,
        initialParsed.deck_cards,
        actionLog,
        life,
        poison,
        commanderDamageTaken,
        manaPool,
        opponents,
        viewMode,
        mulliganOpen,
        readyRoomOpen,
        strictRules,
        landsPlayedThisTurn,
        commanderCastCount,
        stack,
        equippedMap,
        library,
        hand,
        battlefield,
        graveyard,
        exile,
        commandZone,
    ]);

    const pushStateToServer = useCallback(async () => {
        setSyncStatus('saving');
        try {
            const xsrf = getXsrfToken();
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            };
            if (xsrf) {
                headers['X-XSRF-TOKEN'] = xsrf;
            }

            const res = await fetch(`/tables/${encodeURIComponent(table.code)}`, {
                method: 'PATCH',
                credentials: 'same-origin',
                headers,
                body: JSON.stringify({
                    turn_number: turn,
                    active_seat: activeSeat,
                    current_phase: PHASES[phaseIdx]?.id ?? 'main1',
                    state_json: buildStatePayload(),
                }),
            });

            if (!res.ok) {
                setSyncStatus('error');
                return;
            }
            setSyncStatus('saved');
        } catch {
            setSyncStatus('error');
        }
    }, [table.code, turn, activeSeat, phaseIdx, buildStatePayload]);

    const pullStateFromServer = async () => {
        setPullingRemote(true);
        try {
            const res = await fetch(`/tables/${encodeURIComponent(table.code)}/state`, {
                method: 'GET',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            if (!res.ok) {
                setSyncStatus('error');
                return;
            }
            const remote = (await res.json()) as GameTable;
            let parsed: ParsedInitialState = {};
            try {
                parsed = JSON.parse(remote.state_json || '{}');
            } catch {
                parsed = {};
            }

            hasMutatedRef.current = false;
            setTurn(remote.turn_number || 1);
            const nextPhaseIdx = PHASES.findIndex((p) => p.id === remote.current_phase);
            if (nextPhaseIdx >= 0) setPhaseIdx(nextPhaseIdx);
            if (parsed.playmat) setPlaymatId(parsed.playmat);
            if (parsed.sleeve) setSleeveId(parsed.sleeve);
            if (typeof parsed.life === 'number') setLife(parsed.life);
            setActiveSeat(remote.active_seat || 0);
            if (typeof parsed.poison === 'number') setPoison(parsed.poison);
            if (parsed.commanderDamageTaken) setCommanderDamageTaken(parsed.commanderDamageTaken);
            if (parsed.manaPool) setManaPool(parsed.manaPool);
            if (Array.isArray(parsed.opponents) && parsed.opponents.every(isEngineOpponent)) {
                setOpponents(parsed.opponents);
            }
            if (typeof parsed.landsPlayedThisTurn === 'number') {
                setLandsPlayedThisTurn(parsed.landsPlayedThisTurn);
            }
            if (typeof parsed.commanderCastCount === 'number') {
                setCommanderCastCount(parsed.commanderCastCount);
            }
            if (Array.isArray(parsed.stack)) setStack(normalizeStackItems(parsed.stack));
            if (parsed.equippedMap) setEquippedMap(parsed.equippedMap);
            if (parsed.zones) {
                setLibrary(parsed.zones.library);
                setHand(parsed.zones.hand);
                setBattlefield(parsed.zones.battlefield);
                setGraveyard(parsed.zones.graveyard);
                setExile(parsed.zones.exile);
                setCommandZone(parsed.zones.commandZone);
            }
            if (parsed.log?.length) {
                setActionLog(['Synced table from server.', ...parsed.log].slice(0, 30));
            } else {
                pushLog('Synced table from server.');
            }
            setSyncStatus('saved');
        } catch {
            setSyncStatus('error');
        } finally {
            setPullingRemote(false);
        }
    };

    // Debounced auto-sync on user mutations
    useEffect(() => {
        if (!autoSync || !hasMutatedRef.current) return;
        const timer = window.setTimeout(() => {
            void pushStateToServer();
        }, 450);
        return () => window.clearTimeout(timer);
    }, [autoSync, pushStateToServer]);

    // Global keyboard shortcuts (using ref so handlers always see latest state)
    const anyModalOpen =
        readyRoomOpen ||
        mulliganOpen ||
        scryOpen ||
        tutorOpen ||
        zoneModal !== null ||
        opponentZone !== null ||
        inspectedCard !== null ||
        pendingShockland !== null;

    const shortcutHandlersRef = useRef({
        nextPhase,
        drawOne: () => {
            if (!strictRules) drawCard(1);
        },
        untapAll,
        shuffleLibrary,
        handleUndo,
        anyModalOpen,
        handleEscape: () => {
            if (pendingTarget) setPendingTarget(null);
            else if (pendingEquipUid) setPendingEquipUid(null);
            else if (pendingShockland) setPendingShockland(null);
            else if (inspectedCard) setInspectedCard(null);
            else if (opponentZone) setOpponentZone(null);
            else if (zoneModal) setZoneModal(null);
            else if (scryOpen) setScryOpen(false);
            else if (tutorOpen) handleCloseTutorAndShuffle();
            else if (shortcutsOpen) setShortcutsOpen(false);
        },
    });

    shortcutHandlersRef.current = {
        nextPhase,
        drawOne: () => {
            if (!strictRules) drawCard(1);
        },
        untapAll,
        shuffleLibrary,
        handleUndo,
        anyModalOpen,
        handleEscape: () => {
            if (pendingTarget) setPendingTarget(null);
            else if (pendingEquipUid) setPendingEquipUid(null);
            else if (pendingShockland) setPendingShockland(null);
            else if (inspectedCard) setInspectedCard(null);
            else if (opponentZone) setOpponentZone(null);
            else if (zoneModal) setZoneModal(null);
            else if (scryOpen) setScryOpen(false);
            else if (tutorOpen) handleCloseTutorAndShuffle();
            else if (shortcutsOpen) setShortcutsOpen(false);
        },
    };

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const isTyping =
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable);

            if (e.key === 'Escape') {
                shortcutHandlersRef.current.handleEscape();
                return;
            }

            if (isTyping || shortcutHandlersRef.current.anyModalOpen) return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                shortcutHandlersRef.current.handleUndo();
                return;
            }

            if (e.ctrlKey || e.metaKey || e.altKey) return;

            if (e.code === 'Space') {
                e.preventDefault();
                shortcutHandlersRef.current.nextPhase();
            } else if (e.key.toLowerCase() === 'd') {
                e.preventDefault();
                shortcutHandlersRef.current.drawOne();
            } else if (e.key.toLowerCase() === 'u') {
                e.preventDefault();
                shortcutHandlersRef.current.untapAll();
            } else if (e.key.toLowerCase() === 's') {
                e.preventDefault();
                shortcutHandlersRef.current.shuffleLibrary();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // Split battlefield into organized zones
    const landsOnBoard = battlefield.filter((c) => c.card.type_line.toLowerCase().includes('land'));
    const creaturesOnBoard = battlefield.filter(
        (c) =>
            !c.card.type_line.toLowerCase().includes('land') &&
            (c.card.type_line.toLowerCase().includes('creature') ||
                c.card.type_line.toLowerCase().includes('planeswalker')),
    );
    const otherOnBoard = battlefield.filter(
        (c) =>
            !c.card.type_line.toLowerCase().includes('land') &&
            !c.card.type_line.toLowerCase().includes('creature') &&
            !c.card.type_line.toLowerCase().includes('planeswalker'),
    );

    // Opening Hand Heuristics
    const handLands = hand.filter((c) => c.card.type_line.toLowerCase().includes('land')).length;
    const handNonLands = hand.filter((c) => !c.card.type_line.toLowerCase().includes('land'));
    const handAvgCmc =
        handNonLands.length > 0
            ? (handNonLands.reduce((s, c) => s + c.card.cmc, 0) / handNonLands.length).toFixed(1)
            : '0.0';
    const handPlaysByT3 = handNonLands.filter((c) => c.card.cmc <= 3).length;

    const seatNames: Record<string, string> = {
        [YOU_ID]: 'You',
        ...Object.fromEntries(opponents.map((o) => [o.id, o.name.replace(' (Bot)', '')])),
    };
    const turnSeats = [
        { id: YOU_ID, name: 'You', out: life <= 0 },
        ...(viewMode === 'bots'
            ? opponents.map((o) => ({ id: o.id, name: seatNames[o.id], out: Boolean(o.eliminated) }))
            : []),
    ];
    const opponentZoneView = (() => {
        if (!opponentZone) return null;
        const owner = opponents.find((o) => o.id === opponentZone.id);
        if (!owner) return null;
        return { owner: owner.name, zone: opponentZone.zone, cards: owner[opponentZone.zone] };
    })();
    const adjustPoison = (delta: number) => {
        if (strictRules) return;
        markMutated();
        setPoison((v) => Math.max(0, v + delta));
    };

    const copyCode = () => {
        void navigator.clipboard?.writeText(window.location.href);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
    };

    const renderBoardCard = (item: CardInstance) => {
        const isCreature = (item.card.type_line || '').toLowerCase().includes('creature');
        const isAttacking = attackingUids.includes(item.uid);
        const attachedEquipNames = equippedNamesByCreature[item.uid] ?? [];
        const isEquipSource = pendingEquipUid === item.uid;
        const canReceiveEquip = Boolean(pendingEquipUid && isCreature);

        const handleCardClick = () => {
            if (pendingTarget) {
                handleTargetOwnPermanent(item);
                return;
            }
            if (pendingEquipUid) {
                if (isCreature) {
                    handleEquipCreature(item);
                }
                return;
            }
            setInspectedCard(item);
        };

        return (
            <div
                key={item.uid}
                className={`group relative flex flex-col items-center rounded transition ${
                    isAttacking ? 'ring-2 ring-[#e11d48]' : ''
                } ${
                    pendingTarget
                        ? 'cursor-crosshair ring-1 ring-gold-deep/70 hover:ring-2 hover:ring-gold'
                        : canReceiveEquip
                          ? 'cursor-pointer ring-1 ring-gold/70 hover:ring-2 hover:ring-gold-soft'
                          : isEquipSource
                            ? 'ring-2 ring-gold'
                            : ''
                }`}
            >
                <TableCard
                    card={item.card}
                    finish={item.finish}
                    sleeveId={sleeveId}
                    width={item.card.type_line.toLowerCase().includes('land') ? 78 : 96}
                    tapped={item.tapped}
                    counters={item.counters}
                    onClick={handleCardClick}
                    onDrop={(zone) => {
                        if (zone === 'graveyard' || zone === 'exile' || zone === 'hand' || zone === 'command') {
                            moveCard(item, 'battlefield', zone);
                        }
                    }}
                />
                {strictRules && item.summoningSick && (
                    <span
                        title="Summoning sickness (entered this turn without Haste)"
                        className="pointer-events-none absolute top-1 left-1 z-20 rounded border border-line bg-surface-1 px-1.5 py-0.5 text-[10px] leading-none text-gold"
                    >
                        💤
                    </span>
                )}
                {attachedEquipNames.length > 0 && (
                    <span
                        title={`Equipped: ${attachedEquipNames.join(', ')}`}
                        className="pointer-events-none absolute top-1 right-1 z-20 rounded border border-gold-deep bg-surface-1 px-1.5 py-0.5 text-[10px] font-bold leading-none text-gold"
                    >
                        ⚔ {attachedEquipNames.length > 1 ? attachedEquipNames.length : ''}
                    </span>
                )}
                {isAttacking && (
                    <span className="pointer-events-none absolute -bottom-2 right-1 z-30 rounded border border-[#be123c] bg-[#9f1239] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-white">
                        ⚔ Attacking
                    </span>
                )}
            </div>
        );
    };

    const inspectedPermanent = battlefield.find((item) => item.uid === inspectedCard?.uid);
    const inspectedChosenMana = strictRules && inspectedPermanent && findChosenManaSource(inspectedPermanent.card);
    const inspectedManaOptions =
        inspectedChosenMana && inspectedPermanent
            ? getChosenManaOptions(inspectedPermanent.card, chosenManaContext)
            : [];
    const inspectedFilteredActivations =
        strictRules && inspectedPermanent && isManaActivationCard(inspectedPermanent.card)
            ? getLegalManaActivations(inspectedPermanent.card, {
                  tapped: inspectedPermanent.tapped,
                  manaPool,
              }).flatMap((ability) =>
                  (ability.choiceMana.length > 0 ? ability.choiceMana : [undefined]).map((choice) => ({
                      ability,
                      choice,
                  })),
              )
            : null;
    const inspectedHandCard = hand.find((item) => item.uid === inspectedCard?.uid);
    const inspectedCommander = commandZone.find((item) => item.uid === inspectedCard?.uid);
    const cardAction = (action: () => void) => {
        setInspectedCard(null);
        action();
    };

    const cmdCheck =
        commandZone.length > 0
            ? canPlayCardNow({
                  card: commandZone[0].card,
                  phaseId: currentPhaseId,
                  stackLength: stack.length,
                  landsPlayedThisTurn,
                  manaPool,
                  fromCommandZone: true,
                  commanderCastCount,
                  format: table.format,
                  strictMode: strictRules,
                  greatestCreaturePower,
              })
            : { playable: false };

    const combatStats = useMemo(() => {
        const attackers = battlefield.filter((c) => attackingUids.includes(c.uid));
        let totalPower = 0;
        let lifelinkPower = 0;
        for (const atk of attackers) {
            const base = Number.parseInt(atk.card.power || '0', 10);
            const power = Math.max(0, (Number.isFinite(base) ? base : 0) + Math.max(0, atk.counters));
            totalPower += power;
            if (cardHasKeyword(atk.card, 'Lifelink')) {
                lifelinkPower += power;
            }
        }
        return { count: attackers.length, totalPower, lifelinkPower };
    }, [battlefield, attackingUids]);

    if (readyRoomOpen) {
        const selectedDeck = myDecks.find((deck) => deck.id === initialParsed.deck_id);
        const seats = opponents.slice(0, Math.max(0, table.max_players - 1));
        return (
            <TableReadyRoom
                table={table}
                cards={readyRoomCards}
                deckName={
                    selectedDeck?.name ??
                    (initialParsed.deck_cards?.length ? 'Selected deck' : 'ManaForge starter deck')
                }
                deckSettingsHref={selectedDeck ? `/decks/${selectedDeck.id}` : undefined}
                playerName={playerName}
                opponents={seats}
                withBots={viewMode === 'bots' && seats.length > 0}
                onSetBots={(enabled) => {
                    setViewMode(enabled ? 'bots' : 'solo');
                    if (enabled) setStrictRules(true);
                }}
                onSetSandbox={(enabled) => {
                    setStrictRules(!enabled);
                    if (enabled) setViewMode('solo');
                }}
                sandbox={!strictRules}
                onReady={() => {
                    if (seats.length !== opponents.length) setOpponents(seats);
                    markMutated();
                    setReadyRoomOpen(false);
                }}
            />
        );
    }

    return (
        <div
            className="arena flex min-h-screen w-full flex-col text-ink"
            style={{ ['--mat-grid' as string]: playmat.gridColor, ['--mat-accent' as string]: playmat.accentHex }}
        >
            <Head title={`${table.name} — ManaForge Table`} />

            {/* Top Arena HUD Bar */}
            <header className="arena-hud sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 px-4 py-2">
                <div className="flex items-center gap-2.5">
                    <Link
                        href="/"
                        className="flex items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-3"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Lobby
                    </Link>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="font-display text-lg leading-tight text-ink">{table.name}</h1>
                            <span className="rounded border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-semibold capitalize text-gold">
                                {table.format}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={copyCode}
                            className="flex items-center gap-1 font-mono text-[10px] text-ink-muted hover:text-gold"
                        >
                            <Copy className="h-2.5 w-2.5" />
                            {copiedCode ? 'Table link copied!' : `Code: ${table.code}`}
                        </button>
                    </div>
                </div>

                {/* Turn summary */}
                <div className="flex items-center gap-2 rounded-md border border-line bg-surface-1 px-3 py-1.5 text-xs">
                    <span className="font-bold text-gold">Turn {turn}</span>
                    <span className="text-ink-muted">
                        {isMyTurn ? 'Your turn' : `${activeOpponent?.name ?? 'Bot'} is playing`}
                    </span>
                </div>

                <details className="arena-menu">
                    <summary>Table tools</summary>
                    <div className="arena-menu-panel flex flex-wrap items-center gap-2">
                        <span className="text-xs text-ink-muted">{strictRules ? 'Rules playtest' : 'Sandbox'}</span>
                        {/* Multiplayer Sync Toggle & Pull */}
                        <div className="flex items-center overflow-hidden rounded border border-line-strong bg-surface-2">
                            <button
                                type="button"
                                onClick={() => setAutoSync((s) => !s)}
                                title={
                                    autoSync
                                        ? 'Auto-sync active (click to pause)'
                                        : 'Auto-sync paused (click to resume)'
                                }
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                    autoSync ? 'text-gold-soft hover:bg-surface-3' : 'text-ink-muted hover:bg-surface-3'
                                }`}
                            >
                                {autoSync ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
                                <span className="hidden md:inline">Sync Table</span>
                                <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                        syncStatus === 'saving'
                                            ? 'animate-pulse bg-gold'
                                            : syncStatus === 'error'
                                              ? 'bg-[#e11d48]'
                                              : autoSync
                                                ? 'bg-gold'
                                                : 'bg-ink-faint'
                                    }`}
                                />
                            </button>
                            <button
                                type="button"
                                onClick={pullStateFromServer}
                                disabled={pullingRemote}
                                title="Pull latest table state from server"
                                className="border-l border-line-strong px-2 py-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink disabled:opacity-40"
                            >
                                <RefreshCw className={`h-3.5 w-3.5 ${pullingRemote ? 'animate-spin' : ''}`} />
                            </button>
                        </div>

                        {/* Shortcuts Popover Button */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setShortcutsOpen((o) => !o)}
                                className="flex items-center gap-1 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3"
                            >
                                <HelpCircle className="h-3.5 w-3.5 text-gold" />
                                <span className="hidden sm:inline">Shortcuts</span>
                            </button>

                            {shortcutsOpen && (
                                <div
                                    className="absolute top-full right-0 z-50 mt-2 w-72 rounded-md border border-line bg-surface-1 p-4 shadow-2xl"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <div className="mb-2.5 flex items-center justify-between">
                                        <span className="text-xs font-bold text-ink">Keyboard Shortcuts</span>
                                        <button
                                            type="button"
                                            onClick={() => setShortcutsOpen(false)}
                                            className="rounded p-0.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                    <div className="space-y-1.5">
                                        {SHORTCUTS_LIST.filter((sc) => !strictRules || sc.key === 'Space').map((sc) => (
                                            <div
                                                key={sc.key}
                                                className="flex items-center justify-between gap-2 text-[11px]"
                                            >
                                                <span className="text-ink-muted">{sc.desc}</span>
                                                <kbd className="rounded border border-line bg-void px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold">
                                                    {sc.key}
                                                </kbd>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={rollD20}
                            className={`flex items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs font-bold text-gold transition hover:bg-surface-3 ${
                                rollingDice ? 'animate-dice-tumble' : ''
                            }`}
                        >
                            <Dices className="h-3.5 w-3.5" />
                            {d20Value !== null ? `d20: ${d20Value}` : 'd20'}
                        </button>
                    </div>
                </details>
            </header>

            {/* Non-blocking Rule Feedback Toast */}
            {ruleToast && (
                <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 px-4">
                    <div className="flex items-center gap-2.5 rounded-md border border-gold-deep bg-surface-1 px-4 py-2.5 text-xs font-medium text-ink shadow-2xl">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
                        <span>{ruleToast}</span>
                        <button
                            type="button"
                            onClick={() => setRuleToast(null)}
                            className="rounded p-1 text-ink-muted hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Targeting Mode Banner */}
            {pendingTarget && (
                <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 px-4">
                    <div className="flex flex-wrap items-center gap-3 rounded-md border border-gold-deep bg-surface-1 px-4 py-2.5 text-xs text-ink shadow-2xl">
                        <Crosshair className="h-4 w-4 shrink-0 text-gold" />
                        <span className="font-semibold">
                            Select target for <strong className="text-gold">{pendingTarget.sourceName}</strong> — click
                            any permanent on your or an opponent&apos;s board
                        </span>
                        <button
                            type="button"
                            onClick={() => setPendingTarget(null)}
                            className="rounded border border-line-strong bg-surface-2 px-3 py-1 text-xs font-semibold text-ink hover:bg-surface-3"
                        >
                            Skip / Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Equipment Attachment Banner */}
            {pendingEquipItem && !pendingTarget && (
                <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 px-4">
                    <div className="flex flex-wrap items-center gap-3 rounded-md border border-gold bg-surface-1 px-4 py-2.5 text-xs text-ink shadow-2xl">
                        <Swords className="h-4 w-4 shrink-0 text-gold-soft" />
                        <span className="font-semibold">
                            Equip <strong className="text-gold-soft">{pendingEquipItem.card.name}</strong> — click any
                            creature you control
                        </span>
                        <button
                            type="button"
                            onClick={() => setPendingEquipUid(null)}
                            className="rounded border border-line-strong bg-surface-2 px-3 py-1 text-xs font-semibold text-ink hover:bg-surface-3"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Shockland Entry Choice Banner */}
            {pendingShockland && (
                <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 px-4">
                    <div className="flex flex-wrap items-center gap-3 rounded-md border border-gold bg-surface-1 px-4 py-3 text-xs text-ink shadow-2xl">
                        <span className="font-semibold text-gold-soft">Shockland: {pendingShockland.card.name}</span>
                        <button
                            type="button"
                            onClick={() => resolveShocklandChoice(true)}
                            className="rounded border border-[#be123c] bg-[#9f1239] px-3 py-1.5 font-semibold text-white hover:bg-[#be123c]"
                        >
                            Pay 2 Life (Enter Untapped)
                        </button>
                        <button
                            type="button"
                            onClick={() => resolveShocklandChoice(false)}
                            className="rounded border border-line-strong bg-surface-2 px-3 py-1.5 font-semibold text-ink hover:bg-surface-3"
                        >
                            Enter Tapped
                        </button>
                        <button
                            type="button"
                            onClick={() => setPendingShockland(null)}
                            className="rounded p-1 text-ink-muted hover:bg-surface-3 hover:text-ink"
                            title="Cancel"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Main Tabletop Battlefield */}
            <div className="flex flex-1 flex-col gap-3 px-4 py-3 pb-28 sm:px-6">
                {/* Cleanup / End Step Hand Size Warning */}
                {currentPhaseId === 'end' && hand.length > formatRules.maxHandSize && (
                    <div className="flex items-center justify-between gap-3 rounded-md border border-gold-deep/60 bg-gold-dim px-4 py-2 text-xs text-gold-soft">
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
                            <span>
                                End Step: discard <strong>{hand.length - formatRules.maxHandSize}</strong> card(s) down
                                to your maximum hand size of {formatRules.maxHandSize}.
                            </span>
                        </div>
                        <span className="text-[11px] font-semibold text-gold">
                            Hand: {hand.length}/{formatRules.maxHandSize}
                        </span>
                    </div>
                )}

                {/* Opponents across the top */}
                {viewMode === 'bots' && opponents.length > 0 && (
                    <div className={`arena-pod ${opponents.length > 1 ? 'arena-pod-multi' : ''}`}>
                        {opponents.map((opp, idx) => (
                            <OpponentSeat
                                key={opp.id}
                                opponent={opp}
                                active={activeSeat === idx + 1}
                                phaseLabel={PHASES[phaseIdx]?.label ?? ''}
                                commanderTaxStep={formatRules.commanderTaxStep}
                                seatNames={seatNames}
                                isAttackTarget={
                                    currentPhaseId === 'combat' && isMyTurn && selectedCombatTarget?.id === opp.id
                                }
                                targetingActive={Boolean(pendingTarget)}
                                onTargetPermanent={handleTargetOpponentPermanent}
                                onAdjustLife={strictRules ? undefined : handleAdjustOpponentLife}
                                onAdjustPoison={strictRules ? undefined : handleAdjustOpponentPoison}
                                onOpenZone={(id, zone) => setOpponentZone({ id, zone })}
                                onInspectCard={(card, finish = 'standard') =>
                                    setInspectedCard({
                                        uid: `opp-inspect-${card.name}`,
                                        card,
                                        finish,
                                        tapped: false,
                                        counters: 0,
                                    })
                                }
                            />
                        ))}
                    </div>
                )}

                {/* Turn order and phase strip */}
                <div className="arena-turn flex flex-wrap items-center justify-between gap-3 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {turnSeats.map((seat, idx) => {
                            const isActive = idx === 0 ? isMyTurn : activeSeat === idx;
                            return (
                                <span
                                    key={seat.id}
                                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                                        isActive
                                            ? 'border-gold bg-gold-dim font-semibold text-gold-soft'
                                            : seat.out
                                              ? 'border-line text-ink-faint line-through'
                                              : 'border-line text-ink-muted'
                                    }`}
                                >
                                    {isActive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />}
                                    {seat.name}
                                </span>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center gap-0.5">
                        {PHASES.map((p, idx) => (
                            <button
                                key={p.id}
                                type="button"
                                disabled={!isMyTurn || strictRules}
                                onClick={() => enterPhaseIndex(idx)}
                                className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                                    phaseIdx === idx
                                        ? isMyTurn
                                            ? 'bg-gold text-gold-ink'
                                            : 'bg-surface-3 text-gold-soft ring-1 ring-gold-deep'
                                        : idx < phaseIdx
                                          ? 'text-ink-faint'
                                          : 'text-ink-muted hover:bg-surface-2 hover:text-ink disabled:hover:bg-transparent'
                                }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    {isMyTurn ? (
                        <button
                            type="button"
                            onClick={nextPhase}
                            className="arcane-btn-gold glow-primary rounded-full px-4 py-1.5 text-xs font-semibold"
                        >
                            {phaseIdx === PHASES.length - 1
                                ? viewMode === 'bots' && livingOpponents.length > 0
                                    ? 'Pass turn →'
                                    : 'Next turn →'
                                : `Next: ${PHASES[phaseIdx + 1]?.label} →`}
                        </button>
                    ) : (
                        <span className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-ink-muted">
                            <Bot className="h-3.5 w-3.5 animate-pulse text-gold" />
                            {activeOpponent?.name.replace(' (Bot)', '')} · {PHASES[phaseIdx]?.label}
                        </span>
                    )}
                </div>

                {/* Combat (your turn) */}
                {currentPhaseId === 'combat' && isMyTurn && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-2.5">
                        <span className="flex items-center gap-2 text-xs text-ink">
                            <Swords className="h-4 w-4 text-danger" />
                            {combatStats.count === 0
                                ? 'Select a creature, then choose Declare attacker.'
                                : `${combatStats.count} attacker(s) · ${combatStats.totalPower} power${
                                      combatStats.lifelinkPower > 0 ? ` (+${combatStats.lifelinkPower} lifelink)` : ''
                                  }`}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                            {livingOpponents.length > 0 && (
                                <select
                                    value={selectedCombatTarget?.id ?? ''}
                                    onChange={(e) => setCombatTargetId(e.target.value)}
                                    aria-label="Combat target"
                                    className="rounded border border-line bg-void px-2.5 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                                >
                                    {livingOpponents.map((opp) => (
                                        <option key={opp.id} value={opp.id}>
                                            Attack {opp.name} ({opp.life} life)
                                        </option>
                                    ))}
                                </select>
                            )}
                            {attackingUids.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setAttackingUids([])}
                                    className="rounded border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3"
                                >
                                    Clear
                                </button>
                            )}
                            <button
                                type="button"
                                disabled={attackingUids.length === 0 || !selectedCombatTarget}
                                onClick={dealCombatDamage}
                                className="flex items-center gap-1.5 rounded bg-danger-deep px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-danger disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Swords className="h-3.5 w-3.5" />
                                Attack
                            </button>
                        </div>
                    </div>
                )}

                {/* Your seat */}
                <div className="arena-player grid gap-4 lg:grid-cols-[180px_minmax(0,1fr)_174px]">
                    {/* Player panel */}
                    <aside className="flex flex-col gap-2.5">
                        <div className="flex items-center gap-2.5">
                            <div
                                className="flex h-10 w-10 items-center justify-center rounded border border-line bg-void text-lg"
                                style={{ boxShadow: `inset 0 0 0 1px ${playerColor}88` }}
                            >
                                {playerAvatar.glyph}
                            </div>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-ink">{playerName}</p>
                                <p className="text-[10px] text-ink-faint">
                                    Hand {hand.length} · Library {library.length}
                                </p>
                            </div>
                        </div>

                        <div className="rounded border border-line bg-void p-2">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Life</span>
                                <span className="flex items-center gap-1.5 font-display text-2xl text-ink tabular-nums">
                                    <Heart className="h-4 w-4 fill-danger text-danger" />
                                    {life}
                                </span>
                            </div>
                            <div className="mt-1.5 grid grid-cols-4 gap-1">
                                {[-5, -1, 1, 5].map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        disabled={strictRules}
                                        onClick={() => adjustLife(d)}
                                        className={`rounded border border-line py-0.5 text-[11px] font-semibold hover:bg-surface-3 ${
                                            d < 0 ? 'text-danger' : 'text-ready'
                                        }`}
                                    >
                                        {d > 0 ? `+${d}` : d}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded border border-line bg-void px-2 py-1.5 text-xs">
                            <span className="text-ink-muted">☣ Poison</span>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    disabled={strictRules}
                                    onClick={() => adjustPoison(-1)}
                                    className="px-1.5 text-ink-muted hover:text-ink"
                                >
                                    −
                                </button>
                                <span
                                    className={`w-5 text-center font-bold tabular-nums ${poison >= 10 ? 'text-danger' : 'text-ready'}`}
                                >
                                    {poison}
                                </span>
                                <button
                                    type="button"
                                    disabled={strictRules}
                                    onClick={() => adjustPoison(1)}
                                    className="px-1.5 text-ink-muted hover:text-ink"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        {formatRules.commanderDamageLethal > 0 && opponents.length > 0 && (
                            <div className="rounded border border-line bg-void px-2 py-1.5">
                                <p className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                                    <Shield className="h-3 w-3 text-gold" /> Commander damage taken
                                </p>
                                {opponents.map((o) => {
                                    const dmg = commanderDamageTaken[o.id] ?? 0;
                                    return (
                                        <div key={o.id} className="flex items-center justify-between text-[11px]">
                                            <span className="truncate text-ink-muted">{seatNames[o.id]}</span>
                                            <div className="flex items-center">
                                                <button
                                                    type="button"
                                                    disabled={strictRules}
                                                    onClick={() => adjustCommanderDamageTaken(o.id, -1)}
                                                    className="px-1.5 text-ink-muted hover:text-ink"
                                                >
                                                    −
                                                </button>
                                                <span
                                                    className={`w-5 text-center font-bold tabular-nums ${
                                                        dmg >= formatRules.commanderDamageLethal
                                                            ? 'text-danger'
                                                            : 'text-ink'
                                                    }`}
                                                >
                                                    {dmg}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={strictRules}
                                                    onClick={() => adjustCommanderDamageTaken(o.id, 1)}
                                                    className="px-1.5 text-ink-muted hover:text-ink"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-1 text-[11px]">
                            <button
                                type="button"
                                onClick={handleUndo}
                                disabled={strictRules || undoStack.length === 0}
                                className="flex items-center justify-center gap-1 rounded border border-line bg-surface-2 py-1 text-ink hover:bg-surface-3 disabled:opacity-40"
                            >
                                <Undo2 className="h-3 w-3" /> Undo
                            </button>
                            <button
                                type="button"
                                disabled={strictRules}
                                onClick={untapAll}
                                className="flex items-center justify-center gap-1 rounded border border-line bg-surface-2 py-1 text-ink hover:bg-surface-3"
                            >
                                <RotateCcw className="h-3 w-3" /> Untap
                            </button>
                            <button
                                type="button"
                                disabled={strictRules}
                                onClick={() => setScryOpen(true)}
                                className="flex items-center justify-center gap-1 rounded border border-line bg-surface-2 py-1 text-ink hover:bg-surface-3"
                            >
                                <Eye className="h-3 w-3" /> Scry
                            </button>
                            <button
                                type="button"
                                disabled={strictRules}
                                onClick={() => setTutorOpen(true)}
                                className="flex items-center justify-center gap-1 rounded border border-line bg-surface-2 py-1 text-ink hover:bg-surface-3"
                            >
                                <Search className="h-3 w-3" /> Tutor
                            </button>
                            <button
                                type="button"
                                disabled={strictRules}
                                onClick={() => createToken('creature')}
                                className="rounded border border-line bg-surface-2 py-1 text-ink hover:bg-surface-3"
                            >
                                1/1 token
                            </button>
                            <button
                                type="button"
                                disabled={strictRules}
                                onClick={() => createToken('treasure')}
                                className="rounded border border-line bg-surface-2 py-1 text-ink hover:bg-surface-3"
                            >
                                Treasure
                            </button>
                        </div>
                    </aside>

                    {/* Battlefield */}
                    <section className="arena-field flex min-w-0 flex-col gap-2">
                        <div
                            data-drop-zone="battlefield"
                            className="arena-lane grid min-h-[150px] grid-cols-1 gap-2 p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
                        >
                            <div>
                                <p className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                                    Creatures &amp; planeswalkers · {creaturesOnBoard.length}
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                    {creaturesOnBoard.length === 0 ? (
                                        <span className="text-xs italic text-ink-faint">
                                            Drag cards here to play them.
                                        </span>
                                    ) : (
                                        creaturesOnBoard.map(renderBoardCard)
                                    )}
                                </div>
                            </div>
                            <div className="md:border-l md:border-line md:pl-2.5">
                                <p className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                                    Artifacts &amp; enchantments · {otherOnBoard.length}
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                    {otherOnBoard.map(renderBoardCard)}
                                </div>
                            </div>
                        </div>
                        <div data-drop-zone="battlefield" className="arena-lane min-h-[118px] p-3">
                            <p className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                                Lands · {landsOnBoard.length}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {landsOnBoard.map(renderBoardCard)}
                            </div>
                        </div>
                        <ManaPoolBar
                            manaPool={manaPool}
                            onAdjust={strictRules ? undefined : adjustMana}
                            onClear={strictRules ? undefined : clearManaPool}
                        />
                    </section>

                    {/* Zones */}
                    <aside className="grid grid-cols-2 content-start gap-2.5 text-[10px] text-ink-muted">
                        <div className="flex flex-col items-center gap-1">
                            <span className="uppercase tracking-[0.12em]">Library {library.length}</span>
                            <button
                                type="button"
                                disabled={strictRules}
                                onClick={() => drawCard(1)}
                                title={strictRules ? 'Draws automatically during your draw step' : 'Draw a card (D)'}
                                className="group relative w-[74px] transition-transform hover:-translate-y-1"
                            >
                                <SleeveBack sleeveId={sleeveId} compact />
                                <span className="absolute inset-0 flex items-center justify-center rounded text-[11px] font-semibold text-ink opacity-0 transition group-hover:bg-black/55 group-hover:opacity-100">
                                    Draw
                                </span>
                            </button>
                            <button
                                type="button"
                                disabled={strictRules}
                                onClick={shuffleLibrary}
                                className="flex items-center gap-1 hover:text-ink"
                            >
                                <Shuffle className="h-3 w-3" /> Shuffle
                            </button>
                        </div>

                        <div data-drop-zone="command" className="flex flex-col items-center gap-1 rounded p-0.5">
                            <span className="uppercase tracking-[0.12em] text-gold-soft">
                                Command
                                {formatRules.commanderTaxStep > 0 && commanderCastCount > 0 && (
                                    <span
                                        className="ml-1 rounded border border-gold-deep bg-gold-dim px-1 text-gold"
                                        title="Commander tax"
                                    >
                                        +{commanderCastCount * formatRules.commanderTaxStep}
                                    </span>
                                )}
                            </span>
                            {commandZone.length > 0 ? (
                                <TableCard
                                    card={commandZone[0].card}
                                    finish={commandZone[0].finish}
                                    width={74}
                                    playable={cmdCheck.playable && isMyTurn}
                                    title="Inspect your commander"
                                    onClick={() => setInspectedCard(commandZone[0])}
                                />
                            ) : (
                                <div className="flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void text-center text-ink-faint">
                                    On the battlefield
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            data-drop-zone="graveyard"
                            onClick={() => setZoneModal('graveyard')}
                            className="flex flex-col items-center gap-1 rounded p-0.5 hover:text-ink"
                        >
                            <span className="uppercase tracking-[0.12em]">Graveyard {graveyard.length}</span>
                            {graveyard[0] ? (
                                <TableCard card={graveyard[0].card} finish={graveyard[0].finish} width={74} />
                            ) : (
                                <div className="flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Skull className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                        </button>

                        <button
                            type="button"
                            data-drop-zone="exile"
                            onClick={() => setZoneModal('exile')}
                            className="flex flex-col items-center gap-1 rounded p-0.5 hover:text-ink"
                        >
                            <span className="uppercase tracking-[0.12em]">Exile {exile.length}</span>
                            {exile[0] ? (
                                <TableCard card={exile[0].card} finish={exile[0].finish} width={74} />
                            ) : (
                                <div className="flex aspect-[5/7] w-[74px] items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Ban className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                        </button>

                        <div className="col-span-2 rounded border border-line bg-void p-2">
                            <p className="mb-1 uppercase tracking-[0.12em] text-gold">Match log</p>
                            <div className="max-h-40 space-y-1 overflow-y-auto pr-1 text-[11px] text-ink-muted">
                                {actionLog.map((entry, idx) => (
                                    <p key={idx} className="border-b border-line pb-1 last:border-0">
                                        {entry}
                                    </p>
                                ))}
                            </div>
                        </div>
                    </aside>
                </div>
            </div>

            {/* Hand */}
            <div className="arena-hand pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4">
                <div
                    data-drop-zone="hand"
                    onMouseEnter={() => setHandFocused(true)}
                    onMouseLeave={() => setHandFocused(false)}
                    className={`pointer-events-auto max-w-full rounded-t-md px-4 pt-1 transition-transform duration-300 ease-out ${
                        handFocused || handPinned ? 'translate-y-0' : 'translate-y-[52%]'
                    }`}
                >
                    <div className="mb-1 flex items-center justify-center">
                        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1 px-3 py-1 text-[11px] text-ink shadow-lg">
                            <span className="font-semibold text-gold-soft">Hand ({hand.length})</span>
                            <span className="hidden text-[10px] text-ink-muted sm:inline">
                                Click to inspect · drag to play
                            </span>
                            <button
                                type="button"
                                onClick={() => setHandPinned((p) => !p)}
                                title={handPinned ? 'Unpin hand' : 'Keep hand raised'}
                                className={`rounded p-1 ${handPinned ? 'bg-gold text-gold-ink' : 'text-ink-muted hover:text-ink'}`}
                            >
                                {handPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                            </button>
                        </div>
                    </div>
                    <div className="flex min-h-[200px] items-end justify-center px-4 pt-6 pb-2">
                        {hand.length === 0 ? (
                            <p className="my-auto rounded border border-line bg-surface-1 px-4 py-1.5 text-xs text-ink-muted">
                                Your hand is empty.
                            </p>
                        ) : (
                            hand.map((item, idx) => {
                                const mid = (hand.length - 1) / 2;
                                const angle = (idx - mid) * (hand.length > 9 ? 1.6 : 2.4);
                                const drop = Math.abs(idx - mid) * (hand.length > 9 ? 2 : 3.5);
                                const playCheck = canPlayCardNow({
                                    card: item.card,
                                    phaseId: isMyTurn ? currentPhaseId : 'opponent',
                                    stackLength: stack.length,
                                    landsPlayedThisTurn,
                                    manaPool,
                                    fromCommandZone: false,
                                    commanderCastCount,
                                    format: table.format,
                                    strictMode: strictRules,
                                    greatestCreaturePower,
                                });
                                return (
                                    <div
                                        key={item.uid}
                                        className={`hand-slot relative shrink-0 ${
                                            hand.length > 8
                                                ? '-ml-8 first:ml-0'
                                                : hand.length > 5
                                                  ? '-ml-4 first:ml-0'
                                                  : 'mx-1'
                                        }`}
                                        style={{ ['--fan' as string]: `rotate(${angle}deg) translateY(${drop}px)` }}
                                    >
                                        <TableCard
                                            card={item.card}
                                            finish={item.finish}
                                            sleeveId={sleeveId}
                                            width={140}
                                            playable={playCheck.playable}
                                            onClick={() => setInspectedCard(item)}
                                            onDoubleClick={() => setInspectedCard(item)}
                                            onDrop={(zone) => {
                                                if (zone === 'battlefield') playFromHand(item);
                                                else if (zone === 'graveyard' || zone === 'exile')
                                                    moveCard(item, 'hand', zone);
                                            }}
                                        />
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* Opponent graveyard / exile viewer */}
            {opponentZoneView && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
                    onClick={() => setOpponentZone(null)}
                >
                    <div
                        className="relative w-full max-w-4xl rounded-md border border-line bg-surface-1 p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setOpponentZone(null)}
                            className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:text-ink"
                            title="Close"
                        >
                            <X className="h-4 w-4" />
                        </button>
                        <h2 className="section-title mb-4">
                            {opponentZoneView.owner} · {opponentZoneView.zone === 'graveyard' ? 'Graveyard' : 'Exile'}
                        </h2>
                        <div className="flex max-h-[65vh] flex-wrap gap-3 overflow-y-auto">
                            {opponentZoneView.cards.length === 0 ? (
                                <p className="text-sm text-ink-muted">No cards in this zone.</p>
                            ) : (
                                opponentZoneView.cards.map((ref) => (
                                    <TableCard key={ref.uid} card={botCard(ref.key)} width={120} />
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Stack Overlay (LIFO) */}
            <StackOverlay
                stack={stack}
                sleeveId={sleeveId}
                onResolveTop={resolveTopOfStack}
                onResolveAll={resolveAllStack}
                onCounterItem={counterStackItem}
                onInspectCard={setInspectedCard}
            />

            {/* Opening Hand & Mulligan Modal */}
            {mulliganOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
                    <div className="w-full max-w-5xl rounded-md border border-line bg-surface-1 p-6 shadow-2xl sm:p-8">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <span className="text-xs font-semibold text-gold">
                                    Opening Hand {mulliganCount > 0 ? `• Mulligan #${mulliganCount}` : ''}
                                    {formatRules.freeFirstMulligan && mulliganCount === 0
                                        ? ' • Free First Mulligan (Commander)'
                                        : ''}
                                </span>
                                <h2 className="mt-0.5 text-2xl font-semibold text-ink">Evaluate Opening Hand</h2>
                            </div>

                            <div className="flex items-center gap-4 rounded border border-line bg-surface-2 px-4 py-2 text-xs">
                                <div>
                                    <span className="block text-[10px] text-ink-muted">Lands</span>
                                    <span className="font-bold text-gold-soft">{handLands}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] text-ink-muted">Plays by T3</span>
                                    <span className="font-bold text-ink">{handPlaysByT3}</span>
                                </div>
                                <div>
                                    <span className="block text-[10px] text-ink-muted">Avg. CMC</span>
                                    <span className="font-bold text-gold">{handAvgCmc}</span>
                                </div>
                            </div>
                        </div>

                        {londonBottomCount > 0 && (
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded border border-gold-deep/60 bg-gold-dim px-4 py-2.5 text-xs text-gold-soft">
                                <span>
                                    <strong>London Mulligan:</strong> Put <strong>{londonBottomCount}</strong> card(s)
                                    on the bottom of your library (click cards below to mark).
                                </span>
                                <span className="font-bold text-gold">
                                    Selected: {selectedBottomUids.length}/{londonBottomCount}
                                </span>
                            </div>
                        )}

                        <div className="my-6 flex flex-wrap items-center justify-center gap-3">
                            {hand.map((item) => {
                                const markedForBottom = selectedBottomUids.includes(item.uid);
                                return (
                                    <div
                                        key={item.uid}
                                        className={`relative rounded transition ${
                                            markedForBottom ? 'ring-2 ring-gold-deep' : ''
                                        }`}
                                    >
                                        <ProxyCard
                                            card={item.card}
                                            finish={item.finish}
                                            sleeveId={sleeveId}
                                            size="sm"
                                            onClick={
                                                londonBottomCount > 0
                                                    ? () => toggleMulliganBottomCard(item.uid)
                                                    : undefined
                                            }
                                        />
                                        {markedForBottom && (
                                            <span className="pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 rounded bg-gold-deep px-2 py-0.5 text-[9px] font-bold uppercase text-white">
                                                Bottom
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                            <p className="text-xs text-ink-muted">
                                {londonBottomCount > 0
                                    ? `Put ${londonBottomCount} card(s) on the bottom of your library before keeping.`
                                    : handLands <= 1
                                      ? 'Low land count — consider taking a mulligan.'
                                      : handLands >= 5
                                        ? 'High land count in opening hand.'
                                        : 'Balanced opening hand, ready to play.'}
                            </p>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={handleMulligan}
                                    className="flex items-center gap-2 rounded-md border border-line-strong bg-surface-2 px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-3"
                                >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    {formatRules.freeFirstMulligan && mulliganCount === 0
                                        ? 'Free Mulligan'
                                        : 'Mulligan (London)'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleKeepOpeningHand}
                                    className="rounded-md bg-gold px-5 py-2 text-[13px] font-semibold text-gold-ink hover:bg-gold-soft"
                                >
                                    Keep Hand &amp; Play
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Scry / Surveil Modal */}
            {scryOpen && (
                <ScryModal
                    library={library}
                    sleeveId={sleeveId}
                    onClose={() => setScryOpen(false)}
                    onApply={handleApplyScry}
                />
            )}

            {/* Library Search / Tutor Modal */}
            {tutorOpen && (
                <LibrarySearchModal
                    library={library}
                    sleeveId={sleeveId}
                    onMoveToHand={handleTutorToHand}
                    onMoveToBattlefield={handleTutorToBattlefield}
                    onCloseAndShuffle={handleCloseTutorAndShuffle}
                />
            )}

            {landSearch && (
                <LibrarySearchModal
                    library={legalLandSearchChoices(
                        landSearch.spec,
                        library.map((c) => c.card),
                    ).map(({ index }) => library[index])}
                    title={`${landSearch.spec.name}: search your library`}
                    sleeveId={sleeveId}
                    onMoveToBattlefield={finishLandSearch}
                    onCloseAndShuffle={() => finishLandSearch(null)}
                />
            )}

            {/* Graveyard / Exile Inspector Modal */}
            {zoneModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
                    onClick={() => setZoneModal(null)}
                >
                    <div
                        className="relative w-full max-w-4xl rounded-md border border-line bg-surface-1 p-6 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setZoneModal(null)}
                            className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
                            title="Close"
                        >
                            <X className="h-4 w-4" />
                        </button>
                        <h2 className="mb-4 text-xl font-semibold text-ink">
                            {zoneModal === 'graveyard' ? 'Graveyard' : 'Exile'}
                        </h2>
                        <div className="flex max-h-[65vh] flex-wrap gap-4 overflow-y-auto">
                            {(zoneModal === 'graveyard' ? graveyard : exile).length === 0 ? (
                                <p className="text-sm text-ink-muted">No cards in this zone.</p>
                            ) : (
                                (zoneModal === 'graveyard' ? graveyard : exile).map((item) => (
                                    <div key={item.uid} className="flex flex-col items-center gap-2">
                                        <ProxyCard
                                            card={item.card}
                                            finish={item.finish}
                                            sleeveId={sleeveId}
                                            size="sm"
                                        />
                                        <div className="flex gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => moveCard(item, zoneModal, 'hand')}
                                                className="rounded bg-gold-deep px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-gold-deep"
                                            >
                                                To Hand
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => moveCard(item, zoneModal, 'battlefield')}
                                                className="rounded bg-gold px-2.5 py-1 text-[10px] font-semibold text-gold-ink hover:bg-gold-soft"
                                            >
                                                Return to Board
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Card Inspector Modal */}
            {inspectedCard && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
                    onClick={() => setInspectedCard(null)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="card-inspector-title"
                        onClick={(e) => e.stopPropagation()}
                        className="arena-inspector relative grid max-h-[calc(100dvh-2rem)] w-full max-w-4xl grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-[240px_minmax(0,1fr)] md:gap-8 md:p-8"
                    >
                        <button
                            type="button"
                            onClick={() => setInspectedCard(null)}
                            autoFocus
                            aria-label="Close card inspector"
                            className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <div className="flex items-start justify-center md:items-center">
                            <ProxyCard
                                card={inspectedCard.card}
                                finish={inspectedCard.finish}
                                sleeveId={sleeveId}
                                size="md"
                                interactive={false}
                            />
                        </div>

                        <div className="flex min-w-0 flex-col justify-between gap-5">
                            <div className="space-y-4">
                                <div className="pr-8">
                                    {(inspectedCard.card.set_name ||
                                        inspectedCard.card.set_code ||
                                        inspectedCard.card.rarity) && (
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium uppercase tracking-wide text-gold">
                                            {(inspectedCard.card.set_name || inspectedCard.card.set_code) && (
                                                <span>
                                                    {inspectedCard.card.set_name ||
                                                        inspectedCard.card.set_code?.toUpperCase()}
                                                    {inspectedCard.card.set_code
                                                        ? ` (${inspectedCard.card.set_code.toUpperCase()})`
                                                        : ''}
                                                </span>
                                            )}
                                            {inspectedCard.card.collector_number && (
                                                <span className="text-ink-faint">
                                                    #{inspectedCard.card.collector_number}
                                                </span>
                                            )}
                                            {inspectedCard.card.rarity && (
                                                <>
                                                    <span className="text-line-strong">•</span>
                                                    <span>{inspectedCard.card.rarity}</span>
                                                </>
                                            )}
                                        </div>
                                    )}

                                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                                        <h2 id="card-inspector-title" className="font-display text-3xl text-ink">
                                            {inspectedCard.card.name}
                                        </h2>
                                        {inspectedCard.card.mana_cost && (
                                            <ManaCost cost={inspectedCard.card.mana_cost} size="md" />
                                        )}
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-medium text-ink-muted">
                                            {inspectedCard.card.type_line}
                                        </p>
                                        {inspectedCard.card.power !== null &&
                                        inspectedCard.card.toughness !== null &&
                                        inspectedCard.card.power !== '' &&
                                        inspectedCard.card.toughness !== '' ? (
                                            <span className="rounded border border-line-strong bg-surface-2 px-2.5 py-0.5 text-xs font-bold tracking-wide text-ink">
                                                {inspectedCard.card.power} / {inspectedCard.card.toughness}
                                            </span>
                                        ) : inspectedCard.card.loyalty ? (
                                            <span className="rounded border border-line-strong bg-surface-2 px-2.5 py-0.5 text-xs font-bold tracking-wide text-gold">
                                                Loyalty {inspectedCard.card.loyalty}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>

                                <div className="rounded-md border border-line bg-void p-5">
                                    {inspectedCard.card.oracle_text ? (
                                        <p className="font-card text-[15.5px] leading-relaxed text-ink whitespace-pre-line sm:text-base">
                                            {renderOracleText(inspectedCard.card.oracle_text)}
                                        </p>
                                    ) : (
                                        <p className="font-card text-sm italic text-ink-faint">No oracle text.</p>
                                    )}
                                    {inspectedCard.card.flavor_text && (
                                        <p className="font-card mt-4 border-t border-line pt-3 text-sm italic leading-relaxed text-ink-muted">
                                            &ldquo;{inspectedCard.card.flavor_text}&rdquo;
                                        </p>
                                    )}
                                </div>
                            </div>

                            {inspectedPermanent && (
                                <div className="arena-card-actions">
                                    {inspectedChosenMana ? (
                                        inspectedManaOptions.length === 0 ? (
                                            <span className="text-xs text-ink-muted">No legal mana colors</span>
                                        ) : (
                                            inspectedManaOptions.map((color) => (
                                                <button
                                                    key={color}
                                                    type="button"
                                                    aria-label={`Tap for ${MANA_COLOR_NAMES[color]} mana`}
                                                    disabled={
                                                        !isMyTurn ||
                                                        inspectedPermanent.tapped ||
                                                        inspectedPermanent.summoningSick
                                                    }
                                                    onClick={() =>
                                                        cardAction(() => toggleTap(inspectedPermanent.uid, color))
                                                    }
                                                >
                                                    Tap for <ManaPip symbol={color} size="xs" />
                                                </button>
                                            ))
                                        )
                                    ) : inspectedFilteredActivations ? (
                                        inspectedFilteredActivations.length === 0 ? (
                                            <span className="text-xs text-ink-muted">
                                                {inspectedPermanent.tapped ? 'Tapped' : 'Needs mana in your pool'}
                                            </span>
                                        ) : (
                                            inspectedFilteredActivations.map(({ ability, choice }) => (
                                                <button
                                                    key={`${ability.id}-${choice ?? ''}`}
                                                    type="button"
                                                    disabled={!isMyTurn}
                                                    onClick={() =>
                                                        cardAction(() =>
                                                            activateFilteredSource(
                                                                inspectedPermanent.uid,
                                                                ability.id,
                                                                choice,
                                                            ),
                                                        )
                                                    }
                                                >
                                                    {choice ? (
                                                        <>
                                                            Tap for <ManaPip symbol={choice} size="xs" />
                                                            {ability.damageToController > 0 &&
                                                                ` (${ability.damageToController} damage)`}
                                                        </>
                                                    ) : (
                                                        ability.label
                                                    )}
                                                </button>
                                            ))
                                        )
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={
                                                strictRules &&
                                                (inspectedPermanent.tapped ||
                                                    inspectedPermanent.summoningSick ||
                                                    !isMyTurn ||
                                                    !Object.values(
                                                        getManaForPermanent(
                                                            inspectedPermanent.card,
                                                            commanderColorIdentity,
                                                        ),
                                                    ).some((value) => value > 0))
                                            }
                                            onClick={() => cardAction(() => toggleTap(inspectedPermanent.uid))}
                                        >
                                            {inspectedPermanent.tapped ? 'Untap' : 'Tap'}
                                        </button>
                                    )}
                                    {strictRules && getActivatedLandSearchSpec(inspectedPermanent.card) && (
                                        <button
                                            type="button"
                                            disabled={Boolean(landSearch)}
                                            onClick={() => cardAction(() => sacrificeForLandSearch(inspectedPermanent))}
                                        >
                                            Sacrifice: search for a land
                                        </button>
                                    )}
                                    {isMyTurn &&
                                        currentPhaseId === 'combat' &&
                                        inspectedPermanent.card.type_line.toLowerCase().includes('creature') && (
                                            <button
                                                type="button"
                                                onClick={() => cardAction(() => toggleAttacker(inspectedPermanent))}
                                            >
                                                {attackingUids.includes(inspectedPermanent.uid)
                                                    ? 'Remove attacker'
                                                    : 'Declare attacker'}
                                            </button>
                                        )}
                                    {!strictRules && isEquipment(inspectedPermanent.card) && (
                                        <button
                                            type="button"
                                            onClick={() => cardAction(() => setPendingEquipUid(inspectedPermanent.uid))}
                                        >
                                            Equip
                                        </button>
                                    )}
                                    {isTreasure(inspectedPermanent.card) && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                cardAction(() => sacrificeTreasureForMana(inspectedPermanent))
                                            }
                                        >
                                            Sacrifice for mana
                                        </button>
                                    )}
                                    {!strictRules &&
                                        [-1, 1].map((delta) => (
                                            <button
                                                key={delta}
                                                type="button"
                                                onClick={() =>
                                                    isPlaneswalker(inspectedPermanent.card)
                                                        ? adjustLoyalty(inspectedPermanent, delta)
                                                        : adjustCounter(inspectedPermanent.uid, delta)
                                                }
                                            >
                                                {delta > 0 ? '+1' : '−1'}{' '}
                                                {isPlaneswalker(inspectedPermanent.card) ? 'loyalty' : 'counter'}
                                            </button>
                                        ))}
                                    {!strictRules &&
                                        (
                                            [
                                                'graveyard',
                                                'exile',
                                                'hand',
                                                ...(commanderUids.has(inspectedPermanent.uid)
                                                    ? (['command'] as const)
                                                    : []),
                                            ] as const
                                        ).map((zone) => (
                                            <button
                                                key={zone}
                                                type="button"
                                                onClick={() =>
                                                    cardAction(() => moveCard(inspectedPermanent, 'battlefield', zone))
                                                }
                                            >
                                                {zone === 'command' ? 'Return to command zone' : `Move to ${zone}`}
                                            </button>
                                        ))}
                                </div>
                            )}
                            {inspectedHandCard && (
                                <div className="arena-card-actions">
                                    <button
                                        type="button"
                                        onClick={() => cardAction(() => playFromHand(inspectedHandCard))}
                                    >
                                        Play card
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            cardAction(() => moveCard(inspectedHandCard, 'hand', 'graveyard'))
                                        }
                                    >
                                        Discard
                                    </button>
                                </div>
                            )}
                            {inspectedCommander && (
                                <div className="arena-card-actions">
                                    <button
                                        type="button"
                                        onClick={() => cardAction(() => playFromCommandZone(inspectedCommander))}
                                    >
                                        Cast commander
                                    </button>
                                </div>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                                <p className="text-xs text-ink-faint">
                                    {inspectedCard.card.artist ? `Illustrated by ${inspectedCard.card.artist}` : ''}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setInspectedCard(null)}
                                    className="rounded-md border border-line-strong bg-surface-2 px-5 py-2 text-[13px] font-semibold text-ink hover:bg-surface-3"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
