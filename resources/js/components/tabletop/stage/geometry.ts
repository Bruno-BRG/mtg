/**
 * Where everything sits on the stage, in design pixels, taken from the approved prototype
 * (docs/design/table-prototype/gen.mjs, functions oneVsOne and fourPlayers). Things near the top of the table are
 * placed from the top edge and things near the bottom from the bottom edge, so a taller stage only widens the middle.
 */

/** How a card's face is drawn: its art crop or the whole card. Sizes and places do not depend on it. */
export type StageMode = 'compact' | 'realistic';

/** How the battlefield is seen: tilted back, or straight from above. */
export type BoardView = 'tilted' | 'flat';

/** Card width, height and the gap between cards of a row. */
export type RowSize = [number, number, number];

/** How far each extra copy of a pile peeks out to the left of the card in front. */
export const PILE_PEEK = 14;
/** How far an attached Equipment or Aura peeks out to the left of its permanent. */
export const EQUIP_PEEK = 36;
/** How far an attacking creature steps toward the middle of the table. */
export const ATTACK_STEP = 36;
/** A portrait with its ring and the life badge hanging under it, and the space left between that and a playmat. */
const PORTRAIT_REACH = 30;
const MAT_GAP = 14;
/** Room inside a playmat between its outer edge and the nearest row of cards. */
const MAT_PAD = 24;

export interface OpponentPanel {
    /** Left edge and width of the opponent's panel, and its centre line. */
    x: number;
    width: number;
    cx: number;
}

export interface TableLayout {
    width: number;
    height: number;
    cx: number;
    /** The gold line between the two halves of the table. */
    seam: number;
    multi: boolean;
    me: {
        land: RowSize;
        creature: RowSize;
        landY: number;
        creatureY: number;
        /** Widest a row of the viewer's permanents may be. */
        rowWidth: number;
        portraitTop: number;
        /** Where the viewer's playmat ends: above the portrait, the commander and the hand, which stand outside it. */
        matBottom: number;
        zonesX: number;
        zonesY: number;
        commander: { x: number; y: number; w: number; h: number };
    };
    opponent: {
        land: RowSize;
        creature: RowSize;
        landY: number;
        creatureY: number;
        rowWidth: number;
        portraitTop: number;
        portraitSize: number;
        /** Where the opponent's playmat begins: just past its portrait and life, which stand outside the mat. */
        matTop: number;
        panels: OpponentPanel[];
        /**
         * How far up the plane the opponent's whole side is moved. The battlefield lies tilted back, so its far side
         * recedes and has room above the screen's top edge; the opponent's half is laid out from the top as before and
         * then pushed up into that room, which leaves both fields deeper.
         */
        shift: number;
    };
    /** A library or graveyard pile: portrait in both modes, as the cards in it are. */
    pile: [number, number];
    hand: { top: number; width: number; height: number; step: number };
    log: { x: number; y: number };
    settings: { x: number; y: number };
    preview: { x: number; y: number; w: number; h: number };
    dock: { x: number; bottom: number };
    stack: { x: number; y: number; w: number; h: number };
}

export function tableLayout(
    width: number,
    height: number,
    opponents: number,
    view: BoardView = 'tilted',
    mode: StageMode = 'realistic',
): TableLayout {
    const cx = Math.round(width / 2);
    const multi = opponents > 1;
    const hand = { top: height - 104, width: 168, height: 234, step: 116 };
    const dock = { x: width - 236, bottom: 18 };
    const stack = { x: width - 234, y: 96, w: 196, h: 273 };

    if (!multi) {
        // Every permanent on the battlefield is one size, lands and creatures alike, and the piles match it, as real
        // cards on a real mat would.
        // Seen from above, nothing recedes, so the whole table must fit on the screen at smaller cards.
        const flat = view === 'flat';
        // Every place on the table is sized for a whole card, whichever way the cards are drawn: the rows, the mat, the
        // piles and the camera do not change with the card style. Compact draws a landscape crop inside the same slot.
        const card: RowSize = flat ? [72, 100, 12] : [112, 156, 16];
        const compact = mode === 'compact';
        const land: RowSize = card;
        const creature: RowSize = card;
        const rowGap = 16;
        // Each playmat holds only its cards: the opponent's portrait stands past the far edge of its mat and the
        // viewer's, with the commander and the hand, past the near edge of the viewer's.
        // Seen from above the far side does not recede off the top, so its portrait needs room to stand on the screen.
        const oppPortraitTop = flat ? 24 : 8;
        const oppPortraitSize = 80;
        const oppMatTop = oppPortraitTop + oppPortraitSize + PORTRAIT_REACH + MAT_GAP;
        const myPortraitTop = height - 224;
        const myMatBottom = myPortraitTop - MAT_GAP - 6;
        const landY = oppMatTop + MAT_PAD;
        const creatureY = landY + land[1] + rowGap;
        const myLandY = myMatBottom - MAT_PAD - land[1];
        const myCreatureY = myLandY - rowGap - creature[1];
        // The two sides' rows stand this far apart across the seam, once the opponent's side is pushed up the plane.
        const across = flat ? 70 : 92;
        const shift = Math.min(flat ? 8 : Infinity, Math.max(0, creatureY + creature[1] - (myCreatureY - across)));
        return {
            width,
            height,
            cx,
            pile: [card[0], card[1]],
            seam: Math.round((creatureY + creature[1] - shift + myCreatureY) / 2),
            multi,
            me: {
                land,
                creature,
                landY: myLandY,
                creatureY: myCreatureY,
                // A default; the table page fits the rows to the field it draws at a playmat's proportions.
                rowWidth: width - 788,
                portraitTop: myPortraitTop,
                matBottom: myMatBottom,
                zonesX: cx - 234,
                zonesY: height - 220,
                commander: compact
                    ? { x: cx + 64, y: height - 224, w: 112, h: 82 }
                    : { x: cx + 64, y: height - 224, w: 66, h: 92 },
            },
            opponent: {
                land,
                creature,
                landY,
                creatureY,
                rowWidth: width - 788,
                portraitTop: oppPortraitTop,
                portraitSize: oppPortraitSize,
                matTop: oppMatTop,
                panels: [{ x: 0, width, cx }],
                shift,
            },
            hand,
            log: { x: 20, y: 18 },
            settings: { x: width - 64, y: 16 },
            preview: { x: 20, y: height - 460, w: 228, h: 318 },
            dock,
            stack,
        };
    }

    // Two or three opponents share the top of the table, one panel each.
    const gap = 16;
    const panelWidth = Math.floor((width - 16 - gap * (opponents - 1)) / opponents);
    const panels = Array.from({ length: opponents }, (_, i) => {
        const x = 8 + i * (panelWidth + gap);
        return { x, width: panelWidth, cx: x + Math.round(panelWidth / 2) };
    });
    const portraitTop = height - 252;
    // The slots are whole cards in both styles, as with one opponent: compact only draws a landscape crop inside them.
    const compact = mode === 'compact';
    const myLand: RowSize = [70, 98, 12];
    const myCreature: RowSize = [104, 145, 22];
    const oppLand: RowSize = [52, 73, 8];
    const oppCreature: RowSize = [84, 117, 18];
    // As with one opponent, no portrait, commander or hand stands on a playmat: the opponents' portraits end where
    // their mats begin, and the viewer's mat ends above the viewer's portrait.
    const oppMatTop = 16 + 66 + 26 + 8;
    const myMatBottom = portraitTop - 8 - 6;
    const meLandY = myMatBottom - 16 - myLand[1];
    const oppLandY = oppMatTop + 14;
    return {
        width,
        height,
        cx,
        pile: [70, 98],
        seam: 344,
        multi,
        me: {
            land: myLand,
            creature: myCreature,
            landY: meLandY,
            creatureY: meLandY - 13 - myCreature[1],
            rowWidth: width - 640,
            portraitTop,
            matBottom: myMatBottom,
            zonesX: cx - 234,
            zonesY: portraitTop + 4,
            commander: compact
                ? { x: cx + 64, y: portraitTop, w: 112, h: 82 }
                : { x: cx + 64, y: portraitTop, w: 66, h: 92 },
        },
        opponent: {
            land: oppLand,
            creature: oppCreature,
            landY: oppLandY,
            creatureY: oppLandY + oppLand[1] + 7,
            rowWidth: panelWidth - 24,
            portraitTop: 16,
            portraitSize: 66,
            matTop: oppMatTop,
            panels,
            shift: 0,
        },
        hand,
        log: { x: 20, y: height - 54 },
        settings: { x: width - 56, y: 352 },
        preview: { x: 20, y: height - 448, w: 200, h: 279 },
        dock,
        stack: { ...stack, y: 372 },
    };
}

/** A card in compact mode is the art crop of a whole card: landscape, this tall for its width. */
const CROP_RATIO = 0.72;
/** A compact card is wider than the whole card's slot, as the landscape cards of the prototype are. */
const CROP_WIDEN = 1.25;

/**
 * The size a card has at full scale in its row, with the gap between neighbours. A whole card fills its slot; a
 * compact card is a wider landscape crop, so it needs less height and the seat can show more of them.
 */
export function cardSize([w, h, gap]: RowSize, mode: StageMode): RowSize {
    if (mode !== 'compact') return [w, h, gap];
    const wide = Math.round(w * CROP_WIDEN);
    return [wide, Math.round(wide * CROP_RATIO), gap];
}

/** One spot in a row: a card, the copies stacked behind it, and the cards attached to it. */
export interface RowItem {
    key: string;
    copies: number;
    attachments: number;
    tapped: boolean;
    attacking: boolean;
}

export interface RowSpot {
    key: string;
    x: number;
    y: number;
    w: number;
    h: number;
    /** Peeks scaled with the cards, for the copies and attachments. */
    pilePeek: number;
    equipPeek: number;
}

/** The air between two lines of one row, and the least air between the two rows. */
const LINE_GAP = 10;
const MIN_ROW_GAP = 6;
/** The smallest the cards of a crowded seat go before they start to overlap. */
const MIN_SCALE = 0.4;

/** How wide each item is at scale k (cards, peeks, the room of a tapped whole card) and how it measures its line. */
function itemWidths(items: RowItem[], [w0, h0]: RowSize, k: number): number[] {
    const w = w0 * k;
    const h = h0 * k;
    return items.map((it) => {
        const lead = (it.attachments * EQUIP_PEEK + (it.copies - 1) * PILE_PEEK) * k;
        // A portrait card turned a quarter needs the room of its width. A landscape card only tilts, so it needs none.
        const side = it.tapped && h > w ? h - w : 0;
        return lead + side + w;
    });
}

/**
 * Splits a row into as many lines as its width needs at scale k, as evenly as it can. Returns the index where each
 * line starts. A row that fits is one line.
 */
function splitRow(widths: number[], gap: number, maxWidth: number): number[] {
    const width = (from: number, to: number) =>
        widths.slice(from, to).reduce((t, v) => t + v, 0) + gap * Math.max(0, to - from - 1);
    // A greedy fill finds how many lines the row needs.
    const greedy = [0];
    let start = 0;
    for (let i = 1; i < widths.length; i++) {
        if (width(start, i + 1) > maxWidth) {
            greedy.push(i);
            start = i;
        }
    }
    if (greedy.length === 1) return greedy;
    // The same number of lines, with the cards shared out evenly when that still fits.
    const per = Math.ceil(widths.length / greedy.length);
    const even = Array.from({ length: greedy.length }, (_, l) => l * per).filter((s) => s < widths.length);
    const fits = even.every((s) => width(s, Math.min(widths.length, s + per)) <= maxWidth);
    return fits ? even : greedy;
}

export interface SeatRows {
    creatures: RowItem[];
    lands: RowItem[];
}

/**
 * Lays out one seat's two rows, creatures and lands, in the block of the table between `top` and `bottom`. All the
 * seat's cards share one scale: the largest, up to full size, at which the lines they need fit the block's height, and
 * each line fits `maxWidth`. A crowded row becomes two or three lines of smaller cards rather than one line of tiny
 * ones, and the lands shrink with the creatures, a little at a time. A seat so crowded that even the smallest scale
 * does not fit lets its cards overlap.
 *
 * Each group of lines stays centred on the place its row has at full size, so a seat with few cards puts them exactly
 * where the table's rows are, and the piles beside them line up. Groups move only as far as they must to stay in the
 * block and apart.
 */
export function layoutSeat(
    rows: SeatRows,
    creatureSize: RowSize,
    landSize: RowSize,
    creatureCentre: number,
    landCentre: number,
    top: number,
    bottom: number,
    cx: number,
    maxWidth: number,
    attackDirection: 1 | -1,
): { creatures: RowSpot[]; lands: RowSpot[] } {
    const plan = (items: RowItem[], size: RowSize, k: number) => {
        if (items.length === 0) return { splits: [] as number[], height: 0 };
        const splits = splitRow(itemWidths(items, size, k), size[2] * k, maxWidth);
        return { splits, height: splits.length * size[1] * k + (splits.length - 1) * LINE_GAP };
    };
    const rowGap = (k: number) => Math.max(MIN_ROW_GAP, 16 * k);
    const room = bottom - top;
    let k = 1;
    let c = plan(rows.creatures, creatureSize, k);
    let l = plan(rows.lands, landSize, k);
    const needed = () => c.height + l.height + (c.height > 0 && l.height > 0 ? rowGap(k) : 0);
    while (needed() > room && k > MIN_SCALE) {
        k = Math.max(MIN_SCALE, Math.round((k - 0.02) * 100) / 100);
        c = plan(rows.creatures, creatureSize, k);
        l = plan(rows.lands, landSize, k);
    }
    // Where each group's top edge falls: centred on its row's place, then pushed into the block and apart.
    const creatureFirst = creatureCentre <= landCentre;
    const first = creatureFirst
        ? { height: c.height, centre: creatureCentre }
        : { height: l.height, centre: landCentre };
    const second = creatureFirst
        ? { height: l.height, centre: landCentre }
        : { height: c.height, centre: creatureCentre };
    const gap = first.height > 0 && second.height > 0 ? rowGap(k) : 0;
    let firstTop = Math.max(top, first.centre - first.height / 2);
    let secondTop = Math.min(bottom - second.height, second.centre - second.height / 2);
    if (firstTop + first.height + gap > secondTop) {
        secondTop = Math.min(bottom - second.height, firstTop + first.height + gap);
        firstTop = Math.max(top, Math.min(firstTop, secondTop - gap - first.height));
    }
    const place = (items: RowItem[], size: RowSize, p: { splits: number[] }, groupTop: number): RowSpot[] => {
        const w = size[0] * k;
        const h = size[1] * k;
        const widths = itemWidths(items, size, k);
        return p.splits.flatMap((from, line) => {
            const to = p.splits[line + 1] ?? items.length;
            let gapX = size[2] * k;
            const body = widths.slice(from, to).reduce((t, v) => t + v, 0);
            const count = to - from;
            // Too crowded even at the smallest scale: the cards overlap instead of leaving the mat.
            if (count > 1 && body + gapX * (count - 1) > maxWidth) gapX = (maxWidth - body) / (count - 1);
            let x = cx - (body + gapX * (count - 1)) / 2;
            const y = groupTop + line * (h + LINE_GAP);
            return items.slice(from, to).map((it) => {
                const lead = (it.attachments * EQUIP_PEEK + (it.copies - 1) * PILE_PEEK) * k;
                const side = it.tapped && h > w ? (h - w) / 2 : 0;
                x += lead + side;
                const spot = {
                    key: it.key,
                    x: Math.round(x),
                    y: Math.round(y + (it.attacking ? -ATTACK_STEP * attackDirection : 0)),
                    w: Math.round(w),
                    h: Math.round(h),
                    pilePeek: PILE_PEEK * k,
                    equipPeek: EQUIP_PEEK * k,
                };
                x += w + gapX + side;
                return spot;
            });
        });
    };
    const creatureTop = creatureFirst ? firstTop : secondTop;
    const landTop = creatureFirst ? secondTop : firstTop;
    return {
        creatures: place(rows.creatures, creatureSize, c, creatureTop),
        lands: place(rows.lands, landSize, l, landTop),
    };
}
