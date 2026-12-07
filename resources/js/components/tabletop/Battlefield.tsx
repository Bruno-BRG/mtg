import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { isCreatureLaneView, isLandView } from '../../lib/matchView';
import type { CardView } from '../../types/match';

/** A permanent's part in the combat under way. */
export type CombatRole = 'attacking' | 'blocking';

/**
 * One spot in a row: a single permanent, or identical lands stacked on each other. attachments are the Auras and
 * Equipment on a single permanent, tucked under it as on a real table.
 */
interface Pile {
    key: string;
    cards: CardView[];
    attachments: CardView[];
}

/** How far each card of a stack of lands peeks out from under the one above it, as a share of the card width. */
const PILE_PEEK = 0.16;
/** How far each attachment peeks out above the permanent it is tucked under, as a share of the card height. */
const ATTACH_PEEK = 0.17;
/** Card height over width: a full card is portrait, an art-only card is landscape like the art crop. */
const CARD_RATIO = 1.4;
const ART_RATIO = 8 / 11;
/** Art-only cards are landscape: a little narrower than a full card of the same range keeps them from towering. */
const ART_WIDTH_SCALE = 0.95;
/** A tapped art-only card only tilts (see .table-card[data-card-style='art'][data-tapped]): its slot grows a little. */
const ART_TILT_WIDTH = 1.14;
const ART_TILT_HEIGHT = 0.21;
const GAP = 8;

interface BattlefieldProps {
    cards: CardView[];
    /** near: the viewer's own side, creatures on top, toward the middle of the table. far: an opponent's, mirrored. */
    side: 'near' | 'far';
    /** Smallest and largest card widths for the creature row and the land row. The space between decides the size. */
    front: [number, number];
    back: [number, number];
    combat: Map<number, CombatRole>;
    /** Cards with something to do: they are never stacked, so each stays tappable on its own. */
    actionable?: (card: CardView) => boolean;
    /** The art-only card style, whose cards are landscape. */
    art?: boolean;
    /** Draws one permanent at the width the row chose. */
    renderCard: (card: CardView, width: number, row: 'front' | 'back', role: CombatRole | undefined) => ReactNode;
    empty?: string;
    className?: string;
}

/**
 * A player's permanents on the mat. Creatures and planeswalkers form the front row, everything else the back row, where
 * identical lands stack into one pile with a count. Each row is centred and its cards grow to fill the space the seat
 * has, between the given smallest and largest sizes, instead of sitting small at the left edge.
 */
export function Battlefield({
    cards,
    side,
    front,
    back,
    combat,
    actionable = () => false,
    art = false,
    renderCard,
    empty = 'No permanents',
    className = '',
}: BattlefieldProps) {
    const ref = useRef<HTMLDivElement>(null);
    const size = useElementSize(ref);
    const tucked = attachmentsByHost(cards);
    const tuckedIds = new Set([...tucked.values()].flat().map((card) => card.id));
    const loose = cards.filter((card) => !tuckedIds.has(card.id));
    const frontPiles = piles(loose.filter(isCreatureLaneView), actionable, combat, tucked);
    const backPiles = piles(
        loose.filter((card) => !isCreatureLaneView(card)),
        actionable,
        combat,
        tucked,
    );

    // The front row takes the larger share of the height when it has cards; an empty row gives its space away.
    const rows = (frontPiles.length > 0 ? 1 : 0) + (backPiles.length > 0 ? 1 : 0);
    const frontShare = rows === 2 ? 0.58 : 1;
    const backShare = rows === 2 ? 0.42 : 1;
    const ratio = art ? ART_RATIO : CARD_RATIO;
    const scale = (range: [number, number]): [number, number] =>
        art ? [Math.round(range[0] * ART_WIDTH_SCALE), Math.round(range[1] * ART_WIDTH_SCALE)] : range;
    const frontWidth = fitWidth(frontPiles, size.width, size.height * frontShare, scale(front), art);
    const backWidth = fitWidth(backPiles, size.width, size.height * backShare, scale(back), art);

    const frontRow = frontPiles.length > 0 && (
        <Row
            key="front"
            piles={frontPiles}
            width={frontWidth}
            ratio={ratio}
            row="front"
            combat={combat}
            renderCard={renderCard}
        />
    );
    const backRow = backPiles.length > 0 && (
        <Row
            key="back"
            piles={backPiles}
            width={backWidth}
            ratio={ratio}
            row="back"
            combat={combat}
            renderCard={renderCard}
        />
    );

    return (
        <div
            ref={ref}
            className={`battlefield battlefield-${side} flex min-h-0 min-w-0 flex-col justify-center gap-2 ${className}`}
        >
            {cards.length === 0 ? (
                <span className="self-center text-xs italic text-ink-faint">{empty}</span>
            ) : side === 'near' ? (
                [frontRow, backRow]
            ) : (
                [backRow, frontRow]
            )}
        </div>
    );
}

function Row({
    piles,
    width,
    ratio,
    row,
    combat,
    renderCard,
}: {
    piles: Pile[];
    width: number;
    ratio: number;
    row: 'front' | 'back';
    combat: Map<number, CombatRole>;
    renderCard: BattlefieldProps['renderCard'];
}) {
    return (
        <div
            className={`battlefield-row battlefield-${row} flex flex-wrap items-center justify-center`}
            style={{ gap: GAP }}
        >
            {piles.map((pile) =>
                pile.cards.length === 1 ? (
                    <Slot
                        key={pile.key}
                        pile={pile}
                        width={width}
                        ratio={ratio}
                        row={row}
                        combat={combat}
                        renderCard={renderCard}
                    />
                ) : (
                    <div
                        key={pile.key}
                        className="battlefield-pile relative flex items-center"
                        title={pile.cards[0].name}
                    >
                        {pile.cards.map((card, index) => (
                            <div
                                key={card.id}
                                style={{
                                    marginLeft: index === 0 ? 0 : -width * (1 - PILE_PEEK),
                                    zIndex: index,
                                }}
                                className="relative"
                            >
                                {renderCard(card, width, row, combat.get(card.id))}
                            </div>
                        ))}
                        <span
                            className="pile-count"
                            aria-label={`${pile.cards.length} copies of ${pile.cards[0].name}`}
                        >
                            {pile.cards.length} copies
                        </span>
                    </div>
                ),
            )}
        </div>
    );
}

/**
 * A single permanent with the cards attached to it tucked behind, each peeking out above the one in front, the way
 * MTG Arena and a real table show an equipped or enchanted creature. Each attachment stays clickable on its strip.
 */
function Slot({
    pile,
    width,
    ratio,
    row,
    combat,
    renderCard,
}: {
    pile: Pile;
    width: number;
    ratio: number;
    row: 'front' | 'back';
    combat: Map<number, CombatRole>;
    renderCard: BattlefieldProps['renderCard'];
}) {
    const host = pile.cards[0];
    if (pile.attachments.length === 0) {
        return <div className="battlefield-slot">{renderCard(host, width, row, combat.get(host.id))}</div>;
    }
    const peek = Math.round(width * ratio * ATTACH_PEEK);
    const count = pile.attachments.length;
    return (
        <div
            className="battlefield-slot battlefield-equipped relative"
            style={{ paddingTop: peek * count }}
            title={`${host.name}: ${pile.attachments.map((card) => card.name).join(', ')}`}
        >
            {pile.attachments.map((card, index) => (
                <div
                    key={card.id}
                    className="battlefield-attachment absolute left-0"
                    style={{ top: peek * (count - 1 - index), zIndex: index }}
                >
                    {renderCard(card, width, row, undefined)}
                </div>
            ))}
            <div className="relative" style={{ zIndex: count }}>
                {renderCard(host, width, row, combat.get(host.id))}
            </div>
        </div>
    );
}

/**
 * The cards attached to each permanent of this battlefield, by the permanent's id, oldest first. An attachment on an
 * attachment goes under the permanent at the bottom of the chain. One on a permanent of another seat stays in its own
 * row, since that permanent is drawn elsewhere.
 */
function attachmentsByHost(cards: CardView[]): Map<number, CardView[]> {
    const byId = new Map(cards.map((card) => [card.id, card]));
    const result = new Map<number, CardView[]>();
    for (const card of cards) {
        let host = card.attached_to != null ? byId.get(card.attached_to) : undefined;
        for (let depth = 0; host && host.attached_to != null && byId.has(host.attached_to) && depth < 8; depth++) {
            host = byId.get(host.attached_to);
        }
        if (!host || host.id === card.id) continue;
        result.set(host.id, [...(result.get(host.id) ?? []), card]);
    }
    return result;
}

/**
 * Groups identical permanents into piles: the same name, tapped or untapped, and the same power and toughness. Any kind
 * of card stacks, lands and creatures and tokens alike, so ten copies of one card take the room of one. A card with
 * counters, one that is face down, one in combat, one with something to do, and one with cards attached stay on their
 * own, so each stays tappable and its combat role and attachments stay visible.
 */
function piles(
    cards: CardView[],
    actionable: (card: CardView) => boolean,
    combat: Map<number, CombatRole>,
    tucked: Map<number, CardView[]>,
): Pile[] {
    const result: Pile[] = [];
    const byKey = new Map<string, Pile>();
    // Other permanents first, so artifacts and enchantments sit in the middle of the row and lands toward its ends.
    const ordered = [...cards.filter((card) => !isLandView(card)), ...cards.filter(isLandView)];
    for (const card of ordered) {
        const attachments = tucked.get(card.id) ?? [];
        const stackable =
            !card.face_down &&
            card.counters.length === 0 &&
            !combat.has(card.id) &&
            !actionable(card) &&
            attachments.length === 0;
        if (!stackable) {
            result.push({ key: `p${card.id}`, cards: [card], attachments });
            continue;
        }
        const key = `${card.name}|${card.tapped ? 't' : 'u'}|${card.stats ?? ''}`;
        const pile = byKey.get(key);
        if (pile) {
            pile.cards.push(card);
        } else {
            const created = { key: `l${key}|${card.id}`, cards: [card], attachments: [] };
            byKey.set(key, created);
            result.push(created);
        }
    }
    return result;
}

/**
 * The widest card that lets every pile of the row fit on one line in the width given, and stay inside the height given.
 * When even the smallest size does not fit on one line, the row wraps at that size.
 */
function fitWidth(row: Pile[], width: number, height: number, [min, max]: [number, number], art: boolean): number {
    if (row.length === 0 || width <= 0) return max;
    const ratio = art ? ART_RATIO : CARD_RATIO;
    // A tapped full card is turned sideways: its slot is as wide as the card is tall, and as tall as the card is wide.
    // A tapped art card only tilts, so its slot grows a little each way.
    const tappedWidth = art ? ART_TILT_WIDTH : ratio;
    const tappedHeight = art ? ratio + ART_TILT_HEIGHT : 1;
    const units = row.reduce((sum, pile) => {
        const slot = pile.cards[0].tapped ? tappedWidth : 1;
        return sum + slot + (pile.cards.length - 1) * PILE_PEEK;
    }, 0);
    // Attachments peek out above their permanent, so the row is as tall as its most equipped card.
    const peeks = Math.max(0, ...row.map((pile) => pile.attachments.length)) * ratio * ATTACH_PEEK;
    const tallest = (row.some((pile) => pile.cards[0].tapped) ? tappedHeight : ratio) + peeks;
    const byWidth = (width - GAP * (row.length - 1)) / units;
    // A height of zero means the seat is not given a height of its own (a phone, where the page scrolls).
    const byHeight = height > 0 ? (height - 4) / tallest : max;
    return Math.round(Math.max(min, Math.min(max, byWidth, byHeight)));
}

/** The element's inner size, kept current as the window or the table around it changes. */
function useElementSize(ref: React.RefObject<HTMLElement | null>): {
    width: number;
    height: number;
} {
    const [size, setSize] = useState({ width: 0, height: 0 });
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) return;
        const measure = () => {
            const style = getComputedStyle(element);
            // Only a seat whose height comes from the layout, not from its own cards, may size the cards by height.
            const sized = style.flexGrow !== '0' && window.matchMedia('(min-width: 768px)').matches;
            const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
            const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
            const next = {
                width: Math.floor(element.clientWidth - padX),
                height: sized ? Math.floor(element.clientHeight - padY - GAP) : 0,
            };
            setSize((current) => (current.width === next.width && current.height === next.height ? current : next));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [ref]);
    return size;
}
