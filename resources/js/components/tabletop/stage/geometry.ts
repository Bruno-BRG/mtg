/**
 * Where everything sits on the stage, in design pixels, taken from the approved prototype
 * (docs/design/table-prototype/gen.mjs, functions oneVsOne and fourPlayers). Things near the top of the table are
 * placed from the top edge and things near the bottom from the bottom edge, so a taller stage only widens the middle.
 */

export type StageMode = 'compact' | 'realistic';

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
    mode: StageMode;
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
    };
    hand: { top: number; width: number; height: number; step: number };
    log: { x: number; y: number };
    settings: { x: number; y: number };
    preview: { x: number; y: number; w: number; h: number };
    dock: { x: number; bottom: number };
    stack: { x: number; y: number; w: number; h: number };
}

export function tableLayout(mode: StageMode, width: number, height: number, opponents: number): TableLayout {
    const real = mode === 'realistic';
    const cx = Math.round(width / 2);
    const multi = opponents > 1;
    const hand = { top: height - 104, width: 168, height: 234, step: 116 };
    const dock = { x: width - 236, bottom: 18 };
    const stack = { x: width - 234, y: 96, w: 196, h: 273 };

    if (!multi) {
        const landY = real ? 104 : 110;
        const creatureY = real ? 214 : 196;
        const creature: RowSize = real ? [104, 145, 22] : [148, 108, 26];
        const land: RowSize = real ? [70, 98, 12] : [92, 66, 16];
        const myCreatureY = height - (real ? 490 : 434);
        return {
            mode,
            width,
            height,
            cx,
            seam: Math.round((creatureY + creature[1] + myCreatureY) / 2) + (real ? -18 : -1),
            multi,
            me: {
                land,
                creature,
                landY: height - (real ? 328 : 310),
                creatureY: myCreatureY,
                rowWidth: width - 540,
                portraitTop: height - 224,
                zonesX: cx - 234,
                zonesY: height - 220,
                commander: real
                    ? { x: cx + 64, y: height - 224, w: 66, h: 92 }
                    : { x: cx + 64, y: height - 228, w: 112, h: 82 },
            },
            opponent: {
                land,
                creature: [creature[0], creature[1], creature[2] + 2],
                landY,
                creatureY,
                rowWidth: width - 540,
                portraitTop: 8,
                portraitSize: 80,
                panels: [{ x: 0, width, cx }],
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
    const portraitTop = height - (real ? 252 : 260);
    return {
        mode,
        width,
        height,
        cx,
        seam: 344,
        multi,
        me: {
            land: real ? [70, 98, 12] : [92, 66, 16],
            creature: real ? [104, 145, 22] : [148, 108, 26],
            landY: height - (real ? 358 : 352),
            creatureY: height - (real ? 516 : 480),
            rowWidth: width - 540,
            portraitTop,
            zonesX: cx - 234,
            zonesY: portraitTop + 4,
            commander: real
                ? { x: cx + 64, y: portraitTop, w: 66, h: 92 }
                : { x: cx + 64, y: height - 264, w: 112, h: 82 },
        },
        opponent: {
            land: real ? [52, 73, 8] : [70, 50, 12],
            creature: real ? [84, 117, 18] : [124, 90, 22],
            landY: real ? 106 : 112,
            creatureY: real ? 186 : 188,
            rowWidth: panelWidth - 24,
            portraitTop: 16,
            portraitSize: 66,
            panels,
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
    real: boolean,
    attackDirection: 1 | -1,
): RowSpot[] {
    if (items.length === 0) return [];
    const measure = (k: number) => {
        const w = w0 * k;
        const h = h0 * k;
        const lead = (it: RowItem) => (it.attachments * EQUIP_PEEK + (it.copies - 1) * PILE_PEEK) * k;
        const side = (it: RowItem) => (real && it.tapped ? (h - w) / 2 : 0);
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
