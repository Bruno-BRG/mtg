import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cardMotionStrength, motionMs } from '../../lib/cardMotion';
import { combatImpact, CONTACT_MS } from '../../lib/combatImpact';
import { BoardPlane, HoloField, type BoardLayout } from '../../components/tabletop/stage/HoloBoard';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { X } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { ProxyCard } from '../../components/ProxyCard';
import type { CombatRole } from '../../components/tabletop/Battlefield';
import { CardChoice, needsCardChoice } from '../../components/tabletop/CardChoice';
import { LibraryArrange, type ArrangePlan } from '../../components/tabletop/LibraryArrange';
import { DungeonMap } from '../../components/tabletop/DungeonMap';
import { NameSearch } from '../../components/tabletop/NameSearch';
import { FloatingMana } from '../../components/tabletop/ManaPoolBar';
import { MatchResult } from '../../components/tabletop/MatchResult';
import { OpeningRoll } from '../../components/tabletop/OpeningRoll';
import { OptionLabel } from '../../components/tabletop/OptionLabel';
import { parseStopOption, phaseStopId } from '../../components/tabletop/PhaseBar';
import { aimingArrow, fightColors, TableArrows } from '../../components/tabletop/TableArrows';
import { TableCard, type HandDrag } from '../../components/tabletop/TableCard';
import { HandBacks, HandFan } from '../../components/tabletop/stage/HandFan';
import { FpsMeter } from '../../components/tabletop/FpsMeter';
import { CombatBanner, LifeFlash, TableNotices, TurnBanner } from '../../components/tabletop/TableCues';
import { tableLayout, type BoardView, type StageMode } from '../../components/tabletop/stage/geometry';
import {
    CommandZone,
    CommanderDamageBadges,
    EffectsChip,
    GameLog,
    MY_TINT,
    SEAT_TINTS,
    PlatePiles,
    SeatPlate,
    Zones,
} from '../../components/tabletop/stage/Hud';
import {
    CardActivatePopover,
    FloatingCardHover,
    type ActivatePopoverState,
    type AnchorRect,
    type HoveredCardState,
} from '../../components/tabletop/stage/CardOverlays';
import { DockStack } from '../../components/tabletop/stage/DockStack';
import { SeatField, type FieldCardArgs } from '../../components/tabletop/stage/SeatField';
import { StageDock } from '../../components/tabletop/stage/StageDock';
import { StageFace } from '../../components/tabletop/stage/StageFace';
import { StageMenu } from '../../components/tabletop/stage/StageMenu';
import { useStage } from '../../components/tabletop/stage/useStage';
import { CommanderEntrance } from '../../components/tabletop/CommanderEntrance';
import { TableFlourishes } from '../../components/tabletop/TableFlourishes';
import { TableReadyRoom } from '../../components/tabletop/TableReadyRoom';
import { TutorialCoach } from '../../components/tabletop/TutorialCoach';
import { api, ApiError, errorMessage } from '../../lib/api';
import { preloadLargeImages, useCardArtMode } from '../../lib/cardArt';
import { readSavedStops, saveStops, stackYieldKey } from '../../lib/tableAutomation';
import { emoteText, readHideOpponentEmotes, setHideOpponentEmotes, type EmoteId } from '../../lib/emotes';
import { readTableCardStyle, type TableCardStyle } from '../../lib/cardStyle';
import { handScale, readBoardView, readHandSize, type HandSize } from '../../lib/tablePrefs';
import { getPlaymat } from '../../lib/cosmetics';
import { AvatarMark } from '../../components/AvatarMark';
import {
    cardFromView,
    frameVarsFor,
    hiddenFace,
    indexCards,
    isLandView,
    optionsForCard,
    selectionLine,
    toManaPool,
} from '../../lib/matchView';
import { plusCounters } from '../../lib/counters';
import { useDevice } from '../../lib/device';
import { tableLink } from '../../lib/origin';
import { hapticsAvailable, readHaptics, setHaptics, tableHaptics } from '../../lib/haptics';
import { createLiveValue } from '../../lib/liveValue';
import { useShowFps } from '../../lib/performance';
import { isMuted, setMuted, tableSounds } from '../../lib/tableSounds';
import { useTableMotion, zoneOf } from '../../lib/tableMotion';
import { useSpellFx } from '../../lib/spellFx';
import { heldByFinger, useCoarsePointer } from '../../lib/useCoarsePointer';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import { DeckFinishes } from '../../components/CardFinish';
import { useMatch, type MatchState } from '../../lib/useMatch';
import { useTableEvents } from '../../lib/useTableEvents';
import { useTutorial } from '../../lib/useTutorial';
import { TUTORIAL_FORMAT } from '../../lib/tutorial';
import { cardName, usePrintedRules } from '../../lib/cardWords';
import { serverText } from '../../lib/serverText';
import { t } from '../../lib/i18n';
import { TURN_ALERTS_REFUSED, useTurnAlerts } from '../../lib/turnAlerts';
import {
    SPECTATOR,
    type CardView,
    type DeckEntryView,
    type MatchView,
    type OptionView,
    type PromptView,
    type Seat,
} from '../../types/match';
import type { GameTable, TableState } from '../../types/mtg';
import ErrorPage from '../Error';
import '../../../css/table.css';

/** Gate: loads the table, then shows the ready room until a match exists and the match table after. */
export default function TablesShow() {
    const { code = '' } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useSession();
    const table = useApi<TableState>(`/api/tables/${encodeURIComponent(code)}`);
    const [joinError, setJoinError] = useState<string | null>(null);
    const joining = useRef(false);
    /** The seat a spectator sees the table from; a player always sees it from their own. */
    const [side, setSide] = useState(0);
    const viewerId = user?.id ?? null;
    const query = new URLSearchParams(location.search);
    const invite = query.get('invite');
    const watchToken = query.get('watch');
    const seated = table.data?.seats.some((seat) => seat.user_id !== null && seat.user_id === viewerId) ?? false;
    const watching = !seated && (table.data?.watching ?? false);
    const match = useMatch(code, seated || watching);
    const tableLoaded = table.data !== null;
    const setTable = table.setData;
    const refetchMatch = match.refetch;
    const title = table.data?.table.format === TUTORIAL_FORMAT ? t('Learn to play') : table.data?.table.name;
    usePageTitle(t('{value} — ManaForge', { value: title ?? t('Table') }));

    // A friend sat down, a deck changed or the host started the match: reload the table, and look for the match. A
    // finished match is not open any more: the next start is a rematch, and brings every seat along.
    const matchOpen = match.match !== null && !match.match.finished;
    const reloadTable = table.reload;
    useTableEvents(
        useCallback(
            (changed: string | null) => {
                if (changed !== null && changed !== code) return;
                reloadTable();
                if (!matchOpen) void refetchMatch();
            },
            [code, matchOpen, reloadTable, refetchMatch],
        ),
    );

    // An invite link seats the friend who opened it in the first open seat, and a watch link lets them follow the
    // matches. Without a free seat (a full table, or a match under way) an invite lets them watch too. Either way the
    // token leaves the address.
    useEffect(() => {
        const token = invite ?? watchToken;
        if (!token || !tableLoaded || seated || joining.current) return;
        joining.current = true;
        const open = (action: 'join' | 'watch') =>
            api.post<TableState>(`/api/tables/${encodeURIComponent(code)}/${action}`, { invite_token: token });
        const opened = invite
            ? open('join').catch((failure: unknown) => {
                  if (failure instanceof ApiError && failure.status === 409) return open('watch');
                  throw failure;
              })
            : open('watch');
        opened
            .then((detail) => setTable(detail))
            .catch((failure: unknown) => setJoinError(errorMessage(failure, t('This table could not be joined.'))))
            .finally(() => {
                joining.current = false;
                void navigate(location.pathname, { replace: true });
            });
    }, [invite, watchToken, tableLoaded, seated, code, setTable, navigate, location.pathname]);

    // The host took the watch link back: the match on screen is no longer followed, so it closes.
    const spectating = match.match?.seat === SPECTATOR;
    const leaveMatch = match.leave;
    // A spectator's view belongs to no seat, so the table is drawn from the side they chose. Kept while neither
    // changes: the table compares views to know what moved.
    const view = useMemo(
        () => (match.match && spectating ? { ...match.match, seat: side } : match.match),
        [match.match, spectating, side],
    );
    useEffect(() => {
        if (tableLoaded && spectating && !watching) leaveMatch();
    }, [tableLoaded, spectating, watching, leaveMatch]);

    if (table.error) {
        if (table.error instanceof ApiError && table.error.status === 401) {
            return <Navigate to="/login" replace />;
        }
        const status = table.error instanceof ApiError ? table.error.status : 500;
        return <ErrorPage status={status} message={errorMessage(table.error, t('This table could not be loaded.'))} />;
    }

    if (!table.data || !match.loaded) {
        return <p className="px-6 py-16 text-sm text-ink-muted">{t('Loading table…')}</p>;
    }

    const tutorial = table.data.table.format === TUTORIAL_FORMAT;
    if (!view) {
        if (match.loadError) return <LoadFailed message={match.loadError} onRetry={() => void match.refetch()} />;
        if (tutorial) return <TutorialAgain />;
        const initialPlayerDeckId = (location.state as { playerDeckId?: number } | null)?.playerDeckId ?? null;
        return (
            <TableReadyRoom
                table={table.data.table}
                seats={table.data.seats}
                hostUserId={table.data.host_user_id}
                lastMatch={table.data.last_match}
                inviteToken={table.data.invite_token ?? null}
                viewerId={viewerId}
                watching={watching}
                watchers={table.data.watchers ?? []}
                joinError={joinError}
                initialPlayerDeckId={initialPlayerDeckId}
                onChanged={table.reload}
                onStarted={match.apply}
            />
        );
    }

    // A spectator sees the near seat under that player's name, sleeve and avatar.
    const seat = view.seat;
    const near = spectating ? table.data.seats.find((s) => s.seat === seat) : undefined;
    const deckId = table.data.seats.find((s) => s.seat === seat && s.user_id === viewerId)?.deck_id;
    const inviteToken = table.data.invite_token;
    return (
        <DeckFinishes deckId={deckId} seat={seat}>
            <MatchTable
                key={spectating ? `${view.match_id}:${seat}` : view.match_id}
                table={table.data.table}
                seats={table.data.seats}
                hostUserId={table.data.host_user_id}
                viewerId={viewerId}
                watching={spectating ? setSide : null}
                watchers={table.data.watchers ?? []}
                watchLink={inviteToken ? tableLink(table.data.table.code, 'watch', inviteToken) : null}
                view={view}
                live={match.live}
                apply={match.apply}
                refetch={match.refetch}
                leave={match.leave}
                emote={match.emote}
                sleeveId={spectating ? (near?.sleeve ?? null) : (user?.default_sleeve ?? null)}
                playmatId={user?.default_playmat ?? null}
                avatarIcon={spectating ? (near?.avatar_icon ?? null) : (user?.avatar_icon ?? null)}
                playerName={
                    spectating
                        ? (view.players.find((player) => player.seat === seat)?.name ?? t('Player'))
                        : (user?.name ?? t('You'))
                }
            />
        </DeckFinishes>
    );
}

/** The tutorial's table once its match is over: it has no seats or decks to set up, so it only offers another go. */
function TutorialAgain() {
    const { start, starting } = useTutorial();
    return (
        <AppLayout>
            <div className="sx-panel" style={{ maxWidth: 520 }}>
                <p className="sx-h4">{t('This lesson is over')}</p>
                <p className="sx-muted">{t('Play it again, or take a deck to a real table.')}</p>
                <div className="sx-row" style={{ marginTop: 14 }}>
                    <button type="button" className="sx-btn-p" disabled={starting} onClick={start}>
                        {starting ? t('Starting…') : t('Play the tutorial')}
                    </button>
                    <Link to="/" className="sx-btn-s">
                        {t('Back to lobby')}
                    </Link>
                </div>
            </div>
        </AppLayout>
    );
}

function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div className="px-6 py-16">
            <p role="alert" className="text-sm text-danger">
                {message}
            </p>
            <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3"
            >
                {t('Try again')}
            </button>
        </div>
    );
}

interface MatchTableProps {
    table: GameTable;
    seats: Seat[];
    hostUserId: number | null;
    viewerId: number | null;
    /** Moves a spectator to another seat's side of the table; null for a player. A spectator's view has no prompt. */
    watching: ((seat: number) => void) | null;
    /** Everyone who may watch the table without a seat. */
    watchers: string[];
    /** The link that lets a friend watch; only the host has it. */
    watchLink: string | null;
    view: MatchView;
    live: boolean;
    apply: MatchState['apply'];
    refetch: MatchState['refetch'];
    leave: MatchState['leave'];
    emote: MatchState['emote'];
    sleeveId: string | null;
    playmatId: string | null;
    avatarIcon: string | null;
    playerName: string;
    /** A finished match watched again: the dock drives the replay, and nothing here acts on a match or a table. */
    replay?: {
        controls: ReactNode;
        /** Each seat's commander, known from the start: a jump may land after it left its command zone. */
        commanders: Map<number, CardView>;
        /** The match's own page, for a player of it. */
        matchPath: string | null;
        /** Shares the replay and answers its link; null for whoever has nothing to share. */
        share: (() => Promise<string>) | null;
    };
}

interface ZoneRef {
    seat: number;
    zone: 'graveyard' | 'exile' | 'deck';
}

/** The card the pointer is over, with its viewport rect. A live value, so hovering renders the zoom overlay only. */
const hoveredCardValue = createLiveValue<HoveredCardState | null>(null);

function rectOf(el: Element | null): AnchorRect | null {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
}

/** A battlefield card's frame, kept while its colours and its fight stay the same. */
const fieldFrames = new WeakMap<CardView, { fight: string; frame: Record<string, string> }>();

function fieldFrame(card: CardView, fight: string | undefined): Record<string, string> {
    const key = fight ?? '';
    const cached = fieldFrames.get(card);
    if (cached && cached.fight === key) return cached.frame;
    const frame = { ...frameVarsFor(card), ...(fight ? { '--fight': fight, '--pc': fight } : {}) };
    fieldFrames.set(card, { fight: key, frame });
    return frame;
}

type CardAttrs = Record<`data-${string}`, string | undefined>;

/** Keywords the table shows as a living effect on the card, as a space-separated list for CSS ~= selectors. */
const AURA_KEYWORDS = ['flying', 'indestructible', 'hexproof', 'shroud', 'deathtouch', 'lifelink'];

function auraOf(card: CardView): string | undefined {
    if (card.face_down) return undefined;
    const shown = (card.keywords ?? []).filter((k) => AURA_KEYWORDS.includes(k));
    return shown.length ? shown.join(' ') : undefined;
}

/** The data-* attributes a battlefield card is styled by, kept while they stay the same. */
const fieldAttributes = new WeakMap<CardView, { signature: string; attrs: CardAttrs }>();

function fieldAttrs(
    card: CardView,
    look: {
        fight: string | undefined;
        mine: boolean;
        canBlock: boolean;
        canAttack: boolean;
        aim: string | undefined;
        autoPay: boolean;
    },
): CardAttrs {
    const signature = [look.fight ?? '', look.mine, look.canBlock, look.canAttack, look.aim ?? '', look.autoPay].join(
        '|',
    );
    const cached = fieldAttributes.get(card);
    if (cached && cached.signature === signature) return cached.attrs;
    const attrs: CardAttrs = {
        'data-fight': look.fight ? '' : undefined,
        'data-side': look.mine ? 'near' : 'far',
        'data-can-block': look.canBlock ? '' : undefined,
        'data-can-attack': look.canAttack ? '' : undefined,
        'data-aim': look.aim,
        'data-auto-pay': look.autoPay ? '' : undefined,
        'data-aura': auraOf(card),
    };
    fieldAttributes.set(card, { signature, attrs });
    return attrs;
}

/** The drawn face of a battlefield card, kept while what it draws stays the same. */
const fieldFaces = new WeakMap<CardView, { signature: string; face: ReactNode }>();

function fieldFace(card: CardView, signature: string, draw: () => ReactNode): ReactNode {
    const cached = fieldFaces.get(card);
    if (cached && cached.signature === signature) return cached.face;
    const face = draw();
    fieldFaces.set(card, { signature, face });
    return face;
}

/** The tint a seat carries: the viewer red, the opponents blue, green and teal in seat order. */
function tintFor(seat: number, mySeat: number, opponents: { seat: number }[]): string {
    return seat === mySeat
        ? MY_TINT
        : SEAT_TINTS[
              Math.max(
                  0,
                  opponents.findIndex((player) => player.seat === seat),
              ) % SEAT_TINTS.length
          ];
}

/**
 * Restarts a timer whose id is kept in a ref: a new event replaces the old timer instead of stacking another, and the
 * unmount clears what is left.
 */
function restartTimer(ref: { current: number | null }, ms: number, run: () => void) {
    if (ref.current !== null) window.clearTimeout(ref.current);
    ref.current = window.setTimeout(() => {
        ref.current = null;
        run();
    }, ms);
}

/** How long a choice the engine refused as stale is held back before the same prompt may be answered again. */
const REFUSED_HOLD_MS = 1500;
/** How long a choice may wait for the engine's answer before the page follows the stream instead. */
const CHOICE_PATIENCE_MS = 4000;
/** How long an emote stays over a portrait or nameplate. */
const EMOTE_MS = 2800;

/** The viewer's own seat when they have none, and so a number no seat has. */
const NO_SEAT = -2;
/** A spectator is never stopped anywhere. */
const NO_STOPS: Set<string> = new Set();

/** The seat's view of a running match. Every action is a choice the engine offered; nothing is decided here. */
export function MatchTable({
    table,
    seats,
    hostUserId,
    viewerId,
    watching,
    watchers,
    watchLink,
    view,
    live,
    apply,
    refetch,
    leave,
    emote,
    sleeveId,
    playmatId,
    avatarIcon,
    playerName,
    replay,
}: MatchTableProps) {
    const [busy, setBusy] = useState(false);
    /** The prompt the engine last refused as stale, and when. */
    const rejected = useRef<{ id: number; at: number } | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    /** This viewer gave up the match on this page. A new match on the table starts with nobody conceded. */
    const [conceded, setConceded] = useState(false);
    useEffect(() => setConceded(false), [view.match_id]);
    const [inspected, setInspected] = useState<CardView | null>(null);
    // The card a first tap picked. It only counts for the prompt it was picked under.
    const [selection, setSelection] = useState<{
        cardId: number;
        promptId: number | null;
    } | null>(null);
    const [zone, setZone] = useState<ZoneRef | null>(null);
    /** The card a finger is holding: a small preview that closes when the hold ends. */
    /** PlayManafold-style ACTIVATE popover anchored next to a clicked permanent with multiple actions. */
    const [activatePopover, setActivatePopover] = useState<ActivatePopoverState | null>(null);
    /** Desktop hover card preview on the side of the screen (MTG Arena style). Not state here: see hoveredCardValue. */
    const setHoveredCard = hoveredCardValue.set;
    const [logOpen, setLogOpen] = useState(false);
    const closeLog = useCallback(() => setLogOpen(false), []);
    useEffect(() => () => hoveredCardValue.set(null), []);
    // A card that leaves the place its zoom opened from (a hand card played, a permanent gone) never fires a pointer
    // leave, so its zoom closes here instead of staying over the table.
    useEffect(() => {
        setHoveredCard((hovered) => {
            if (!hovered) return hovered;
            const id = hovered.card.id;
            const zone = (p: (typeof view.players)[number]) =>
                hovered.source === 'hand'
                    ? p.hand
                    : hovered.source === 'command'
                      ? p.command
                      : [...p.battlefield, ...(p.library_top ? [p.library_top] : [])];
            return view.players.some((p) => zone(p).some((c) => c.id === id)) ? hovered : null;
        });
    }, [view.players, setHoveredCard]);
    // The zoom of any card the player can see is fetched ahead, so hovering one shows it at once.
    const artMode = useCardArtMode();
    useEffect(() => {
        if (artMode !== 'full') return;
        preloadLargeImages(
            view.players.flatMap((player) =>
                [
                    ...player.hand,
                    ...player.battlefield,
                    ...player.command,
                    ...(player.library_top ? [player.library_top] : []),
                ].map((card) => card.scryfall_id),
            ),
        );
    }, [view.players, artMode]);
    /** Sound mute state persisted in localStorage. */
    const [muted, setMutedState] = useState<boolean>(() => isMuted());
    /** Whether the table vibrates; null where the device cannot. */
    const [haptics, setHapticsState] = useState<boolean | null>(() => (hapticsAvailable() ? readHaptics() : null));
    const turnAlerts = useTurnAlerts();
    /** How the table draws for this device. The profile chooses these; the table reads them when it opens. */
    const [cardStyle] = useState<TableCardStyle>(() => readTableCardStyle());
    const [boardView] = useState<BoardView>(() => readBoardView());
    const [handSize] = useState<HandSize>(() => readHandSize());
    const showFps = useShowFps();
    /** MTG Arena-style Auto-Pass toggle: automatically passes priority until the turn changes or a Phase Stop is hit. */
    const [autoPass, setAutoPass] = useState(false);
    /** MTG Arena-style mana: on, every cost is paid by the engine's auto-payer; off, the person taps the lands they pick. */
    const [autoPayMana, setAutoPayMana] = useState(() => {
        try {
            return localStorage.getItem('manaforge:auto_pay_mana') !== 'off';
        } catch {
            return true;
        }
    });
    function toggleAutoPayMana() {
        setAutoPayMana((on) => {
            try {
                localStorage.setItem('manaforge:auto_pay_mana', on ? 'off' : 'on');
            } catch {
                // Ignore storage errors
            }
            return !on;
        });
    }
    /** Attack with all: declares the next ready attacker each time the attackers prompt comes back, until none is left. */
    const [attackAll, setAttackAll] = useState(false);
    /** The phase stops the engine holds for this seat, as its last priority prompt states them. Auto-Pass pauses at them too. */
    const [phaseStops, setPhaseStops] = useState<Set<string>>(() => new Set());
    /**
     * The stops this person chose, kept on this device for every match. Whenever a priority prompt offers the stop
     * toggles, the page flips the ones the engine holds differently. Null until the person sets one.
     */
    const [savedStops, setSavedStops] = useState<Set<string> | null>(() => readSavedStops(viewerId));
    /** The stops as the person sees them: their own choice, or the engine's until they make one. */
    const shownStops = savedStops ?? phaseStops;
    /** Abilities and triggers this person always lets resolve in this match (stackYieldKey), as MTGO's yields. */
    const [yields, setYields] = useState<Set<string>>(() => new Set());
    useEffect(() => setYields(new Set()), [view.match_id]);
    const stackTop = view.stack.length > 0 ? view.stack[view.stack.length - 1] : null;
    const topYieldKey = stackTop ? stackYieldKey(stackTop) : null;
    const topYielded = topYieldKey !== null && yields.has(topYieldKey);
    /** Desktop Full Control by holding Ctrl: held down now, and locked on by Ctrl+Shift. Never drawn, so a ref. */
    const ctrlHeld = useRef(false);
    const ctrlDown = useRef(false);
    /** The latest Full-Control-follows-Ctrl handler, so the window listeners below never call a stale one. */
    const fullControlRef = useRef<(held: boolean) => void>(() => {});
    /** Each seat's commander as last seen in its command zone, so the portrait keeps its art once it is cast. */
    const commanders = useRef(new Map(replay?.commanders));
    /** A replay throws the opening dice only when it is watched from its first step, not after a jump near it. */
    const [showsOpening] = useState(!replay || view.frame === 0);
    const ctrlLocked = useRef(false);
    const ctrlTurnedOn = useRef(false);
    /** Life-hit shake flag when the viewer takes damage. */
    const [lifeShaking, setLifeShaking] = useState(false);
    /** Brief visual flash when a spell/ability resolves from the stack. */
    const { device } = useDevice();
    const [resolveFlash, setResolveFlash] = useState(false);
    /** The emote floating over the table right now, if any. */
    const [activeEmote, setActiveEmote] = useState<string | null>(null);
    /** Each opponent's emote showing right now, by seat. */
    const [opponentEmotes, setOpponentEmotes] = useState<Record<number, { text: string; key: number }>>({});
    /** One timer per transient cue: a new event restarts it instead of stacking another. */
    const lifeShakeTimer = useRef<number | null>(null);
    const resolveFlashTimer = useRef<number | null>(null);
    const emoteTimer = useRef<number | null>(null);
    const opponentEmoteTimers = useRef(new Map<number, number>());
    // The transient cues never outlive the table.
    useEffect(
        () => () => {
            for (const timer of [lifeShakeTimer, resolveFlashTimer, emoteTimer]) {
                if (timer.current !== null) window.clearTimeout(timer.current);
            }
            for (const timer of opponentEmoteTimers.current.values()) window.clearTimeout(timer);
            opponentEmoteTimers.current.clear();
        },
        [],
    );
    const [hideOpponentEmotes, setHideOpponentEmotesState] = useState(() => readHideOpponentEmotes());
    const prevSoundState = useRef<{
        turn: number;
        activeSeat: number;
        stackLen: number;
        combatLen: number;
        myLife: number | null;
        finished: boolean;
    } | null>(null);
    /** Live MTG Arena-style aiming arrow when targeting or dragging an attacker. It follows the pointer, so it is not state here. */
    const setAiming = aimingArrow.set;
    /** The card being cast/activated while we are picking targets, so the dock can show it as the arrow's origin. */
    const [castingCard, setCastingCard] = useState<CardView | null>(null);
    /** Card ids clicked as targets during the current targeting sequence, so they stay visibly marked until confirmed. */
    const [pickedTargetIds, setPickedTargetIds] = useState<number[]>([]);
    const attackDragRef = useRef<{ cardId: number; option: OptionView; fromX: number; fromY: number } | null>(null);
    /** Whom the creature just dropped to attack was dropped on: a player's seat, or a planeswalker's card id. */
    const attackIntentRef = useRef<{ seat?: number; card?: number } | null>(null);
    // A library arrangement being placed: its answers carry on across prompts, until a prompt of another kind comes.
    const arrangePlan = useRef<ArrangePlan | null>(null);
    if (view.prompt && view.prompt.kind !== 'arrange') arrangePlan.current = null;
    /** A blocker dragged onto an attacker: the attacker it is dropped on, answered in the next prompt. */
    const blockDragRef = useRef<{
        option: OptionView;
        fromX: number;
        fromY: number;
        startX: number;
        startY: number;
        active: boolean;
    } | null>(null);
    const pendingBlockRef = useRef<number | null>(null);
    /** When a drop just answered the block prompt, the click that follows must not answer it a second time. */
    const blockDropAt = useRef(0);
    const fieldRef = useRef<HTMLDivElement>(null);
    useTableMotion(fieldRef, view);
    /** The seat the table is drawn from. */
    const mySeat = view.seat;
    /** The seat the viewer plays: what is named "you", and what counts as their own. */
    const yourSeat = watching ? NO_SEAT : mySeat;
    useSpellFx(view, yourSeat);
    const coarse = useCoarsePointer();
    const stage = useStage();

    /**
     * The seat's commander: the card the engine marks as such in its command zone, else the last one seen there. The
     * zone also holds the companion, emblems and Forge's effect cards, none of which is the commander.
     */
    const commanderOf = (seat: number, command: CardView[]): CardView | null => {
        const card = command.find((c) => c.commander);
        if (card) commanders.current.set(seat, card);
        return card ?? commanders.current.get(seat) ?? null;
    };
    const me = view.players.find((player) => player.seat === mySeat);
    const opponents = useMemo(() => view.players.filter((player) => player.seat !== mySeat), [view.players, mySeat]);
    const prompt = view.prompt;
    /** Every card this view names, by engine id, built once per view: prompts, logs and the inspector all read it. */
    const cardIndex = useMemo(() => indexCards(view), [view]);
    usePrintedRules(cardIndex);
    const choosingCards = !prompt?.searchable && needsCardChoice(prompt, (id) => cardIndex.has(id));
    /** The prompt whose choice window is lowered to read the table. The next prompt opens its own window raised. */
    const [loweredChoice, setLoweredChoice] = useState<number | null>(null);
    const choiceLowered = prompt != null && loweredChoice === prompt.prompt_id;
    // While the choice window holds the decision, the table behind it is there to read: no card on it answers.
    const optionsByCard = useMemo(() => optionsForCard(choosingCards ? null : prompt), [prompt, choosingCards]);
    /** While paying mana: the sources Auto pay would tap, as the engine's auto-payer picked them. */
    const autoPayIds = new Set<number>(
        prompt?.kind === 'pay_mana' ? (prompt.options.find((o) => o.kind === 'auto_pay')?.uses ?? []) : [],
    );
    const isTargetingPrompt = prompt?.kind === 'target' || prompt?.kind === 'choose_player';
    // The card the target prompt is for, as the engine says; the last card clicked only when the engine names none.
    const targetSource = prompt?.source_card ?? castingCard;
    const targetableCardIds = new Set<number>(
        isTargetingPrompt
            ? (prompt?.options.filter((o) => o.card_id !== null).map((o) => o.card_id as number) ?? [])
            : [],
    );
    const targetOptionBySeat = new Map<number, OptionView>();
    if (isTargetingPrompt && prompt) {
        for (const option of prompt.options) {
            if (option.card_id !== null) continue;
            const norm = option.label.trim().toLowerCase();
            const matched = view.players.find((p) => {
                const name = p.name.trim().toLowerCase();
                return (
                    norm === name || (p.seat === mySeat && (norm === 'you' || norm === playerName.trim().toLowerCase()))
                );
            });
            if (matched && !targetOptionBySeat.has(matched.seat)) {
                targetOptionBySeat.set(matched.seat, option);
            }
        }
    }
    const targetSeatOptionIds = new Set(Array.from(targetOptionBySeat.values()).map((o) => o.id));
    // Stop toggles are not plays: they live on the phase bar, so the dock lists only the rest.
    const plainOptions =
        prompt?.options.filter(
            (option) =>
                (option.card_id === null || option.kind === 'undo_mana') &&
                !targetSeatOptionIds.has(option.id) &&
                option.kind !== 'set_stop',
        ) ?? [];

    // Blocking: the attackers facing this seat, and the answers that belong on cards rather than in the dock.
    const attackersFacingMe = view.combat.filter((line) => line.defender_seat === mySeat);
    const attackersInCombat = new Set(view.combat.map((line) => line.attacker_id));
    const blockTargetIds = new Set<number>(
        prompt?.kind === 'blockers'
            ? prompt.options.flatMap((option) =>
                  option.card_id !== null && attackersInCombat.has(option.card_id) ? [option.card_id] : [],
              )
            : [],
    );
    const blockFollowUp = prompt?.kind === 'blockers' && blockTargetIds.size > 0;
    const blockerName = blockFollowUp
        ? ((prompt.source?.kind === 'card' ? cardIndex.get(prompt.source.id)?.name : null) ??
          blockerNameFromTitle(prompt.title))
        : null;
    const blockerId =
        blockFollowUp && prompt
            ? prompt.source?.kind === 'card'
                ? prompt.source.id
                : (me?.battlefield.find((card) => card.name === blockerName)?.id ?? null)
            : null;
    const potentialBlockerIds = new Set<number>(
        prompt?.kind === 'blockers' && !blockFollowUp
            ? prompt.options.flatMap((option) =>
                  option.kind === 'block' &&
                  option.card_id !== null &&
                  (me?.battlefield.some((card) => card.id === option.card_id) ?? false)
                      ? [option.card_id]
                      : [],
              )
            : [],
    );
    const blockedCount = attackersFacingMe.reduce((sum, line) => sum + line.blocker_ids.length, 0);
    // Plain answers only: a card's actions sit on the card and a stop on the phase bar. pass_turn gets the dock's own
    // End Turn button; full control and letting the bot play the turn live in the settings menu.
    // A pile answer names its front card but moves the whole pile, so it sits in the dock beside the plain answers.
    const pileOptions =
        prompt?.options.filter((option) => option.kind === 'attack_pile' || option.kind === 'block_pile') ?? [];
    const dockOptions = [
        ...plainOptions.filter(
            (option) => option.kind !== 'pass_turn' && option.kind !== 'full_control' && option.kind !== 'autopilot',
        ),
        ...pileOptions,
    ];
    // The engine's prediction of this seat's life after the combat, with the blocks declared so far.
    const incomingDamage = me?.combat_life != null ? Math.max(0, me.life - me.combat_life) : 0;
    const blockerDamageById = new Map(view.combat.map((line) => [line.attacker_id, line.blocker_damage]));
    const damageStep = view.phase === 'COMBAT_DAMAGE' || view.phase === 'COMBAT_FIRST_STRIKE_DAMAGE';
    // Synthesized sound cues on key match state transitions.
    useEffect(() => {
        const myLife = me?.life ?? null;
        const isFinished = view.finished || view.status === 'finished';
        const prev = prevSoundState.current;
        prevSoundState.current = {
            turn: view.turn,
            activeSeat: view.active_seat,
            stackLen: view.stack.length,
            combatLen: view.combat.length,
            myLife,
            finished: isFinished,
        };
        if (!prev) return;
        if (isFinished && !prev.finished) {
            if (watching || view.winner_seat === mySeat) tableSounds.victory();
            else tableSounds.defeat();
            return;
        }
        if (view.turn !== prev.turn || view.active_seat !== prev.activeSeat) {
            setAutoPass(false);
            if (view.active_seat === yourSeat) {
                tableSounds.yourTurn();
                if (haptics) tableHaptics.yourTurn();
            } else tableSounds.opponentTurn();
        }
        // Casting sounds come from useSpellFx, in the voice of the spell's colour.
        if (view.stack.length < prev.stackLen) {
            setResolveFlash(true);
            restartTimer(resolveFlashTimer, 580, () => setResolveFlash(false));
        }
        if (view.combat.length > 0 && prev.combatLen === 0) {
            tableSounds.attack();
            if (haptics && !watching) tableHaptics.attack();
        }
        if (myLife !== null && prev.myLife !== null && myLife !== prev.myLife) {
            if (myLife < prev.myLife) {
                if (!damageStep || !view.combat.length) tableSounds.damage();
                if (haptics && !watching) tableHaptics.damage(prev.myLife - myLife);
                setLifeShaking(true);
                restartTimer(lifeShakeTimer, 400, () => setLifeShaking(false));
            } else {
                tableSounds.lifeGain();
            }
        }
    }, [
        view.turn,
        view.active_seat,
        view.stack.length,
        view.combat.length,
        damageStep,
        me?.life,
        view.finished,
        view.status,
        view.winner_seat,
        mySeat,
    ]);

    // Auto-Pass: automatically pass priority at a readable pace, pausing on Phase Stops, spells on the stack, or combat.
    useEffect(() => {
        if (!autoPass || busy || !prompt || prompt.kind !== 'priority' || topYielded) return;
        // Stop only when there is an answer to give: a spell to respond to, or a combat with options. A bare Resolve passes.
        const canAnswer = prompt.options.some(
            (o) => o.kind !== 'pass' && o.kind !== 'full_control' && o.kind !== 'set_stop',
        );
        if (canAnswer && (view.stack.length > 0 || view.combat.length > 0)) {
            setAutoPass(false);
            return;
        }
        const stopId = phaseStopId(view.phase);
        if (stopId && shownStops.has(stopId)) {
            setAutoPass(false);
            return;
        }
        const passOpt = prompt.options.find((o) => o.kind === 'pass');
        if (!passOpt) return;
        const timer = window.setTimeout(() => void choose(passOpt), 350);
        return () => window.clearTimeout(timer);
    }, [autoPass, busy, prompt?.prompt_id, view.phase, view.stack.length, view.combat.length, shownStops, topYielded]);

    // An ability or trigger the person always lets resolve passes by itself, with a moment to see what it was.
    useEffect(() => {
        if (!topYielded || busy || prompt?.kind !== 'priority') return;
        const pass = prompt.options.find((o) => o.kind === 'pass');
        if (!pass) return;
        const timer = window.setTimeout(() => void choose(pass), 250);
        return () => window.clearTimeout(timer);
    }, [topYielded, busy, prompt?.prompt_id]);

    // Auto-pay mana: answer the engine's pay_mana prompt with its auto_pay option, as Arena taps for you.
    useEffect(() => {
        if (!autoPayMana || busy || prompt?.kind !== 'pay_mana') return;
        const auto = prompt.options.find((o) => o.kind === 'auto_pay');
        if (auto) void choose(auto);
    }, [autoPayMana, busy, prompt?.prompt_id]);

    // MTG Arena keyboard shortcuts: Space = Pass/Resolve/No Attacks/Done, Enter = Auto-Pass, Shift+Enter = Pass Turn,
    // Ctrl held = Full Control, Esc = Close Inspector.
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
            if (e.key === 'Escape') {
                setInspected(null);
                setActivatePopover(null);
                setZone(null);
                return;
            }
            if (e.key === 'Control' && !e.repeat) {
                ctrlDown.current = true;
                ctrlLocked.current = false;
                fullControlRef.current(true);
                return;
            }
            if (e.key === 'Shift' && ctrlDown.current) {
                ctrlLocked.current = true;
            }
            if (!prompt || busy || choosingCards) return;
            if (e.key === ' ') {
                const primary =
                    prompt.options.find((o) => o.kind === 'pass') ??
                    prompt.options.find((o) => o.kind === 'no_attack') ??
                    prompt.options.find((o) => o.kind === 'no_block') ??
                    prompt.options.find((o) => o.kind === 'confirm') ??
                    prompt.options.find((o) => o.kind === 'auto_pay');
                if (primary) {
                    e.preventDefault();
                    void choose(primary);
                }
            } else if ((e.key === 'z' || e.key === 'Z') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                // Z takes back the latest step of a mana payment, as in Arena.
                const undo = prompt.options.find((o) => o.kind === 'undo_mana');
                if (undo) {
                    e.preventDefault();
                    void choose(undo);
                }
            } else if (e.key === 'Enter') {
                // Shift+Enter passes the turn; Enter switches Auto-Pass, which passes until something needs an answer.
                if (e.shiftKey) {
                    const passTurn = prompt.options.find((o) => o.kind === 'pass_turn');
                    if (passTurn) {
                        e.preventDefault();
                        void choose(passTurn);
                    }
                } else if (prompt.kind === 'priority') {
                    e.preventDefault();
                    setAutoPass((on) => !on);
                }
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [prompt, busy, choosingCards]);

    /** The stop option this priority prompt offers for a step, if any. */
    function stopOptionFor(stopId: string): OptionView | undefined {
        return prompt?.options.find((o) => o.kind === 'set_stop' && parseStopOption(o.label)?.id === stopId);
    }

    /**
     * A click on the phase bar changes the person's saved stops. The engine is asked to match them at once when this
     * prompt offers the toggle, or at the seat's next priority otherwise.
     */
    function togglePhaseStop(id: string) {
        const next = new Set(shownStops);
        if (!next.delete(id)) next.add(id);
        setSavedStops(next);
        saveStops(viewerId, next);
        if (!stopOptionFor(id)) setNotice(t('Stop saved. It takes effect at your next decision.'));
    }

    /** Lets the top ability or trigger resolve now and every time it comes back this match. */
    function alwaysResolveTop() {
        if (!topYieldKey) return;
        setYields((prev) => new Set(prev).add(topYieldKey));
    }

    // The stops the engine holds, as its latest priority prompt states them.
    useEffect(() => {
        const options = prompt?.kind === 'priority' ? prompt.options.filter((o) => o.kind === 'set_stop') : [];
        if (options.length === 0) return;
        setPhaseStops(
            new Set(
                options.flatMap((o) => {
                    const parsed = parseStopOption(o.label);
                    return parsed?.on ? [parsed.id] : [];
                }),
            ),
        );
    }, [prompt]);

    // The engine holds a stop differently from the saved ones (a new match, or a click made between prompts): flip it.
    // The engine asks again after each flip, so the rest follow one prompt at a time.
    useEffect(() => {
        if (busy || !savedStops || prompt?.kind !== 'priority') return;
        const differs = prompt.options.find((o) => {
            const parsed = o.kind === 'set_stop' ? parseStopOption(o.label) : null;
            return parsed !== null && parsed.on !== savedStops.has(parsed.id);
        });
        if (differs) void choose(differs);
    }, [busy, savedStops, prompt]);

    // Desktop: Full Control is on while Ctrl is held, and Ctrl+Shift keeps it on until Ctrl is pressed again.
    const autopilotOption =
        prompt?.kind === 'priority' ? prompt.options.find((o) => o.kind === 'autopilot') : undefined;
    // The engine lets the bot play a seat's turn only when every other seat is a bot (a solo playtest).
    const againstBotsOnly = seats.every((seat) => seat.seat === mySeat || seat.is_bot || seat.user_id === null);
    const fullControlOption =
        prompt?.kind === 'priority' ? prompt.options.find((o) => o.kind === 'full_control') : undefined;
    const fullControlOn = fullControlOption?.label === 'Full control: on';
    /**
     * Full Control follows Ctrl while it is held, unless Ctrl+Shift locked it on. Turning it on and off is a choice the
     * engine offers, so it is answered only when the prompt has one to offer.
     */
    function setFullControlForCtrl(held: boolean) {
        ctrlHeld.current = held;
        if (busy || !fullControlOption) return;
        if (held && !fullControlOn) {
            ctrlTurnedOn.current = true;
            void choose(fullControlOption);
        } else if (!held && !ctrlLocked.current && ctrlTurnedOn.current) {
            ctrlTurnedOn.current = false;
            if (fullControlOn) void choose(fullControlOption);
        }
    }
    fullControlRef.current = setFullControlForCtrl;
    // A priority prompt arriving while Ctrl is still held turns Full Control on, as the press itself would.
    useEffect(() => {
        setFullControlForCtrl(ctrlHeld.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the prompt and busy flag are the inputs
    }, [busy, prompt]);

    /** Full control off, including a Ctrl+Shift lock, so letting go of Ctrl does not turn it back. */
    function turnFullControlOff() {
        ctrlLocked.current = false;
        ctrlTurnedOn.current = false;
        if (fullControlOn && fullControlOption) void choose(fullControlOption);
    }

    /** Everything that answers for the person: auto-pass, attack with all, always-resolves and full control. */
    function clearAutomations() {
        setAutoPass(false);
        setAttackAll(false);
        setYields(new Set());
        turnFullControlOff();
    }

    useEffect(() => {
        const release = () => {
            ctrlDown.current = false;
            fullControlRef.current(false);
        };
        const onKeyUp = (e: KeyboardEvent) => {
            if (e.key === 'Control') release();
        };
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', release);
        return () => {
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', release);
        };
    }, []);

    // Eligible attack options during Declare Attackers (for the "Attack with All" button).
    // The creatures that can still be declared, one option each. The dock's "attack with all" loops over these.
    const attackOptions =
        prompt?.kind === 'attackers' ? prompt.options.filter((o) => o.kind === 'attack' && o.card_id !== null) : [];

    // Attack with all: declare the next ready attacker each time the attackers prompt comes back.
    useEffect(() => {
        if (!attackAll) return;
        if (prompt?.kind !== 'attackers' || attackOptions.length === 0) {
            setAttackAll(false);
            return;
        }
        if (busy) return;
        const timer = window.setTimeout(() => void choose(attackOptions[0]), 350);
        return () => window.clearTimeout(timer);
    }, [attackAll, busy, prompt?.prompt_id]);

    function toggleMute() {
        const next = !muted;
        setMutedState(next);
        setMuted(next);
    }

    function toggleHaptics() {
        const next = !haptics;
        setHapticsState(next);
        setHaptics(next);
        if (next) tableHaptics.attack();
    }

    async function toggleTurnAlerts() {
        if (!(await turnAlerts.set(!turnAlerts.on))) setNotice(TURN_ALERTS_REFUSED);
    }

    /** Sends an emote to the table. It shows over the viewer's portrait once the server has passed it on. */
    async function sendEmote(id: EmoteId) {
        const text = emoteText(id);
        if (!text) return;
        try {
            await api.post(`/api/tables/${encodeURIComponent(table.code)}/match/emotes`, { emote: id });
        } catch (failure) {
            // Too soon after the last one (429), or the match ended: the emote is simply not sent.
            if (!(failure instanceof ApiError && failure.status === 429)) {
                setNotice(errorMessage(failure, t('The emote could not be sent.')));
            }
            return;
        }
        setActiveEmote(text);
        restartTimer(emoteTimer, EMOTE_MS, () => setActiveEmote((curr) => (curr === text ? null : curr)));
    }

    function toggleOpponentEmotes() {
        const next = !hideOpponentEmotes;
        setHideOpponentEmotesState(next);
        setHideOpponentEmotes(next);
        if (next) setOpponentEmotes({});
    }

    // An opponent's emote shows by their nameplate for a moment, unless the viewer hides them.
    useEffect(() => {
        if (!emote || emote.seat === yourSeat || hideOpponentEmotes) return;
        const text = emoteText(emote.emote);
        if (!text) return;
        const { seat, key } = emote;
        setOpponentEmotes((shown) => ({ ...shown, [seat]: { text, key } }));
        // One timer per seat: the next emote from it restarts the bubble instead of stacking a second hiding.
        const previous = opponentEmoteTimers.current.get(seat);
        if (previous !== undefined) window.clearTimeout(previous);
        opponentEmoteTimers.current.set(
            seat,
            window.setTimeout(() => {
                opponentEmoteTimers.current.delete(seat);
                setOpponentEmotes((shown) => {
                    if (shown[seat]?.key !== key) return shown;
                    const rest = { ...shown };
                    delete rest[seat];
                    return rest;
                });
            }, EMOTE_MS),
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per emote received
    }, [emote?.key]);

    // Clear floating cast card and picked target highlights once targeting finishes.
    useEffect(() => {
        if (!isTargetingPrompt) {
            setCastingCard(null);
            setPickedTargetIds([]);
        }
    }, [isTargetingPrompt]);

    // Live cyan aiming arrow while choosing a target on the board, originating from the spell's card in the dock.
    useEffect(() => {
        if (!isTargetingPrompt || choosingCards) {
            setAiming((prev) => (prev?.tone === 'target' ? null : prev));
            return;
        }
        const onMove = (e: PointerEvent) => {
            const anchorEl =
                document.querySelector<HTMLElement>('[data-floating-source="true"]') ??
                document.querySelector<HTMLElement>('[data-stack-top="true"]') ??
                document.querySelector<HTMLElement>(`[data-avatar-seat="${mySeat}"]`);
            const rect = anchorEl?.getBoundingClientRect();
            const fromX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
            const fromY = rect ? rect.top + rect.height / 2 : window.innerHeight - 160;
            const plate = (e.target as Element).closest?.('.stage-plate-target');
            const avatar = plate?.querySelector('[data-avatar-seat]')?.getBoundingClientRect();
            setAiming({ fromX, fromY, toX: e.clientX, toY: e.clientY, tone: 'target', avatar });
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => {
            window.removeEventListener('pointermove', onMove);
            setAiming((prev) => (prev?.tone === 'target' ? null : prev));
        };
    }, [isTargetingPrompt, mySeat, prompt?.prompt_id]);

    // Drag-to-attack arrow when declaring attackers.
    useEffect(() => {
        if (prompt?.kind !== 'attackers') {
            attackDragRef.current = null;
            setAiming((prev) => (prev?.tone === 'attack' ? null : prev));
            return;
        }
        const onMove = (e: PointerEvent) => {
            const drag = attackDragRef.current;
            if (!drag) return;
            setAiming({ fromX: drag.fromX, fromY: drag.fromY, toX: e.clientX, toY: e.clientY, tone: 'attack' });
        };
        const onUp = (e: PointerEvent) => {
            const drag = attackDragRef.current;
            if (!drag) return;
            attackDragRef.current = null;
            setAiming(null);
            const target = document.elementFromPoint(e.clientX, e.clientY);
            // Where it was dropped says whom it attacks: a planeswalker's card, or the player. The engine asks "whom?"
            // next when there is more than one choice, and that question is answered from here.
            const droppedOn = target?.closest<HTMLElement>('[data-card-id]');
            const walker = droppedOn ? (cardIndex.get(Number(droppedOn.dataset.cardId)) ?? null) : null;
            if (walker && walker.controller_seat !== mySeat && /planeswalker|battle/i.test(walker.type_line)) {
                attackIntentRef.current = { card: walker.id };
                void choose(drag.option);
            } else if (target?.closest('.arena-seat, [data-seat-target], [data-attack-drop]')) {
                const seat = target.closest<HTMLElement>('[data-seat-target]')?.dataset.seatTarget;
                attackIntentRef.current = seat === undefined ? null : { seat: Number(seat) };
                void choose(drag.option);
            }
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [prompt?.kind, prompt?.prompt_id]);

    // "Attack with X: whom?" is answered by where the creature was dropped, so a drop on the player never attacks a
    // planeswalker and a drop on a planeswalker never attacks the player. Without a drop to go by, the person answers.
    useEffect(() => {
        const intent = attackIntentRef.current;
        if (prompt?.kind === 'attackers') {
            attackIntentRef.current = null;
            return;
        }
        if (!intent || prompt?.kind !== 'target' || !prompt.title.endsWith(': whom?')) return;
        attackIntentRef.current = null;
        const answer =
            intent.card !== undefined
                ? prompt.options.find((option) => option.card_id === intent.card)
                : intent.seat !== undefined
                  ? targetOptionBySeat.get(intent.seat)
                  : undefined;
        if (answer) void choose(answer);
    }, [prompt?.kind, prompt?.prompt_id]);

    // Drag-to-block: a blocker dropped on an attacker picks the block now, and the attacker is answered in the next prompt.
    useEffect(() => {
        if (prompt?.kind !== 'blockers') {
            blockDragRef.current = null;
            pendingBlockRef.current = null;
            return;
        }
        const pending = pendingBlockRef.current;
        if (pending !== null) {
            pendingBlockRef.current = null;
            const pick = prompt.options.find((o) => o.kind === 'block' && o.card_id === pending);
            if (pick) void choose(pick);
        }
    }, [prompt?.kind, prompt?.prompt_id]);

    useEffect(() => {
        if (prompt?.kind !== 'blockers') return;
        const attackerIds = new Set(view.combat.map((line) => line.attacker_id));
        const onMove = (e: PointerEvent) => {
            const drag = blockDragRef.current;
            if (!drag) return;
            if (!drag.active && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) {
                drag.active = true;
            }
            if (!drag.active) return;
            setAiming({ fromX: drag.fromX, fromY: drag.fromY, toX: e.clientX, toY: e.clientY, tone: 'block' });
        };
        const onUp = (e: PointerEvent) => {
            const drag = blockDragRef.current;
            if (!drag) return;
            blockDragRef.current = null;
            setAiming(null);
            // A plain tap is not a drop: it selects the blocker through the card's own click.
            if (!drag.active) return;
            const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-card-id]');
            const attackerId = Number(hit?.dataset.cardId);
            if (!attackerIds.has(attackerId)) return;
            pendingBlockRef.current = attackerId;
            blockDropAt.current = Date.now();
            void choose(drag.option);
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [prompt?.kind, prompt?.prompt_id]);

    // After a blocker is picked, a follow-up asks which attacker it blocks. Keep a blue arrow from that blocker to the
    // pointer, so the click or tap on an attacker is unambiguous.
    useEffect(() => {
        if (!blockFollowUp || blockerId === null || busy) return;
        const onMove = (e: PointerEvent) => {
            const card = document.querySelector<HTMLElement>(`[data-card-id="${blockerId}"]`);
            const box = (card?.querySelector('.table-card-body') ?? card)?.getBoundingClientRect();
            setAiming({
                fromX: box ? box.left + box.width / 2 : window.innerWidth / 2,
                fromY: box ? box.top + box.height / 2 : window.innerHeight - 160,
                toX: e.clientX,
                toY: e.clientY,
                tone: 'block',
            });
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        return () => {
            window.removeEventListener('pointermove', onMove);
            setAiming((prev) => (prev?.tone === 'block' ? null : prev));
        };
    }, [blockFollowUp, blockerId, busy, prompt?.prompt_id]);

    /** The answer for an opponent's card: a block target advances the prompt; otherwise the card opens. */
    function opponentCardAction(card: CardView) {
        if (busy || Date.now() - blockDropAt.current < 400) return;
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            void choose(options[0]);
        } else if (!coarse) {
            setInspected(card);
        }
    }

    /** Picking a potential blocker submits its block answer; the engine then asks which attacker. */
    function blockWith(card: CardView) {
        if (busy || Date.now() - blockDropAt.current < 400) return;
        const option = (optionsByCard.get(card.id) ?? []).find((candidate) => candidate.kind === 'block');
        if (option) {
            void choose(option);
            return;
        }
        tapCard(card);
    }

    // Combat as the table shows it. An attacker takes its step when it is declared, and the layout places it there,
    // footprint and all. When damage is dealt, each attacker lunges into its blocker or the player it attacks and back.
    // The lunge moves the card's object (its spot) and its footprint together, by translation alone, so no shadow is
    // left behind.
    const lungedFor = useRef(new Set<number>());
    const combatTimers = useRef(new Set<number>());
    useEffect(() => {
        const timers = combatTimers.current;
        return () => {
            timers.forEach((timer) => window.clearTimeout(timer));
            timers.clear();
        };
    }, []);
    useEffect(() => {
        lungedFor.current.clear();
    }, [view.phase, view.turn]);
    useEffect(() => {
        if (!damageStep || document.hidden) return;
        const strength = cardMotionStrength();
        const limit = document.documentElement.dataset.perf === 'light' ? 3 : 6;
        view.combat.forEach((line, index) => {
            if (lungedFor.current.has(line.attacker_id)) return;
            lungedFor.current.add(line.attacker_id);
            const blocked = line.blocker_ids.length > 0;
            const delay = motionMs(Math.min(index, limit - 1) * 120);
            if (index < (strength ? 3 : 1)) {
                const timer = window.setTimeout(
                    () => {
                        combatTimers.current.delete(timer);
                        if (!document.hidden) tableSounds.damage(blocked);
                    },
                    strength ? delay + motionMs(CONTACT_MS) : 0,
                );
                combatTimers.current.add(timer);
            }
            if (!strength) return;
            const spot = document.querySelector<HTMLElement>(`[data-lunge="${line.attacker_id}"]`);
            const targetId = line.blocker_ids[0] ?? line.defender_card_id;
            const target = document.querySelector<HTMLElement>(
                targetId !== null ? `[data-card-id="${targetId}"]` : `[data-avatar-seat="${line.defender_seat}"]`,
            );
            if (!spot || !target) return;
            const from = spot.getBoundingClientRect();
            const to = target.getBoundingClientRect();
            const k = spot.offsetWidth > 0 ? from.width / spot.offsetWidth : 1;
            const viewport = fieldRef.current?.parentElement;
            if (viewport && index < limit) combatImpact(viewport, from, target, blocked, stage.scale, delay);
            const dx = ((to.left + to.width / 2 - (from.left + from.width / 2)) * strength) / k;
            const dy = ((to.top + to.height / 2 - (from.top + from.height / 2)) * strength) / k;
            // Translation only: the footprint (data-slot-of) runs the same keys, so it travels with the card.
            const keys: Keyframe[] = [
                { transform: 'translate(0px, 0px)', easing: 'ease-out' },
                { transform: `translate(${-dx * 0.055}px, ${-dy * 0.055}px)`, offset: 0.17, easing: 'ease-in' },
                { transform: `translate(${dx * 0.48}px, ${dy * 0.48}px)`, offset: 0.35, easing: 'ease-out' },
                { transform: `translate(${dx * 0.28}px, ${dy * 0.28}px)`, offset: 0.48, easing: 'ease-in-out' },
                { transform: 'translate(0px, 0px)' },
            ];
            const timing: KeyframeAnimationOptions = {
                duration: motionMs(700),
                delay,
            };
            spot.animate(
                keys.map((frame) => ({ ...frame, zIndex: 50 })),
                timing,
            );
            document.querySelector<HTMLElement>(`[data-slot-of="${line.attacker_id}"]`)?.animate(keys, timing);
            if (index >= limit) return;
            target.animate(
                [
                    { transform: 'translate(0, 0)' },
                    { transform: 'translate(0, 0)', offset: 0.35 },
                    { transform: 'translate(-6px, 3px)', offset: 0.39 },
                    { transform: 'translate(5px, -3px)', offset: 0.45 },
                    { transform: 'translate(-3px, 2px)', offset: 0.51 },
                    { transform: 'translate(0, 0)' },
                ],
                { ...timing, composite: 'add' },
            );
        });
    }, [damageStep, view.phase, view.turn, view.combat, stage.scale]);

    /** Every permanent fighting in the combat under way, with its part in it. */
    const combat = useMemo(() => combatRoles(view), [view.combat]);
    /** Play or draw is answered on the opening roll screen, not in the prompt bar. */
    const choosingOpening = prompt?.kind === 'play_or_draw' && view.opening !== null;
    const seatName = (seat: number) =>
        view.players.find((player) => player.seat === seat)?.name ?? t('Seat {seat}', { seat });
    const playmat = getPlaymat(playmatId);
    const finished = view.finished || view.status === 'finished';
    const navigate = useNavigate();
    const tutorial = table.format === TUTORIAL_FORMAT;
    const viewerIsHost = viewerId !== null && viewerId === hostUserId;
    // Only a table whose other seats are all bots may close in the middle of a match. A person there keeps their game.
    const personBesideHost = seats.some((seat) => seat.user_id !== null && seat.user_id !== hostUserId);
    const canCloseTable = viewerIsHost && (finished || !personBesideHost);
    const [starting, setStarting] = useState(false);
    const [rematchProblem, setRematchProblem] = useState<string | null>(null);

    async function copyWatchLink() {
        if (!watchLink) return;
        try {
            await navigator.clipboard.writeText(watchLink);
            setNotice(t('Watch link copied. Whoever opens it follows this match without seeing any hand.'));
        } catch {
            setNotice(t('The browser would not copy the link. Copy it in the table room instead.'));
        }
    }

    async function shareReplay() {
        if (!replay?.share) return;
        try {
            const link = await replay.share();
            await navigator.clipboard.writeText(link).then(
                () => setNotice(t('Replay link copied. Whoever opens it watches this match without seeing any hand.')),
                () =>
                    setNotice(
                        t('The replay is shared, but the browser would not copy the link. It is on the match page.'),
                    ),
            );
        } catch (failure) {
            setNotice(errorMessage(failure, t('The replay could not be shared.')));
        }
    }

    /** The host closes the table from the match. A match still running with only bots at the table is abandoned. */
    async function closeTable() {
        const question = finished
            ? t('Close this table? It leaves the lobby list. The match stays saved.')
            : t('Close this table? The match in progress ends. It stays saved, but cannot be played on.');
        if (!window.confirm(question)) return;
        setBusy(true);
        try {
            await api.post(`/api/tables/${encodeURIComponent(table.code)}/close`);
            void navigate('/');
        } catch (failure) {
            setNotice(errorMessage(failure, t('The table could not be closed.')));
            setBusy(false);
        }
    }

    /** The host starts the next match with the same seats and decks. The other seats follow through the table's events. */
    async function rematch() {
        if (starting) return;
        setStarting(true);
        setRematchProblem(null);
        try {
            const body = await api.post<{ match: MatchView }>(`/api/tables/${encodeURIComponent(table.code)}/start`);
            apply(body.match);
        } catch (failure) {
            setRematchProblem(errorMessage(failure, t('The match could not be started.')));
            setStarting(false);
        }
    }

    const inspectedOptions = inspected && !choosingCards ? (optionsByCard.get(inspected.id) ?? []) : [];
    const selectedId = selection && selection.promptId === (prompt?.prompt_id ?? null) ? selection.cardId : null;
    /** The selected card's actions, listed in the dock; the same answer offered twice is listed once. */
    const selectedActions = (selectedId !== null ? (optionsByCard.get(selectedId) ?? []) : []).filter(
        (option, index, all) => all.findIndex((o) => o.kind === option.kind && o.label === option.label) === index,
    );
    const selectedCard =
        selectedId === null ? null : (cardIndex.get(selectedId) ?? selectedActions.find((o) => o.card)?.card ?? null);
    // On a touch screen a hand card takes two taps to play while the seat holds priority (see handTap).
    const twoTapHand = coarse && prompt?.kind === 'priority';

    async function choose(option: OptionView) {
        if (!prompt || busy) return;
        // A choice the engine refused as stale is not sent again for a moment: the effects that answer prompts (auto-pay,
        // auto-pass, full control) run again whenever busy clears, and would otherwise resend it in a tight loop.
        const refused = rejected.current;
        if (refused && refused.id === prompt.prompt_id && performance.now() - refused.at < REFUSED_HOLD_MS) return;
        if (option.kind === 'cast' || option.kind === 'activate') {
            const source = option.card ?? (option.card_id !== null ? (cardIndex.get(option.card_id) ?? null) : null);
            if (source) setCastingCard(source);
        }
        setBusy(true);
        setNotice(null);
        // The engine answers a choice once its next step is due, and a bot's whole turn can take a while. Past the
        // patience limit the page stops waiting and follows the stream instead: the choice is already in the journal.
        const patience = new AbortController();
        const giveUp = window.setTimeout(() => patience.abort(), CHOICE_PATIENCE_MS);
        try {
            const body = await api.post<{ match: MatchView }>(
                `/api/tables/${encodeURIComponent(table.code)}/match/choices`,
                {
                    revision: prompt.revision,
                    prompt_id: prompt.prompt_id,
                    option_id: option.id,
                },
                patience.signal,
            );
            apply(body.match);
            setInspected(null);
            setActivatePopover(null);
            setSelection(null);
        } catch (failure) {
            if (patience.signal.aborted) {
                await refetch();
            } else if (failure instanceof ApiError && failure.status === 409) {
                rejected.current = { id: prompt.prompt_id, at: performance.now() };
                setNotice(t('The table moved on. Showing the latest decision.'));
                await refetch();
            } else {
                setNotice(errorMessage(failure, t('That choice is not legal right now.')));
            }
        } finally {
            window.clearTimeout(giveUp);
            setBusy(false);
        }
    }

    /** Searches the pending card-name prompt for names; only option ids the prompt offers can answer it. */
    async function searchCardNames(query: string): Promise<OptionView[]> {
        if (!prompt) return [];
        const params = new URLSearchParams({
            prompt_id: String(prompt.prompt_id),
            q: query,
            limit: '50',
        });
        const body = await api.get<{ options: OptionView[] }>(
            `/api/tables/${encodeURIComponent(table.code)}/match/options?${params.toString()}`,
        );
        return body.options;
    }

    /** Gives up the match for the viewer's seat. The engine removes the seat from the game at its next decision. */
    async function concede() {
        if (busy || conceded || finished) return;
        if (!window.confirm(t('Concede this match? You lose, and this cannot be undone.'))) return;
        setBusy(true);
        setNotice(null);
        try {
            const body = await api.post<{ match: MatchView }>(
                `/api/tables/${encodeURIComponent(table.code)}/match/concede`,
            );
            apply(body.match);
            setConceded(true);
            setInspected(null);
            setActivatePopover(null);
            setSelection(null);
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 409) {
                setNotice(t('The table moved on. Showing the latest decision.'));
                await refetch();
            } else {
                setNotice(errorMessage(failure, t('The match could not be conceded.')));
            }
        } finally {
            setBusy(false);
        }
    }

    /**
     * Direct MTG Arena-style click: one action runs at once; several select the card and the dock lists them. A card
     * with none opens its details. On a touch screen, as on MTG Arena's, a tap only acts: a card is read by holding it,
     * which grows it in place (holdZoom), so a tap on a card with nothing to do does nothing.
     */
    function tapCard(card: CardView) {
        if (busy) return;
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            if (isTargetingPrompt && targetableCardIds.has(card.id)) {
                setPickedTargetIds((prev) => (prev.includes(card.id) ? prev : [...prev, card.id]));
            }
            void choose(options[0]);
            return;
        }
        if (options.length > 1) {
            const anchor = rectOf(document.querySelector(`[data-card-id="${card.id}"]`));
            if (anchor && !coarse) {
                setHoveredCard(null);
                setActivatePopover({ card, rect: anchor });
            } else {
                setSelection({ cardId: card.id, promptId: prompt?.prompt_id ?? null });
            }
            return;
        }
        if (prompt?.kind === 'pay_mana') {
            setNotice(t('This card cannot pay for it. Use the option below the table to continue.'));
            return;
        }
        if (coarse) return;
        setHoveredCard(null);
        setInspected(card);
    }

    function targetSeat(seat: number) {
        const option = targetOptionBySeat.get(seat);
        if (option && !choosingCards) void choose(option);
    }

    function targetCard(card: CardView) {
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            setPickedTargetIds((prev) => (prev.includes(card.id) ? prev : [...prev, card.id]));
            void choose(options[0]);
        } else if (options.length > 1) {
            if (coarse) setSelection({ cardId: card.id, promptId: prompt?.prompt_id ?? null });
            else setInspected(card);
        }
    }

    function startBlockDrag(option: OptionView, e: React.PointerEvent) {
        if (busy) return;
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        blockDragRef.current = {
            option,
            fromX: rect.left + rect.width / 2,
            fromY: rect.top + rect.height / 2,
            startX: e.clientX,
            startY: e.clientY,
            active: false,
        };
    }

    function startAttackDrag(card: CardView, e: React.PointerEvent) {
        if (prompt?.kind !== 'attackers' || busy) return;
        const attackOpt = (optionsByCard.get(card.id) ?? []).find((o) => o.kind === 'attack');
        if (!attackOpt) return;
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        attackDragRef.current = {
            cardId: card.id,
            option: attackOpt,
            fromX: rect.left + rect.width / 2,
            fromY: rect.top + rect.height / 2,
        };
    }

    /** Dropping a hand card on the table plays it. Several actions leave it selected, so the bar lists them. */
    function dropOnTable(card: CardView, zone: string) {
        if (busy || zone !== 'battlefield') return;
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            void choose(options[0]);
        } else if (options.length > 1) {
            setSelection({ cardId: card.id, promptId: prompt?.prompt_id ?? null });
        }
    }

    /**
     * A hand card on a touch screen: the first tap raises it and selects it, the second plays it. A mouse
     * click plays at once, and so does a drag onto the table (dropOnTable).
     */
    function handTap(card: CardView) {
        const options = optionsByCard.get(card.id) ?? [];
        // On a touch screen a tap on a card with nothing to do puts the raised card back, so only one is ever up.
        if (coarse && options.length === 0) {
            setSelection(null);
            return;
        }
        if (twoTapHand && options.length > 0 && selectedId !== card.id) {
            setSelection({ cardId: card.id, promptId: prompt?.prompt_id ?? null });
            return;
        }
        tapCard(card);
    }

    /**
     * A finger has no hover: holding a card opens the same zoom the mouse gets, and letting go closes it. A hand card
     * grows out of the fan above the finger; a card on the table or in the command zone opens beside itself, so the
     * finger holding it never covers the text, and it stays up while the finger slides.
     */
    function holdZoom(card: CardView, source: 'board' | 'command') {
        const hand = document.querySelector<HTMLElement>(`[data-hand-card="${card.id}"]`);
        const el = hand ?? document.querySelector<HTMLElement>(`[data-card-id="${card.id}"]`);
        const rect = rectOf(el);
        if (!rect) return;
        if (hand) {
            setHoveredCard({
                card,
                rect,
                source: 'hand',
                from: { rotate: Number(hand.dataset.angle), width: hand.offsetWidth * stage.scale },
            });
            return;
        }
        setHoveredCard({ card, rect, source, beside: true });
    }

    function releaseZoom(card: CardView) {
        setHoveredCard((c) => (c?.card.id === card.id ? null : c));
    }

    function boardProps(card: CardView) {
        return {
            options: optionsByCard.get(card.id) ?? [],
            selected: selectedId === card.id,
            onTap: () => tapCard(card),
            onHold: () => holdZoom(card, 'board'),
            onHoldEnd: () => releaseZoom(card),
            onDetails: () => setInspected(card),
        };
    }

    // Whole cards or art crops change only each card's picture: every size and place on the table stays the same.
    const wholeCards = cardStyle !== 'art';
    const faceMode: StageMode = wholeCards ? 'realistic' : 'compact';
    // The layout is rebuilt only when the table it lays out really changes, not on every render of the page.
    const L = useMemo(
        () => tableLayout(stage.width, stage.height, opponents.length, boardView, faceMode),
        [stage.width, stage.height, opponents.length, boardView, faceMode],
    );
    const W = stage.width;
    const fights = useMemo(() => fightColors(view.combat), [view.combat]);
    const attackedSeats = new Set(
        view.combat.filter((line) => line.defender_card_id === null).map((line) => line.defender_seat),
    );
    const seatSleeve = (seat: number) =>
        seat === mySeat ? sleeveId : (seats.find((s) => s.seat === seat)?.sleeve ?? null);
    const seatBot = (seat: number) => seats.find((s) => s.seat === seat)?.is_bot ?? false;
    const tintOf = (seat: number) => tintFor(seat, mySeat, opponents);
    const actionable = useCallback((card: CardView) => (optionsByCard.get(card.id)?.length ?? 0) > 0, [optionsByCard]);

    // A battlefield card keeps the callbacks the table handed it when it first appeared: they look the card up by id
    // and run the latest action, so a card that re-renders for another reason never goes stale and a card that does
    // not re-render still acts on the current prompt.
    const fieldActions = useRef<{
        tap: (card: CardView) => void;
        block: (card: CardView) => void;
        opponent: (card: CardView) => void;
        target: (card: CardView) => void;
        hold: (card: CardView) => void;
        holdEnd: (card: CardView) => void;
        details: (card: CardView) => void;
    }>({
        tap: () => {},
        block: () => {},
        opponent: () => {},
        target: () => {},
        hold: () => {},
        holdEnd: () => {},
        details: () => {},
    });
    const cardById = useRef<Map<number, CardView>>(cardIndex);
    const fieldHandlerCache = useRef(new Map<string, () => void>());
    const fieldCardRef = useRef<(args: FieldCardArgs, seat: number) => ReactNode>(() => null);
    const fieldRenderers = useRef(new Map<number, (args: FieldCardArgs) => ReactNode>());

    function fieldHandler(kind: keyof typeof fieldActions.current, cardId: number): () => void {
        const key = `${kind}:${cardId}`;
        let handler = fieldHandlerCache.current.get(key);
        if (!handler) {
            handler = () => {
                const card = cardById.current.get(cardId);
                if (card) fieldActions.current[kind](card);
            };
            fieldHandlerCache.current.set(key, handler);
        }
        return handler;
    }

    /** A permanent on the stage: the prototype's face on a TableCard, which keeps every action of the old table. */
    function fieldCard({ card, w, h, row, role, under }: FieldCardArgs, seat: number) {
        const mine = seat === mySeat;
        const options = optionsByCard.get(card.id) ?? [];
        const canAttack = mine && prompt?.kind === 'attackers' && options.some((o) => o.kind === 'attack');
        const canBlock = mine && potentialBlockerIds.has(card.id);
        const blockOpt = canBlock ? options.find((o) => o.kind === 'block') : undefined;
        const isTarget = targetableCardIds.has(card.id);
        const aim = pickedTargetIds.includes(card.id) ? 'targeted' : isTarget ? 'targetable' : undefined;
        const fight = fights.get(card.id);
        const onTap = mine
            ? canBlock
                ? fieldHandler('block', card.id)
                : fieldHandler('tap', card.id)
            : isTarget
              ? fieldHandler('target', card.id)
              : fieldHandler('opponent', card.id);
        const sleeveId = seatSleeve(seat);
        const hit = blockerDamageById.get(card.id) || undefined;
        const faceSignature = [
            faceMode,
            row,
            mine ? 'near' : L.multi ? 'small' : 'far',
            role ?? '',
            aim ?? '',
            hit ?? '',
            sleeveId ?? '',
        ].join('|');
        return (
            <div
                onPointerDown={
                    canAttack
                        ? (e) => startAttackDrag(card, e)
                        : blockOpt
                          ? (e) => startBlockDrag(blockOpt, e)
                          : undefined
                }
                onPointerEnter={(e) => {
                    const rect = e.pointerType === 'mouse' ? rectOf(e.currentTarget) : null;
                    if (rect) setHoveredCard({ card, rect, source: 'board' });
                }}
                onPointerLeave={(e) => {
                    // A held finger's zoom stays until the finger lifts (onHoldEnd), wherever it slides.
                    if (e.pointerType === 'mouse') setHoveredCard((c) => (c?.card.id === card.id ? null : c));
                }}
            >
                <TableCard
                    look="stage"
                    card={cardFromView(card)}
                    width={w}
                    height={h}
                    cardId={card.id}
                    styleMode={cardStyle}
                    zone={zoneOf(seat, row === 'creature' ? 'creatures' : isLandView(card) ? 'lands' : 'other')}
                    tapped={card.tapped}
                    summoningSick={card.summoning_sick}
                    faceDown={hiddenFace(card)}
                    counters={plusCounters(card.counters)}
                    playable={options.some((o) => o.kind !== 'tap_mana') && !isTarget && !canBlock && under === null}
                    selected={selectedId === card.id}
                    title={cardName(card.name)}
                    onClick={onTap}
                    onHold={fieldHandler('hold', card.id)}
                    onHoldEnd={fieldHandler('holdEnd', card.id)}
                    onDetails={fieldHandler('details', card.id)}
                    combat={role}
                    frame={fieldFrame(card, fight)}
                    attrs={fieldAttrs(card, {
                        fight,
                        mine,
                        canBlock,
                        canAttack,
                        aim,
                        autoPay: autoPayIds.has(card.id),
                    })}
                    face={fieldFace(card, faceSignature, () => (
                        <StageFace
                            card={card}
                            mode={faceMode}
                            land={row === 'land'}
                            small={!mine && L.multi}
                            combat={role}
                            aim={aim}
                            hit={hit}
                            sleeveId={sleeveId}
                        />
                    ))}
                />
            </div>
        );
    }

    fieldCardRef.current = fieldCard;
    cardById.current = cardIndex;
    fieldActions.current = {
        tap: tapCard,
        block: blockWith,
        opponent: opponentCardAction,
        target: targetCard,
        hold: (card) => holdZoom(card, 'board'),
        holdEnd: releaseZoom,
        details: (card) => setInspected(card),
    };

    /** A commander in its zone: the card with a foil sweep. It can still be cast from there. */
    function commanderCard(card: CardView, seat: number, w: number, h: number) {
        const options = optionsByCard.get(card.id) ?? [];
        return (
            <div
                onPointerEnter={(e) => {
                    const rect = e.pointerType === 'mouse' ? rectOf(e.currentTarget) : null;
                    if (rect) setHoveredCard({ card, rect, source: 'command' });
                }}
                onPointerLeave={(e) => {
                    // A held finger's zoom stays until the finger lifts (onHoldEnd), wherever it slides.
                    if (e.pointerType === 'mouse') setHoveredCard((c) => (c?.card.id === card.id ? null : c));
                }}
            >
                <TableCard
                    look="stage"
                    card={cardFromView(card)}
                    width={w}
                    height={h}
                    cardId={card.id}
                    styleMode={cardStyle}
                    zone={zoneOf(seat, 'command')}
                    playable={options.length > 0}
                    selected={selectedId === card.id}
                    title={t('Commander: {name}', { name: cardName(card.name) })}
                    onClick={() => (seat === mySeat ? tapCard(card) : opponentCardAction(card))}
                    onHold={() => holdZoom(card, 'command')}
                    onHoldEnd={() => releaseZoom(card)}
                    onDetails={() => setInspected(card)}
                    frame={frameVarsFor(card)}
                    faceDown={hiddenFace(card)}
                    face={<StageFace card={card} mode={faceMode} sleeveId={seatSleeve(seat)} bare={w < 60} />}
                />
            </div>
        );
    }

    // The mats, the piles and the plane: laid out once per table size and layout, not once per render.
    const {
        shift,
        pileCard,
        myField,
        myFrame,
        myRowWidth,
        opponentRowWidth,
        myPiles,
        myPileCard,
        myCommanderAt,
        opponentPiles,
        PLATE_COMMANDER,
        myRowCx,
        opponentRowShift,
        boardLayout,
        fieldX,
        fieldW,
        myFieldW,
    } = useMemo(() => {
        // The opponent's side is laid out from the top of the stage, then pushed up the tilted plane by this much.
        const shift = L.opponent.shift;
        // Library, graveyard and exile are the size of a card on the battlefield, as on a real table.
        const pileCard: [number, number] = L.pile;
        const [pileW, pileH] = pileCard;
        const PILE_GAP = 20;
        /** The least open ground between the two sides' mats. */
        const FRAME_GAP = 24;
        // Each field frame is a playmat and holds only its cards. Toward the seam it takes at most half the open
        // ground between the two sides' rows, so the frames never meet. Its outer edge is fixed by the layout: the
        // viewer's mat ends above the viewer's portrait, commander and hand, and the opponent's begins below the
        // opponent's portrait, so nothing but cards ever stands on a mat.
        const opponentRowsBottom = Math.max(
            L.opponent.landY + L.opponent.land[1],
            L.opponent.creatureY + L.opponent.creature[1],
        );
        const rowsGap = Math.min(L.me.landY, L.me.creatureY) - (opponentRowsBottom - shift);
        const seamPad = Math.max(10, Math.min(30, Math.floor((rowsGap - 2 * FRAME_GAP) / 2)));
        const rowsOf = (
            side: typeof L.me | typeof L.opponent,
            x: number,
            w: number,
            toSeam: 'up' | 'down',
            lift = 0,
        ) => {
            const rowsBottom = Math.max(side.landY + side.land[1], side.creatureY + side.creature[1]);
            // The viewer's mat begins at its nameplate, which runs along its top edge.
            const top =
                toSeam === 'up' ? (side as typeof L.me).plateTop - 6 : (side as typeof L.opponent).matTop - lift;
            const bottom = toSeam === 'down' ? rowsBottom + seamPad - lift : (side as typeof L.me).matBottom;
            return { x, y: top, w, h: bottom - top };
        };
        // With one opponent both mats are one shape: centred, as wide as the stage allows with a pile column on each
        // side, the same height, each with its nameplate inside along its top edge and its piles beside it in the same
        // places.
        const oneVsOneW = Math.min(1240, W - 2 * (24 + pileW + PILE_GAP));
        // On the four-player table the viewer's piles are a two-by-two block outside its mat on the left, mirrored by
        // as much open table on the right, under the dock.
        const [myPileW, myPileH] = [62, 86];
        const PILE_CELL_GAP = 10;
        const myPileBlock = myPileW + PILE_CELL_GAP + myPileW;
        // On the four-player table the viewer's mat reaches down beside the action dock, so it stops short of the
        // dock, and leaves as much table on its left, so it stays centred under the opponents and the stack.
        const multiInset = Math.max(20 + myPileBlock + 18, W - (L.dock.x - 16));
        const fieldW = L.multi ? W - 2 * multiInset : oneVsOneW;
        const fieldX = Math.round((W - fieldW) / 2);
        const myFieldW = fieldW;
        // One opponent: each mat runs from just above its nameplate to past its last row, the same height for both.
        const matHeight = L.me.matBottom - (L.me.plateTop - 6);
        // The hologram's frames sit exactly where each side's cards are played.
        const myField = { x: fieldX, y: L.seam + 10, w: myFieldW, h: Math.max(0, L.me.matBottom - L.seam - 10) };
        const nearFrame = L.multi
            ? rowsOf(L.me, fieldX, myFieldW, 'up')
            : { x: fieldX, y: L.me.plateTop - 6, w: fieldW, h: matHeight };
        const farFrames = L.multi
            ? L.opponent.panels
                  .slice(0, opponents.length)
                  .map((panel) => rowsOf(L.opponent, panel.x + 12, panel.width - 24, 'down'))
            : [{ x: fieldX, y: L.opponent.portraitTop - 6 - shift, w: fieldW, h: matHeight }];
        // The two sides' mats never meet: where their pads would cross, both stop short of the line halfway between
        // them.
        const farBottom = Math.max(...farFrames.map((f) => f.y + f.h));
        const framesMeet = farBottom + FRAME_GAP > nearFrame.y;
        const between = (farBottom + nearFrame.y) / 2;
        const myFrame = framesMeet
            ? {
                  ...nearFrame,
                  y: Math.round(between + FRAME_GAP / 2),
                  h: nearFrame.y + nearFrame.h - Math.round(between + FRAME_GAP / 2),
              }
            : nearFrame;
        const opponentFrames = framesMeet
            ? farFrames.map((f) => ({ ...f, h: Math.min(f.h, Math.round(between - FRAME_GAP / 2) - f.y) }))
            : farFrames;
        // On the four-player table every mat spans the table's width and holds its own piles in two columns at one
        // end: the viewer's at the left (the dock takes the right), each opponent's at the right of its panel.
        // The rows fill their frame, short of its rounded corners.
        // With one opponent both sides' rows share one width, centred, and stop short of the action dock on the right,
        // so no card of the viewer's lies under the dock while the mat runs on beneath it.
        const oneVsOneRows = Math.min(fieldW - 40, 2 * (L.dock.x - 16 - L.cx));
        const myRowWidth = L.multi ? myFieldW - 40 : oneVsOneRows;
        const opponentRowWidth = L.multi ? L.opponent.rowWidth : oneVsOneRows;
        // With one opponent the piles lie beside the mat, so it holds only the cards in play. Both sides place them
        // alike, in one column on the left from the mat's top edge down: library, graveyard, exile. The right side
        // stays open: the tilted plane widens toward the viewer, and there the action dock stands over it. The
        // commander rides on the nameplate. A four-player table has no room beside its fields, so there they lie in
        // the field's corner.
        const pileSlot = pileH + 12;
        const pilePlaces = (
            frame: { x: number; w: number },
            side: typeof L.me | typeof L.opponent,
            libraryOn: 'right' | 'left',
            top = 0,
        ) => {
            const land = side.landY + (side.land[1] - pileH) / 2;
            const creature = side.creatureY + (side.creature[1] - pileH) / 2;
            if (L.multi) {
                const step = (pileW + 16) * (libraryOn === 'right' ? 1 : -1);
                const inner = libraryOn === 'right' ? frame.x + frame.w - 20 - pileW : frame.x + 20;
                return {
                    library: [inner, land] as [number, number],
                    graveyard: [inner, creature] as [number, number],
                    exile: [inner - step, creature] as [number, number],
                };
            }
            const left = frame.x - PILE_GAP - pileW;
            return {
                library: [left, top] as [number, number],
                graveyard: [left, top + pileSlot] as [number, number],
                exile: [left, top + 2 * pileSlot] as [number, number],
            };
        };
        // With several opponents the viewer's block stands outside its mat on the left, halfway down it: library and
        // graveyard over exile.
        const myPiles = L.multi
            ? (() => {
                  const middle =
                      (Math.min(L.me.creatureY, L.me.landY) +
                          Math.max(L.me.landY + L.me.land[1], L.me.creatureY + L.me.creature[1])) /
                      2;
                  const top = Math.round(middle - myPileH - PILE_CELL_GAP / 2);
                  const inner = fieldX - 18 - myPileW;
                  const outer = inner - PILE_CELL_GAP - myPileW;
                  return {
                      library: [inner, top] as [number, number],
                      graveyard: [outer, top] as [number, number],
                      exile: [inner, top + myPileH + PILE_CELL_GAP] as [number, number],
                  };
              })()
            : pilePlaces(myFrame, L.me, 'right', L.me.plateTop);
        const myPileCard: [number, number] = L.multi ? [myPileW, myPileH] : pileCard;
        // On the four-player table the viewer's commander fills the free cell of its pile block, under the graveyard.
        const myCommanderAt: [number, number] = [myPiles.graveyard[0], myPiles.exile[1]];
        // The opponent's are placed in its own coordinates, before the shift up the plane.
        const opponentPiles = pilePlaces(
            opponentFrames[0],
            L.opponent,
            L.multi ? 'left' : 'right',
            L.opponent.portraitTop,
        );
        // With one opponent each commander is a small card on its owner's nameplate, the same for both sides.
        const PLATE_COMMANDER: [number, number] = [34, 47];
        // On the four-player table the viewer's rows make room for the piles in the corner.
        const myRowCx = fieldX + myFieldW / 2;
        const opponentRowShift = 0;
        const opponentBottom = Math.max(...opponentFrames.map((f) => f.y + f.h));
        const boardLayout: BoardLayout = {
            width: W,
            height: stage.height,
            seam: Math.round((opponentBottom + myFrame.y) / 2),
            cx: L.cx,
            // The near edge of the viewer's mat stays put, so it lines up with the hand drawn over the plane.
            pivot: L.me.matBottom,
            fields: [myFrame, ...opponentFrames],
        };
        return {
            shift,
            pileCard,
            myField,
            myFrame,
            myRowWidth,
            opponentRowWidth,
            myPiles,
            myPileCard,
            myCommanderAt,
            opponentPiles,
            PLATE_COMMANDER,
            myRowCx,
            opponentRowShift,
            boardLayout,
            fieldX,
            fieldW,
            myFieldW,
        };
    }, [L, W, stage.height, mySeat, opponents]);

    // One renderer object per seat, so a memoized seat keeps seeing the same function while the latest fieldCard
    // behind it reads the current prompt.
    function renderFieldFor(seat: number): (args: FieldCardArgs) => ReactNode {
        const cached = fieldRenderers.current.get(seat);
        if (cached) return cached;
        const render = (args: FieldCardArgs) => fieldCardRef.current(args, seat);
        fieldRenderers.current.set(seat, render);
        return render;
    }
    /** What the cards show beyond the layout: the picked card, the picked targets and the prompt they belong to. */
    const fieldToken = `${selectedId ?? ''}|${pickedTargetIds.join(',')}|${prompt?.prompt_id ?? ''}`;
    const fieldProps = (seat: number) => ({
        combat,
        actionable,
        renderCard: renderFieldFor(seat),
        token: fieldToken,
    });

    if (!me) {
        return <p className="px-6 py-16 text-sm text-ink-muted">{t('Your seat is missing from this match.')}</p>;
    }

    const myCommander = me.command.find((c) => c.commander);
    const myCommanderArt = commanderOf(mySeat, me.command);

    const zoneCards =
        zone && zone.zone !== 'deck'
            ? (view.players.find((player) => player.seat === zone.seat)?.[zone.zone] ?? [])
            : [];

    // A short heading over the dock when blocking: who the fight is with, and what to click.
    const dockHeading =
        prompt?.kind === 'blockers'
            ? blockFollowUp
                ? {
                      title: t('Block with {value}', {
                          value: blockerName ? cardName(blockerName) : t('your creature'),
                      }),
                      detail: t('Click an attacking creature'),
                  }
                : {
                      title: t('Choose blockers'),
                      // The engine says what is wrong with the declaration, or that Auto-block found nothing worth it,
                      // after the " · " of its title.
                      detail:
                          blockProblem(prompt.title) ??
                          (attackersFacingMe.length === 1
                              ? t('{count} attacker · {blockedCount} assigned · click a creature, then an attacker', {
                                    count: attackersFacingMe.length,
                                    blockedCount,
                                })
                              : t('{count} attackers · {blockedCount} assigned · click a creature, then an attacker', {
                                    count: attackersFacingMe.length,
                                    blockedCount,
                                })),
                  }
            : null;
    const actionHint =
        dockHeading?.detail ??
        (prompt?.kind === 'pay_mana'
            ? payManaHint(prompt, (id) => me?.battlefield.find((c) => c.id === id)?.name ?? null)
            : prompt && plainOptions.length === 0 && optionsByCard.size > 0
              ? selectedId === null
                  ? t('Tap a highlighted card to select it. Hold it for details.')
                  : prompt.kind === 'choose_card'
                    ? t('Tap the selected card again to choose it.')
                    : t('Tap the selected card again to play it.')
              : null);
    // On a choice made one pick at a time, the count comes first: how many are chosen and how many are still owed.
    const progress = selectionLine(prompt);
    const dockHint = progress && actionHint ? `${progress}. ${actionHint}` : (progress ?? actionHint);
    const dockShown =
        (!finished || replay !== undefined) && !choosingCards && !(prompt?.searchable ?? false) && !choosingOpening;
    // The hand fans out over the bottom edge; with many cards the step shrinks so it keeps clear of the dock.
    const hand = me.hand;
    // A spectator knows how many cards the hand holds, and reads them only while every player may.
    const handCount = watching ? me.hand_size : hand.length;
    const handRoom = W - 2 * 262;
    // The hand's size scales the layout's card size. The cards grow or shrink from the bottom edge, which stays put.
    const handScaleValue = handScale(handSize);
    const handBox = {
        top: stage.height - (stage.height - L.hand.top) * handScaleValue,
        width: L.hand.width * handScaleValue,
        step: L.hand.step * handScaleValue,
    };
    const handStep =
        handCount > 1 ? Math.min(handBox.step, (handRoom - handBox.width) / (handCount - 1)) : handBox.step;
    const handLeft = L.cx - (handBox.width + handStep * (handCount - 1)) / 2;

    return (
        <div
            className="stage-viewport"
            onPointerDown={(event) => {
                // A press on open table (not on a card or a panel) drops the current pick.
                if (selection && !(event.target as Element).closest('.table-card, .fixed, .stage-dock, .stage-menu')) {
                    setSelection(null);
                }
            }}
        >
            <div
                ref={fieldRef}
                className="stage stage-real"
                inert={choosingCards && prompt?.kind !== 'arrange' && !choiceLowered}
                style={{
                    width: W,
                    height: stage.height,
                    transform: `scale(${stage.scale})`,
                    ['--stage-scale' as string]: String(stage.scale),
                    ['--mat-light' as string]: playmat.glow,
                }}
            >
                <BoardPlane layout={boardLayout} glow={playmat.glow} flat={boardView === 'flat'} angle={L.tilt}>
                    <HoloField
                        layout={boardLayout}
                        playmatId={playmat.id}
                        glow={playmat.glow}
                        sleeves={[sleeveId, ...opponents.map((player) => seatSleeve(player.seat))]}
                        detail={stage.scale}
                    />
                    {/* The opponents' half: dropping a dragged attacker anywhere here attacks. */}
                    {!L.multi && (
                        <div
                            className="stage-drop"
                            data-attack-drop
                            style={{ left: 0, top: -shift - 200, width: W, height: L.seam + shift + 200 }}
                        />
                    )}

                    {opponents.map((opponent, i) => {
                        const panel = L.opponent.panels[L.multi ? i : 0];
                        const pcx = panel.cx;
                        const bot = seatBot(opponent.seat);
                        const tint = tintOf(opponent.seat);
                        const commander = opponent.command.find((c) => c.commander);
                        const commanderArt = commanderOf(opponent.seat, opponent.command);
                        const under = attackedSeats.has(opponent.seat);
                        if (!L.multi && i > 0) return null;
                        return (
                            <div
                                key={opponent.seat}
                                className={L.multi ? 'contents' : 'stage-far-side'}
                                style={L.multi ? undefined : { transform: `translateY(${-shift}px)` }}
                            >
                                {L.multi && (
                                    <div
                                        className="stage-panel"
                                        data-attack-drop
                                        style={{
                                            left: panel.x,
                                            top: L.opponent.panelTop,
                                            width: panel.width,
                                            height: L.seam - 10 - L.opponent.panelTop,
                                            pointerEvents: 'auto',
                                            background: `linear-gradient(180deg, ${tint}26, rgb(9 10 16 / 0) 70%)`,
                                            boxShadow: under
                                                ? '0 0 0 2px rgb(255 77 106 / 0.85), 0 0 40px rgb(255 77 106 / 0.35), inset 0 0 60px rgb(255 77 106 / 0.12)'
                                                : '0 0 0 1px rgb(255 255 255 / 0.08)',
                                        }}
                                    />
                                )}
                                <SeatField
                                    cards={opponent.battlefield}
                                    mode={faceMode}
                                    creature={L.opponent.creature}
                                    land={L.opponent.land}
                                    creatureY={L.opponent.creatureY}
                                    landY={L.opponent.landY}
                                    cx={pcx + opponentRowShift}
                                    rowWidth={opponentRowWidth}
                                    side="far"
                                    {...fieldProps(opponent.seat)}
                                />
                                {L.multi ? (
                                    <>
                                        <SeatPlate
                                            compact
                                            cx={panel.x + 12}
                                            width={panel.width - 24}
                                            piles={
                                                <PlatePiles
                                                    seat={opponent.seat}
                                                    library={opponent.library_size}
                                                    graveyard={opponent.graveyard}
                                                    exile={opponent.exile.length}
                                                    sleeveId={seatSleeve(opponent.seat)}
                                                    commander={
                                                        commander
                                                            ? commanderCard(commander, opponent.seat, 28, 39)
                                                            : null
                                                    }
                                                    onOpen={(zoneName) =>
                                                        setZone({ seat: opponent.seat, zone: zoneName })
                                                    }
                                                />
                                            }
                                            top={L.opponent.portraitTop}
                                            height={L.opponent.portraitSize}
                                            seat={opponent.seat}
                                            name={opponent.name}
                                            life={opponent.life}
                                            commanderDamage={
                                                <CommanderDamageBadges
                                                    dealt={opponent.commander_damage}
                                                    tintOf={tintOf}
                                                />
                                            }
                                            hand={opponent.hand_size}
                                            tint={tint}
                                            active={view.active_seat === opponent.seat}
                                            art={commanderArt}
                                            bot={bot}
                                            sleeveId={seatSleeve(opponent.seat)}
                                            targetable={targetOptionBySeat.has(opponent.seat)}
                                            onTarget={() => targetSeat(opponent.seat)}
                                            emote={opponentEmotes[opponent.seat]}
                                            clock={view.clock}
                                        />
                                        {under && (
                                            <span
                                                className="stage-chip stage-chip-alert"
                                                style={{ left: panel.x + panel.width - 150, top: 310 }}
                                            >
                                                {t('Under attack')}
                                            </span>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <Zones
                                            x={0}
                                            y={0}
                                            places={opponentPiles}
                                            real={wholeCards}
                                            size={pileCard}
                                            seat={opponent.seat}
                                            library={opponent.library_size}
                                            graveyard={opponent.graveyard}
                                            exile={opponent.exile.length}
                                            sleeveId={seatSleeve(opponent.seat)}
                                            onOpen={(zoneName) => setZone({ seat: opponent.seat, zone: zoneName })}
                                        />
                                        <SeatPlate
                                            cx={fieldX + 20}
                                            width={fieldW - 40}
                                            piles={
                                                commander ? (
                                                    <span className="stage-plate-piles">
                                                        {commanderCard(commander, opponent.seat, ...PLATE_COMMANDER)}
                                                    </span>
                                                ) : undefined
                                            }
                                            top={L.opponent.portraitTop}
                                            height={L.opponent.portraitSize}
                                            seat={opponent.seat}
                                            name={opponent.name}
                                            life={opponent.life}
                                            commanderDamage={
                                                <CommanderDamageBadges
                                                    dealt={opponent.commander_damage}
                                                    tintOf={tintOf}
                                                />
                                            }
                                            hand={opponent.hand_size}
                                            tint={tint}
                                            active={view.active_seat === opponent.seat}
                                            art={commanderArt}
                                            bot={bot}
                                            sleeveId={seatSleeve(opponent.seat)}
                                            targetable={targetOptionBySeat.has(opponent.seat)}
                                            onTarget={() => targetSeat(opponent.seat)}
                                            emote={opponentEmotes[opponent.seat]}
                                            clock={view.clock}
                                        />
                                    </>
                                )}
                            </div>
                        );
                    })}

                    {/* The viewer's half. A hand card dropped anywhere on it is played. */}
                    <div className="stage-drop-zone" data-drop-zone="battlefield">
                        <div
                            className="stage-drop"
                            style={{
                                left: myField.x,
                                top: myField.y,
                                width: myField.w,
                                height: myField.h,
                            }}
                        />
                        <SeatField
                            cards={me.battlefield}
                            mode={faceMode}
                            creature={L.me.creature}
                            land={L.me.land}
                            creatureY={L.me.creatureY}
                            landY={L.me.landY}
                            cx={myRowCx}
                            rowWidth={myRowWidth}
                            side="near"
                            {...fieldProps(mySeat)}
                        />
                    </div>
                    <Zones
                        x={0}
                        y={0}
                        places={myPiles}
                        real={wholeCards}
                        size={myPileCard}
                        seat={mySeat}
                        library={me.library_size}
                        graveyard={me.graveyard}
                        exile={me.exile.length}
                        sleeveId={sleeveId}
                        libraryTop={
                            me.library_top ? (
                                <div title={t('Top card of your library')}>
                                    <BoardCard
                                        card={me.library_top}
                                        zone={zoneOf(mySeat, 'library')}
                                        width={myPileCard[0]}
                                        {...boardProps(me.library_top)}
                                        sleeveId={sleeveId}
                                    />
                                </div>
                            ) : undefined
                        }
                        onOpen={(zoneName) => setZone({ seat: mySeat, zone: zoneName })}
                        onOpenDeck={
                            (view.decklist?.length ?? 0) > 0 ? () => setZone({ seat: mySeat, zone: 'deck' }) : undefined
                        }
                    />
                    {myCommander && L.multi && (
                        <CommandZone x={myCommanderAt[0]} y={myCommanderAt[1]} label={false}>
                            {commanderCard(myCommander, mySeat, L.me.commander.w, L.me.commander.h)}
                        </CommandZone>
                    )}
                    <SeatPlate
                        compact={L.multi}
                        cx={fieldX + 20}
                        width={myFieldW - 40}
                        top={Math.max(L.me.plateTop, myFrame.y + 4)}
                        height={L.me.plateHeight}
                        seat={mySeat}
                        name={playerName}
                        life={me.life}
                        commanderDamage={<CommanderDamageBadges dealt={me.commander_damage} tintOf={tintOf} />}
                        hand={handCount}
                        tint={MY_TINT}
                        active={view.active_seat === mySeat}
                        art={myCommanderArt}
                        bot={watching !== null && (seats.find((s) => s.seat === mySeat)?.is_bot ?? false)}
                        icon={
                            watching && !avatarIcon ? undefined : <AvatarMark id={avatarIcon} className="h-1/2 w-1/2" />
                        }
                        emote={watching ? opponentEmotes[mySeat] : undefined}
                        sleeveId={sleeveId}
                        targetable={targetOptionBySeat.has(mySeat)}
                        onTarget={() => targetSeat(mySeat)}
                        shaking={lifeShaking}
                        clock={view.clock}
                        piles={
                            <span className="stage-plate-piles">
                                {myCommander && !L.multi && commanderCard(myCommander, mySeat, ...PLATE_COMMANDER)}
                                <FloatingMana manaPool={toManaPool(me.mana_pool)} />
                                {me.combat_life !== null && (
                                    <span
                                        className={`stage-chip stage-chip-inline${incomingDamage > 0 ? ' stage-chip-alert' : ''}`}
                                        title={t('Life after this combat, with the blocks declared so far')}
                                    >
                                        {incomingDamage > 0
                                            ? `${t('{incomingDamage} incoming ·', { incomingDamage })} `
                                            : `${t('No damage ·')} `}
                                        {me.life} → {me.combat_life}
                                    </span>
                                )}
                            </span>
                        }
                    />
                </BoardPlane>

                {activeEmote && (
                    <div className="stage-emote" style={{ left: L.cx, top: L.me.matBottom - 40 }}>
                        {activeEmote}
                    </div>
                )}

                {handCount > hand.length && (
                    <HandBacks
                        count={handCount}
                        left={handLeft}
                        top={handBox.top}
                        step={handStep}
                        size={handScaleValue}
                        width={handBox.width}
                        sleeveId={sleeveId}
                    />
                )}
                <HandFan
                    key={`${view.match_id}:${mySeat}`}
                    cards={handCount > hand.length ? [] : hand}
                    selectedId={selectedId}
                    left={handLeft}
                    top={handBox.top}
                    step={handStep}
                    scale={stage.scale}
                    size={handScaleValue}
                    onHover={(card, el, rotate) => {
                        const rect = rectOf(el);
                        if (rect)
                            setHoveredCard({
                                card,
                                rect,
                                source: 'hand',
                                from: { rotate, width: handBox.width * stage.scale },
                            });
                    }}
                    onLeave={releaseZoom}
                >
                    {(card, drag) => (
                        <BoardCard
                            card={card}
                            width={handBox.width}
                            zone={zoneOf(mySeat, 'hand')}
                            {...boardProps(card)}
                            onTap={() => handTap(card)}
                            handDrag={drag}
                            onDrop={(dropZone) => dropOnTable(card, dropZone)}
                            sleeveId={sleeveId}
                        />
                    )}
                </HandFan>

                {logOpen && (
                    <GameLog
                        right={L.settings.x + 44}
                        y={L.settings.y + 52}
                        lines={view.log ?? []}
                        cardIndex={cardIndex}
                        onShowCard={(card) => setInspected(card)}
                        onClose={closeLog}
                    />
                )}
                <EffectsChip
                    right={L.settings.x + 44}
                    y={L.settings.y + 60}
                    effects={view.effects ?? []}
                    mySeat={yourSeat}
                    seatName={seatName}
                    onShow={(effect) => {
                        const card = view.players.flatMap((p) => p.battlefield).find((c) => c.id === effect.card_id);
                        if (card) setInspected(card);
                    }}
                />
                <StageMenu
                    x={L.settings.x}
                    y={L.settings.y}
                    live={live}
                    finished={finished}
                    busy={busy}
                    conceded={conceded}
                    viewerIsHost={viewerIsHost}
                    canCloseTable={canCloseTable}
                    muted={muted}
                    haptics={haptics}
                    autoPayMana={autoPayMana}
                    fullControl={{ on: fullControlOn, available: !!fullControlOption }}
                    autopilot={
                        againstBotsOnly && !watching && !replay
                            ? {
                                  available: !!autopilotOption,
                                  onRun: () => autopilotOption && void choose(autopilotOption),
                              }
                            : null
                    }
                    onCloseTable={() => void closeTable()}
                    onConcede={() => void concede()}
                    onToggleMute={toggleMute}
                    onToggleHaptics={toggleHaptics}
                    turnAlerts={turnAlerts.on}
                    onToggleTurnAlerts={() => void toggleTurnAlerts()}
                    onToggleAutoPay={toggleAutoPayMana}
                    onToggleFullControl={() => fullControlOption && void choose(fullControlOption)}
                    hideOpponentEmotes={hideOpponentEmotes}
                    onToggleOpponentEmotes={toggleOpponentEmotes}
                    onEmote={(id) => void sendEmote(id)}
                    onShowLog={() => setLogOpen(true)}
                    watching={
                        watching && {
                            sides: opponents.map((player) => ({ seat: player.seat, name: player.name })),
                            onSide: watching,
                        }
                    }
                    watchers={watchers}
                    onCopyWatchLink={watchLink && !finished ? () => void copyWatchLink() : null}
                    replay={
                        replay && {
                            matchPath: replay.matchPath,
                            onShare: replay.share && (() => void shareReplay()),
                        }
                    }
                />
                {dockShown && (
                    <StageDock
                        watching={watching !== null || replay !== undefined}
                        x={L.dock.x}
                        bottom={L.dock.bottom}
                        prompt={prompt}
                        options={dockOptions}
                        status={
                            dockHeading?.title ??
                            (replay ? replayLine(view, yourSeat, seatName) : statusLine(view, yourSeat, seatName))
                        }
                        hint={dockHint}
                        turn={view.turn}
                        phase={view.phase}
                        myTurn={view.active_seat === yourSeat}
                        stackSize={view.stack.length}
                        busy={busy}
                        stops={watching || replay ? NO_STOPS : shownStops}
                        onToggleStop={togglePhaseStop}
                        autoPass={autoPass}
                        onToggleAutoPass={() => setAutoPass((v) => !v)}
                        passTurnOption={plainOptions.find((option) => option.kind === 'pass_turn') ?? null}
                        attackReady={attackOptions.length}
                        attackAll={attackAll}
                        onToggleAttackAll={() => setAttackAll((on) => !on)}
                        fullControl={fullControlOn}
                        onFullControlOff={turnFullControlOff}
                        yieldCount={yields.size}
                        onClearAutomations={clearAutomations}
                        onChoose={(option) => void choose(option)}
                        source={
                            isTargetingPrompt && targetSource ? (
                                <button
                                    type="button"
                                    data-floating-source="true"
                                    data-small={L.multi ? '' : undefined}
                                    className="stage-source"
                                    title={t('See {name}', { name: targetSource.name })}
                                    aria-label={t('See {name}', { name: targetSource.name })}
                                    onClick={() => setInspected(targetSource)}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        setInspected(targetSource);
                                    }}
                                >
                                    <ProxyCard
                                        key={targetSource.id}
                                        card={cardFromView(targetSource)}
                                        sleeveId={sleeveId}
                                        size="sm"
                                        interactive={false}
                                        className="!w-full"
                                    />
                                </button>
                            ) : !isTargetingPrompt && view.stack.length > 0 ? (
                                <DockStack
                                    stack={view.stack}
                                    mySeat={yourSeat}
                                    seatName={seatName}
                                    compact={L.multi || boardView === 'flat' || device === 'phone'}
                                    plateBeside={L.multi || boardView === 'flat'}
                                    busy={busy}
                                    onAlwaysResolve={
                                        topYieldKey && !topYielded && !replay ? alwaysResolveTop : undefined
                                    }
                                />
                            ) : null
                        }
                        extra={
                            replay ? (
                                replay.controls
                            ) : selectedId !== null ? (
                                <>
                                    {selectedCard && (
                                        <div className="stage-dock-card">
                                            <b>{selectedCard.name}</b>
                                            {prompt?.source_card && prompt.source_card.id !== selectedCard.id && (
                                                <span>{t('For {name}', { name: prompt.source_card.name })}</span>
                                            )}
                                        </div>
                                    )}
                                    {selectedActions.map((option) => (
                                        <button
                                            key={option.id}
                                            type="button"
                                            className="stage-secondary stage-card-action"
                                            disabled={busy}
                                            onClick={() => void choose(option)}
                                        >
                                            <OptionLabel label={option.label} />
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        className="stage-secondary"
                                        onClick={() => setSelection(null)}
                                    >
                                        {selectedActions.length > 0 ? t('Cancel') : t('Clear selection')}
                                    </button>
                                </>
                            ) : null
                        }
                    />
                )}

                {(notice || (conceded && !finished) || view.status === 'error') && (
                    <div
                        role="status"
                        className="stage-notice"
                        style={{ left: L.cx, top: L.multi ? L.seam + 12 : L.seam - 22 }}
                    >
                        <span>
                            {notice ??
                                (view.status === 'error'
                                    ? t(
                                          'The engine stopped this match. Reload the page to restore it from the journal.',
                                      )
                                    : t('You conceded. The rest of the table plays on without you.'))}
                        </span>
                        {notice && (
                            <button type="button" onClick={() => setNotice(null)} aria-label={t('Dismiss')}>
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            {resolveFlash && (
                <div
                    aria-hidden="true"
                    className="spell-resolve-flash pointer-events-none fixed top-1/2 left-1/2 z-40 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-gold/70 bg-gold/10"
                />
            )}
            <TableArrows
                combat={view.combat}
                stack={choosingCards || isTargetingPrompt || finished ? [] : view.stack}
                players={view.players}
                scale={stage.scale}
            />
            {showFps && <FpsMeter />}
            <TurnBanner turn={view.turn} activeSeat={view.active_seat} mySeat={yourSeat} seatName={seatName} />
            {!watching && <LifeFlash life={me.life} />}
            <CombatBanner view={view} mySeat={yourSeat} />
            <TableNotices view={view} mySeat={yourSeat} />
            <TableFlourishes view={view} mySeat={yourSeat} sleeveId={sleeveId} />
            {!finished && <CommanderEntrance view={view} mySeat={yourSeat} />}
            {!finished && (
                <DungeonMap view={view} mySeat={yourSeat} busy={busy} onChoose={(option) => void choose(option)} />
            )}
            {!finished && showsOpening && (
                <OpeningRoll
                    view={view}
                    mySeat={yourSeat}
                    seatName={seatName}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                />
            )}
            {tutorial && !replay && !finished && <TutorialCoach view={view} />}
            {finished && !replay && (
                <MatchResult
                    view={view}
                    mySeat={yourSeat}
                    watching={watching !== null}
                    conceded={conceded}
                    seatName={seatName}
                    onRematch={viewerIsHost ? () => void rematch() : null}
                    onTableRoom={tutorial ? null : leave}
                    next={
                        tutorial
                            ? t(
                                  'Those are the basics. Next, take a ready deck to a table with a bot, or build your own.',
                              )
                            : null
                    }
                    starting={starting}
                    problem={rematchProblem}
                />
            )}

            {prompt && choosingCards && prompt.kind === 'arrange' && (
                <LibraryArrange
                    key={prompt.prompt_id}
                    prompt={prompt}
                    busy={busy}
                    plan={arrangePlan}
                    onChoose={(option) => void choose(option)}
                    onInspect={setInspected}
                />
            )}
            {prompt && choosingCards && prompt.kind !== 'arrange' && (
                <CardChoice
                    key={prompt.prompt_id}
                    prompt={prompt}
                    libraryTop={me?.library_top ?? null}
                    busy={busy}
                    lowered={choiceLowered}
                    onLower={(lowered) => setLoweredChoice(lowered ? prompt.prompt_id : null)}
                    onChoose={(option) => void choose(option)}
                    onInspect={setInspected}
                />
            )}

            {prompt && prompt.searchable && !choosingOpening && (
                <NameSearch
                    key={prompt.prompt_id}
                    prompt={prompt}
                    busy={busy}
                    onSearch={searchCardNames}
                    onChoose={(option) => void choose(option)}
                />
            )}

            {zone && (
                <ZoneViewer
                    title={
                        zone.zone === 'deck'
                            ? t('Your decklist')
                            : `${seatName(zone.seat)} · ${zone.zone === 'graveyard' ? t('Graveyard') : t('Exile')}`
                    }
                    cards={zoneCards}
                    decklist={zone.zone === 'deck' ? (view.decklist ?? []) : null}
                    onClose={() => setZone(null)}
                    onInspect={setInspected}
                />
            )}

            <HoverPreview hidden={inspected !== null || activatePopover !== null} sleeveOf={seatSleeve} />

            {activatePopover && (
                <CardActivatePopover
                    state={activatePopover}
                    options={optionsByCard.get(activatePopover.card.id) ?? []}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                    onInspect={(card) => setInspected(card)}
                    onClose={() => setActivatePopover(null)}
                />
            )}

            {inspected && (
                <CardInspector
                    card={inspected}
                    options={inspectedOptions}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                    onClose={() => setInspected(null)}
                />
            )}

            {stage.portrait && (
                <div className="stage-rotate" role="alert">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <rect x="7" y="2" width="10" height="20" rx="2" />
                        <path d="M11 18h2" strokeLinecap="round" />
                    </svg>
                    <b>{t('Turn your device sideways')}</b>
                    <span>{t('The table plays in landscape only. Rotate your phone or tablet to keep playing.')}</span>
                    <button type="button" className="sx-btn-s" onClick={() => navigate('/')}>
                        {t('Back to lobby')}
                    </button>
                </div>
            )}
        </div>
    );
}

function BoardCard({
    card,
    width,
    zone,
    options,
    selected,
    sleeveId,
    onTap,
    onHold,
    onHoldEnd,
    onDetails,
    onDrop,
    handDrag,
    combat,
    styleMode = 'full',
}: {
    card: CardView;
    width: number;
    zone: string;
    combat?: CombatRole;
    styleMode?: TableCardStyle;
    options: OptionView[];
    selected: boolean;
    sleeveId: string | null;
    onTap: () => void;
    onHold: () => void;
    onHoldEnd: () => void;
    onDetails: () => void;
    onDrop?: (zone: string) => void;
    handDrag?: HandDrag;
}) {
    const playable = options.length > 0;
    return (
        <div
            onContextMenu={(e) => {
                e.preventDefault();
                if (heldByFinger(e)) return;
                onDetails();
            }}
        >
            <TableCard
                card={cardFromView(card)}
                sleeveId={sleeveId}
                width={width}
                cardId={card.id}
                zone={zone}
                tapped={card.tapped}
                summoningSick={card.summoning_sick}
                faceDown={hiddenFace(card)}
                counters={plusCounters(card.counters)}
                playable={playable}
                selected={selected}
                title={cardName(card.name)}
                onClick={onTap}
                onHold={onHold}
                onHoldEnd={onHoldEnd}
                onDetails={onDetails}
                onDrop={onDrop}
                handDrag={handDrag}
                combat={combat}
                styleMode={styleMode}
            />
        </div>
    );
}

/** Each attacker and blocker of the combat under way, by card id. */
function combatRoles(view: MatchView): Map<number, CombatRole> {
    const roles = new Map<number, CombatRole>();
    for (const line of view.combat ?? []) {
        roles.set(line.attacker_id, 'attacking');
        for (const blocker of line.blocker_ids) roles.set(blocker, 'blocking');
    }
    return roles;
}

/**
 * Subscribes to hoveredCardValue so pointer movement over cards only re-renders the crisp native-resolution
 * FloatingCardHover overlay outside `.stage`.
 */
function HoverPreview({ hidden, sleeveOf }: { hidden: boolean; sleeveOf: (seat: number) => string | null }) {
    const hovered = hoveredCardValue.use();
    return <FloatingCardHover hovered={hovered} hidden={hidden} sleeveOf={sleeveOf} />;
}

/** The blocker of "Block with X: which attacker?", as the engine words the follow-up prompt. */
/** What the engine adds to "Declare blockers · …": a rule the blocks break, or "no block worth making". */
function blockProblem(title: string): string | null {
    const match = /^Declare blockers · (.+)$/.exec(title.trim());
    if (!match) return null;
    const problem = serverText(match[1]);
    return `${problem[0].toUpperCase()}${problem.slice(1)}.`;
}

function blockerNameFromTitle(title: string): string | null {
    const match = /^Block with (?:\d+ × )?(.+?): which attacker\?$/i.exec(title.trim());
    return match ? match[1] : null;
}

function ZoneViewer({
    title,
    cards,
    decklist,
    onClose,
    onInspect,
}: {
    title: string;
    cards: CardView[];
    /** Own decklist kinds, for the deck view; null for graveyard and exile. */
    decklist?: DeckEntryView[] | null;
    onClose: () => void;
    onInspect: (card: CardView) => void;
}) {
    const [query, setQuery] = useState('');
    const q = query.trim().toLowerCase();
    const shownCards = q ? cards.filter((card) => card.name.toLowerCase().includes(q)) : cards;
    const shownDeck = decklist?.filter((entry) => !q || entry.name.toLowerCase().includes(q)) ?? null;
    const isDeck = decklist != null;
    const emptyText = isDeck ? t('Your decklist is not shown in this game.') : t('No cards in this zone.');
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={onClose}>
            <div
                className="relative w-full max-w-4xl rounded-md border border-line bg-surface-1 p-6"
                onClick={(event) => event.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-4 right-4 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted hover:text-ink"
                    title={t('Close')}
                >
                    <X className="h-4 w-4" />
                </button>
                <h2 className="section-title mb-4">{title}</h2>
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('Search this zone…')}
                    aria-label={t('Search this zone')}
                    className="mb-4 w-full rounded border border-line bg-surface-2 px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint"
                />
                {isDeck && shownDeck ? (
                    <div className="max-h-[65vh] overflow-y-auto pr-1">
                        {shownDeck.length === 0 ? (
                            <p className="text-sm text-ink-muted">{emptyText}</p>
                        ) : (
                            shownDeck.map((entry) => (
                                <div key={cardName(entry.name)} className="stage-deck-row">
                                    <span className="stage-deck-name">{cardName(entry.name)}</span>
                                    <span
                                        className={`stage-deck-count${entry.in_library === 0 ? ' stage-deck-gone' : ''}`}
                                    >
                                        {t('{in_library} of {copies} in library', {
                                            in_library: entry.in_library,
                                            copies: entry.copies,
                                        })}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                ) : (
                    <div className="flex max-h-[65vh] flex-wrap gap-3 overflow-y-auto">
                        {cards.length === 0 ? (
                            <p className="text-sm text-ink-muted">{emptyText}</p>
                        ) : shownCards.length === 0 ? (
                            <p className="text-sm text-ink-muted">{t('No cards match your search.')}</p>
                        ) : (
                            shownCards.map((card) => (
                                <TableCard
                                    key={card.id}
                                    card={cardFromView(card)}
                                    width={120}
                                    title={cardName(card.name)}
                                    onClick={() => onInspect(card)}
                                />
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * The card, large, on a dimmed table. Its printed image already carries the name, cost and rules text,
 * so nothing is repeated beside it; the only extra is the actions, when there are any.
 */
function CardInspector({
    card,
    options,
    busy,
    onChoose,
    onClose,
}: {
    card: CardView;
    options: OptionView[];
    busy: boolean;
    onChoose: (option: OptionView) => void;
    onClose: () => void;
}) {
    const { isMobile } = useDevice();
    const uniqueOptions = options.filter(
        (opt, idx, arr) => arr.findIndex((o) => o.kind === opt.kind && o.label === opt.label) === idx,
    );
    const leftOptions = !isMobile && uniqueOptions.length > 1 ? uniqueOptions.filter((_, i) => i % 2 === 0) : [];
    const rightOptions = !isMobile && uniqueOptions.length > 1 ? uniqueOptions.filter((_, i) => i % 2 === 1) : [];
    return (
        <div
            className="card-inspector-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/72 p-4 backdrop-blur-[2px]"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={cardName(card.name)}
                onClick={(event) => event.stopPropagation()}
                className="card-inspector relative flex max-h-[calc(100dvh-2rem)] flex-col items-center gap-4"
            >
                <div className="flex flex-col items-center gap-5 md:flex-row md:items-center md:gap-6">
                    {leftOptions.length > 0 && (
                        <div className="flex w-52 flex-col items-end gap-2.5">
                            {leftOptions.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onChoose(option)}
                                    className="w-full rounded-xl border border-gold/45 bg-surface-1/95 px-4 py-2.5 text-right text-xs font-semibold text-gold-soft shadow-xl transition hover:-translate-x-0.5 hover:border-gold hover:bg-gold-dim disabled:opacity-40"
                                >
                                    <OptionLabel label={option.label} />
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="relative">
                        <button
                            type="button"
                            onClick={onClose}
                            autoFocus
                            aria-label={t('Close card')}
                            className="absolute -top-3 -right-3 z-30 rounded-full border border-line-strong bg-surface-2 p-1.5 text-ink-muted shadow-lg transition hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <ProxyCard
                            card={cardFromView(card)}
                            size="xl"
                            interactive={!isMobile}
                            faceDown={hiddenFace(card)}
                            counters={plusCounters(card.counters)}
                            className={isMobile ? 'card-inspector-card' : '!w-[min(360px,82vw)] shadow-2xl'}
                        />
                    </div>

                    {rightOptions.length > 0 && (
                        <div className="flex w-52 flex-col items-start gap-2.5">
                            {rightOptions.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onChoose(option)}
                                    className="w-full rounded-xl border border-gold/45 bg-surface-1/95 px-4 py-2.5 text-left text-xs font-semibold text-gold-soft shadow-xl transition hover:translate-x-0.5 hover:border-gold hover:bg-gold-dim disabled:opacity-40"
                                >
                                    <OptionLabel label={option.label} />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {(isMobile || uniqueOptions.length === 1) && uniqueOptions.length > 0 && (
                    <div className="card-inspector-actions flex flex-wrap justify-center gap-2">
                        {uniqueOptions.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(option)}
                                className="rounded-xl border border-gold/50 bg-gold-dim px-5 py-2 text-xs font-semibold text-gold-soft shadow-lg transition hover:border-gold hover:bg-gold hover:text-gold-ink disabled:opacity-40"
                            >
                                <OptionLabel label={option.label} />
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * What a mana prompt can do right now, said from the options the engine really offers. Space only auto-pays when that
 * option is there, and a card only pays when it is highlighted; with neither, the way out is the refuse option.
 */
function payManaHint(prompt: PromptView, nameOf: (cardId: number) => string | null): string {
    const auto = prompt.options.find((o) => o.kind === 'auto_pay');
    const taps = prompt.options.some((o) => o.kind === 'tap_mana');
    const undo = prompt.options.some((o) => o.kind === 'undo_mana') ? ` ${t('Z undoes the last one.')}` : '';
    const names = (auto?.uses ?? []).map(nameOf).filter((name): name is string => name !== null);
    const autoLine =
        names.length > 0
            ? t('Space auto pays with {names} (outlined in blue).', { names: names.map(cardName).join(', ') })
            : t('Press Space to auto pay.');
    if (taps && auto) return t('Tap lands to pay. {autoLine}{undo}', { autoLine, undo });
    if (taps) return t('Tap lands to pay.{undo}', { undo });
    if (auto) return `${autoLine}${undo}`;
    if (undo) return undo.trim();
    const refuse = prompt.options.find((o) => o.kind === 'decline');
    return refuse
        ? t('No untapped mana can pay this. Choose "{label}" below to continue.', { label: serverText(refuse.label) })
        : t('No untapped mana can pay this.');
}

/** What a replay shows, over its controls: nobody is waited for. */
function replayLine(view: MatchView, mySeat: number, seatName: (seat: number) => string): string {
    if (view.finished)
        return view.winner_seat === null
            ? t('Draw')
            : t('{seatName} won the match', { seatName: seatName(view.winner_seat) });
    if (view.active_seat < 0) return t('Before the first turn');
    return view.active_seat === mySeat
        ? t('Your turn')
        : t("{seatName}'s turn", { seatName: seatName(view.active_seat) });
}

function statusLine(view: MatchView, mySeat: number, seatName: (seat: number) => string): string {
    if (view.finished) return t('Game over');
    if (view.prompt) return serverText(view.prompt.title);
    if (view.status === 'running') return t('Forge is working…');
    // Someone who watches is told who holds the match up, which can be another seat than the active one.
    if (mySeat === NO_SEAT && view.waiting_seat !== null)
        return t('{seatName} is deciding', { seatName: seatName(view.waiting_seat) });
    // Forge names no active seat while the opening decisions run; the seats still owing one are not shown here.
    if (view.active_seat < 0) return t('Waiting for the other players');
    if (view.active_seat === mySeat) return t('Your turn');
    return t('{seatName} is playing', { seatName: seatName(view.active_seat) });
}
