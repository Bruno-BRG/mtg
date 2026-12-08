import { performanceLevel } from './performance';

/** How permanents on the battlefield are drawn: the whole card, or the Arena-style art-only frame. */
export type TableCardStyle = 'full' | 'art';

const STORAGE_KEY = 'manaforge:card_style';

/** The saved style. Until one is chosen, Light performance draws the art-only frame: smaller pictures, no card text. */
export function readTableCardStyle(): TableCardStyle {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === 'art' || saved === 'full') return saved;
    } catch {
        // Fall through to the default for this device.
    }
    return performanceLevel() === 'light' ? 'art' : 'full';
}

export function setTableCardStyle(value: TableCardStyle) {
    try {
        localStorage.setItem(STORAGE_KEY, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
}
