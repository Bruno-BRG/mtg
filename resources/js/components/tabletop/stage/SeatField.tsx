import type { ReactNode } from 'react';
import { isCreatureLaneView } from '../../../lib/matchView';
import type { CardView } from '../../../types/match';
import { attachmentsByHost, piles, type CombatRole, type Pile } from '../Battlefield';
import { cardSize, layoutSeat, type RowItem, type RowSize, type RowSpot, type StageMode } from './geometry';

export interface FieldCardArgs {
    card: CardView;
    w: number;
    h: number;
    row: 'creature' | 'land';
    role: CombatRole | undefined;
    /** An attached card or a copy behind the front one: drawn dimmer, under it. */
    under: 'copy' | 'attachment' | null;
}

interface SeatFieldProps {
    cards: CardView[];
    /** How the cards are drawn. The rows keep their places; the size of the cards adapts to the style and the count. */
    mode: StageMode;
    creature: RowSize;
    land: RowSize;
    creatureY: number;
    landY: number;
    cx: number;
    rowWidth: number;
    /** near: the viewer's side, attackers step up. far: an opponent's, attackers step down. */
    side: 'near' | 'far';
    combat: Map<number, CombatRole>;
    actionable: (card: CardView) => boolean;
    renderCard: (args: FieldCardArgs) => ReactNode;
}

/**
 * One seat's permanents on the stage: creatures and planeswalkers in one row, lands and everything else in the other,
 * each card placed where the prototype's row() puts it. Copies of a card pile up behind it and attachments peek out to
 * its left; every one of them stays a card of its own, so it can still be clicked and animated.
 */
export function SeatField(props: SeatFieldProps) {
    const { cards, combat, actionable } = props;
    const tucked = attachmentsByHost(cards);
    const tuckedIds = new Set([...tucked.values()].flat().map((card) => card.id));
    const loose = cards.filter((card) => !tuckedIds.has(card.id));
    const creatures = piles(loose.filter(isCreatureLaneView), actionable, combat, tucked);
    const nonCreatures = loose.filter((card) => !isCreatureLaneView(card));
    const lands = piles(
        nonCreatures.filter((card) => /\bland\b/i.test(card.type_line ?? '')),
        actionable,
        combat,
        tucked,
    );
    const artifacts = piles(
        nonCreatures.filter((card) => !/\bland\b/i.test(card.type_line ?? '')),
        actionable,
        combat,
        tucked,
    );
    // The whole seat is laid out at once: its cards share one scale, the largest at which the lines they need fit the
    // seat's block of the table, so a crowded seat shrinks all its cards together instead of one row alone.
    const laid = layoutSeat(
        {
            creatures: rowItems(props, creatures),
            lands: rowItems(props, lands),
            artifacts: rowItems(props, artifacts),
        },
        cardSize(props.creature, props.mode),
        cardSize(props.land, props.mode),
        props.creatureY + props.creature[1] / 2,
        props.landY + props.land[1] / 2,
        Math.min(props.creatureY, props.landY),
        Math.max(props.creatureY + props.creature[1], props.landY + props.land[1]),
        props.cx,
        props.rowWidth,
        props.side === 'near' ? 1 : -1,
    );
    return (
        <>
            {lands.flatMap((pile, i) => placePile(props, pile, laid.lands[i], 'land'))}
            {artifacts.flatMap((pile, i) => placePile(props, pile, laid.artifacts[i], 'land'))}
            {creatures.flatMap((pile, i) => placePile(props, pile, laid.creatures[i], 'creature'))}
        </>
    );
}

function rowItems(props: SeatFieldProps, row: Pile[]): RowItem[] {
    return row.map((pile) => ({
        key: pile.key,
        copies: pile.cards.length,
        attachments: pile.attachments.length,
        tapped: pile.cards[0].tapped,
        attacking: props.combat.get(pile.cards[0].id) === 'attacking',
    }));
}

function placePile(props: SeatFieldProps, pile: Pile, spot: RowSpot, kind: 'creature' | 'land'): ReactNode[] {
    const nodes: ReactNode[] = [];
    const { x, y, w, h } = spot;
    const copiesLead = (pile.cards.length - 1) * spot.pilePeek;
    // Attachments furthest left, then the copies, then the front card on top.
    pile.attachments.forEach((card, i) => {
        const left = x - copiesLead - spot.equipPeek * (pile.attachments.length - i);
        nodes.push(
            <div
                key={card.id}
                className="stage-spot stage-spot-under"
                data-lunge={card.id}
                style={{ left, top: y + 6, zIndex: 1 + i }}
            >
                {props.renderCard({ card, w, h: h - 12, row: kind, role: undefined, under: 'attachment' })}
            </div>,
        );
    });
    const front = pile.cards[pile.cards.length - 1];
    // The pile's footprint on the mat, under its cards: their edge and the shadow they cast. It belongs to the front
    // card's object, so it is keyed by that card and not by the pile: a pile's key changes when its card attacks, taps
    // or becomes playable, and a footprint keyed by it would be rebuilt at the new place at once while the card still
    // slides there. Keyed by the card, it slides with it. A whole card turns the footprint sideways when it taps (the
    // same rule that turns the card and makes room for it in the row). A lunge moves it with the front card
    // (data-slot-of), so the mat never keeps a shadow the card has left.
    const sideways = front.tapped && h > w;
    const slotW = (sideways ? h : w) + copiesLead + spot.equipPeek * pile.attachments.length;
    const slotH = sideways ? w : h;
    nodes.push(
        <div
            key={`slot${front.id}`}
            className="stage-slot"
            data-slot-of={front.id}
            style={{
                left: (sideways ? x - (h - w) / 2 : x) - copiesLead - spot.equipPeek * pile.attachments.length,
                top: sideways ? y + (h - w) / 2 : y,
                width: slotW,
                height: slotH,
            }}
            aria-hidden
        />,
    );
    pile.cards.forEach((card, i) => {
        const back = pile.cards.length - 1 - i;
        const isFront = card === front;
        nodes.push(
            <div
                key={card.id}
                className={`stage-spot${isFront ? '' : ' stage-spot-under'}`}
                data-lunge={card.id}
                style={{ left: x - back * spot.pilePeek, top: y, zIndex: 10 + i }}
            >
                {props.renderCard({
                    card,
                    w,
                    h,
                    row: kind,
                    role: props.combat.get(card.id),
                    under: isFront ? null : 'copy',
                })}
            </div>,
        );
    });
    return nodes;
}
