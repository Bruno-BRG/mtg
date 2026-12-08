import { useEffect, useRef, useState } from 'react';
import { cardMotionStrength } from '../../lib/cardMotion';
import { BoardPlane, HoloField, type BoardLayout } from '../../components/tabletop/stage/HoloBoard';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import {
    AlertTriangle,
    Archive,
    Ban,
    Flag,
    Heart,
    MessageCircle,
    Shield,
    Skull,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';
import { ProxyCard } from '../../components/ProxyCard';
import { SleeveBack } from '../../components/SleeveBack';
import type { CombatRole } from '../../components/tabletop/Battlefield';
import { CardChoice, needsCardChoice } from '../../components/tabletop/CardChoice';
import { NameSearch } from '../../components/tabletop/NameSearch';
import { FloatingMana } from '../../components/tabletop/ManaPoolBar';
import { MatchResult } from '../../components/tabletop/MatchResult';
import { OpeningRoll } from '../../components/tabletop/OpeningRoll';
import { OptionButton } from '../../components/tabletop/OptionButton';
import { OptionLabel } from '../../components/tabletop/OptionLabel';
import { parseStopOption, phaseStopId } from '../../components/tabletop/PhaseBar';
import { fightColors, TableArrows, type AimingArrow } from '../../components/tabletop/TableArrows';
import { TableCard } from '../../components/tabletop/TableCard';
import { CombatBanner, LifeFlash, TableNotices, TurnBanner } from '../../components/tabletop/TableCues';
import { frameColors, frameVars } from '../../components/tabletop/stage/cardColors';
import { tableLayout, type BoardView, type StageMode } from '../../components/tabletop/stage/geometry';
import {
    CardPreview,
    CommandZone,
    LogChip,
    MY_TINT,
    OpponentHand,
    Portrait,
    SEAT_TINTS,
    SeatLabel,
    Zones,
} from '../../components/tabletop/stage/Hud';
import { SeatField, type FieldCardArgs } from '../../components/tabletop/stage/SeatField';
import { StageDock } from '../../components/tabletop/stage/StageDock';
import { StageFace } from '../../components/tabletop/stage/StageFace';
import { StageMenu } from '../../components/tabletop/stage/StageMenu';
import { StageStack } from '../../components/tabletop/stage/StageStack';
import { useStage } from '../../components/tabletop/stage/useStage';
import { TableFlourishes } from '../../components/tabletop/TableFlourishes';
import { TableReadyRoom } from '../../components/tabletop/TableReadyRoom';
import { api, ApiError, errorMessage } from '../../lib/api';
import { readTableCardStyle, setTableCardStyle, type TableCardStyle } from '../../lib/cardStyle';
import { getPlaymat, PLAYMAT_OPTIONS } from '../../lib/cosmetics';
import { playmatArtUrl } from '../../lib/cosmeticArt';
import { AvatarMark } from '../../components/AvatarMark';
import { cardFromView, hiddenFace, isLandView, optionsForCard, phaseLabel, toManaPool } from '../../lib/matchView';
import { isMuted, setMuted, tableSounds } from '../../lib/tableSounds';
import { useTableMotion, zoneOf } from '../../lib/tableMotion';
import { useCoarsePointer } from '../../lib/useCoarsePointer';
import { usePhoneTable } from '../../lib/usePhoneTable';
import { useShortTable } from '../../lib/useShortTable';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import { useMatch, type MatchState } from '../../lib/useMatch';
import type { CardView, MatchView, OptionView, Seat } from '../../types/match';
import type { GameTable, TableState } from '../../types/mtg';
import ErrorPage from '../Error';

/** Gate: loads the table, then shows the ready room until a match exists and the match table after. */
export default function TablesShow() {
    const { code = '' } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useSession();
    const table = useApi<TableState>(`/api/tables/${encodeURIComponent(code)}`);
    const [joinError, setJoinError] = useState<string | null>(null);
    const joining = useRef(false);
    const viewerId = user?.id ?? null;
    const invite = new URLSearchParams(location.search).get('invite');
    const seated = table.data?.seats.some((seat) => seat.user_id !== null && seat.user_id === viewerId) ?? false;
    const match = useMatch(code, seated);
    const tableLoaded = table.data !== null;
    const setTable = table.setData;
    const refetchMatch = match.refetch;
    usePageTitle(`${table.data?.table.name ?? 'Table'} — ManaForge`);

    // An invite link seats the friend who opened it in the first open seat, then drops the token from the address.
    useEffect(() => {
        if (!invite || !tableLoaded || seated || joining.current) return;
        joining.current = true;
        api.post<TableState>(`/api/tables/${encodeURIComponent(code)}/join`, {
            invite_token: invite,
        })
            .then((detail) => {
                setTable(detail);
                // The match query ran before the join and was refused; ask again now that the viewer has a seat.
                void refetchMatch();
            })
            .catch((failure: unknown) => setJoinError(errorMessage(failure, 'This table could not be joined.')))
            .finally(() => navigate(location.pathname, { replace: true }));
    }, [invite, tableLoaded, seated, code, setTable, refetchMatch, navigate, location.pathname]);

    if (table.error) {
        if (table.error instanceof ApiError && table.error.status === 401) {
            return <Navigate to="/login" replace />;
        }
        const status = table.error instanceof ApiError ? table.error.status : 500;
        return <ErrorPage status={status} message={errorMessage(table.error, 'This table could not be loaded.')} />;
    }

    if (!table.data || !match.loaded) {
        return <p className="px-6 py-16 text-sm text-ink-muted">Loading table…</p>;
    }

    if (!match.match) {
        if (match.loadError) return <LoadFailed message={match.loadError} onRetry={() => void match.refetch()} />;
        const initialPlayerDeckId = (location.state as { playerDeckId?: number } | null)?.playerDeckId ?? null;
        return (
            <TableReadyRoom
                table={table.data.table}
                seats={table.data.seats}
                hostUserId={table.data.host_user_id}
                lastMatch={table.data.last_match}
                inviteToken={table.data.invite_token ?? null}
                viewerId={viewerId}
                joinError={joinError}
                initialPlayerDeckId={initialPlayerDeckId}
                onChanged={table.reload}
                onStarted={match.apply}
            />
        );
    }

    return (
        <MatchTable
            table={table.data.table}
            seats={table.data.seats}
            hostUserId={table.data.host_user_id}
            viewerId={viewerId}
            view={match.match}
            live={match.live}
            apply={match.apply}
            refetch={match.refetch}
            sleeveId={user?.default_sleeve ?? null}
            playmatId={user?.default_playmat ?? null}
            avatarIcon={user?.avatar_icon ?? null}
            playerName={user?.name ?? 'You'}
        />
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
                Try again
            </button>
        </div>
    );
}

interface MatchTableProps {
    table: GameTable;
    seats: Seat[];
    hostUserId: number | null;
    viewerId: number | null;
    view: MatchView;
    live: boolean;
    apply: MatchState['apply'];
    refetch: MatchState['refetch'];
    sleeveId: string | null;
    playmatId: string | null;
    avatarIcon: string | null;
    playerName: string;
}

interface ZoneRef {
    seat: number;
    zone: 'graveyard' | 'exile';
}

/** How long a choice the engine refused as stale is held back before the same prompt may be answered again. */
const REFUSED_HOLD_MS = 1500;
/** How long a choice may wait for the engine's answer before the page follows the stream instead. */
const CHOICE_PATIENCE_MS = 4000;

/** The seat's view of a running match. Every action is a choice the engine offered; nothing is decided here. */
function MatchTable({
    table,
    seats,
    hostUserId,
    viewerId,
    view,
    live,
    apply,
    refetch,
    sleeveId,
    playmatId,
    avatarIcon,
    playerName,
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
    const [peek, setPeek] = useState<CardView | null>(null);
    /** Desktop hover card preview on the side of the screen (MTG Arena style). */
    const [hoveredCard, setHoveredCard] = useState<CardView | null>(null);
    /** Sound mute state persisted in localStorage. */
    const [muted, setMutedState] = useState<boolean>(() => isMuted());
    /** Card size preference ('normal' | 'large' | 'xl') persisted in localStorage for readability. */
    const [cardScale, setCardScale] = useState<'normal' | 'large' | 'xl'>(() => {
        try {
            const raw = localStorage.getItem('manaforge:card_scale');
            return raw === 'large' || raw === 'xl' ? raw : 'normal';
        } catch {
            return 'normal';
        }
    });
    const scaleFactor = cardScale === 'xl' ? 1.38 : cardScale === 'large' ? 1.2 : 1;
    function cycleCardScale() {
        const next = cardScale === 'normal' ? 'large' : cardScale === 'large' ? 'xl' : 'normal';
        setCardScale(next);
        try {
            localStorage.setItem('manaforge:card_scale', next);
        } catch {
            // Ignore storage errors
        }
    }
    /** Battlefield style preference: the whole card, or art only. Persisted like the card size. */
    const [cardStyle, setCardStyle] = useState<TableCardStyle>(() => readTableCardStyle());
    /** The battlefield tilted back, or seen straight from above, kept between visits. */
    const [boardView, setBoardView] = useState<BoardView>(() =>
        localStorage.getItem('manaforge.view') === 'flat' ? 'flat' : 'tilted',
    );
    function toggleBoardView() {
        const next: BoardView = boardView === 'flat' ? 'tilted' : 'flat';
        localStorage.setItem('manaforge.view', next);
        setBoardView(next);
    }
    function toggleCardStyle() {
        const next: TableCardStyle = cardStyle === 'art' ? 'full' : 'art';
        setCardStyle(next);
        setTableCardStyle(next);
    }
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
    /** Stops clicked while no priority prompt offered them. Each one goes out at the seat's next decision. */
    const [pendingStops, setPendingStops] = useState<string[]>([]);
    /** Desktop Full Control by holding Ctrl: held down now, and locked on by Ctrl+Shift. */
    const [ctrlHeld, setCtrlHeld] = useState(false);
    const ctrlDown = useRef(false);
    const ctrlLocked = useRef(false);
    const ctrlTurnedOn = useRef(false);
    /** Life-hit shake flag when the viewer takes damage. */
    const [lifeShaking, setLifeShaking] = useState(false);
    /** Brief visual flash when a spell/ability resolves from the stack. */
    const [resolveFlash, setResolveFlash] = useState(false);
    /** Quick Emotes menu & active floating emote bubble. */
    const [emoteOpen, setEmoteOpen] = useState(false);
    const [activeEmote, setActiveEmote] = useState<string | null>(null);
    const prevSoundState = useRef<{
        turn: number;
        activeSeat: number;
        stackLen: number;
        combatLen: number;
        myLife: number | null;
        finished: boolean;
    } | null>(null);
    /** Live MTG Arena-style aiming arrow when targeting or dragging an attacker. */
    const [aiming, setAiming] = useState<AimingArrow | null>(null);
    /** The card being cast/activated while we are picking targets, so it can float above the board as the arrow origin. */
    const [castingCard, setCastingCard] = useState<CardView | null>(null);
    /** Card ids clicked as targets during the current targeting sequence, so they stay visibly marked until confirmed. */
    const [pickedTargetIds, setPickedTargetIds] = useState<number[]>([]);
    const attackDragRef = useRef<{ cardId: number; option: OptionView; fromX: number; fromY: number } | null>(null);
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
    const short = useShortTable();
    const coarse = useCoarsePointer();
    const phone = usePhoneTable();
    const stage = useStage();
    /** The preview keeps the last card the pointer rested on, as the prototype's preview panel does. */
    const lastHovered = useRef<CardView | null>(null);
    if (hoveredCard) lastHovered.current = hoveredCard;

    const mySeat = view.seat;
    const me = view.players.find((player) => player.seat === mySeat);
    const opponents = view.players.filter((player) => player.seat !== mySeat);
    const prompt = view.prompt;
    const optionsByCard = optionsForCard(prompt);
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
            (option) => option.card_id === null && !targetSeatOptionIds.has(option.id) && option.kind !== 'set_stop',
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
        ? ((prompt.source?.kind === 'card' ? findCard(view, prompt.source.id)?.name : null) ??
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
    // End Turn button, and full control lives in the dock's gear menu.
    const dockOptions = plainOptions.filter((option) => option.kind !== 'pass_turn' && option.kind !== 'full_control');
    /** The one gold answer in the top prompt bar; the rest keep their kind's colour and icon. */
    const topBarPrimary = primaryPromptOption(plainOptions);

    // Synthesized MTG Arena sound cues on key match state transitions.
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
            if (view.winner_seat === mySeat) tableSounds.victory();
            else tableSounds.defeat();
            return;
        }
        if (view.turn !== prev.turn || view.active_seat !== prev.activeSeat) {
            setAutoPass(false);
            if (view.active_seat === mySeat) tableSounds.yourTurn();
            else tableSounds.opponentTurn();
        }
        if (view.stack.length > prev.stackLen) tableSounds.spellCast();
        if (view.stack.length < prev.stackLen) {
            setResolveFlash(true);
            window.setTimeout(() => setResolveFlash(false), 580);
        }
        if (view.combat.length > 0 && prev.combatLen === 0) tableSounds.attack();
        if (myLife !== null && prev.myLife !== null && myLife !== prev.myLife) {
            if (myLife < prev.myLife) {
                tableSounds.damage();
                setLifeShaking(true);
                window.setTimeout(() => setLifeShaking(false), 400);
            } else {
                tableSounds.lifeGain();
            }
        }
    }, [
        view.turn,
        view.active_seat,
        view.stack.length,
        view.combat.length,
        me?.life,
        view.finished,
        view.status,
        view.winner_seat,
        mySeat,
    ]);

    // Auto-Pass: automatically pass priority at a readable pace, pausing on Phase Stops, spells on the stack, or combat.
    useEffect(() => {
        if (!autoPass || busy || !prompt || prompt.kind !== 'priority') return;
        // Stop only when there is an answer to give: a spell to respond to, or a combat with options. A bare Resolve passes.
        const canAnswer = prompt.options.some(
            (o) => o.kind !== 'pass' && o.kind !== 'full_control' && o.kind !== 'set_stop',
        );
        if (canAnswer && (view.stack.length > 0 || view.combat.length > 0)) {
            setAutoPass(false);
            return;
        }
        const stopId = phaseStopId(view.phase);
        if (stopId && phaseStops.has(stopId)) {
            setAutoPass(false);
            return;
        }
        const passOpt = prompt.options.find((o) => o.kind === 'pass');
        if (!passOpt) return;
        const timer = window.setTimeout(() => void choose(passOpt), 750);
        return () => window.clearTimeout(timer);
    }, [autoPass, busy, prompt?.prompt_id, view.phase, view.stack.length, view.combat.length, phaseStops]);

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
                setZone(null);
                setEmoteOpen(false);
                return;
            }
            if (e.key === 'Control' && !e.repeat) {
                ctrlDown.current = true;
                ctrlLocked.current = false;
                setCtrlHeld(true);
                return;
            }
            if (e.key === 'Shift' && ctrlDown.current) {
                ctrlLocked.current = true;
            }
            if (!prompt || busy) return;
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
    }, [prompt, busy]);

    /** The stop option this priority prompt offers for a step, if any. */
    function stopOptionFor(stopId: string): OptionView | undefined {
        return prompt?.options.find((o) => o.kind === 'set_stop' && parseStopOption(o.label)?.id === stopId);
    }

    /** A click on the phase bar asks the engine to flip that stop. With no prompt offering it, the change waits. */
    function togglePhaseStop(id: string) {
        const option = stopOptionFor(id);
        if (option) {
            void choose(option);
            return;
        }
        setPendingStops((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
        setNotice('Stop saved. It takes effect at your next decision.');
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

    // A stop clicked while no prompt offered it goes out at the first priority prompt that does.
    useEffect(() => {
        if (busy || pendingStops.length === 0) return;
        const [next, ...rest] = pendingStops;
        const option = stopOptionFor(next);
        if (!option) return;
        setPendingStops(rest);
        void choose(option);
    }, [busy, pendingStops, prompt]);

    // Desktop: Full Control is on while Ctrl is held, and Ctrl+Shift keeps it on until Ctrl is pressed again.
    const fullControlOption =
        prompt?.kind === 'priority' ? prompt.options.find((o) => o.kind === 'full_control') : undefined;
    const fullControlOn = fullControlOption?.label === 'Full control: on';
    useEffect(() => {
        if (busy || !fullControlOption) return;
        if (ctrlHeld && !fullControlOn) {
            ctrlTurnedOn.current = true;
            void choose(fullControlOption);
        } else if (!ctrlHeld && !ctrlLocked.current && ctrlTurnedOn.current) {
            ctrlTurnedOn.current = false;
            if (fullControlOn) void choose(fullControlOption);
        }
    }, [ctrlHeld, busy, fullControlOn, prompt]);

    useEffect(() => {
        const release = () => {
            ctrlDown.current = false;
            setCtrlHeld(false);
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

    // Total incoming unblocked/attacking power aimed at the viewer during combat.
    const incomingPower = view.combat
        .filter((line) => line.defender_seat === mySeat)
        .reduce((sum, line) => {
            const card = findCard(view, line.attacker_id);
            const pow = card?.stats ? parseInt(card.stats.split('/')[0], 10) : 0;
            return sum + (Number.isFinite(pow) ? pow : 0);
        }, 0);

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

    function sendEmote(text: string) {
        setEmoteOpen(false);
        setActiveEmote(text);
        window.setTimeout(() => setActiveEmote((curr) => (curr === text ? null : curr)), 2800);
    }

    // Clear floating cast card and picked target highlights once targeting finishes.
    useEffect(() => {
        if (!isTargetingPrompt) {
            setCastingCard(null);
            setPickedTargetIds([]);
        }
    }, [isTargetingPrompt]);

    // Live cyan aiming arrow while choosing a target on the board, originating from the floating spell card.
    useEffect(() => {
        if (!isTargetingPrompt || choosingCards) {
            setAiming((prev) => (prev?.tone === 'target' ? null : prev));
            return;
        }
        const onMove = (e: PointerEvent) => {
            const anchorEl =
                document.querySelector<HTMLElement>('[data-floating-source="true"]') ??
                document.querySelector<HTMLElement>('[data-stack-top="true"]') ??
                document.querySelector<HTMLElement>(`[data-seat-target="${mySeat}"]`);
            const rect = anchorEl?.getBoundingClientRect();
            const fromX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
            const fromY = rect ? rect.top + rect.height / 2 : window.innerHeight - 160;
            setAiming({ fromX, fromY, toX: e.clientX, toY: e.clientY, tone: 'target' });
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
            if (target?.closest('.arena-seat, [data-seat-target], [data-attack-drop]')) {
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
        } else {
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

    // Combat as Arena shows it: attackers rise when declared, then each lunges into its blocker or the player it
    // attacks when damage is dealt.
    const combatKey = view.combat.map((line) => `${line.attacker_id}>${line.defender_seat}`).join(',');
    const liftedFor = useRef('');
    /** The playmat picked in the menu, kept between visits; null shows the one chosen in the profile. */
    const [matChoice, setMatChoice] = useState<string | null>(() => {
        const saved = localStorage.getItem('manaforge.playmat');
        return PLAYMAT_OPTIONS.some((mat) => mat.id === saved) ? saved : null;
    });
    const lungedFor = useRef('');
    useEffect(() => {
        if (!cardMotionStrength()) return;
        if (combatKey === '') {
            liftedFor.current = '';
            return;
        }
        const damage = view.phase === 'COMBAT_DAMAGE' || view.phase === 'COMBAT_FIRST_STRIKE_DAMAGE';
        const turnKey = `${view.turn}:${combatKey}`;
        if (!damage && liftedFor.current !== turnKey) {
            liftedFor.current = turnKey;
            view.combat.forEach((line, index) => {
                const el = document.querySelector<HTMLElement>(`[data-lunge="${line.attacker_id}"]`);
                el?.animate(
                    [
                        { transform: 'translateY(0) scale(1)', filter: 'drop-shadow(0 0 0 rgb(0 0 0 / 0))' },
                        {
                            transform: 'translateY(-18px) scale(1.12)',
                            filter: 'drop-shadow(0 18px 18px rgb(0 0 0 / .55))',
                            offset: 0.45,
                        },
                        { transform: 'translateY(0) scale(1)', filter: 'drop-shadow(0 0 0 rgb(0 0 0 / 0))' },
                    ],
                    { duration: 650, delay: index * 90, easing: 'cubic-bezier(.2,.8,.2,1)' },
                );
            });
        }
        const damageKey = `${view.turn}:${view.phase}:${combatKey}`;
        if (damage && lungedFor.current !== damageKey) {
            lungedFor.current = damageKey;
            view.combat.forEach((line, index) => {
                const el = document.querySelector<HTMLElement>(`[data-lunge="${line.attacker_id}"]`);
                const target =
                    (line.blocker_ids.length > 0
                        ? document.querySelector<HTMLElement>(`[data-card-id="${line.blocker_ids[0]}"]`)
                        : null) ?? document.querySelector<HTMLElement>(`[data-seat-target="${line.defender_seat}"]`);
                if (!el || !target) return;
                const from = el.getBoundingClientRect();
                const to = target.getBoundingClientRect();
                const k = el.offsetWidth > 0 ? from.width / el.offsetWidth : 1;
                const dx = (to.left + to.width / 2 - (from.left + from.width / 2)) / k;
                const dy = (to.top + to.height / 2 - (from.top + from.height / 2)) / k;
                el.animate(
                    [
                        { transform: 'translate(0, 0) scale(1)', zIndex: 50 },
                        { transform: 'translate(0, 0) scale(1.14)', zIndex: 50, offset: 0.25 },
                        {
                            transform: `translate(${dx * 0.82}px, ${dy * 0.82}px) scale(1.18)`,
                            zIndex: 50,
                            offset: 0.5,
                        },
                        {
                            transform: `translate(${dx * 0.7}px, ${dy * 0.7}px) scale(1.1)`,
                            zIndex: 50,
                            offset: 0.58,
                        },
                        { transform: 'translate(0, 0) scale(1)', zIndex: 50 },
                    ],
                    { duration: 900, delay: index * 160, easing: 'cubic-bezier(.5,0,.2,1)' },
                );
                target.animate(
                    [
                        { transform: 'translate(0, 0)' },
                        { transform: 'translate(0, 0)', offset: 0.48 },
                        { transform: 'translate(-6px, 3px)', offset: 0.54 },
                        { transform: 'translate(5px, -3px)', offset: 0.62 },
                        { transform: 'translate(-3px, 2px)', offset: 0.7 },
                        { transform: 'translate(0, 0)' },
                    ],
                    { duration: 900, delay: index * 160 },
                );
            });
        }
    }, [combatKey, view.phase, view.turn, view.combat]);

    /** Every permanent fighting in the combat under way, with its part in it. */
    const combat = combatRoles(view);
    /** A choice about cards the table does not show (a dig, a scry) or that places cards opens its own window. */
    const choosingCards = prompt?.searchable ? false : needsCardChoice(prompt, (id) => findCard(view, id) !== null);
    /** While something waits on the stack, the seat answers in the response window instead of the prompt bar. */
    const respondingToStack = prompt?.kind === 'priority' && view.stack.length > 0;
    /** Play or draw is answered on the opening roll screen, not in the prompt bar. */
    const choosingOpening = prompt?.kind === 'play_or_draw' && view.opening !== null;
    const seatName = (seat: number) => view.players.find((player) => player.seat === seat)?.name ?? `Seat ${seat}`;
    const playmat = getPlaymat(matChoice ?? playmatId);
    const finished = view.finished || view.status === 'finished';
    const navigate = useNavigate();
    const viewerIsHost = viewerId !== null && viewerId === hostUserId;
    // Only a table whose other seats are all bots may close in the middle of a match. A person there keeps their game.
    const personBesideHost = seats.some((seat) => seat.user_id !== null && seat.user_id !== hostUserId);
    const canCloseTable = viewerIsHost && (finished || !personBesideHost);

    /** The host closes the table from the match. A match still running with only bots at the table is abandoned. */
    async function closeTable() {
        const question = finished
            ? 'Close this table? It leaves the lobby list. The match stays saved.'
            : 'Close this table? The match in progress ends. It stays saved, but cannot be played on.';
        if (!window.confirm(question)) return;
        setBusy(true);
        try {
            await api.post(`/api/tables/${encodeURIComponent(table.code)}/close`);
            navigate('/');
        } catch (failure) {
            setNotice(errorMessage(failure, 'The table could not be closed.'));
            setBusy(false);
        }
    }

    const inspectedOptions = inspected ? (optionsByCard.get(inspected.id) ?? []) : [];
    const selectedId = selection && selection.promptId === (prompt?.prompt_id ?? null) ? selection.cardId : null;
    const selectedCard = selectedId === null ? null : findCard(view, selectedId);
    const selectedOptions = selectedCard ? (optionsByCard.get(selectedCard.id) ?? []) : [];
    const selectedInHand = selectedCard !== null && (me?.hand.some((card) => card.id === selectedCard.id) ?? false);
    // On a touch screen a hand card takes two taps to play while the seat holds priority (see handTap).
    const twoTapHand = coarse && prompt?.kind === 'priority';

    // Eight cards fit a tablet's hand row only when they are a little narrower than on a desktop; a phone needs smaller still.
    const baseHandWidth = phone
        ? 84
        : short
          ? 110
          : typeof window !== 'undefined' && window.innerWidth < 1024
            ? 116
            : 140;
    const handCardWidth = Math.round(baseHandWidth * scaleFactor);

    async function choose(option: OptionView) {
        if (!prompt || busy) return;
        // A choice the engine refused as stale is not sent again for a moment: the effects that answer prompts (auto-pay,
        // auto-pass, full control) run again whenever busy clears, and would otherwise resend it in a tight loop.
        const refused = rejected.current;
        if (refused && refused.id === prompt.prompt_id && performance.now() - refused.at < REFUSED_HOLD_MS) return;
        if (option.kind === 'cast' || option.kind === 'activate') {
            const source = option.card ?? (option.card_id !== null ? findCard(view, option.card_id) : null);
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
            setSelection(null);
        } catch (failure) {
            if (patience.signal.aborted) {
                await refetch();
            } else if (failure instanceof ApiError && failure.status === 409) {
                rejected.current = { id: prompt.prompt_id, at: performance.now() };
                setNotice('The table moved on. Showing the latest decision.');
                await refetch();
            } else {
                setNotice(errorMessage(failure, 'That choice is not legal right now.'));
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
        if (!window.confirm('Concede this match? You lose, and this cannot be undone.')) return;
        setBusy(true);
        setNotice(null);
        try {
            const body = await api.post<{ match: MatchView }>(
                `/api/tables/${encodeURIComponent(table.code)}/match/concede`,
            );
            apply(body.match);
            setConceded(true);
            setInspected(null);
            setSelection(null);
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 409) {
                setNotice('The table moved on. Showing the latest decision.');
                await refetch();
            } else {
                setNotice(errorMessage(failure, 'The match could not be conceded.'));
            }
        } finally {
            setBusy(false);
        }
    }

    /** Direct MTG Arena-style click: 1 action executes immediately; multiple or none open the card inspector. */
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
        setInspected(card);
    }

    function targetSeat(seat: number) {
        const option = targetOptionBySeat.get(seat);
        if (option) void choose(option);
    }

    function targetCard(card: CardView) {
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            setPickedTargetIds((prev) => (prev.includes(card.id) ? prev : [...prev, card.id]));
            void choose(options[0]);
        } else if (options.length > 1) {
            setInspected(card);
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

    /** One action plays at once. Several, or none, open the card's details, which list them. */
    function playOrDetails(card: CardView) {
        if (busy) return;
        const options = optionsByCard.get(card.id) ?? [];
        if (options.length === 1) {
            void choose(options[0]);
            return;
        }
        setInspected(card);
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
        if (twoTapHand && options.length > 0 && selectedId !== card.id) {
            setSelection({ cardId: card.id, promptId: prompt?.prompt_id ?? null });
            return;
        }
        tapCard(card);
    }

    function boardProps(card: CardView) {
        return {
            options: optionsByCard.get(card.id) ?? [],
            selected: selectedId === card.id,
            onTap: () => tapCard(card),
            onHold: () => setPeek(card),
            onHoldEnd: () => setPeek(null),
            onDetails: () => setInspected(card),
        };
    }

    if (!me) {
        return <p className="px-6 py-16 text-sm text-ink-muted">Your seat is missing from this match.</p>;
    }

    const zoneCards = zone ? (view.players.find((player) => player.seat === zone.seat)?.[zone.zone] ?? []) : [];

    // Whole cards or art crops change only each card's picture: every size and place on the table stays the same.
    const wholeCards = cardStyle !== 'art';
    const faceMode: StageMode = wholeCards ? 'realistic' : 'compact';
    const L = tableLayout(stage.width, stage.height, opponents.length, boardView);
    const W = stage.width;
    const fights = fightColors(view.combat);
    const attackedSeats = new Set(view.combat.map((line) => line.defender_seat));
    const seatSleeve = (seat: number) =>
        seat === mySeat ? sleeveId : (seats.find((s) => s.seat === seat)?.sleeve ?? null);
    const seatBot = (seat: number) => seats.find((s) => s.seat === seat)?.is_bot ?? false;
    const tintOf = (seat: number) =>
        seat === mySeat
            ? MY_TINT
            : SEAT_TINTS[
                  Math.max(
                      0,
                      opponents.findIndex((player) => player.seat === seat),
                  ) % SEAT_TINTS.length
              ];
    const actionable = (card: CardView) => (optionsByCard.get(card.id)?.length ?? 0) > 0;

    // A short heading over the dock when blocking: who the fight is with, and what to click.
    const dockHeading =
        prompt?.kind === 'blockers'
            ? blockFollowUp
                ? { title: `Block with ${blockerName ?? 'your creature'}`, detail: 'Click an attacking creature' }
                : {
                      title: 'Choose blockers',
                      detail: `${attackersFacingMe.length} attacker${attackersFacingMe.length === 1 ? '' : 's'} · ${blockedCount} assigned · click a creature, then an attacker`,
                  }
            : null;
    const dockHint =
        dockHeading?.detail ??
        (prompt?.kind === 'pay_mana'
            ? 'Tap highlighted lands to pay, or press Space to auto pay.'
            : prompt && plainOptions.length === 0 && optionsByCard.size > 0
              ? selectedId === null
                  ? 'Tap a highlighted card to select it. Hold it for details.'
                  : prompt.kind === 'choose_card'
                    ? 'Tap the selected card again to choose it.'
                    : 'Tap the selected card again to play it.'
              : null);
    const dockShown = !finished && !choosingCards && !(prompt?.searchable ?? false) && !choosingOpening;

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
                ? () => blockWith(card)
                : () => tapCard(card)
            : isTarget
              ? () => targetCard(card)
              : () => opponentCardAction(card);
        return (
            <div
                data-lunge={card.id}
                onPointerDown={
                    canAttack
                        ? (e) => startAttackDrag(card, e)
                        : blockOpt
                          ? (e) => startBlockDrag(blockOpt, e)
                          : undefined
                }
                onMouseEnter={() => setHoveredCard(card)}
                onMouseLeave={() => setHoveredCard((c) => (c?.id === card.id ? null : c))}
            >
                <TableCard
                    look="stage"
                    card={cardFromView(card)}
                    width={w}
                    height={h}
                    cardId={card.id}
                    zone={zoneOf(seat, row === 'creature' ? 'creatures' : isLandView(card) ? 'lands' : 'other')}
                    tapped={card.tapped}
                    summoningSick={card.summoning_sick}
                    faceDown={hiddenFace(card)}
                    counters={card.counters.length}
                    playable={options.some((o) => o.kind !== 'tap_mana') && !isTarget && !canBlock && under === null}
                    selected={selectedId === card.id}
                    title={card.name}
                    onClick={onTap}
                    onHold={() => setPeek(card)}
                    onHoldEnd={() => setPeek(null)}
                    onDetails={() => setInspected(card)}
                    combat={role}
                    frame={{ ...frameVars(frameColors(card)), ...(fight ? { '--fight': fight, '--pc': fight } : {}) }}
                    attrs={{
                        'data-fight': fight ? '' : undefined,
                        'data-side': mine ? 'near' : 'far',
                        'data-can-block': canBlock ? '' : undefined,
                        'data-aim': aim,
                    }}
                    face={
                        <StageFace
                            card={card}
                            mode={faceMode}
                            land={row === 'land'}
                            small={!mine && L.multi}
                            combat={role}
                            aim={aim}
                            sleeveId={seatSleeve(seat)}
                        />
                    }
                />
            </div>
        );
    }

    /** A commander in its zone: the card with a foil sweep. It can still be cast from there. */
    function commanderCard(card: CardView, seat: number, w: number, h: number) {
        const options = optionsByCard.get(card.id) ?? [];
        return (
            <div
                onMouseEnter={() => setHoveredCard(card)}
                onMouseLeave={() => setHoveredCard((c) => (c?.id === card.id ? null : c))}
            >
                <TableCard
                    look="stage"
                    card={cardFromView(card)}
                    width={w}
                    height={h}
                    cardId={card.id}
                    zone={zoneOf(seat, 'command')}
                    playable={options.length > 0}
                    selected={selectedId === card.id}
                    title={`Commander: ${card.name}`}
                    onClick={() => (seat === mySeat ? tapCard(card) : opponentCardAction(card))}
                    onHold={() => setPeek(card)}
                    onHoldEnd={() => setPeek(null)}
                    onDetails={() => setInspected(card)}
                    frame={frameVars(frameColors(card))}
                    face={
                        <>
                            <StageFace card={card} mode={faceMode} sleeveId={seatSleeve(seat)} />
                            <span className="stage-foil" aria-hidden="true" />
                        </>
                    }
                />
            </div>
        );
    }

    const fieldProps = (seat: number) => ({
        combat,
        actionable,
        renderCard: (args: FieldCardArgs) => fieldCard(args, seat),
    });

    // The hand fans out over the bottom edge; with many cards the step shrinks so it keeps clear of the dock.
    const hand = me.hand;
    const handRoom = W - 2 * 262;
    const handStep =
        hand.length > 1 ? Math.min(L.hand.step, (handRoom - L.hand.width) / (hand.length - 1)) : L.hand.step;
    const handLeft = L.cx - (L.hand.width + handStep * (hand.length - 1)) / 2;
    const previewCard = hoveredCard ?? lastHovered.current;

    const nextPlaymat = () => {
        const index = PLAYMAT_OPTIONS.findIndex((mat) => mat.id === playmat.id);
        const next = PLAYMAT_OPTIONS[(index + 1) % PLAYMAT_OPTIONS.length].id;
        localStorage.setItem('manaforge.playmat', next);
        setMatChoice(next);
    };
    // The opponent's side is laid out from the top of the stage, then pushed up the tilted plane by this much.
    const shift = L.opponent.shift;
    // Library, graveyard and exile are the size of a card on the battlefield, as on a real table.
    const pileCard: [number, number] = [L.me.land[0], L.me.land[1]];
    const [pileW, pileH] = pileCard;
    const PILE_GAP = 20;
    // Each field frame wraps the rows its cards are laid in. Toward the seam it takes at most half the open ground
    // between the two sides' rows, so the frames never meet; away from it the frame runs on under the portrait.
    const opponentRowsBottom = Math.max(
        L.opponent.landY + L.opponent.land[1],
        L.opponent.creatureY + L.opponent.creature[1],
    );
    const rowsGap = Math.min(L.me.landY, L.me.creatureY) - (opponentRowsBottom - shift);
    const seamPad = Math.max(14, Math.min(40, Math.floor((rowsGap - 24) / 2)));
    const OUTER_PAD = 40;
    // `grow` extends a frame away from the seam: under the viewer's portrait, or up the table behind the opponent's.
    const rowsOf = (
        side: typeof L.me | typeof L.opponent,
        x: number,
        w: number,
        toSeam: 'up' | 'down',
        lift = 0,
        grow = 0,
    ) => {
        const rowsTop = Math.min(side.landY, side.creatureY) - (toSeam === 'up' ? seamPad : OUTER_PAD);
        const top = (lift === 0 ? Math.max(30, rowsTop) : rowsTop - lift) - (toSeam === 'down' ? grow : 0);
        const bottom =
            Math.max(side.landY + side.land[1], side.creatureY + side.creature[1]) +
            (toSeam === 'down' ? seamPad : OUTER_PAD) -
            lift +
            (toSeam === 'up' ? grow : 0);
        return { x, y: top, w, h: bottom - top };
    };
    // With one opponent each side's half of the mat has a real playmat's proportions, 24 by 14 inches. It grows away
    // from the seam as far as the hand below and the top of the table allow (the tilted plane recedes, so its far edge
    // may start a little above the stage), and is as wide as that height asks while a pile still fits on each side.
    const MAT_RATIO = 24 / 14;
    const myNatural = rowsOf(L.me, 0, 0, 'up');
    const opponentNatural = rowsOf(L.opponent, 0, 0, 'down', shift);
    const widest = W - 2 * (24 + pileW + PILE_GAP);
    const grow = L.multi
        ? 0
        : Math.max(
              0,
              Math.min(
                  L.height - 40 - (myNatural.y + myNatural.h),
                  opponentNatural.y - (boardView === 'flat' ? 4 : -400),
                  Math.floor(widest / MAT_RATIO) - myNatural.h,
              ),
          );
    const fieldW = L.multi ? W - 400 : Math.round((myNatural.h + grow) * MAT_RATIO);
    const fieldX = Math.round((W - fieldW) / 2);
    // The hologram's frames sit exactly where each side's cards are played.
    const myField = { x: fieldX, y: L.seam + 10, w: fieldW, h: Math.max(0, L.me.portraitTop - L.seam - 20) };
    const myFrame = rowsOf(L.me, fieldX, fieldW, 'up', 0, grow);
    const opponentFrames = L.multi
        ? L.opponent.panels
              .slice(0, opponents.length)
              .map((panel) => rowsOf(L.opponent, panel.x + 12, panel.width - 24, 'down'))
        : [rowsOf(L.opponent, fieldX, fieldW, 'down', shift, grow)];
    // The rows fill their frame, short of its rounded corners.
    const myRowWidth = L.multi ? L.me.rowWidth : fieldW - 40;
    const opponentRowWidth = L.multi ? L.opponent.rowWidth : fieldW - 40;
    // With one opponent the piles lie beside the field, one column on each side, so the mat holds only the cards in
    // play. The library lies by the creature row on the player's right, where the action dock leaves room; graveyard
    // and exile face it on the left, the graveyard by the creature row and exile by the land row. The opponent's
    // mirror the viewer's. A four-player table has no room beside its fields, so there they lie in the field's corner.
    const pilePlaces = (
        frame: { x: number; w: number },
        side: typeof L.me | typeof L.opponent,
        libraryOn: 'right' | 'left',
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
        const right = frame.x + frame.w + PILE_GAP;
        const [libraryX, otherX] = libraryOn === 'right' ? [right, left] : [left, right];
        return {
            library: [libraryX, creature] as [number, number],
            graveyard: [otherX, creature] as [number, number],
            exile: [otherX, land] as [number, number],
        };
    };
    // With several opponents the dock takes the right edge, so the viewer's piles lie outside the field on its left:
    // the library by the creature row, the graveyard and exile in the column beyond it.
    const myPiles = L.multi
        ? (() => {
              const land = L.me.landY + (L.me.land[1] - pileH) / 2;
              const creature = L.me.creatureY + (L.me.creature[1] - pileH) / 2;
              const inner = fieldX - PILE_GAP - pileW;
              const outer = inner - PILE_GAP - pileW;
              return {
                  library: [inner, creature] as [number, number],
                  graveyard: [outer, creature] as [number, number],
                  exile: [outer, land] as [number, number],
              };
          })()
        : pilePlaces(myFrame, L.me, 'right');
    // The opponent's are placed in its own coordinates, before the shift up the plane.
    const opponentPiles = pilePlaces(opponentFrames[0], L.opponent, 'left');
    // On the four-player table the viewer's rows make room for the piles in the corner.
    const myRowCx = L.cx;
    const opponentRowShift = 0;
    const opponentBottom = Math.max(...opponentFrames.map((f) => f.y + f.h));
    const boardLayout: BoardLayout = {
        width: W,
        height: stage.height,
        seam: Math.round((opponentBottom + myFrame.y) / 2),
        cx: L.cx,
        // The viewer's portrait row stays put, so its medallion and piles line up with the ground under them.
        pivot: L.me.portraitTop + 40,
        fields: [myFrame, ...opponentFrames],
    };
    const stageBackground = L.multi
        ? [
              ...L.opponent.panels.map(
                  (panel, i) =>
                      `radial-gradient(40% 50% at ${((panel.cx / W) * 100).toFixed(1)}% -6%, ${tintOf(opponents[i].seat)}66, transparent 70%)`,
              ),
              'radial-gradient(110% 60% at 50% 106%, rgb(255 90 61 / 0.42), rgb(255 90 61 / 0) 62%)',
              'radial-gradient(ellipse at 50% 50%, #1b1f33 0%, #0d0f1a 70%, #07080d 100%)',
          ].join(', ')
        : undefined;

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
                style={{
                    width: W,
                    height: stage.height,
                    transform: `scale(${stage.scale})`,
                    ['--opp-tint' as string]: opponents[0] ? tintOf(opponents[0].seat) : SEAT_TINTS[0],
                    ...(stageBackground ? { background: stageBackground } : {}),
                }}
            >
                <BoardPlane layout={boardLayout} glow={playmat.glow} flat={boardView === 'flat'}>
                    <HoloField layout={boardLayout} playmatId={playmat.id} glow={playmat.glow} />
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
                        const commander = opponent.command[0];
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
                                            top: 8,
                                            width: panel.width,
                                            height: L.seam - 18,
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
                                    creature={L.opponent.creature}
                                    land={L.opponent.land}
                                    creatureY={L.opponent.creatureY}
                                    landY={L.opponent.landY}
                                    cx={pcx + opponentRowShift}
                                    rowWidth={opponentRowWidth}
                                    side="far"
                                    {...fieldProps(opponent.seat)}
                                />
                                <Portrait
                                    cx={pcx}
                                    top={L.opponent.portraitTop}
                                    size={L.opponent.portraitSize}
                                    seat={opponent.seat}
                                    name={opponent.name}
                                    life={opponent.life}
                                    tint={tint}
                                    active={view.active_seat === opponent.seat}
                                    art={commander ?? null}
                                    bot={bot}
                                    targetable={targetOptionBySeat.has(opponent.seat)}
                                    onTarget={() => targetSeat(opponent.seat)}
                                />
                                {L.multi ? (
                                    <>
                                        <SeatLabel
                                            x={panel.x + 16}
                                            y={16}
                                            name={opponent.name}
                                            lines={[bot ? 'Bot' : 'Player', `${opponent.hand_size} in hand`]}
                                            handSeat={opponent.seat}
                                        />
                                        <div className="stage-chips" style={{ left: panel.x + 16, top: 76 }}>
                                            <button
                                                type="button"
                                                className="stage-chip"
                                                onClick={() => setZone({ seat: opponent.seat, zone: 'graveyard' })}
                                            >
                                                Graveyard {opponent.graveyard.length}
                                            </button>
                                            <button
                                                type="button"
                                                className="stage-chip"
                                                onClick={() => setZone({ seat: opponent.seat, zone: 'exile' })}
                                            >
                                                Exile {opponent.exile.length}
                                            </button>
                                        </div>
                                        <div
                                            className="stage-hud stage-zones stage-zones-sm"
                                            style={{ left: pcx - 96, top: 14 }}
                                        >
                                            <div
                                                className="stage-zone"
                                                title={`Library: ${opponent.library_size}`}
                                                data-library-seat={opponent.seat}
                                            >
                                                <div className="stage-pile">
                                                    <SleeveBack sleeveId={seatSleeve(opponent.seat)} compact />
                                                </div>
                                                <span className="stage-zc">{opponent.library_size}</span>
                                            </div>
                                        </div>
                                        {commander && (
                                            <CommandZone x={pcx + 50} y={4}>
                                                {commanderCard(commander, opponent.seat, 52, 73)}
                                            </CommandZone>
                                        )}
                                        {under && (
                                            <span
                                                className="stage-chip stage-chip-alert"
                                                style={{ left: panel.x + panel.width - 150, top: 310 }}
                                            >
                                                Under attack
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
                                        {commander && (
                                            <CommandZone x={L.cx + 210} y={4}>
                                                {commanderCard(commander, opponent.seat, 60, 84)}
                                            </CommandZone>
                                        )}
                                        <OpponentHand
                                            cx={L.cx + 340}
                                            top={-26}
                                            count={opponent.hand_size}
                                            sleeveId={seatSleeve(opponent.seat)}
                                            seat={opponent.seat}
                                        />
                                        <SeatLabel
                                            x={L.cx + 410}
                                            y={18}
                                            name={opponent.name}
                                            lines={[`${bot ? 'Bot' : 'Player'} · ${opponent.hand_size} in hand`]}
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
                                height: Math.max(0, L.me.portraitTop - L.seam - 20),
                            }}
                        />
                        <SeatField
                            cards={me.battlefield}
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
                        size={pileCard}
                        seat={mySeat}
                        library={me.library_size}
                        graveyard={me.graveyard}
                        exile={me.exile.length}
                        sleeveId={sleeveId}
                        libraryTop={
                            me.library_top ? (
                                <div title="Top card of your library">
                                    <BoardCard
                                        card={me.library_top}
                                        zone={zoneOf(mySeat, 'library')}
                                        width={pileCard[0]}
                                        {...boardProps(me.library_top)}
                                        sleeveId={sleeveId}
                                    />
                                </div>
                            ) : undefined
                        }
                        onOpen={(zoneName) => setZone({ seat: mySeat, zone: zoneName })}
                    />
                </BoardPlane>

                <Portrait
                    cx={L.cx}
                    top={L.me.portraitTop}
                    size={80}
                    seat={mySeat}
                    name={playerName}
                    life={me.life}
                    tint={MY_TINT}
                    active={view.active_seat === mySeat}
                    art={me.command[0] ?? null}
                    bot={false}
                    icon={<AvatarMark id={avatarIcon} className="h-1/2 w-1/2" />}
                    targetable={targetOptionBySeat.has(mySeat)}
                    onTarget={() => targetSeat(mySeat)}
                    shaking={lifeShaking}
                />
                {activeEmote && (
                    <div className="stage-emote" style={{ left: L.cx, top: L.me.portraitTop - 44 }}>
                        {activeEmote}
                    </div>
                )}
                {incomingPower > 0 && (
                    <span
                        className="stage-chip stage-chip-alert"
                        style={{ left: L.cx + 44, top: L.me.portraitTop + 56 }}
                    >
                        {incomingPower} incoming
                    </span>
                )}
                <div className="stage-mana" style={{ left: L.me.zonesX, top: L.me.zonesY - 44 }}>
                    <FloatingMana manaPool={toManaPool(me.mana_pool)} />
                </div>
                {me.command[0] && (
                    <CommandZone x={L.me.commander.x} y={L.me.commander.y}>
                        {commanderCard(me.command[0], mySeat, L.me.commander.w, L.me.commander.h)}
                    </CommandZone>
                )}

                {hand.map((card, i) => {
                    const mid = (hand.length - 1) / 2;
                    const dy = (i - mid) * (i - mid) * 4;
                    return (
                        <div
                            key={card.id}
                            className="stage-hand-card"
                            data-raised={selectedId === card.id ? '' : undefined}
                            style={{
                                left: handLeft + i * handStep,
                                top: L.hand.top + dy,
                                zIndex: 30 + i,
                                transform: `rotate(${(i - mid) * 4}deg)`,
                                ['--raise' as string]: `${-(106 + dy)}px`,
                            }}
                            onMouseEnter={() => setHoveredCard(card)}
                            onMouseLeave={() => setHoveredCard((c) => (c?.id === card.id ? null : c))}
                        >
                            <BoardCard
                                card={card}
                                width={L.hand.width}
                                zone={zoneOf(mySeat, 'hand')}
                                {...boardProps(card)}
                                onTap={() => handTap(card)}
                                onDrop={(dropZone) => dropOnTable(card, dropZone)}
                                sleeveId={sleeveId}
                            />
                        </div>
                    );
                })}

                <LogChip x={L.log.x} y={L.log.y} lines={view.log ?? []} up={L.multi} />
                <StageMenu
                    x={L.settings.x}
                    y={L.settings.y}
                    live={live}
                    finished={finished}
                    busy={busy}
                    conceded={conceded}
                    viewerIsHost={viewerIsHost}
                    canCloseTable={canCloseTable}
                    realistic={wholeCards}
                    muted={muted}
                    autoPayMana={autoPayMana}
                    fullControl={{ on: fullControlOn, available: !!fullControlOption }}
                    onCloseTable={() => void closeTable()}
                    onConcede={() => void concede()}
                    onToggleMode={toggleCardStyle}
                    playmatLabel={playmat.name}
                    onNextPlaymat={nextPlaymat}
                    flatView={boardView === 'flat'}
                    onToggleView={toggleBoardView}
                    onToggleMute={toggleMute}
                    onToggleAutoPay={toggleAutoPayMana}
                    onToggleFullControl={() => fullControlOption && void choose(fullControlOption)}
                    onEmote={sendEmote}
                />
                {previewCard && !inspected && !peek && (
                    <CardPreview
                        x={L.preview.x}
                        y={L.preview.y}
                        w={L.preview.w}
                        h={L.preview.h}
                        card={
                            <ProxyCard
                                card={cardFromView(previewCard)}
                                sleeveId={seatSleeve(previewCard.controller_seat)}
                                size="lg"
                                interactive={false}
                                faceDown={hiddenFace(previewCard)}
                                counters={previewCard.counters.length}
                                className="!w-full"
                            />
                        }
                    />
                )}

                <StageStack
                    x={L.stack.x}
                    y={L.stack.y}
                    w={L.stack.w}
                    h={L.stack.h}
                    stack={view.stack}
                    mySeat={mySeat}
                    seatName={seatName}
                />
                {isTargetingPrompt && !choosingCards && targetSource && (
                    <div
                        data-floating-source="true"
                        className="stage-source"
                        style={{
                            left: view.stack.length > 0 ? L.stack.x - L.stack.w - 24 : L.stack.x,
                            top: L.stack.y + 28,
                            width: L.stack.w,
                            height: L.stack.h,
                        }}
                    >
                        <ProxyCard
                            key={targetSource.id}
                            card={cardFromView(targetSource)}
                            sleeveId={sleeveId}
                            size="lg"
                            interactive={false}
                            className="!w-full"
                        />
                    </div>
                )}

                {dockShown && (
                    <StageDock
                        x={L.dock.x}
                        bottom={L.dock.bottom}
                        prompt={prompt}
                        options={dockOptions}
                        status={dockHeading?.title ?? statusLine(view, mySeat, seatName)}
                        hint={dockHint}
                        turn={view.turn}
                        phase={view.phase}
                        myTurn={view.active_seat === mySeat}
                        stackSize={view.stack.length}
                        busy={busy}
                        stops={phaseStops}
                        onToggleStop={togglePhaseStop}
                        autoPass={autoPass}
                        onToggleAutoPass={() => setAutoPass((v) => !v)}
                        passTurnOption={plainOptions.find((option) => option.kind === 'pass_turn') ?? null}
                        attackReady={attackOptions.length}
                        attackAll={attackAll}
                        onToggleAttackAll={() => setAttackAll((on) => !on)}
                        onChoose={(option) => void choose(option)}
                        extra={
                            selectedId !== null ? (
                                <button type="button" className="stage-secondary" onClick={() => setSelection(null)}>
                                    Clear selection
                                </button>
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
                                    ? 'The engine stopped this match. Reload the page to restore it from the journal.'
                                    : 'You conceded. The rest of the table plays on without you.')}
                        </span>
                        {notice && (
                            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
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
                stack={view.stack}
                players={view.players}
                aiming={aiming}
                scale={stage.scale}
            />
            <TurnBanner turn={view.turn} activeSeat={view.active_seat} mySeat={mySeat} seatName={seatName} />
            <LifeFlash life={me.life} />
            <CombatBanner view={view} mySeat={mySeat} />
            <TableNotices view={view} mySeat={mySeat} />
            <TableFlourishes view={view} mySeat={mySeat} sleeveId={sleeveId} />
            {!finished && (
                <OpeningRoll
                    view={view}
                    mySeat={mySeat}
                    seatName={seatName}
                    busy={busy}
                    onChoose={(option) => void choose(option)}
                />
            )}
            {finished && <MatchResult view={view} mySeat={mySeat} conceded={conceded} seatName={seatName} />}

            {prompt && choosingCards && (
                <CardChoice
                    key={prompt.prompt_id}
                    prompt={prompt}
                    busy={busy}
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
                    title={`${seatName(zone.seat)} · ${zone.zone === 'graveyard' ? 'Graveyard' : 'Exile'}`}
                    cards={zoneCards}
                    onClose={() => setZone(null)}
                    onInspect={setInspected}
                />
            )}

            {peek && <CardPeek card={peek} />}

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
                    <b>Turn your device sideways</b>
                    <span>The table plays in landscape only. Rotate your phone or tablet to keep playing.</span>
                    <button type="button" className="sx-btn-s" onClick={() => navigate('/')}>
                        Back to lobby
                    </button>
                </div>
            )}
        </div>
    );
}

/** A zone's title on the mat, with its card count when the zone shows a list. */
function ZoneTitle({ label, count }: { label: string; count?: number }) {
    return (
        <div className="mb-1.5 flex items-center gap-2">
            <span className="zone-title">{label}</span>
            {count !== undefined && <span className="zone-count">{count}</span>}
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
}) {
    const playable = options.length > 0;
    return (
        <div
            onContextMenu={(e) => {
                e.preventDefault();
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
                counters={card.counters.length}
                playable={playable}
                selected={selected}
                title={card.name}
                onClick={onTap}
                onHold={onHold}
                onHoldEnd={onHoldEnd}
                onDetails={onDetails}
                onDrop={onDrop}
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

/** The card, large, while a finger holds it. It takes no pointer events, so a drag passes straight through it. */
function CardPeek({ card }: { card: CardView }) {
    return (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
            <ProxyCard
                card={cardFromView(card)}
                size="xl"
                interactive={false}
                faceDown={hiddenFace(card)}
                counters={card.counters.length}
                className="!w-[min(280px,64vw)]"
            />
        </div>
    );
}

/** The card with this engine id, wherever it sits on the table. */
function findCard(view: MatchView, id: number): CardView | null {
    for (const player of view.players) {
        for (const cards of [player.hand, player.battlefield, player.graveyard, player.exile, player.command]) {
            const found = cards.find((card) => card.id === id);
            if (found) return found;
        }
    }
    return null;
}

/** The label of the bar's main button: a single play reads as "Play card", several actions as a count. */
function playLabel(options: OptionView[]): string {
    if (options.length > 1) return `Actions (${options.length})`;
    return /^(Play|Cast)\b/.test(options[0].label) ? 'Play card' : options[0].label;
}

/** The blocker of "Block with X: which attacker?", as the engine words the follow-up prompt. */
function blockerNameFromTitle(title: string): string | null {
    const match = /^Block with (.+?): which attacker\?$/i.exec(title.trim());
    return match ? match[1] : null;
}

/** The one answer the top prompt bar raises: a confirm/keep, else the first answer that is not a refusal. */
function primaryPromptOption(options: OptionView[]): OptionView | null {
    const affirmative = options.find((option) =>
        ['confirm', 'keep', 'play_first', 'draw_first', 'cast', 'play_land', 'activate'].includes(option.kind),
    );
    if (affirmative) return affirmative;
    return (
        options.find(
            (option) => !['decline', 'mulligan', 'pass', 'pass_turn', 'no_attack', 'no_block'].includes(option.kind),
        ) ?? null
    );
}

function ZoneViewer({
    title,
    cards,
    onClose,
    onInspect,
}: {
    title: string;
    cards: CardView[];
    onClose: () => void;
    onInspect: (card: CardView) => void;
}) {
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
                    title="Close"
                >
                    <X className="h-4 w-4" />
                </button>
                <h2 className="section-title mb-4">{title}</h2>
                <div className="flex max-h-[65vh] flex-wrap gap-3 overflow-y-auto">
                    {cards.length === 0 ? (
                        <p className="text-sm text-ink-muted">No cards in this zone.</p>
                    ) : (
                        cards.map((card) => (
                            <TableCard
                                key={card.id}
                                card={cardFromView(card)}
                                width={120}
                                title={card.name}
                                onClick={() => onInspect(card)}
                            />
                        ))
                    )}
                </div>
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
    const uniqueOptions = options.filter(
        (opt, idx, arr) => arr.findIndex((o) => o.kind === opt.kind && o.label === opt.label) === idx,
    );
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={card.name}
                onClick={(event) => event.stopPropagation()}
                className="relative flex max-h-[calc(100dvh-2rem)] flex-col items-center gap-5"
            >
                <button
                    type="button"
                    onClick={onClose}
                    autoFocus
                    aria-label="Close card"
                    className="absolute -top-3 -right-3 z-30 rounded border border-line-strong bg-surface-2 p-1.5 text-ink-muted shadow-lg hover:bg-surface-3 hover:text-ink"
                >
                    <X className="h-4 w-4" />
                </button>

                <ProxyCard
                    card={cardFromView(card)}
                    size="xl"
                    interactive={false}
                    faceDown={hiddenFace(card)}
                    counters={card.counters.length}
                    className="!w-[min(340px,80vw)]"
                />

                {uniqueOptions.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2">
                        {uniqueOptions.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(option)}
                                className="btn-primary rounded px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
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

function statusLine(view: MatchView, mySeat: number, seatName: (seat: number) => string): string {
    if (view.finished) return 'Game over';
    if (view.prompt) return view.prompt.title;
    if (view.status === 'running') return 'Forge is working…';
    // Forge names no active seat while the opening decisions run; the seats still owing one are not shown here.
    if (view.active_seat < 0) return 'Waiting for the other players';
    if (view.active_seat === mySeat) return 'Your turn';
    return `${seatName(view.active_seat)} is playing`;
}
