/** Short vibrations for the table's key moments, on a touch device that can vibrate. Separate from the sound switch. */

const HAPTICS_KEY = 'manaforge:haptics';

/** A browser may offer vibration on a computer that has no motor, so the main pointer must be a finger too. */
export function hapticsAvailable(): boolean {
    return (
        typeof navigator !== 'undefined' &&
        typeof navigator.vibrate === 'function' &&
        window.matchMedia('(pointer: coarse)').matches
    );
}

export function readHaptics(): boolean {
    try {
        return localStorage.getItem(HAPTICS_KEY) !== 'off';
    } catch {
        return true;
    }
}

export function setHaptics(on: boolean): void {
    try {
        localStorage.setItem(HAPTICS_KEY, on ? 'on' : 'off');
    } catch {
        // Private browsing may refuse storage; the choice then lasts for this page only.
    }
}

function buzz(pattern: number | number[]) {
    if (document.hidden || !hapticsAvailable()) return;
    navigator.vibrate(pattern);
}

export const tableHaptics = {
    /** Two light taps: the turn is yours. */
    yourTurn() {
        buzz([35, 70, 35]);
    },
    /** One tap as a combat begins. */
    attack() {
        buzz(25);
    },
    /** One push as you lose life, longer for a harder hit. */
    damage(amount: number) {
        buzz(Math.min(220, 50 + amount * 12));
    },
};
