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
/** The smallest a row may shrink its cards before they start to overlap. */
const MIN_ROW_SCALE = 0.62;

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
        // The realistic cards: whole cards, portrait. Compact draws the same slots landscape, as the prototype does.
        const card: RowSize = flat ? [84, 117, 14] : [112, 156, 16];
        const compact = mode === 'compact';
        const land: RowSize = compact ? (flat ? [70, 50, 12] : [92, 66, 16]) : card;
        const creature: RowSize = compact ? (flat ? [112, 82, 14] : [148, 108, 26]) : card;
        const rowGap = 16;
        const landY = 104;
        const creatureY = landY + land[1] + rowGap;
        const myLandY = height - 236 - land[1];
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
                portraitTop: height - 224,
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
                portraitTop: 8,
                portraitSize: 80,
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
    // Compact cards are landscape. The lands keep the bottom edge the whole cards put them on, and each row of
    // creatures stands the same gap above its lands.
    const compact = mode === 'compact';
    const myLand: RowSize = compact ? [92, 66, 16] : [70, 98, 12];
    const myCreature: RowSize = compact ? [148, 108, 26] : [104, 145, 22];
    const oppLand: RowSize = compact ? [70, 50, 12] : [52, 73, 8];
    const oppCreature: RowSize = compact ? [124, 90, 22] : [84, 117, 18];
    const meLandY = height - 260 - myLand[1];
    const oppLandY = 106;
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

/**
 * Lays a row out the way the prototype's row() does: centred on cx, attachments and copies peeking out to the left,
 * a tapped whole card taking the room of its sideways turn. A row too wide for maxWidth first shrinks its cards, down
 * to MIN_ROW_SCALE, then lets them overlap.
 */
export function layoutRow(
    items: RowItem[],
    [w0, h0, gap0]: RowSize,
    y: number,
    cx: number,
    maxWidth: number,
    attackDirection: 1 | -1,
): RowSpot[] {
    if (items.length === 0) return [];
    const measure = (k: number) => {
        const w = w0 * k;
        const h = h0 * k;
        const lead = (it: RowItem) => (it.attachments * EQUIP_PEEK + (it.copies - 1) * PILE_PEEK) * k;
        // A portrait card turned a quarter needs the room of its width. A landscape card only tilts, so it needs none.
        const side = (it: RowItem) => (it.tapped && h > w ? (h - w) / 2 : 0);
        const body = items.reduce((t, it) => t + lead(it) + 2 * side(it) + w, 0);
        return { w, h, lead, side, body };
    };
    let k = 1;
    let m = measure(k);
    let gap = gap0;
    const natural = m.body + gap * (items.length - 1);
    if (natural > maxWidth) {
        k = Math.max(MIN_ROW_SCALE, maxWidth / natural);
        m = measure(k);
        gap = gap0 * k;
        const width = m.body + gap * (items.length - 1);
        if (width > maxWidth && items.length > 1) gap = (maxWidth - m.body) / (items.length - 1);
    }
    const total = m.body + gap * (items.length - 1);
    let x = cx - total / 2;
    // A smaller card sits in the middle of the row's full height, so the rows keep their lines.
    const top = y + (h0 - m.h) / 2;
    return items.map((it) => {
        x += m.lead(it) + m.side(it);
        const spot = {
            key: it.key,
            x: Math.round(x),
            y: Math.round(top + (it.attacking ? -ATTACK_STEP * attackDirection : 0)),
            w: Math.round(m.w),
            h: Math.round(m.h),
            pilePeek: PILE_PEEK * k,
            equipPeek: EQUIP_PEEK * k,
        };
        x += m.w + gap + m.side(it);
        return spot;
    });
}
