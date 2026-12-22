import { useState } from 'react';
import { SPECTATOR, type MatchView } from '../types/match';
import { api } from './api';
import { t } from './i18n';

/**
 * Tells the player that the table waits for them while ManaForge is not on screen. A browser shows a system
 * notification for as long as the tab stays open. In the phone app the app shows it, and keeps the match connected
 * in the background until it ends.
 */

const ALERTS_KEY = 'manaforge:turn_alerts';
const TAG = 'manaforge-turn';
/** A prompt the page answers by itself (auto-pass, auto-paid mana) is gone before this, and nobody is called for it. */
const SETTLE_MS = 1500;

export const TURN_ALERTS_REFUSED = t(
    'Notifications are blocked for ManaForge. Allow them in the settings of your browser or phone, then try again.',
);

const inApp = () => document.documentElement.hasAttribute('data-mobile-app');

/** The phone app's own endpoint. The alert is a courtesy: a call that fails never disturbs the match. */
async function tellApp(event: 'allow' | 'watch' | 'show' | 'clear' | 'stop', detail: object = {}): Promise<boolean> {
    try {
        const body = await api.post<{ allowed: boolean }>('/api/mobile/turn-alert', { event, ...detail });
        return body.allowed;
    } catch {
        return false;
    }
}

export function turnAlertsAvailable(): boolean {
    return inApp() || (window.isSecureContext && 'Notification' in window);
}

function chosen(): boolean {
    try {
        return localStorage.getItem(ALERTS_KEY) === 'on';
    } catch {
        return false;
    }
}

export function readTurnAlerts(): boolean {
    return turnAlertsAvailable() && chosen() && (inApp() || Notification.permission === 'granted');
}

function save(on: boolean): void {
    try {
        localStorage.setItem(ALERTS_KEY, on ? 'on' : 'off');
    } catch {
        // Private browsing may refuse storage; the alerts then stay off.
    }
}

/** The switch for the alerts: null where the device cannot show any. Turning them on asks for permission. */
export function useTurnAlerts(): { on: boolean | null; set: (on: boolean) => Promise<boolean> } {
    const [on, setOn] = useState<boolean | null>(() => (turnAlertsAvailable() ? readTurnAlerts() : null));
    /** False when the person, or the device's settings, refused the notifications. */
    async function set(next: boolean): Promise<boolean> {
        const allowed =
            !next || (inApp() ? await tellApp('allow') : (await Notification.requestPermission()) === 'granted');
        save(next && allowed);
        if (!next) forgetTurns();
        setOn(next && allowed);
        return allowed;
    }
    return { on, set };
}

/** The match the phone app was asked to keep connected in the background. */
let watched: string | null = null;
/** The latest prompt this page's seat owes, and the alert waiting for it to settle. */
let owed: { key: string; timer: number | undefined } | null = null;
let shown: Notification | true | null = null;

/** Follows every view as it arrives, before the table paces it, so the alert never waits for an animation. */
export function noteTurn(code: string, view: MatchView): void {
    const path = `/tables/${encodeURIComponent(code)}`;
    const playing = view.seat !== SPECTATOR && !view.finished && view.status !== 'error';
    if (inApp() && playing && watched !== path && readTurnAlerts()) {
        watched = path;
        void tellApp('watch', { path });
    }
    if (!playing) {
        forgetTurns();
        return;
    }
    const key = view.prompt ? `${view.match_id}:${view.prompt.prompt_id}` : null;
    if (key === (owed?.key ?? null)) return;
    clearAlert();
    if (key === null) return;
    const timer =
        document.hidden && readTurnAlerts()
            ? window.setTimeout(() => {
                  if (document.hidden) void show(view, path);
              }, SETTLE_MS)
            : undefined;
    owed = { key, timer };
}

/** The match ended or its page closed: no alert is left behind, and the phone app may rest. */
export function forgetTurns(): void {
    clearAlert();
    if (watched === null) return;
    watched = null;
    void tellApp('stop');
}

function clearAlert(): void {
    window.clearTimeout(owed?.timer);
    owed = null;
    hide();
}

async function show(view: MatchView, path: string): Promise<void> {
    const title = view.active_seat === view.seat ? t('Your turn') : t('The table waits for you');
    const others = view.players.filter((player) => player.seat !== view.seat).map((player) => player.name);
    const text = t('Your decision in the match with {others}.', { others: others.join(', ') });
    if (inApp()) {
        shown = true;
        await tellApp('show', { title, text, path });
        return;
    }
    const options = { body: text, tag: TAG, icon: '/icons/icon-192.png', data: { path } };
    try {
        const notification = new Notification(title, options);
        notification.onclick = () => {
            window.focus();
            notification.close();
        };
        shown = notification;
    } catch {
        // Browsers on phones show notifications through the service worker only.
        shown = true;
        const worker = await navigator.serviceWorker?.getRegistration();
        await worker?.showNotification(title, options);
    }
}

function hide(): void {
    const last = shown;
    shown = null;
    if (last === null) return;
    if (last !== true) {
        last.close();
    } else if (inApp()) {
        void tellApp('clear');
    } else {
        void navigator.serviceWorker
            ?.getRegistration()
            .then((worker) => worker?.getNotifications({ tag: TAG }))
            .then((open) => open?.forEach((notification) => notification.close()));
    }
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) hide();
});
