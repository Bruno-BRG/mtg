import React from 'react';
import { Bot, Crown, Heart, Layers, Skull, Sparkles, Swords } from 'lucide-react';
import { getAvatar } from '../../lib/cosmetics';
import { availableMana, botCard, type BotPermanent, type OpponentState } from '../../lib/botEngine';
import type { Card, CardFinish } from '../../types/mtg';
import { SleeveBack } from '../SleeveBack';
import { TableCard } from './TableCard';

interface OpponentSeatProps {
    opponent: OpponentState;
    active: boolean;
    phaseLabel: string;
    commanderTaxStep: number;
    seatNames: Record<string, string>;
    targetingActive?: boolean;
    isAttackTarget?: boolean;
    onTargetPermanent?: (opponentId: string, permUid: string) => void;
    onAdjustLife?: (opponentId: string, delta: number) => void;
    onAdjustPoison?: (opponentId: string, delta: number) => void;
    onOpenZone: (opponentId: string, zone: 'graveyard' | 'exile') => void;
    onInspectCard: (card: Card, finish?: CardFinish) => void;
}

function Counter({
    icon,
    value,
    tone,
    title,
    onMinus,
    onPlus,
}: {
    icon: React.ReactNode;
    value: number;
    tone: string;
    title: string;
    onMinus?: () => void;
    onPlus?: () => void;
}) {
    return (
        <div className="flex items-center rounded border border-line bg-void text-[11px]" title={title}>
            {onMinus && (
                <button type="button" onClick={onMinus} className="px-1.5 py-0.5 text-ink-muted hover:text-ink">
                    −
                </button>
            )}
            <span className={`flex items-center gap-1 px-0.5 font-bold tabular-nums ${tone}`}>
                {icon}
                {value}
            </span>
            {onPlus && (
                <button type="button" onClick={onPlus} className="px-1.5 py-0.5 text-ink-muted hover:text-ink">
                    +
                </button>
            )}
        </div>
    );
}

export const OpponentSeat: React.FC<OpponentSeatProps> = ({
    opponent,
    active,
    phaseLabel,
    commanderTaxStep,
    seatNames,
    targetingActive = false,
    isAttackTarget = false,
    onTargetPermanent,
    onAdjustLife,
    onAdjustPoison,
    onOpenZone,
    onInspectCard,
}) => {
    const avatar = getAvatar(opponent.avatarIcon);
    const isLand = (p: BotPermanent) => botCard(p.key).type_line.toLowerCase().includes('land');
    const lands = opponent.battlefield.filter(isLand);
    const nonLands = opponent.battlefield.filter((p) => !isLand(p));
    const commander = opponent.command[0];
    const tax = opponent.commanderCasts * commanderTaxStep;
    const topGraveyard = opponent.graveyard[0];
    const damageEntries = Object.entries(opponent.commanderDamage).filter(([, d]) => d > 0);

    const renderPermanent = (perm: BotPermanent, width: number) => {
        const card = botCard(perm.key);
        const finish = perm.key === opponent.commanderKey ? opponent.commanderFinish : 'standard';
        return (
            <TableCard
                key={perm.uid}
                card={card}
                finish={finish}
                width={width}
                tapped={perm.tapped}
                counters={perm.counters}
                title={targetingActive ? `Target ${card.name}` : `${card.name} — click to inspect`}
                className={targetingActive ? 'ring-1 ring-gold/70' : ''}
                onClick={() =>
                    targetingActive ? onTargetPermanent?.(opponent.id, perm.uid) : onInspectCard(card, finish)
                }
            >
                {perm.sick && (
                    <span className="pointer-events-none absolute top-0.5 left-0.5 z-40 rounded bg-surface-1/90 px-1 text-[8px] text-gold">
                        💤
                    </span>
                )}
            </TableCard>
        );
    };

    return (
        <div
            className={`arena-seat flex min-w-0 flex-col gap-2 p-3 transition ${
                active ? 'seat-active border-gold-deep' : 'border-line'
            } ${isAttackTarget ? 'ring-1 ring-danger' : ''} ${opponent.eliminated ? 'opacity-45 grayscale' : ''}`}
        >
            {/* Identity, life and poison */}
            <div className="flex items-center gap-2">
                <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-line bg-void text-base"
                    style={{ boxShadow: `inset 0 0 0 1px ${opponent.avatarColor}88` }}
                >
                    {avatar.glyph}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-xs font-semibold text-ink">
                        {opponent.name}
                        <Bot className="h-3 w-3 shrink-0 text-gold" />
                    </p>
                    <p className="truncate text-[10px] text-ink-faint">
                        {opponent.eliminated
                            ? 'Eliminated'
                            : active
                              ? `Playing · ${phaseLabel}`
                              : opponent.lastAction || 'Waiting'}
                    </p>
                </div>
                <Counter
                    icon={<Heart className="h-3 w-3 fill-danger text-danger" />}
                    value={opponent.life}
                    tone="text-ink"
                    title="Life"
                    onMinus={onAdjustLife && (() => onAdjustLife(opponent.id, -1))}
                    onPlus={onAdjustLife && (() => onAdjustLife(opponent.id, 1))}
                />
                <Counter
                    icon={<span className="text-ready">☣</span>}
                    value={opponent.poison}
                    tone="text-ready"
                    title="Poison counters (10 loses)"
                    onMinus={onAdjustPoison && (() => onAdjustPoison(opponent.id, -1))}
                    onPlus={onAdjustPoison && (() => onAdjustPoison(opponent.id, 1))}
                />
            </div>

            {/* Zones */}
            <div className="flex items-end gap-2 text-[10px] text-ink-muted">
                <div className="flex flex-col items-center gap-0.5" title={`Hand: ${opponent.hand.length}`}>
                    <div className="flex h-[42px] items-end">
                        {Array.from({ length: Math.min(opponent.hand.length, 7) }).map((_, i, arr) => (
                            <div
                                key={i}
                                className="-ml-4 w-[26px] first:ml-0"
                                style={{ transform: `rotate(${(i - (arr.length - 1) / 2) * 6}deg)` }}
                            >
                                <SleeveBack sleeveId={opponent.sleeveId} compact />
                            </div>
                        ))}
                    </div>
                    <span>Hand {opponent.hand.length}</span>
                </div>
                <div className="flex flex-col items-center gap-0.5" title="Library">
                    <div className="relative w-[30px]">
                        <SleeveBack sleeveId={opponent.sleeveId} compact />
                        <Layers className="absolute inset-0 m-auto h-3 w-3 text-ink" />
                    </div>
                    <span>Lib {opponent.library.length}</span>
                </div>
                <button
                    type="button"
                    onClick={() => onOpenZone(opponent.id, 'graveyard')}
                    className="flex flex-col items-center gap-0.5 hover:text-ink"
                    title="Graveyard"
                >
                    <div className="flex aspect-[5/7] w-[30px] items-center justify-center overflow-hidden rounded border border-line bg-void">
                        {topGraveyard ? (
                            <TableCard card={botCard(topGraveyard.key)} width={30} />
                        ) : (
                            <Skull className="h-3 w-3 text-ink-faint" />
                        )}
                    </div>
                    <span>GY {opponent.graveyard.length}</span>
                </button>
                <button
                    type="button"
                    onClick={() => onOpenZone(opponent.id, 'exile')}
                    className="flex flex-col items-center gap-0.5 hover:text-ink"
                    title="Exile"
                >
                    <div className="flex aspect-[5/7] w-[30px] items-center justify-center rounded border border-dashed border-line bg-void">
                        <Sparkles className="h-3 w-3 text-arcane" />
                    </div>
                    <span>Exile {opponent.exile.length}</span>
                </button>
                {opponent.commanderKey && (
                    <div className="ml-auto flex flex-col items-center gap-0.5" title="Command zone">
                        {commander ? (
                            <TableCard
                                card={botCard(commander.key)}
                                finish={opponent.commanderFinish}
                                width={34}
                                onClick={() => onInspectCard(botCard(commander.key), opponent.commanderFinish)}
                            />
                        ) : (
                            <div className="flex aspect-[5/7] w-[34px] items-center justify-center rounded border border-dashed border-gold-deep/60 bg-void">
                                <Crown className="h-3 w-3 text-gold" />
                            </div>
                        )}
                        <span className="text-gold-soft">Cmd{tax > 0 ? ` +${tax}` : ''}</span>
                    </div>
                )}
            </div>

            {damageEntries.length > 0 && (
                <div className="flex flex-wrap gap-1">
                    {damageEntries.map(([source, dmg]) => (
                        <span
                            key={source}
                            className="flex items-center gap-1 rounded border border-line bg-void px-1.5 py-0.5 text-[10px] text-ink-muted"
                            title="Commander damage received (21 is lethal)"
                        >
                            <Swords className="h-2.5 w-2.5 text-danger" />
                            {seatNames[source] ?? source}: <strong className="text-ink">{dmg}</strong>
                        </span>
                    ))}
                </div>
            )}

            {/* Battlefield */}
            <div className="arena-seat-field flex flex-col gap-1.5 px-1 py-2">
                <div className="flex min-h-[84px] flex-wrap items-center gap-1.5">
                    {nonLands.length === 0 ? (
                        <span className="text-[10px] italic text-ink-faint">No creatures or other permanents</span>
                    ) : (
                        nonLands.map((p) => renderPermanent(p, 58))
                    )}
                </div>
                <div className="flex min-h-[48px] items-center gap-1 border-t border-line pt-1.5">
                    <span className="mr-1 text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                        Lands {lands.length} · {availableMana(opponent)} open
                    </span>
                    <div className="flex flex-wrap items-center">
                        {lands.map((p) => (
                            <div key={p.uid} className="-ml-3 first:ml-0">
                                {renderPermanent(p, 36)}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
