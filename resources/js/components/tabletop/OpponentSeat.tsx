import React from 'react';
import { Bot, Heart, Layers, Skull, CircleDashed, UserRound } from 'lucide-react';
import type { TableCardStyle } from '../../lib/cardStyle';
import { cardFromView, hiddenFace } from '../../lib/matchView';
import { plusCounters } from '../../lib/counters';
import { zoneOf } from '../../lib/tableMotion';
import { useShortTable } from '../../lib/useShortTable';
import type { CardView, PlayerView } from '../../types/match';
import { SleeveBack, SleeveStack } from '../SleeveBack';
import { Battlefield, type CombatRole } from './Battlefield';
import { KeywordBadges } from './KeywordBadges';
import { heldByFinger } from '../../lib/useCoarsePointer';
import { LandTally } from './LandTally';
import { LifeChange } from './TableCues';
import { TableCard } from './TableCard';

interface OpponentSeatProps {
    player: PlayerView;
    /** True when a bot holds this seat, false when another person does. */
    bot: boolean;
    /** The sleeve on the seat's cards: the bot's own, or the deck's. */
    sleeveId?: string | null;
    active: boolean;
    phaseLabel: string;
    onInspect: (card: CardView) => void;
    /** Right-click on a permanent: always the details, never an answer to the prompt. */
    onDetails?: (card: CardView) => void;
    onHover?: (card: CardView | null) => void;
    onHold?: (card: CardView) => void;
    onHoldEnd?: () => void;
    onOpenZone: (seat: number, zone: 'graveyard' | 'exile') => void;
    /** Every permanent fighting in the combat under way, with its part in it. */
    combat: Map<number, CombatRole>;
    /** True when this opponent is a legal target for the current prompt. */
    targetableSeat?: boolean;
    /** Called when the player clicks this opponent as a target. */
    onTargetSeat?: (seat: number) => void;
    /** Card ids on this opponent's board that can be targeted right now. */
    targetableCardIds?: Set<number>;
    /** Card ids on this opponent's board that the prompt offers an answer for, such as an attacker to block. */
    optionCardIds?: Set<number>;
    /** Called when the player clicks one of those cards to give its answer. */
    onOptionCard?: (card: CardView) => void;
    /** Card ids on this opponent's board that are currently selected/locked as a target. */
    selectedTargetCardIds?: Set<number>;
    /** Called when the player clicks a targetable opponent card. */
    onTargetCard?: (card: CardView) => void;
    /** How this seat's battlefield permanents are drawn. */
    cardStyle?: TableCardStyle;
}

function Counter({ icon, value, tone, title }: { icon: React.ReactNode; value: number; tone: string; title: string }) {
    return (
        <div className="flex items-center rounded border border-line bg-void text-[11px]" title={title}>
            <span className={`flex items-center gap-1 px-1.5 py-0.5 font-bold tabular-nums ${tone}`}>
                {icon}
                {value}
            </span>
        </div>
    );
}

export const OpponentSeat: React.FC<OpponentSeatProps> = ({
    player,
    bot,
    sleeveId,
    active,
    phaseLabel,
    onInspect,
    onDetails,
    onHover,
    onHold,
    onHoldEnd,
    onOpenZone,
    combat,
    targetableSeat = false,
    onTargetSeat,
    targetableCardIds,
    optionCardIds,
    onOptionCard,
    selectedTargetCardIds,
    onTargetCard,
    cardStyle = 'full',
}) => {
    const short = useShortTable();
    const topGraveyard = player.graveyard[0];
    const commander = player.command[0];

    const renderPermanent = (view: CardView, width: number, zone: string, role?: CombatRole) => {
        const isTargetable = targetableCardIds?.has(view.id) ?? false;
        const isSelectedTarget = selectedTargetCardIds?.has(view.id) ?? false;
        // A blocker waiting for its attacker: the card is an answer to give, not just something to look at.
        const givesAnswer = optionCardIds?.has(view.id) ?? false;
        return (
            <div
                key={view.id}
                onMouseEnter={onHover ? () => onHover(view) : undefined}
                onMouseLeave={onHover ? () => onHover(null) : undefined}
                onContextMenu={(e) => {
                    e.preventDefault();
                    if (heldByFinger(e)) return;
                    (onDetails ?? onInspect)(view);
                }}
                className={
                    isSelectedTarget
                        ? 'targeted-reticle relative rounded'
                        : isTargetable
                          ? 'targetable-ring relative rounded'
                          : givesAnswer
                            ? 'block-target-ring relative rounded'
                            : 'relative'
                }
            >
                <TableCard
                    card={cardFromView(view)}
                    width={width}
                    cardId={view.id}
                    zone={zone}
                    tapped={view.tapped}
                    faceDown={hiddenFace(view)}
                    counters={plusCounters(view.counters)}
                    title={isTargetable ? `Target ${view.name}` : givesAnswer ? `Block ${view.name}` : view.name}
                    combat={role}
                    summoningSick={view.summoning_sick}
                    playable={isTargetable}
                    styleMode={cardStyle}
                    onClick={() =>
                        isTargetable && onTargetCard
                            ? onTargetCard(view)
                            : givesAnswer && onOptionCard
                              ? onOptionCard(view)
                              : onInspect(view)
                    }
                    onHold={onHold ? () => onHold(view) : undefined}
                    onHoldEnd={onHoldEnd}
                />
                <KeywordBadges card={view} stats={cardStyle !== 'art'} />
                {isSelectedTarget && (
                    <span className="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 rounded-full bg-amber-300 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-void shadow">
                        Targeted
                    </span>
                )}
            </div>
        );
    };

    return (
        <div
            className={`arena-seat @container flex min-h-0 min-w-0 flex-col p-3 transition ${
                active ? 'seat-active border-gold-deep' : 'border-line'
            }`}
        >
            {/* A wide seat keeps its name and zones in a rail at the side, so the cards get the full height. */}
            <div className="flex min-h-0 flex-1 flex-col gap-2 @2xl:flex-row @2xl:gap-3">
                <div className="flex shrink-0 flex-col gap-2 @2xl:w-[188px]">
                    {/* Identity and life */}
                    <div
                        data-seat-target={player.seat}
                        onClick={targetableSeat && onTargetSeat ? () => onTargetSeat(player.seat) : undefined}
                        role={targetableSeat ? 'button' : undefined}
                        tabIndex={targetableSeat ? 0 : undefined}
                        className={`flex items-center gap-2 rounded p-1 transition ${
                            targetableSeat ? 'targetable-ring bg-surface-2/80' : ''
                        }`}
                        title={targetableSeat ? `Target ${player.name}` : undefined}
                    >
                        <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-line bg-void"
                            style={{ boxShadow: 'inset 0 0 0 1px #52525b88' }}
                        >
                            {bot ? <Bot className="h-4 w-4 text-gold" /> : <UserRound className="h-4 w-4 text-gold" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <p className="truncate text-xs font-semibold text-ink">{player.name}</p>
                                {active && (
                                    <span className="turn-badge-opp shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                                        Turn
                                    </span>
                                )}
                            </div>
                            <p className="truncate text-[10px] text-ink-faint">
                                {active ? `Playing · ${phaseLabel}` : 'Waiting'}
                            </p>
                        </div>
                        <div className="relative">
                            <Counter
                                icon={<Heart className="h-3 w-3 fill-danger text-danger" />}
                                value={player.life}
                                tone="text-ink"
                                title="Life"
                            />
                            <LifeChange life={player.life} />
                        </div>
                    </div>

                    {/* Zones */}
                    <div className="flex flex-wrap items-end gap-2 text-[10px] text-ink-muted">
                        <div
                            className="flex flex-col items-center gap-0.5"
                            title={
                                player.hand.length > 0
                                    ? `Hand: ${player.hand_size}, revealed`
                                    : `Hand: ${player.hand_size}`
                            }
                            data-hand-seat={player.seat}
                        >
                            <div className="seat-hand-fan flex h-[42px] items-end">
                                {player.hand.length > 0
                                    ? // An effect lets this seat see the hand (Telepathy): show the cards themselves.
                                      player.hand.map((view, i, arr) => (
                                          <div
                                              key={view.id}
                                              className="-ml-4 w-[26px] first:ml-0"
                                              style={{
                                                  transform: `rotate(${(i - (arr.length - 1) / 2) * 6}deg)`,
                                              }}
                                              onMouseEnter={onHover ? () => onHover(view) : undefined}
                                              onMouseLeave={onHover ? () => onHover(null) : undefined}
                                          >
                                              <TableCard
                                                  card={cardFromView(view)}
                                                  width={26}
                                                  cardId={view.id}
                                                  zone={zoneOf(player.seat, 'hand')}
                                                  title={view.name}
                                                  onClick={() => onInspect(view)}
                                              />
                                          </div>
                                      ))
                                    : Array.from({ length: Math.min(player.hand_size, 7) }).map((_, i, arr) => (
                                          <div
                                              key={i}
                                              className="-ml-4 w-[26px] first:ml-0"
                                              style={{
                                                  transform: `rotate(${(i - (arr.length - 1) / 2) * 6}deg)`,
                                              }}
                                          >
                                              <SleeveBack sleeveId={sleeveId} compact />
                                          </div>
                                      ))}
                            </div>
                            <span>Hand {player.hand_size}</span>
                        </div>
                        <div
                            className="flex flex-col items-center gap-0.5"
                            title="Library"
                            data-library-seat={player.seat}
                        >
                            <div className="relative w-[34px]">
                                <SleeveStack sleeveId={sleeveId} count={player.library_size} />
                                <Layers className="absolute inset-0 m-auto h-3 w-3 text-ink drop-shadow" />
                            </div>
                            <span className={player.library_size === 0 ? 'font-semibold text-danger' : undefined}>
                                {player.library_size === 0 ? 'Lib empty' : `Lib ${player.library_size}`}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => onOpenZone(player.seat, 'graveyard')}
                            className="flex flex-col items-center gap-0.5 hover:text-ink"
                            title="Graveyard"
                        >
                            <div className="flex aspect-[5/7] w-[30px] items-center justify-center overflow-hidden rounded border border-line bg-void">
                                {topGraveyard ? (
                                    <TableCard
                                        card={cardFromView(topGraveyard)}
                                        width={30}
                                        cardId={topGraveyard.id}
                                        zone={zoneOf(player.seat, 'graveyard')}
                                    />
                                ) : (
                                    <Skull className="h-3 w-3 text-ink-faint" />
                                )}
                            </div>
                            <span>GY {player.graveyard.length}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onOpenZone(player.seat, 'exile')}
                            className="flex flex-col items-center gap-0.5 hover:text-ink"
                            title="Exile"
                        >
                            <div className="flex aspect-[5/7] w-[30px] items-center justify-center rounded border border-dashed border-line bg-void">
                                <CircleDashed className="h-3 w-3 text-gold-soft" />
                            </div>
                            <span>Exile {player.exile.length}</span>
                        </button>
                        {commander && (
                            <div className="ml-auto flex flex-col items-center gap-0.5" title="Command zone">
                                <TableCard
                                    card={cardFromView(commander)}
                                    width={34}
                                    cardId={commander.id}
                                    zone={zoneOf(player.seat, 'command')}
                                    onClick={() => onInspect(commander)}
                                />
                                <span className="text-gold-soft">Cmd</span>
                            </div>
                        )}
                    </div>
                    <LandTally cards={player.battlefield} pool={player.mana_pool} />
                </div>

                {/* Battlefield: lands at the far edge, creatures toward the middle of the table */}
                <Battlefield
                    cards={player.battlefield}
                    side="far"
                    front={short ? [40, 96] : [48, 118]}
                    back={short ? [30, 64] : [36, 80]}
                    combat={combat}
                    art={cardStyle === 'art'}
                    empty="No permanents yet"
                    className="arena-seat-field min-w-0 flex-1 px-1 py-1.5"
                    renderCard={(view, width, row, role) =>
                        renderPermanent(
                            view,
                            width,
                            zoneOf(player.seat, row === 'front' ? 'battlefield' : 'lands'),
                            role,
                        )
                    }
                />
            </div>
        </div>
    );
};
