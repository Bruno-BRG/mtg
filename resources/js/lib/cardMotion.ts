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

/** How fast table animations run: "fast" halves every duration and delay. Motion "Still" turns them off altogether. */
export type AnimationSpeed = 'normal' | 'fast';

const SPEED_KEY = 'manaforge.animationSpeed';
const ONCE_KEY = 'manaforge.bigAnimationsOnce';
const COMMANDER_KEY = 'manaforge.commanderEntrance';

function readStored(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function store(key: string, value: string) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
}

let speed: AnimationSpeed = readStored(SPEED_KEY) === 'fast' ? 'fast' : 'normal';
let bigOnce = readStored(ONCE_KEY) === 'true';
let commanderEntrance = readStored(COMMANDER_KEY) !== 'false';

export function readAnimationSpeed(): AnimationSpeed {
    return speed;
}

export function setAnimationSpeed(value: AnimationSpeed) {
    speed = value;
    store(SPEED_KEY, value);
}

/** A duration or delay in milliseconds, at the chosen animation speed. */
export function motionMs(ms: number): number {
    return speed === 'fast' ? Math.round(ms / 2) : ms;
}

export function readBigAnimationsOnce(): boolean {
    return bigOnce;
}

export function setBigAnimationsOnce(value: boolean) {
    bigOnce = value;
    store(ONCE_KEY, String(value));
}

/** Whether a commander entering the battlefield takes the table for a moment. On unless the player turned it off. */
export function readCommanderEntrance(): boolean {
    return commanderEntrance;
}

export function setCommanderEntrance(value: boolean) {
    commanderEntrance = value;
    store(COMMANDER_KEY, String(value));
}

/** The card names each big animation has already shown, per match. */
const shown = new Map<string, Set<string>>();

/**
 * Whether a big animation (a drawn card held up in the middle, a played card's arc, an opponent's spell shown large, a
 * commander's entrance) plays for this card. Always, unless the player chose to see each one only the first time a card name does it in a
 * match, as Master Duel offers.
 */
export function bigAnimationFor(
    matchId: string,
    kind: 'draw' | 'play' | 'reveal' | 'commander',
    name: string | undefined,
): boolean {
    if (!bigOnce || name === undefined) return true;
    const key = `${matchId}|${kind}`;
    let names = shown.get(key);
    if (!names) {
        names = new Set();
        shown.set(key, names);
    }
    if (names.has(name)) return false;
    names.add(name);
    return true;
}
