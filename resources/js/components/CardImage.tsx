import { useEffect, useMemo, useState } from 'react';
import { catalogImageUrl, scryfallImageUrl } from '../lib/cardArt';
import { cardName } from '../lib/cardWords';

/** A card or art image from the backend cache, falling back to Scryfall's file, then to a dark placeholder. */
export function CardImage({
    card,
    size,
    className = '',
    alt = '',
}: {
    card: { name: string; scryfall_id: string | null };
    size: 'normal' | 'art_crop';
    className?: string;
    alt?: string;
}) {
    const sources = useMemo(
        () =>
            card.scryfall_id
                ? [catalogImageUrl(card.scryfall_id, size), scryfallImageUrl(card.scryfall_id, size)].filter(
                      (u): u is string => Boolean(u),
                  )
                : [],
        [card.scryfall_id, size],
    );
    const [index, setIndex] = useState(0);
    useEffect(() => setIndex(0), [sources]);
    if (index >= sources.length) {
        return (
            <div
                className={`flex items-center justify-center bg-surface-2 p-2 text-center text-[10px] text-ink-faint ${className}`}
            >
                {cardName(card.name)}
            </div>
        );
    }
    return (
        <img
            src={sources[index]}
            alt={alt}
            loading="lazy"
            onError={() => setIndex((i) => i + 1)}
            className={className}
        />
    );
}
