import { useState } from 'react';
import { plusLabel } from '../../lib/counters';
import { catalogImageUrl, fallBackToScryfallImage, scryfallImageUrl } from '../../lib/cardArt';
import { cardName } from '../../lib/cardWords';
import { t } from '../../lib/i18n';
import type { Card } from '../../types/mtg';
import { TokenArt } from './TokenArt';

/** The card's primary type, short enough for a small badge: "Legendary Creature — Human" becomes "Creature". */
function shortType(typeLine: string): string {
    const type = typeLine.toLowerCase();
    const labels: [string, string][] = [
        ['planeswalker', t('Planeswalker')],
        ['creature', t('Creature')],
        ['artifact', t('Artifact')],
        ['enchantment', t('Enchantment')],
        ['land', t('Land')],
        ['battle', t('Battle')],
        ['instant', t('Instant')],
        ['sorcery', t('Sorcery')],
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
                <TokenArt card={card} className="art-permanent-fallback" />
            )}
            <span className="art-permanent-scrim" aria-hidden="true" />
            <span className="art-permanent-name" title={cardName(card.name)}>
                {cardName(card.name)}
            </span>
            {card.type_line && (
                <span className={`art-permanent-type${stats === null ? ' art-permanent-type--wide' : ''}`}>
                    {shortType(card.type_line)}
                </span>
            )}
            {stats !== null && (
                <span className={`art-permanent-pt${isPlaneswalker ? ' art-permanent-pt--loyalty' : ''}`}>{stats}</span>
            )}
            {counters !== 0 && <span className="art-permanent-counters">{plusLabel(counters)}</span>}
        </div>
    );
}
