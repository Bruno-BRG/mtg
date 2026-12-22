import type { SyntheticEvent } from 'react';
import type { CardArtMode } from '../types/mtg';
import { performanceLevel } from './performance';
import { useSession } from './session';
import { cardLanguage } from './cardWords';
import { t } from './i18n';

export const CARD_ART_MODES: { id: CardArtMode; name: string; description: string }[] = [
    {
        id: 'full',
        name: t('Full Art Original'),
        description: t('The official card image, whole, as printed.'),
    },
    {
        id: 'framed',
        name: t('Borderless proxy'),
        description: t('Edge-to-edge art with the text over a dark gradient.'),
    },
];

export function useCardArtMode(): CardArtMode {
    const { user } = useSession();
    return user?.card_art_mode === 'framed' ? 'framed' : 'full';
}

export type CatalogImageSize = 'normal' | 'art_crop';

/**
 * Card image from the backend's disk cache, by Scryfall id. The whole card comes in the page's language where that
 * printing exists in it.
 */
export function catalogImageUrl(scryfallId: string, size: CatalogImageSize): string {
    const lang = size === 'normal' ? cardLanguage() : null;
    return `/api/cards/${encodeURIComponent(scryfallId)}/image?size=${size}${lang ? `&lang=${lang}` : ''}`;
}

const SCRYFALL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Scryfall's image file for a printing, read straight from its image host. The path is fixed by the id, so no
 * API call is needed. Null when the id is not a Scryfall id.
 */
export function scryfallImageUrl(scryfallId: string, size: CatalogImageSize): string | null {
    if (!SCRYFALL_UUID.test(scryfallId)) return null;
    const id = scryfallId.toLowerCase();
    return `https://cards.scryfall.io/${size}/front/${id[0]}/${id[1]}/${id}.jpg`;
}

/** High-resolution (672×936) Scryfall card image for large previews, hover zooms, and stack overlays. */
export function scryfallLargeImageUrl(scryfallId: string): string | null {
    if (!SCRYFALL_UUID.test(scryfallId)) return null;
    const lang = cardLanguage();
    if (lang) return `/api/cards/${encodeURIComponent(scryfallId)}/image?size=large&lang=${lang}`;
    const id = scryfallId.toLowerCase();
    return `https://cards.scryfall.io/large/front/${id[0]}/${id[1]}/${id}.jpg`;
}

const preloaded = new Set<string>();
const preloadQueue: string[] = [];
let preloading = 0;
const PRELOAD_AT_ONCE = 4;
const PRELOAD_LIMIT = 200;

/** Large images are a luxury: skip them under data saver, on a touch pointer, or below the top performance level. */
function preloadAllowed(): boolean {
    if (typeof navigator === 'undefined') return false;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return false;
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        if (window.matchMedia('(pointer: coarse)').matches) return false;
    }
    return performanceLevel() === 'high';
}

function preloadNext(): void {
    while (preloading < PRELOAD_AT_ONCE && preloadQueue.length > 0) {
        const url = preloadQueue.shift()!;
        preloading++;
        const image = new Image();
        image.decoding = 'async';
        image.onload = image.onerror = () => {
            preloading--;
            preloadNext();
        };
        image.src = url;
    }
}

/**
 * Fetches the large image of each card into the browser's cache, a few at a time, so a hover zoom shows it at once.
 * Each file is asked for once per page load.
 */
export function preloadLargeImages(scryfallIds: Iterable<string | null | undefined>): void {
    if (!preloadAllowed()) return;
    for (const id of scryfallIds) {
        if (preloaded.size >= PRELOAD_LIMIT) break;
        const url = id ? scryfallLargeImageUrl(id) : null;
        if (!url || preloaded.has(url)) continue;
        preloaded.add(url);
        preloadQueue.push(url);
    }
    preloadNext();
}

/** Points a failed backend image at Scryfall's file, once. A second failure leaves the placeholder. */
export function fallBackToScryfallImage(
    event: SyntheticEvent<HTMLImageElement>,
    scryfallId: string,
    size: CatalogImageSize,
): void {
    const image = event.currentTarget;
    const direct = scryfallImageUrl(scryfallId, size);
    if (!direct || image.dataset.fallback === 'scryfall') return;
    image.dataset.fallback = 'scryfall';
    image.src = direct;
}

/** Card art by name, served from the backend's cache, for backdrops before a deck has a catalog cover. */
export function cardArtUrl(cardName: string): string {
    return `/api/cards/image?name=${encodeURIComponent(cardName)}&size=art_crop`;
}
