declare global {
    interface Window {
        /** Set by the phone app's page before the UI loads: the ManaForge server this app plays against. */
        __manaforgeServer?: string | null;
    }
}

/**
 * The address a link meant for someone else starts with, such as a table invite. In a browser it is this page's own
 * origin. In the phone app the page is served from the phone's loopback, so the app tells the page the server's.
 */
export function shareOrigin(): string {
    const server = window.__manaforgeServer;
    return server ? server.replace(/\/+$/, '') : window.location.origin;
}

/** Whether this page runs inside ManaForge Mobile. */
export const inPhoneApp = (): boolean => document.documentElement.hasAttribute('data-mobile-app');

/** Where the server hands out the newest Android app. */
export const ANDROID_APP = '/api/mobile/apk';

/** The link of a shared replay, which opens without an account. */
export function replayLink(token: string): string {
    return `${shareOrigin()}/replays/${encodeURIComponent(token)}`;
}

/** The table's link for a friend: `invite` takes the first open seat, `watch` only follows the matches. */
export function tableLink(code: string, use: 'invite' | 'watch', token: string): string {
    return `${shareOrigin()}/tables/${encodeURIComponent(code)}?${use}=${encodeURIComponent(token)}`;
}
