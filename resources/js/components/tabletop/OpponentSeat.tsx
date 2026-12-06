import React from 'react';
import { Bot, Heart, Layers, Skull, CircleDashed, UserRound } from 'lucide-react';
import { cardFromView, isLandView } from '../../lib/matchView';
import { zoneOf } from '../../lib/tableMotion';
import { useShortTable } from '../../lib/useShortTable';
import type { CardView, PlayerView } from '../../types/match';
import { SleeveBack, SleeveStack } from '../SleeveBack';
import { LifeChange } from './TableCues';
import { TableCard } from './TableCard';

interface OpponentSeatProps {
    player: PlayerView;
    /** True when the Forge bot holds this seat, false when another person does. */
    bot: boolean;
    active: boolean;
    phaseLabel: string;
    onInspect: (card: CardView) => void;
    onOpenZone: (seat: number, zone: 'graveyard' | 'exile') => void;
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
    active,
    phaseLabel,
    onInspect,
    onOpenZone,
}) => {
    const short = useShortTable();
    const lands = player.battlefield.filter(isLandView);
    const nonLands = player.battlefield.filter((view) => !isLandView(view));
    const topGraveyard = player.graveyard[0];
    const commander = player.command[0];

    const renderPermanent = (view: CardView, width: number, zone: string) => (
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
            onClick={() => onInspect(view)}
        />
    );

    return (
        <div
            className={`arena-seat flex min-w-0 flex-col gap-2 p-3 transition ${
                active ? 'seat-active border-gold-deep' : 'border-line'
            }`}
        >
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
            <div className="flex items-end gap-2 text-[10px] text-ink-muted">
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
                                style={{ transform: `rotate(${(i - (arr.length - 1) / 2) * 6}deg)` }}
                            >
                                <SleeveBack compact />
                            </div>
                        ))}
                    </div>
                    <span>Hand {player.hand_size}</span>
                </div>
                <div className="flex flex-col items-center gap-0.5" title="Library" data-library-seat={player.seat}>
                    <div className="relative w-[34px]">
                        <SleeveStack count={player.library_size} />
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

            {/* Battlefield */}
            <div className="arena-seat-field flex flex-col gap-1.5 px-1 py-2">
                <div className="seat-creatures flex min-h-[84px] flex-wrap items-center gap-1.5">
                    {nonLands.length === 0 ? (
                        <span className="text-[10px] italic text-ink-faint">No creatures or other permanents</span>
                    ) : (
                        nonLands.map((view) => renderPermanent(view, short ? 46 : 58, zoneOf(player.seat, 'battlefield')))
                    )}
                </div>
                <div className="seat-lands flex min-h-[48px] items-center gap-1 border-t border-line pt-1.5">
                    <span className="mr-1 text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                        Lands {lands.length}
                    </span>
                    <div className="flex flex-wrap items-center">
                        {lands.map((view) => (
                            <div key={view.id} className="-ml-3 first:ml-0">
                                {renderPermanent(view, short ? 30 : 36, zoneOf(player.seat, 'lands'))}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
