import React from 'react';
import { getSleeve } from '../lib/cosmetics';
import { sleeveArtUrl } from '../lib/cosmeticArt';

interface SleeveBackProps {
    sleeveId?: string | null;
    className?: string;
    compact?: boolean;
}

// The print includes its own metalwork; the surface reflection stays above the ink.
export const SleeveBack: React.FC<SleeveBackProps> = ({ sleeveId, className = '', compact = false }) => {
    const sleeve = getSleeve(sleeveId);

    return (
        <div
            className={`sleeve-back relative aspect-[5/7] w-full overflow-hidden rounded-[9px] select-none bg-[#090d12] ${
                compact ? 'p-[2px]' : 'p-[3px]'
            } ${className}`}
            style={{
                boxShadow: '0 10px 22px -8px rgba(0,0,0,0.85), 0 0 0 1px rgba(148,163,184,0.12)',
            }}
        >
            <div
                className="relative h-full w-full overflow-hidden rounded-[6px]"
                style={{
                    backgroundImage: `${sleeveArtUrl(sleeve.id)}, ${sleeve.bg}`,
                    backgroundSize: '100% 100%',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    boxShadow: `inset 0 0 0 1px ${sleeve.border}88`,
                }}
            >
                <div className="sleeve-sheen pointer-events-none absolute inset-0" />
            </div>
        </div>
    );
};

/**
 * A pile of sleeved cards (library, hand fan source): a few offset backs sit behind the top one.
 * An empty pile shows an outline instead.
 */
export const SleeveStack: React.FC<{ sleeveId?: string | null; count: number; compact?: boolean }> = ({
    sleeveId,
    count,
    compact = true,
}) => {
    if (count <= 0) {
        return <div className="aspect-[5/7] w-full rounded-[9px] border border-dashed border-line bg-void" />;
    }
    const behind = count >= 3 ? 2 : count === 2 ? 1 : 0;
    return (
        <div className="relative w-full">
            {behind >= 2 && (
                <div className="absolute inset-0 translate-x-[4px] -translate-y-[4px] opacity-60">
                    <SleeveBack sleeveId={sleeveId} compact={compact} />
                </div>
            )}
            {behind >= 1 && (
                <div className="absolute inset-0 translate-x-[2px] -translate-y-[2px] opacity-80">
                    <SleeveBack sleeveId={sleeveId} compact={compact} />
                </div>
            )}
            <div className="relative">
                <SleeveBack sleeveId={sleeveId} compact={compact} />
            </div>
        </div>
    );
};
