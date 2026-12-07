import { useMemo, useState } from 'react';
import { catalogImageUrl, fallBackToScryfallImage, scryfallImageUrl } from '../../lib/cardArt';
import type { Card } from '../../types/mtg';

const FALLBACK_ART: Record<string, [string, string]> = {
    W: ['#c9c1a6', '#3a3427'],
    U: ['#2f6d95', '#0d2334'],
    B: ['#4b3f4c', '#120f13'],
    R: ['#a84432', '#2b120d'],
    G: ['#2c5c3f', '#0f2117'],
};

function artFallback(card: Card): string {
    const colors = (card.colors || card.color_identity || '')
        .split(',')
        .map((color) => color.trim())
        .filter(Boolean);
    const type = card.type_line.toLowerCase();
    const pair =
        colors.length > 1
            ? (['#b99755', '#332612'] as [string, string])
            : colors.length === 1
              ? (FALLBACK_ART[colors[0]] ?? FALLBACK_ART.B)
              : type.includes('land')
                ? (['#6e6353', '#231e18'] as [string, string])
                : (['#57616b', '#1b2025'] as [string, string]);

    let seed = 0;
    for (let i = 0; i < card.name.length; i++) seed = (seed * 31 + card.name.charCodeAt(i)) >>> 0;
    const x = 30 + (seed % 40);
    const y = 25 + ((seed >>> 6) % 40);
    return `radial-gradient(ellipse at ${x}% ${y}%, ${pair[0]}, ${pair[1]} 72%, #0a0a0c)`;
}

/** The card's primary type, short enough for a small badge: "Legendary Creature — Human" becomes "Creature". */
function shortType(typeLine: string): string {
    const type = typeLine.toLowerCase();
    const labels: [string, string][] = [
        ['planeswalker', 'Planeswalker'],
        ['creature', 'Creature'],
        ['artifact', 'Artifact'],
        ['enchantment', 'Enchantment'],
        ['land', 'Land'],
        ['battle', 'Battle'],
        ['instant', 'Instant'],
        ['sorcery', 'Sorcery'],
    ];
    for (const [needle, label] of labels) {
        if (type.includes(needle)) return label;
    }
    return typeLine.split(/[—–-]/)[0]?.trim() || typeLine;
}

interface ArtPermanentProps {
    card: Card;
    counters?: number;
}

/**
 * Arena-style permanent: art only, with a compact name plate, a type label and a
 * power/toughness badge. Drawn inside TableCard, so tap, combat, glow and drag
 * states still come from the table card wrapper.
 */
export function ArtPermanent({ card, counters = 0 }: ArtPermanentProps) {
    const [failed, setFailed] = useState(false);
    const hasImage = scryfallImageUrl(card.scryfall_id, 'art_crop') !== null;
    const artUrl = hasImage ? catalogImageUrl(card.scryfall_id, 'art_crop') : null;
    const fallback = useMemo(() => artFallback(card), [card]);

    const stats =
        card.power !== null && card.toughness !== null
            ? `${card.power}/${card.toughness}`
            : card.loyalty !== null
              ? card.loyalty
              : null;
    const isPlaneswalker = card.type_line.toLowerCase().includes('planeswalker');

    return (
        <div className="art-permanent">
            {artUrl !== null && !failed ? (
                <img
                    src={artUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    onError={(event) => {
                        if (event.currentTarget.dataset.fallback === 'scryfall') {
                            setFailed(true);
                            return;
                        }
                        fallBackToScryfallImage(event, card.scryfall_id, 'art_crop');
                    }}
                />
            ) : (
                <div className="art-permanent-fallback" style={{ background: fallback }} />
            )}
            <span className="art-permanent-scrim" aria-hidden="true" />
            <span className="art-permanent-name" title={card.name}>
                {card.name}
            </span>
            {card.type_line && (
                <span className={`art-permanent-type${stats === null ? ' art-permanent-type--wide' : ''}`}>
                    {shortType(card.type_line)}
                </span>
            )}
            {stats !== null && (
                <span className={`art-permanent-pt${isPlaneswalker ? ' art-permanent-pt--loyalty' : ''}`}>{stats}</span>
            )}
            {counters !== 0 && (
                <span className="art-permanent-counters">{counters > 0 ? `+${counters}` : counters}</span>
            )}
        </div>
    );
}
