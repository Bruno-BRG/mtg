import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import {
    AlertTriangle,
    Archive,
    Ban,
    Flag,
    Heart,
    MessageCircle,
    Pin,
    PinOff,
    Shield,
    Skull,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';
import { ProxyCard } from '../../components/ProxyCard';
import { SleeveStack } from '../../components/SleeveBack';
import { ActionDock, type DockHeading } from '../../components/tabletop/ActionDock';
import { Battlefield, type CombatRole } from '../../components/tabletop/Battlefield';
import { CardChoice, needsCardChoice } from '../../components/tabletop/CardChoice';
import { NameSearch } from '../../components/tabletop/NameSearch';
import { KeywordBadges } from '../../components/tabletop/KeywordBadges';
import { LandTally } from '../../components/tabletop/LandTally';
import { FloatingMana, ManaPoolBar } from '../../components/tabletop/ManaPoolBar';
import { GameLog } from '../../components/tabletop/GameLog';
import { MatchResult } from '../../components/tabletop/MatchResult';
import { OpeningRoll } from '../../components/tabletop/OpeningRoll';
import { OptionButton } from '../../components/tabletop/OptionButton';
import { OptionLabel } from '../../components/tabletop/OptionLabel';
import { OpponentSeat } from '../../components/tabletop/OpponentSeat';
import { parseStopOption, PhaseBar, phaseStopId } from '../../components/tabletop/PhaseBar';
import { StackOverlay } from '../../components/tabletop/StackOverlay';
import { TableArrows, type AimingArrow } from '../../components/tabletop/TableArrows';
import { TableCard } from '../../components/tabletop/TableCard';
import { CombatBanner, LifeChange, LifeFlash, TableNotices, TurnBanner } from '../../components/tabletop/TableCues';
import { TableFlourishes } from '../../components/tabletop/TableFlourishes';
import { TableReadyRoom } from '../../components/tabletop/TableReadyRoom';
import { api, ApiError, errorMessage } from '../../lib/api';
import { readTableCardStyle, setTableCardStyle, type TableCardStyle } from '../../lib/cardStyle';
import { getPlaymat } from '../../lib/cosmetics';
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
    const [handPinned, setHandPinned] = useState(false);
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

    const mySeat = view.seat;
    const me = view.players.find((player) => player.seat === mySeat);
    const opponents = view.players.filter((player) => player.seat !== mySeat);
    const prompt = view.prompt;
    const optionsByCard = optionsForCard(prompt);
    const isTargetingPrompt = prompt?.kind === 'target' || prompt?.kind === 'choose_player';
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
    // Plain answers only: a card's actions sit on the card, a stop on the phase bar, and one pass button replaces
    // pass_turn. Full control and the table's switches live in the dock's gear menu.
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
            if (target?.closest('.arena-seat') || target?.closest('[data-seat-target]')) {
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

    /** Every permanent fighting in the combat under way, with its part in it. */
    const combat = combatRoles(view);
    /** A choice about cards the table does not show (a dig, a scry) or that places cards opens its own window. */
    const choosingCards = prompt?.searchable ? false : needsCardChoice(prompt, (id) => findCard(view, id) !== null);
    /** While something waits on the stack, the seat answers in the response window instead of the prompt bar. */
    const respondingToStack = prompt?.kind === 'priority' && view.stack.length > 0;
    /** Play or draw is answered on the opening roll screen, not in the prompt bar. */
    const choosingOpening = prompt?.kind === 'play_or_draw' && view.opening !== null;
    const seatName = (seat: number) => view.players.find((player) => player.seat === seat)?.name ?? `Seat ${seat}`;
    const playmat = getPlaymat(playmatId);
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
    // In my main phase with a land in hand but no land offered, the land drop is already used this turn.
    const landDropUsed =
        view.active_seat === mySeat &&
        view.phase.startsWith('MAIN') &&
        (me?.hand.some(isLandView) ?? false) &&
        !(prompt?.options.some((option) => option.kind === 'play_land') ?? false);
    const handHint =
        prompt?.kind === 'choose_card'
            ? 'Tap the card you choose'
            : landDropUsed
              ? 'Land already played this turn'
              : optionsByCard.size === 0
                ? phone
                    ? 'Hold a card to inspect'
                    : 'Right-click or hold a card to inspect'
                : twoTapHand
                  ? selectedInHand
                      ? phone
                          ? 'Tap again to play'
                          : 'Tap again to play · hold to inspect'
                      : phone
                        ? 'Tap to select'
                        : 'Tap to select, tap again to play · hold to inspect'
                  : 'Click or drag to play · right-click / hold to inspect';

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
        if (option.kind === 'cast' || option.kind === 'activate') {
            const source = option.card ?? (option.card_id !== null ? findCard(view, option.card_id) : null);
            if (source) setCastingCard(source);
        }
        setBusy(true);
        setNotice(null);
        try {
            const body = await api.post<{ match: MatchView }>(
                `/api/tables/${encodeURIComponent(table.code)}/match/choices`,
                {
                    revision: prompt.revision,
                    prompt_id: prompt.prompt_id,
                    option_id: option.id,
                },
            );
            apply(body.match);
            setInspected(null);
            setSelection(null);
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 409) {
                setNotice('The table moved on. Showing the latest decision.');
                await refetch();
            } else {
                setNotice(errorMessage(failure, 'That choice is not legal right now.'));
            }
        } finally {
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

    // The bottom-right action dock. On a phone it takes its own column, and the hand keeps to the left of it.
    const dockShown =
        !!prompt &&
        !choosingCards &&
        !respondingToStack &&
        !choosingOpening &&
        (prompt.kind === 'attackers' || prompt.kind === 'blockers' || prompt.kind === 'priority') &&
        (dockOptions.length > 0 || prompt.kind === 'blockers');
    // A short banner over the dock: who the fight is with, and what to click. The primary answer sits under it.
    const dockHeading: DockHeading | null =
        prompt?.kind === 'blockers'
            ? blockFollowUp
                ? {
                      title: `Block with ${blockerName ?? 'your creature'}`,
                      detail: 'Click an attacking creature',
                      tone: 'block',
                  }
                : {
                      title: 'Choose blockers',
                      detail: `${attackersFacingMe.length} attacker${
                          attackersFacingMe.length === 1 ? '' : 's'
                      } · ${blockedCount} assigned · click a creature, then an attacker`,
                      tone: 'block',
                  }
            : prompt?.kind === 'attackers'
              ? {
                    title: 'Declare attackers',
                    detail:
                        attackOptions.length === 0
                            ? 'Choose a creature to attack'
                            : `${attackOptions.length} ready to attack`,
                    tone: 'attack',
                }
              : null;

    return (
        <div
            ref={fieldRef}
            className="arena flex min-h-screen w-full flex-col text-ink md:h-dvh md:min-h-0 md:overflow-hidden"
            onPointerDown={(event) => {
                // A press on open table (not on a card or a panel) drops the current pick.
                if (selection && !(event.target as Element).closest('.table-card, .fixed')) setSelection(null);
            }}
            style={{
                ['--mat-base' as string]: playmat.base,
                ['--mat-ink' as string]: playmat.ink,
                ['--mat-art' as string]: playmatArtUrl(playmat.id),
            }}
        >
            <header className="arena-hud sticky top-0 z-40 flex items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-4">
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                    <Link
                        to="/"
                        className="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-3"
                    >
                        Lobby
                    </Link>
                    {viewerIsHost && (
                        <button
                            type="button"
                            onClick={() => void closeTable()}
                            disabled={!canCloseTable || busy}
                            title={canCloseTable ? 'Close this table' : 'Finish the match before you close this table'}
                            aria-label="Close table"
                            className="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-3 disabled:opacity-40"
                        >
                            <Archive className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Close table</span>
                        </button>
                    )}
                    <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                            <h1 className="min-w-0 truncate font-display text-base leading-tight text-ink sm:text-lg">
                                {table.name}
                            </h1>
                            <span className="hidden shrink-0 rounded border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-semibold capitalize text-gold sm:inline">
                                {table.format}
                            </span>
                        </div>
                        <p className="font-mono text-[10px] text-ink-muted max-sm:hidden">Code: {table.code}</p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface-1 px-2.5 py-1.5 text-xs sm:gap-2 sm:px-3">
                    {!finished && (
                        <button
                            type="button"
                            onClick={() => void concede()}
                            disabled={busy || conceded}
                            title={conceded ? 'You conceded this match' : 'Give up this match'}
                            aria-label="Concede match"
                            className="flex shrink-0 items-center gap-1.5 rounded border border-danger-deep/60 bg-surface-2 px-2 py-1 text-[11px] font-medium text-ink hover:bg-surface-3 disabled:opacity-40"
                        >
                            <Flag className="h-3.5 w-3.5 text-danger" />
                            <span className="hidden sm:inline">{conceded ? 'Conceded' : 'Concede'}</span>
                        </button>
                    )}
                    <span className="font-bold whitespace-nowrap text-gold">Turn {view.turn}</span>
                    <span className="text-ink-muted max-sm:hidden">{phaseLabel(view.phase)}</span>
                    <button
                        type="button"
                        onClick={cycleCardScale}
                        title="Change card size (Normal / Large / XL)"
                        className="rounded border border-line bg-surface-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted hover:border-gold/60 hover:bg-surface-3 hover:text-ink"
                    >
                        <span className="max-sm:hidden">Cards: </span>
                        {cardScale === 'xl' ? 'XL' : cardScale === 'large' ? 'Large' : 'Normal'}
                    </button>
                    <button
                        type="button"
                        onClick={toggleCardStyle}
                        aria-pressed={cardStyle === 'art'}
                        title={
                            cardStyle === 'art'
                                ? 'Show the whole card on the battlefield'
                                : 'Show only the art on the battlefield'
                        }
                        className="rounded border border-line bg-surface-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted hover:border-gold/60 hover:bg-surface-3 hover:text-ink"
                    >
                        <span className="max-sm:hidden">Style: </span>
                        {cardStyle === 'art' ? 'Art' : 'Full'}
                    </button>
                    <button
                        type="button"
                        onClick={toggleMute}
                        title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                        aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                        className="rounded border border-line bg-surface-2 p-1.5 text-ink-muted hover:bg-surface-3 hover:text-ink"
                    >
                        {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-gold" />}
                    </button>
                    {!finished && (
                        <span className="flex items-center gap-1.5 text-[10px] text-ink-faint">
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-gold' : 'animate-pulse bg-ink-faint'}`}
                            />
                            <span className="max-sm:sr-only">{live ? 'Live' : 'Reconnecting…'}</span>
                        </span>
                    )}
                </div>
            </header>

            {notice && (
                <div role="status" className="fixed top-16 left-1/2 z-50 -translate-x-1/2 px-4">
                    <div className="flex items-center gap-2.5 rounded-md border border-gold-deep bg-surface-1 px-4 py-2.5 text-xs font-medium text-ink shadow-2xl">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-gold" />
                        <span>{notice}</span>
                        <button
                            type="button"
                            onClick={() => setNotice(null)}
                            aria-label="Dismiss"
                            className="rounded p-1 text-ink-muted hover:bg-surface-3 hover:text-ink"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

            <div className="table-content flex flex-1 flex-col gap-3 px-4 py-3 pb-44 max-sm:px-2 max-sm:pb-60 sm:px-6 md:min-h-0 md:gap-2 md:overflow-y-auto md:py-2 md:pb-28">
                {conceded && !finished && (
                    <p
                        role="status"
                        className="rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-2.5 text-xs text-ink"
                    >
                        You conceded. The rest of the table plays on without you.
                    </p>
                )}

                {view.status === 'error' && (
                    <p
                        role="alert"
                        className="rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-2.5 text-xs text-ink"
                    >
                        The engine stopped this match. Reload the page to restore it from the journal.
                    </p>
                )}

                {prompt &&
                    !choosingCards &&
                    !prompt.searchable &&
                    !respondingToStack &&
                    !choosingOpening &&
                    prompt.kind !== 'priority' &&
                    prompt.kind !== 'attackers' &&
                    prompt.kind !== 'blockers' && (
                        <div className="prompt-bar relative z-50 flex flex-wrap items-center justify-between gap-3 rounded-md border border-gold-deep/60 bg-gold-dim px-4 py-2.5">
                            <div className="text-xs text-gold-soft">
                                <span className="font-semibold">{prompt.title}</span>
                                {prompt.kind === 'pay_mana' && (
                                    <span className="ml-2 text-ink-muted">
                                        Tap highlighted lands to pay, or press Space to auto pay.
                                    </span>
                                )}
                                {plainOptions.length === 0 && optionsByCard.size > 0 && (
                                    <span className="ml-2 text-ink-muted">
                                        {selectedId === null
                                            ? 'Tap a highlighted card to select it. Hold it for details.'
                                            : prompt?.kind === 'choose_card'
                                              ? 'Tap the selected card again to choose it. Hold it for details.'
                                              : 'Tap the selected card again to play it. Hold it for details.'}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {selectedId !== null && (
                                    <button
                                        type="button"
                                        onClick={() => setSelection(null)}
                                        className="rounded border border-line-strong bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3"
                                    >
                                        Clear selection
                                    </button>
                                )}
                                {plainOptions.map((option) => (
                                    <OptionButton
                                        key={option.id}
                                        option={option}
                                        emphasis={option === topBarPrimary ? 'primary' : 'secondary'}
                                        busy={busy}
                                        onClick={() => void choose(option)}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                {opponents.length > 0 && (
                    <div
                        className={`arena-pod md:min-h-0 md:flex-[4] md:grid-rows-[minmax(0,1fr)] ${
                            opponents.length > 1 ? 'arena-pod-multi' : ''
                        }`}
                    >
                        {opponents.map((opponent) => (
                            <OpponentSeat
                                key={opponent.seat}
                                player={opponent}
                                bot={seats.find((seat) => seat.seat === opponent.seat)?.is_bot ?? false}
                                sleeveId={seats.find((seat) => seat.seat === opponent.seat)?.sleeve ?? null}
                                active={view.active_seat === opponent.seat}
                                phaseLabel={phaseLabel(view.phase)}
                                onInspect={opponentCardAction}
                                onDetails={(card) => setInspected(card)}
                                onHover={setHoveredCard}
                                onHold={(card) => setPeek(card)}
                                onHoldEnd={() => setPeek(null)}
                                onOpenZone={(seat, zoneName) => setZone({ seat, zone: zoneName })}
                                combat={combat}
                                targetableSeat={targetOptionBySeat.has(opponent.seat)}
                                onTargetSeat={targetSeat}
                                targetableCardIds={targetableCardIds}
                                selectedTargetCardIds={new Set(pickedTargetIds)}
                                onTargetCard={targetCard}
                                optionCardIds={blockTargetIds}
                                onOptionCard={opponentCardAction}
                                cardStyle={cardStyle}
                            />
                        ))}
                    </div>
                )}

                <div className="arena-turn flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {view.players.map((player) => {
                            const isActive = view.active_seat === player.seat;
                            const isMe = player.seat === mySeat;
                            return (
                                <span
                                    key={player.seat}
                                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                                        isActive
                                            ? isMe
                                                ? 'border-gold bg-gold-dim font-semibold text-gold-soft shadow-[0_0_12px_rgba(217,178,106,0.35)]'
                                                : 'border-danger-deep bg-[#261217] font-semibold text-danger shadow-[0_0_12px_rgba(239,123,134,0.3)]'
                                            : 'border-line text-ink-muted'
                                    }`}
                                >
                                    {isActive && (
                                        <span
                                            className={`h-1.5 w-1.5 animate-pulse rounded-full ${
                                                isMe ? 'bg-gold' : 'bg-danger'
                                            }`}
                                        />
                                    )}
                                    {isMe ? 'You' : player.name}
                                </span>
                            );
                        })}
                    </div>
                    <PhaseBar
                        phase={view.phase}
                        myTurn={view.active_seat === mySeat}
                        stops={phaseStops}
                        onToggleStop={togglePhaseStop}
                    />
                    <span className="text-xs text-ink-muted">{statusLine(view, mySeat, seatName)}</span>
                </div>

                <div
                    className={`arena-player grid gap-4 p-1 transition md:min-h-0 md:flex-[7] md:grid-cols-[150px_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto] lg:flex-[5] lg:grid-cols-[180px_minmax(0,1fr)_188px] lg:grid-rows-[minmax(0,1fr)] ${
                        view.active_seat === mySeat ? 'arena-player-active' : ''
                    }`}
                >
                    <aside className="flex flex-col gap-2.5">
                        <div
                            data-seat-target={mySeat}
                            onClick={
                                targetOptionBySeat.has(mySeat)
                                    ? () => targetSeat(mySeat)
                                    : () => setEmoteOpen((o) => !o)
                            }
                            role="button"
                            tabIndex={0}
                            title={targetOptionBySeat.has(mySeat) ? `Target ${playerName}` : 'Click for quick emotes'}
                            className={`relative flex cursor-pointer items-center gap-2.5 rounded p-1 transition hover:bg-surface-2/60 ${
                                targetOptionBySeat.has(mySeat) ? 'targetable-ring bg-surface-2/80' : ''
                            }`}
                        >
                            {activeEmote && (
                                <div className="pointer-events-none absolute -top-9 left-0 z-40 rounded-full border border-gold/70 bg-surface-1 px-3 py-1 text-xs font-semibold text-gold-soft shadow-xl">
                                    {activeEmote}
                                </div>
                            )}
                            {emoteOpen && !targetOptionBySeat.has(mySeat) && (
                                <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute top-12 left-0 z-50 flex flex-wrap gap-1 rounded-lg border border-line-strong bg-surface-1 p-2 shadow-2xl w-[176px]"
                                >
                                    {['Hello!', 'Nice!', 'Thinking…', 'Oops', 'Good Game'].map((em) => (
                                        <button
                                            key={em}
                                            type="button"
                                            onClick={() => sendEmote(em)}
                                            className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-ink hover:border-gold hover:text-gold-soft"
                                        >
                                            {em}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <div
                                className="flex h-10 w-10 items-center justify-center rounded border border-line bg-void text-lg"
                                style={{ boxShadow: 'inset 0 0 0 1px #52525b88' }}
                            >
                                <AvatarMark id={avatarIcon} className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <p className="truncate text-sm font-semibold text-ink">{playerName}</p>
                                    {view.active_seat === mySeat && (
                                        <span className="turn-badge-mine shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                                            Your Turn
                                        </span>
                                    )}
                                </div>
                                <p className="text-[10px] text-ink-faint">
                                    Hand {me.hand_size} · Library {me.library_size}
                                </p>
                            </div>
                        </div>
                        <LandTally cards={me.battlefield} />
                        {/* The full pool bar is for wide desktops; everywhere else the floating mana shows here. */}
                        <FloatingMana manaPool={toManaPool(me.mana_pool)} className={short ? '' : 'lg:hidden'} />
                        <div
                            className={`relative rounded border border-line bg-void p-2 transition ${
                                lifeShaking ? 'life-hit-shake' : ''
                            }`}
                        >
                            <LifeChange life={me.life} />
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Life</span>
                                <span className="flex items-center gap-1.5 font-display text-2xl text-ink tabular-nums">
                                    <Heart className="h-4 w-4 fill-danger text-danger" />
                                    {me.life}
                                </span>
                            </div>
                            {incomingPower > 0 && (
                                <p className="mt-1 text-right text-[10px] font-bold text-danger tabular-nums">
                                    {incomingPower} incoming
                                </p>
                            )}
                        </div>
                        {/* Tall on purpose: on a tablet in portrait it would push the whole table below the fold. */}
                        {!short && (
                            <div className="hidden lg:block">
                                <ManaPoolBar manaPool={toManaPool(me.mana_pool)} />
                            </div>
                        )}
                    </aside>

                    <section
                        className="arena-field arena-lane flex min-h-[220px] min-w-0 flex-col p-2 md:min-h-0"
                        data-drop-zone="battlefield"
                    >
                        <div className="flex items-center justify-between gap-2 px-1">
                            <ZoneTitle label="Your battlefield" count={me.battlefield.length} />
                        </div>
                        <Battlefield
                            cards={me.battlefield}
                            side="near"
                            front={
                                short
                                    ? [Math.round(56 * scaleFactor), Math.round(132 * scaleFactor)]
                                    : [Math.round(64 * scaleFactor), Math.round(160 * scaleFactor)]
                            }
                            back={
                                short
                                    ? [Math.round(40 * scaleFactor), Math.round(92 * scaleFactor)]
                                    : [Math.round(48 * scaleFactor), Math.round(108 * scaleFactor)]
                            }
                            combat={combat}
                            art={cardStyle === 'art'}
                            actionable={(card) => (optionsByCard.get(card.id)?.length ?? 0) > 0}
                            empty="Nothing on your battlefield yet. Drag a card here to play it."
                            className="flex-1 pt-1 pb-7"
                            renderCard={(card, width, row, role) => {
                                const canAttack =
                                    prompt?.kind === 'attackers' &&
                                    (optionsByCard.get(card.id)?.some((o) => o.kind === 'attack') ?? false);
                                const canBlock = potentialBlockerIds.has(card.id);
                                const isTarget = targetableCardIds.has(card.id);
                                const isPickedTarget = pickedTargetIds.includes(card.id);
                                const blockOpt = canBlock
                                    ? (optionsByCard.get(card.id) ?? []).find((o) => o.kind === 'block')
                                    : undefined;
                                const cardProps = boardProps(card);
                                return (
                                    <div
                                        onPointerDown={
                                            canAttack
                                                ? (e) => startAttackDrag(card, e)
                                                : blockOpt
                                                  ? (e) => startBlockDrag(blockOpt, e)
                                                  : undefined
                                        }
                                        onMouseEnter={() => setHoveredCard(card)}
                                        onMouseLeave={() => setHoveredCard((c) => (c?.id === card.id ? null : c))}
                                        className={
                                            isPickedTarget
                                                ? 'targeted-reticle relative rounded'
                                                : isTarget
                                                  ? 'targetable-ring relative rounded'
                                                  : canAttack
                                                    ? 'attacker-ready-ring relative rounded'
                                                    : canBlock
                                                      ? 'blocker-ready-ring relative rounded'
                                                      : 'relative'
                                        }
                                    >
                                        <BoardCard
                                            card={card}
                                            width={width}
                                            zone={zoneOf(
                                                mySeat,
                                                row === 'front' ? 'creatures' : isLandView(card) ? 'lands' : 'other',
                                            )}
                                            combat={role}
                                            {...cardProps}
                                            onTap={canBlock ? () => blockWith(card) : cardProps.onTap}
                                            sleeveId={sleeveId}
                                            styleMode={cardStyle}
                                        />
                                        {canBlock && (
                                            <span className="blocker-ready-badge" title="Can block" aria-hidden="true">
                                                <Shield className="h-3 w-3" />
                                            </span>
                                        )}
                                        <KeywordBadges card={card} stats={cardStyle !== 'art'} />
                                    </div>
                                );
                            }}
                        />
                    </section>

                    <aside className="grid grid-cols-2 content-start gap-2.5 text-[10px] text-ink-muted md:col-span-2 md:grid-cols-4 lg:col-span-1 lg:grid-cols-2">
                        <div className="flex flex-col items-center gap-1.5">
                            <span className="zone-title">Library</span>
                            {me.library_top ? (
                                // An effect lets you look at the top card (Muad'Dib, Courser of Kruphix): it lies face up.
                                <div data-library-seat={mySeat} title="Top card of your library">
                                    <BoardCard
                                        card={me.library_top}
                                        zone={zoneOf(mySeat, 'library')}
                                        width={short ? 60 : 74}
                                        {...boardProps(me.library_top)}
                                        sleeveId={sleeveId}
                                    />
                                </div>
                            ) : (
                                <div className="zone-card w-[74px]" data-library-seat={mySeat}>
                                    <SleeveStack sleeveId={sleeveId} count={me.library_size} />
                                </div>
                            )}
                            <span className="zone-count">
                                {me.library_size}
                                {me.library_top && ' · top shown'}
                            </span>
                        </div>

                        <div className="flex flex-col items-center gap-1.5">
                            <span className="zone-title">Command</span>
                            {me.command[0] ? (
                                <BoardCard
                                    card={me.command[0]}
                                    zone={zoneOf(mySeat, 'command')}
                                    width={short ? 60 : 74}
                                    {...boardProps(me.command[0])}
                                    sleeveId={sleeveId}
                                />
                            ) : (
                                <div className="zone-card flex aspect-[5/7] w-[74px]items-center justify-center rounded border border-dashed border-line bg-void text-center text-ink-faint">
                                    None
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => setZone({ seat: mySeat, zone: 'graveyard' })}
                            className="flex flex-col items-center gap-1.5 rounded p-0.5 hover:text-ink"
                        >
                            <span className="zone-title">Graveyard</span>
                            {me.graveyard[0] ? (
                                <TableCard
                                    card={cardFromView(me.graveyard[0])}
                                    width={short ? 60 : 74}
                                    cardId={me.graveyard[0].id}
                                    zone={zoneOf(mySeat, 'graveyard')}
                                />
                            ) : (
                                <div className="zone-card flex aspect-[5/7] w-[74px]items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Skull className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                            <span className="zone-count">{me.graveyard.length}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setZone({ seat: mySeat, zone: 'exile' })}
                            className="flex flex-col items-center gap-1.5 rounded p-0.5 hover:text-ink"
                        >
                            <span className="zone-title">Exile</span>
                            {me.exile[0] ? (
                                <TableCard
                                    card={cardFromView(me.exile[0])}
                                    width={short ? 60 : 74}
                                    cardId={me.exile[0].id}
                                    zone={zoneOf(mySeat, 'exile')}
                                />
                            ) : (
                                <div className="zone-card flex aspect-[5/7] w-[74px]items-center justify-center rounded border border-dashed border-line bg-void">
                                    <Ban className="h-4 w-4 text-ink-faint" />
                                </div>
                            )}
                            <span className="zone-count">{me.exile.length}</span>
                        </button>
                    </aside>
                </div>
            </div>

            <div
                className={`arena-hand pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 max-sm:px-1 ${
                    dockShown ? 'max-sm:right-[122px]' : ''
                }`}
            >
                <div
                    className={`pointer-events-auto max-w-full rounded-t-md px-4 pt-1 transition-transform duration-300 ease-out ${
                        handPinned || selectedInHand ? 'translate-y-0' : 'translate-y-[52%] [&:hover]:translate-y-0'
                    }`}
                >
                    <div className="mb-1 flex items-center justify-center">
                        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1 px-3 py-1 text-[11px] text-ink shadow-lg">
                            <span className="font-semibold text-gold-soft">Hand ({me.hand.length})</span>
                            <span className="whitespace-nowrap text-[10px] text-ink-muted">{handHint}</span>
                            <button
                                type="button"
                                onClick={() => setHandPinned((pinned) => !pinned)}
                                title={handPinned ? 'Unpin hand' : 'Keep hand raised'}
                                className={`rounded p-1 ${handPinned ? 'bg-gold text-gold-ink' : 'text-ink-muted hover:text-ink'}`}
                            >
                                {handPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                            </button>
                        </div>
                    </div>
                    <div className="hand-row -mt-4 flex min-h-[168px] items-end justify-start overflow-x-auto px-4 pt-8 pb-4 sm:justify-center">
                        {me.hand.length === 0 ? (
                            <p className="my-auto rounded border border-line bg-surface-1 px-4 py-1.5 text-xs text-ink-muted">
                                Your hand is empty.
                            </p>
                        ) : (
                            me.hand.map((card, idx) => {
                                const mid = (me.hand.length - 1) / 2;
                                const angle = (idx - mid) * (me.hand.length > 9 ? 1.6 : 2.4);
                                const drop = Math.abs(idx - mid) * (me.hand.length > 9 ? 2 : 3.5);
                                return (
                                    <div
                                        key={card.id}
                                        className={`hand-slot relative shrink-0 ${
                                            me.hand.length > 8
                                                ? '-ml-8 first:ml-0'
                                                : me.hand.length > 5
                                                  ? '-ml-4 first:ml-0'
                                                  : 'mx-1'
                                        }`}
                                        style={{
                                            ['--fan' as string]: `rotate(${angle}deg) translateY(${drop}px)`,
                                        }}
                                    >
                                        <BoardCard
                                            card={card}
                                            width={handCardWidth}
                                            zone={zoneOf(mySeat, 'hand')}
                                            {...boardProps(card)}
                                            onTap={() => handTap(card)}
                                            onDrop={(zone) => dropOnTable(card, zone)}
                                            sleeveId={sleeveId}
                                        />
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* MTG Arena-style bottom-right action dock: one primary answer, the rest by kind, switches in its gear */}
            {dockShown && prompt && (
                <ActionDock
                    prompt={prompt}
                    options={dockOptions}
                    heading={dockHeading}
                    busy={busy}
                    autoPass={autoPass}
                    autoPayMana={autoPayMana}
                    fullControlOn={fullControlOn}
                    fullControlOption={fullControlOption ?? null}
                    attackAll={attackAll}
                    attackReady={attackOptions.length}
                    onChoose={(option) => void choose(option)}
                    onToggleAutoPass={() => setAutoPass((v) => !v)}
                    onToggleAutoPay={toggleAutoPayMana}
                    onToggleAttackAll={() => setAttackAll((on) => !on)}
                />
            )}

            {resolveFlash && (
                <div
                    aria-hidden="true"
                    className="spell-resolve-flash pointer-events-none fixed top-1/2 left-1/2 z-40 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-gold/70 bg-gold/10"
                />
            )}

            <TurnBanner turn={view.turn} activeSeat={view.active_seat} mySeat={mySeat} seatName={seatName} />
            <LifeFlash life={me.life} />
            <CombatBanner view={view} mySeat={mySeat} />
            <TableNotices view={view} mySeat={mySeat} />
            <TableFlourishes view={view} mySeat={mySeat} sleeveId={sleeveId} />
            {isTargetingPrompt && !choosingCards && castingCard && (
                <div
                    data-floating-source="true"
                    className="pointer-events-none fixed bottom-28 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-sky-400/70 bg-surface-1/90 p-1.5 shadow-[0_0_32px_rgba(56,189,248,0.55)] pointer-fine:backdrop-blur-sm"
                >
                    <ProxyCard
                        card={cardFromView(castingCard)}
                        sleeveId={sleeveId}
                        size="sm"
                        interactive={false}
                        className="!w-[116px]"
                    />
                </div>
            )}
            <TableArrows combat={view.combat} stack={view.stack} players={view.players} aiming={aiming} />
            <GameLog lines={view.log ?? []} />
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
            <StackOverlay
                stack={view.stack}
                sleeveId={sleeveId}
                seatName={seatName}
                prompt={respondingToStack ? prompt : null}
                waitingSeat={view.waiting_seat ?? null}
                mySeat={mySeat}
                busy={busy}
                onChoose={(option) => void choose(option)}
                autoCollapse={isTargetingPrompt}
            />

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

            {hoveredCard && !inspected && !peek && (
                <div className="pointer-events-none fixed top-20 left-4 z-40 hidden lg:block">
                    <div className="rounded-lg border border-gold/40 bg-surface-1/95 p-1.5 shadow-2xl pointer-fine:backdrop-blur-sm">
                        <ProxyCard
                            card={cardFromView(hoveredCard)}
                            sleeveId={sleeveId}
                            size="lg"
                            interactive={false}
                            faceDown={hiddenFace(hoveredCard)}
                            counters={hoveredCard.counters.length}
                            className={
                                cardScale === 'xl' ? '!w-[300px]' : cardScale === 'large' ? '!w-[264px]' : '!w-[224px]'
                            }
                        />
                    </div>
                </div>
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
