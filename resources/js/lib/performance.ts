import { useSyncExternalStore } from 'react';

/** How much the table and the pages may draw. `auto` picks one from the device. */
export type PerformanceMode = 'auto' | 'high' | 'balanced' | 'light';
/** What a mode comes down to on this device. The stylesheet and the table read it as `data-perf` on <html>. */
export type PerformanceLevel = Exclude<PerformanceMode, 'auto'>;

export const PERFORMANCE_MODES: { id: PerformanceMode; name: string; description: string }[] = [
    {
        id: 'auto',
        name: 'Auto',
        description: 'Balanced on tablets and phones, full on a computer.',
    },
    {
        id: 'high',
        name: 'High',
        description: 'Every glow, hologram, foil and tilt.',
    },
    {
        id: 'balanced',
        name: 'Balanced',
        description: 'Glows hold still, no blur. Keeps the tilted table.',
    },
    {
        id: 'light',
        name: 'Light',
        description: 'Top-down table, art-only cards, no overlays. For tablets and older devices.',
    },
];

const MODE_KEY = 'manaforge.performance';
const FPS_KEY = 'manaforge.fps';

const listeners = new Set<() => void>();

function emit() {
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function readPerformanceMode(): PerformanceMode {
    try {
        const value = localStorage.getItem(MODE_KEY);
        if (value === 'high' || value === 'balanced' || value === 'light') return value;
    } catch {
        // The preference can still apply for the current page without storage.
    }
    return 'auto';
}

let mode: PerformanceMode = readPerformanceMode();

interface NetworkInformation {
    saveData?: boolean;
}

/**
 * What `auto` means here. The data saver asks for Light. A touch device gets Balanced: Safari reports few cores even on
 * a fast iPad, so core count is not used to push it lower. A computer gets High, Balanced when it is weak.
 */
function detectLevel(): PerformanceLevel {
    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const weak = (memory !== undefined && memory <= 4) || (navigator.hardwareConcurrency ?? 8) <= 4;
    if (connection?.saveData) return 'light';
    if (window.matchMedia('(pointer: coarse)').matches) return 'balanced';
    return weak ? 'balanced' : 'high';
}

let detected: PerformanceLevel | null = null;

export function levelOf(value: PerformanceMode): PerformanceLevel {
    if (value !== 'auto') return value;
    detected ??= detectLevel();
    return detected;
}

/** The level the page draws at now. */
export function performanceLevel(): PerformanceLevel {
    return levelOf(mode);
}

/** Puts the saved mode on <html>, where the stylesheet reads it. Call once at startup. */
export function applyPerformance() {
    document.documentElement.dataset.perf = performanceLevel();
}

export function setPerformanceMode(value: PerformanceMode) {
    mode = value;
    applyPerformance();
    try {
        localStorage.setItem(MODE_KEY, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
    emit();
}

/** The next mode in the list, for a control that cycles. */
export function nextPerformanceMode(value: PerformanceMode): PerformanceMode {
    const index = PERFORMANCE_MODES.findIndex((entry) => entry.id === value);
    return PERFORMANCE_MODES[(index + 1) % PERFORMANCE_MODES.length].id;
}

export function usePerformanceMode(): PerformanceMode {
    return useSyncExternalStore(
        subscribe,
        () => mode,
        () => 'auto',
    );
}

/** Whether to draw the frame-rate counter over the table. */
let showFps = (() => {
    try {
        return localStorage.getItem(FPS_KEY) === 'on';
    } catch {
        return false;
    }
})();

export function setShowFps(value: boolean) {
    showFps = value;
    try {
        localStorage.setItem(FPS_KEY, value ? 'on' : 'off');
    } catch {
        // The preference can still apply for the current page without storage.
    }
    emit();
}

export function useShowFps(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => showFps,
        () => false,
    );
}
