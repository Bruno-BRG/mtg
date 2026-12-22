import { useSyncExternalStore } from 'react';
import type { BoardView } from '../components/tabletop/stage/geometry';
import { performanceLevel } from './performance';
import { t } from './i18n';

/** How large the cards in your hand draw, as a step of the table's card size. */
export type HandSize = 'small' | 'medium' | 'large';

export const HAND_SIZES: { id: HandSize; name: string; description: string; scale: number }[] = [
    { id: 'small', name: t('Small'), description: t('Smaller cards in hand, more of the table in view.'), scale: 0.8 },
    { id: 'medium', name: t('Medium'), description: t('The default size.'), scale: 1 },
    { id: 'large', name: t('Large'), description: t('Bigger cards in hand, easier to read.'), scale: 1.2 },
];

export const HOVER_CARD_MIN = 220;
export const HOVER_CARD_MAX = 440;
export const HOVER_CARD_DEFAULT = 308;

export const HOVER_CARD_PRESETS: { id: string; name: string; width: number; description: string }[] = [
    { id: 'compact', name: t('Compact'), width: 248, description: t('248px · Lighter footprint') },
    { id: 'standard', name: t('Standard'), width: 308, description: t('308px · Default balance') },
    { id: 'large', name: t('Large'), width: 364, description: t('364px · Easier to read') },
    { id: 'xlarge', name: t('Extra large'), width: 420, description: t('420px · Maximum detail') },
];

const HAND_KEY = 'manaforge.hand_size';
const VIEW_KEY = 'manaforge.view';
const HOVER_KEY = 'manaforge.hover_card_width';

const hoverListeners = new Set<() => void>();

function clampHoverWidth(value: number): number {
    if (!Number.isFinite(value)) return HOVER_CARD_DEFAULT;
    return Math.round(Math.max(HOVER_CARD_MIN, Math.min(HOVER_CARD_MAX, value)));
}

export function readHoverCardWidth(): number {
    try {
        const saved = localStorage.getItem(HOVER_KEY);
        if (saved !== null) {
            const parsed = Number(saved);
            if (Number.isFinite(parsed) && parsed >= HOVER_CARD_MIN && parsed <= HOVER_CARD_MAX) {
                return Math.round(parsed);
            }
        }
    } catch {
        // Fall through to default.
    }
    return HOVER_CARD_DEFAULT;
}

let currentHoverWidth = readHoverCardWidth();

export function setHoverCardWidth(value: number) {
    currentHoverWidth = clampHoverWidth(value);
    try {
        localStorage.setItem(HOVER_KEY, String(currentHoverWidth));
    } catch {
        // Still applies for the current session.
    }
    hoverListeners.forEach((listener) => listener());
}

export function useHoverCardWidth(): number {
    return useSyncExternalStore(
        (listener) => {
            hoverListeners.add(listener);
            return () => hoverListeners.delete(listener);
        },
        () => currentHoverWidth,
        () => HOVER_CARD_DEFAULT,
    );
}

export function readHandSize(): HandSize {
    try {
        const saved = localStorage.getItem(HAND_KEY);
        if (saved === 'small' || saved === 'medium' || saved === 'large') return saved;
    } catch {
        // Fall through to the default for this device.
    }
    return 'medium';
}

export function setHandSize(value: HandSize) {
    try {
        localStorage.setItem(HAND_KEY, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
}

export function handScale(value: HandSize): number {
    return HAND_SIZES.find((entry) => entry.id === value)?.scale ?? 1;
}

/** The battlefield tilted back, or seen straight from above. Light performance starts it flat. */
export function readBoardView(): BoardView {
    try {
        const saved = localStorage.getItem(VIEW_KEY);
        if (saved === 'flat' || saved === 'tilted') return saved;
    } catch {
        // Fall through to the default for this device.
    }
    return performanceLevel() === 'light' ? 'flat' : 'tilted';
}

export function setBoardView(value: BoardView) {
    try {
        localStorage.setItem(VIEW_KEY, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
}
