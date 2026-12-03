export type CardMotion = 'full' | 'subtle' | 'off';

const STORAGE_KEY = 'manaforge.cardMotion';

export function readCardMotion(): CardMotion {
    try {
        const value = localStorage.getItem(STORAGE_KEY);
        if (value === 'subtle' || value === 'off') return value;
    } catch {
        // The preference can still apply for the current page without storage.
    }
    return 'full';
}

export function setCardMotion(value: CardMotion) {
    document.documentElement.dataset.cardMotion = value;
    try {
        localStorage.setItem(STORAGE_KEY, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
}

export function cardMotionStrength(): number {
    const mode = document.documentElement.dataset.cardMotion;
    if (mode === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
    return mode === 'subtle' ? 0.45 : 1;
}
