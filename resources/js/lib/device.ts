import { useSyncExternalStore } from 'react';

/** The layout the page is drawn for. `desktop` is the stylesheet as written. */
export type DeviceClass = 'phone' | 'tablet' | 'desktop';
/** What the player picked in the settings. `auto` follows the screen. */
export type DeviceSetting = 'auto' | DeviceClass;
export type Orientation = 'portrait' | 'landscape';

export interface DeviceInfo {
    device: DeviceClass;
    orientation: Orientation;
    isMobile: boolean;
    setting: DeviceSetting;
}

export const DEVICE_OPTIONS: { id: DeviceSetting; name: string; description: string }[] = [
    {
        id: 'auto',
        name: 'Auto',
        description: 'Picks the layout from the screen and touch input.',
    },
    {
        id: 'phone',
        name: 'Phone',
        description: 'Compact layout for small touch screens.',
    },
    {
        id: 'tablet',
        name: 'Tablet',
        description: 'Touch layout for larger screens.',
    },
    {
        id: 'desktop',
        name: 'Desktop',
        description: 'The computer layout.',
    },
];

const SETTING_KEY = 'manaforge.device';
const TOUCH_QUERIES = ['(pointer: coarse)', '(hover: none)'] as const;

function matches(query: string): boolean {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

/** What `auto` means here. Touch-first only: a desktop with a mouse stays desktop whatever its window size. */
export function detectDeviceClass(): DeviceClass {
    if (typeof window === 'undefined') return 'desktop';
    const touchFirst = TOUCH_QUERIES.every((query) => matches(query));
    if (!touchFirst) return 'desktop';
    const short = Math.min(window.innerWidth, window.innerHeight);
    if (short <= 600) return 'phone';
    if (short <= 1100) return 'tablet';
    return 'desktop';
}

export function orientation(): Orientation {
    return typeof window !== 'undefined' && window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
}

export function readDeviceSetting(): DeviceSetting {
    try {
        const value = localStorage.getItem(SETTING_KEY);
        if (value === 'phone' || value === 'tablet' || value === 'desktop') return value;
    } catch {
        // The preference can still apply for the current page without storage.
    }
    return 'auto';
}

let setting: DeviceSetting = readDeviceSetting();

/** The saved choice, `auto` when the player has not picked one. */
export function deviceSetting(): DeviceSetting {
    return setting;
}

/** The class the page draws at now: the saved choice, or the detected one under `auto`. */
export function deviceClass(): DeviceClass {
    return setting !== 'auto' ? setting : detectDeviceClass();
}

function makeSnapshot(): DeviceInfo {
    const device = deviceClass();
    return {
        device,
        orientation: orientation(),
        isMobile: device === 'phone' || device === 'tablet',
        setting,
    };
}

let snapshot: DeviceInfo = makeSnapshot();

const SERVER_SNAPSHOT: DeviceInfo = {
    device: 'desktop',
    orientation: 'portrait',
    isMobile: false,
    setting: 'auto',
};

const listeners = new Set<() => void>();

function emit() {
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    installListeners();
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function applyDataset() {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.device = snapshot.device;
    document.documentElement.dataset.orientation = snapshot.orientation;
}

function refresh() {
    const next = makeSnapshot();
    const changed =
        next.device !== snapshot.device ||
        next.orientation !== snapshot.orientation ||
        next.setting !== snapshot.setting;
    snapshot = next;
    applyDataset();
    if (changed) emit();
}

let listenersInstalled = false;

/** Watches resize, rotation and the touch queries so the class follows the screen. Installs once. */
function installListeners() {
    if (listenersInstalled || typeof window === 'undefined') return;
    listenersInstalled = true;
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);
    if (typeof window.matchMedia === 'function') {
        TOUCH_QUERIES.forEach((query) => {
            const media = window.matchMedia(query);
            media.addEventListener?.('change', refresh);
        });
    }
}

/** Puts the effective class and orientation on <html>, where the stylesheet reads them. Call once at startup. */
export function applyDevice() {
    installListeners();
    snapshot = makeSnapshot();
    applyDataset();
}

export function setDeviceSetting(value: DeviceSetting) {
    setting = value;
    try {
        localStorage.setItem(SETTING_KEY, value);
    } catch {
        // The preference can still apply for the current page without storage.
    }
    refresh();
}

export function useDevice(): DeviceInfo {
    return useSyncExternalStore(
        subscribe,
        () => snapshot,
        () => SERVER_SNAPSHOT,
    );
}
