import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CardImage } from '../../components/CardImage';
import { scryfallLargeImageUrl } from '../../lib/cardArt';
import { cardName } from '../../lib/cardWords';
import type { DraftCard } from '../../lib/draft';

/** How long the mouse rests on a card, or a finger holds it, before it opens large. */
const PEEK_DELAY = 350;

/** A card of a pack or a pool. Resting the mouse on it or holding a finger on it shows it large enough to read. */
export function CardTile({
    card,
    selected = false,
    disabled = false,
    onClick,
    onDoubleClick,
}: {
    card: DraftCard;
    selected?: boolean;
    disabled?: boolean;
    onClick?: () => void;
    onDoubleClick?: () => void;
}) {
    const [side, setSide] = useState<'left' | 'right' | null>(null);
    const timer = useRef<number | undefined>(undefined);
    // A finger that held the card to read it must not also choose it when it lifts.
    const held = useRef(false);

    const close = () => {
        window.clearTimeout(timer.current);
        setSide(null);
    };
    const wait = (element: HTMLElement, touch: boolean) => {
        window.clearTimeout(timer.current);
        const box = element.getBoundingClientRect();
        timer.current = window.setTimeout(() => {
            held.current = touch;
            setSide(box.left + box.width / 2 > window.innerWidth / 2 ? 'left' : 'right');
        }, PEEK_DELAY);
    };
    useEffect(() => () => window.clearTimeout(timer.current), []);

    return (
        <button
            type="button"
            className={`sx-btile sx-dtile${selected ? ' on' : ''}`}
            aria-pressed={selected}
            aria-label={cardName(card.name)}
            disabled={disabled}
            onClick={() => {
                if (held.current) held.current = false;
                else onClick?.();
            }}
            onDoubleClick={onDoubleClick}
            onPointerEnter={(event) => event.pointerType === 'mouse' && wait(event.currentTarget, false)}
            onPointerDown={(event) => {
                held.current = false;
                if (event.pointerType === 'mouse') close();
                else wait(event.currentTarget, true);
            }}
            onPointerUp={close}
            onPointerLeave={close}
            onPointerCancel={close}
            onContextMenu={(event) => event.preventDefault()}
        >
            <DraftCardImage card={card} />
            {side &&
                createPortal(
                    <div className={`sx-peek ${side}`}>
                        <DraftCardImage card={card} large />
                    </div>,
                    document.body,
                )}
        </button>
    );
}

export function DraftCardImage({ card, large = false }: { card: DraftCard; large?: boolean }) {
    const [broken, setBroken] = useState(false);
    const source = large && !broken && card.scryfall_id ? scryfallLargeImageUrl(card.scryfall_id) : null;
    if (source) return <img src={source} alt={cardName(card.name)} onError={() => setBroken(true)} />;
    return <CardImage card={card} size="normal" alt={cardName(card.name)} />;
}
