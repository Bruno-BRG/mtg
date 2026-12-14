import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Card, CardFinish, DeckDetail } from '../types/mtg';
import { useApi } from '../lib/useApi';

const Finishes = createContext<(card: Card) => CardFinish | undefined>(() => undefined);

/** Only the viewer's deck is consulted. Forge can substitute a different printing of the same card. */
export function DeckFinishes({
    deckId,
    seat,
    children,
}: {
    deckId?: number | null;
    seat: number;
    children: ReactNode;
}) {
    const { data } = useApi<DeckDetail>(deckId ? `/api/decks/${deckId}` : null);
    const lookup = useMemo(() => {
        const prints = new Map<string, CardFinish>();
        const names = new Map<string, CardFinish>();
        if (deckId && data?.deck.id === deckId) {
            for (const { card, finish, zone } of data.cards) {
                if (zone !== 'mainboard' && zone !== 'commander') continue;
                if (card.scryfall_id) prints.set(card.scryfall_id, finish);
                const previous = names.get(card.name);
                names.set(card.name, previous && previous !== finish ? 'standard' : finish);
            }
        }
        return (card: Card) =>
            card.controller_seat === seat ? (prints.get(card.scryfall_id) ?? names.get(card.name)) : undefined;
    }, [data, deckId, seat]);
    return <Finishes.Provider value={lookup}>{children}</Finishes.Provider>;
}

export function useCardFinish(card: Card, explicit?: string) {
    const lookup = useContext(Finishes);
    return explicit ?? lookup(card);
}

export function reflective(finish?: string) {
    return (
        finish === 'foil' || finish === 'gilded' || finish === 'prismatic' || finish === 'ghost' || finish === 'nebula'
    );
}

export function FinishLayer({ finish, seed }: { finish: string; seed: number }) {
    const ref = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        const layer = ref.current;
        if (!layer || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(
            ([entry]) => layer.toggleAttribute('data-paused', !entry.isIntersecting),
            {
                rootMargin: '160px',
            },
        );
        observer.observe(layer);
        return () => observer.disconnect();
    }, []);
    return (
        <span
            ref={ref}
            aria-hidden
            className={`card-finish finish-${finish}`}
            style={{ animationDelay: `${-Math.abs((seed * 1.73) % 7)}s` }}
        />
    );
}
