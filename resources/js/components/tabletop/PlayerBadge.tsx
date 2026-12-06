import { Heart } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PlayerView } from '../../types/match';
import { LifeChange } from './TableCues';

export function PlayerBadge({
    player,
    name = player.name,
    active,
    icon,
    target,
    busy,
    onTarget,
}: {
    player: PlayerView;
    name?: string;
    active: boolean;
    icon: ReactNode;
    target: boolean;
    busy: boolean;
    onTarget: () => void;
}) {
    const content = (
        <>
            <span className="arena-life-icon">
                <Heart size={15} fill="currentColor" aria-hidden="true" />
            </span>
            <strong>{player.life}</strong>
            <LifeChange life={player.life} />
        </>
    );

    return (
        <div className="arena-identity">
            <span className="arena-avatar" aria-hidden="true">
                {icon}
            </span>
            <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold">{name}</h2>
                {active && <span className="text-xs text-gold-soft">Active turn</span>}
            </div>
            {target ? (
                <button
                    type="button"
                    className="arena-life arena-life-target"
                    data-table-anchor={`player:${player.seat}`}
                    aria-label={`Target ${name}, ${player.life} life`}
                    onClick={onTarget}
                    disabled={busy}
                >
                    {content}
                </button>
            ) : (
                <div
                    className="arena-life"
                    data-table-anchor={`player:${player.seat}`}
                    aria-label={`${name}, ${player.life} life`}
                >
                    {content}
                </div>
            )}
        </div>
    );
}
