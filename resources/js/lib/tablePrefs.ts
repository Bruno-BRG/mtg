import type { BoardView } from '../components/tabletop/stage/geometry';
import { performanceLevel } from './performance';

/** How large the cards in your hand draw, as a step of the table's card size. */
export type HandSize = 'small' | 'medium' | 'large';

export const HAND_SIZES: { id: HandSize; name: string; description: string; scale: number }[] = [
    { id: 'small', name: 'Small', description: 'Smaller cards in hand, more of the table in view.', scale: 0.8 },
    { id: 'medium', name: 'Medium', description: 'The default size.', scale: 1 },
    { id: 'large', name: 'Large', description: 'Bigger cards in hand, easier to read.', scale: 1.2 },
];

const HAND_KEY = 'manaforge.hand_size';
const VIEW_KEY = 'manaforge.view';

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
