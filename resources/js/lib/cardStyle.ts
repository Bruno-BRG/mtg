/** How permanents on the battlefield are drawn: the whole card, or the Arena-style art-only frame. */
export type TableCardStyle = 'full' | 'art';

const STORAGE_KEY = 'manaforge:card_style';

export function readTableCardStyle(): TableCardStyle {
    try {
        return localStorage.getItem(STORAGE_KEY) === 'art' ? 'art' : 'full';
    } catch {
        return 'full';
    }
}

export function setTableCardStyle(value: TableCardStyle) {
    try {
        localStorage.setItem(STORAGE_KEY, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
}
