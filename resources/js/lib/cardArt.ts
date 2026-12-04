import type { CardArtMode } from '../types/mtg';
import { useSession } from './session';

export const CARD_ART_MODES: { id: CardArtMode; name: string; description: string }[] = [
    {
        id: 'full',
        name: 'Full Art Original',
        description: 'A imagem oficial da carta, inteira, como impressa.',
    },
    {
        id: 'framed',
        name: 'Proxy sem bordas',
        description: 'Arte de ponta a ponta com texto sobre um degradê escuro.',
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

/** Scryfall-hosted art for a card name, for backdrops before a deck has a catalog cover. */
export function cardArtUrl(cardName: string): string {
    return `https://api.scryfall.com/cards/named?format=image&version=art_crop&exact=${encodeURIComponent(cardName)}`;
}

export function cardImageUrl(cardName: string): string {
    return `https://api.scryfall.com/cards/named?format=image&version=small&exact=${encodeURIComponent(cardName)}`;
}
