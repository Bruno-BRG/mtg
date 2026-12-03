import { usePage } from '@inertiajs/react';
import type { CardArtMode, SharedPageProps } from '../types/mtg';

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
    const user = usePage<SharedPageProps>().props.auth?.user;
    return user?.card_art_mode === 'framed' ? 'framed' : 'full';
}

export function cardArtUrl(cardName: string): string {
    return `https://api.scryfall.com/cards/named?format=image&version=art_crop&exact=${encodeURIComponent(cardName)}`;
}

export function cardImageUrl(cardName: string): string {
    return `https://api.scryfall.com/cards/named?format=image&version=small&exact=${encodeURIComponent(cardName)}`;
}
