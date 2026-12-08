import { useSyncExternalStore } from 'react';

/**
 * The table is drawn on a stage in design pixels, the units of the approved prototype
 * (docs/design/table-prototype). The stage is at least 1440 by 900; a wider or taller window adds design pixels
 * instead of stretching the table, and the whole stage is scaled to fill the window.
 */
export const DESIGN_WIDTH = 1440;
export const DESIGN_HEIGHT = 900;

export interface Stage {
    /** Screen pixels per design pixel. */
    scale: number;
    /** The stage size in design pixels. */
    width: number;
    height: number;
    /** A phone or tablet held upright: the table asks to be turned sideways. */
    portrait: boolean;
}

let cached: Stage | null = null;

function read(): Stage {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.min(w / DESIGN_WIDTH, h / DESIGN_HEIGHT);
    const next: Stage = {
        scale,
        width: Math.round(w / scale),
        height: Math.round(h / scale),
        portrait: h > w,
    };
    if (
        cached &&
        cached.scale === next.scale &&
        cached.width === next.width &&
        cached.height === next.height &&
        cached.portrait === next.portrait
    ) {
        return cached;
    }
    cached = next;
    return next;
}

const SERVER: Stage = { scale: 1, width: DESIGN_WIDTH, height: DESIGN_HEIGHT, portrait: false };

/** The stage for the current window. It follows resizes and rotations. */
export function useStage(): Stage {
    return useSyncExternalStore(
        (notify) => {
            window.addEventListener('resize', notify);
            window.addEventListener('orientationchange', notify);
            return () => {
                window.removeEventListener('resize', notify);
                window.removeEventListener('orientationchange', notify);
            };
        },
        read,
        () => SERVER,
    );
}
