// ManaForge offline shell. It keeps the app shell and the hashed build assets on the device.
// API calls, including the live match stream, never pass through this worker.
const CACHE = 'manaforge-shell-v2';
const PRECACHE = [
    '/',
    '/manifest.webmanifest',
    '/favicon.ico',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/icon-maskable-512.png',
    '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

    if (request.mode === 'navigate') {
        event.respondWith(networkThenShell(request));
        return;
    }

    if (url.pathname.startsWith('/assets/') || PRECACHE.includes(url.pathname)) {
        event.respondWith(cacheFirst(request));
    }
});

// A turn alert (resources/js/lib/turnAlerts.ts) brings back the tab of its table, or opens it.
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const path = event.notification.data?.path ?? '/';
    event.waitUntil(
        self.clients.matchAll({ type: 'window' }).then((tabs) => {
            const tab = tabs.find((client) => new URL(client.url).pathname === path);
            return tab ? tab.focus() : self.clients.openWindow(path);
        }),
    );
});

// Pages come from the network so a new deploy is seen at once; the cached shell answers when offline.
async function networkThenShell(request) {
    const cache = await caches.open(CACHE);
    try {
        const response = await fetch(request);
        if (response.ok) cache.put('/', response.clone());
        return response;
    } catch {
        return (await cache.match('/')) ?? Response.error();
    }
}

// Built assets carry content hashes in their names, so a cached copy never goes stale.
async function cacheFirst(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
}
