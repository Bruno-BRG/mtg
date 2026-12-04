/**
 * Registers the service worker that keeps the app shell available offline.
 * Only production builds register it: a dev server changes too often to cache.
 */
export function registerServiceWorker(): void {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((failure: unknown) => {
            console.warn('ManaForge could not register its offline shell.', failure);
        });
    });
}
