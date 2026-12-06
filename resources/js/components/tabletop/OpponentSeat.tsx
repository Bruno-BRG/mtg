import React from 'react';
import { Bot, Heart, Layers, Skull, CircleDashed, UserRound } from 'lucide-react';
import { cardFromView } from '../../lib/matchView';
import { zoneOf } from '../../lib/tableMotion';
import { useShortTable } from '../../lib/useShortTable';
import type { CardView, PlayerView } from '../../types/match';
import { SleeveBack, SleeveStack } from '../SleeveBack';
import { Battlefield, type CombatRole } from './Battlefield';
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
    onOpenZone: (seat: number, zone: 'graveyard' | 'exile') => void;
    /** Every permanent fighting in the combat under way, with its part in it. */
    combat: Map<number, CombatRole>;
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
    onOpenZone,
    combat,
}) => {
    const short = useShortTable();
    const topGraveyard = player.graveyard[0];
    const commander = player.command[0];

    const renderPermanent = (view: CardView, width: number, zone: string, role?: CombatRole) => (
        <TableCard
            key={view.id}
            card={cardFromView(view)}
            width={width}
            cardId={view.id}
            zone={zone}
            tapped={view.tapped}
            faceDown={view.face_down}
            counters={view.counters.length}
            title={view.name}
            combat={role}
            onClick={() => onInspect(view)}
        />
    );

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
                    <div className="flex items-center gap-2">
                        <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-line bg-void"
                            style={{ boxShadow: 'inset 0 0 0 1px #52525b88' }}
                        >
                            {bot ? <Bot className="h-4 w-4 text-gold" /> : <UserRound className="h-4 w-4 text-gold" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-ink">{player.name}</p>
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
                            title={`Hand: ${player.hand_size}`}
                            data-hand-seat={player.seat}
                        >
                            <div className="seat-hand-fan flex h-[42px] items-end">
                                {Array.from({ length: Math.min(player.hand_size, 7) }).map((_, i, arr) => (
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
                            <span>Lib {player.library_size}</span>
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
