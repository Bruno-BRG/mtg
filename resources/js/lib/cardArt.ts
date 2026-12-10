import type { SyntheticEvent } from 'react';
import type { CardArtMode } from '../types/mtg';
import { useSession } from './session';

export const CARD_ART_MODES: { id: CardArtMode; name: string; description: string }[] = [
    {
        id: 'full',
        name: 'Full Art Original',
        description: 'The official card image, whole, as printed.',
    },
    {
        id: 'framed',
        name: 'Borderless proxy',
        description: 'Edge-to-edge art with the text over a dark gradient.',
    },
];

export function useCardArtMode(): CardArtMode {
    const { user } = useSession();
    return user?.card_art_mode === 'framed' ? 'framed' : 'full';
}

export type CatalogImageSize = 'normal' | 'art_crop';

/** Card image from the backend's disk cache, by Scryfall id. */
export function catalogImageUrl(scryfallId: string, size: CatalogImageSize): string {
    return `/api/cards/${encodeURIComponent(scryfallId)}/image?size=${size}`;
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
    const id = scryfallId.toLowerCase();
    return `https://cards.scryfall.io/large/front/${id[0]}/${id[1]}/${id}.jpg`;
}

const preloaded = new Set<string>();
const preloadQueue: string[] = [];
let preloading = 0;
const PRELOAD_AT_ONCE = 4;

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
    for (const id of scryfallIds) {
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

/** Scryfall-hosted art for a card name, for backdrops before a deck has a catalog cover. */
export function cardArtUrl(cardName: string): string {
    return `https://api.scryfall.com/cards/named?format=image&version=art_crop&exact=${encodeURIComponent(cardName)}`;
}

export function cardImageUrl(cardName: string): string {
    return `https://api.scryfall.com/cards/named?format=image&version=small&exact=${encodeURIComponent(cardName)}`;
}
