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
/**
 * With one opponent, its nameplate (portrait, name, life and hand) stands on the far edge of its playmat, its foot
 * this far in from the edge, so the mat reaches nearly to the top of the screen.
 */
export const PLATE_HEIGHT = 58;
const PLATE_FOOT = 14;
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
    /**
     * How far the battlefield tilts back, in degrees. The four-player table looks down more steeply, so the opponents'
     * panels at the far edge keep their size instead of receding into the top of the screen.
     */
    tilt: number;
    me: {
        land: RowSize;
        creature: RowSize;
        landY: number;
        creatureY: number;
        /** Widest a row of the viewer's permanents may be. */
        rowWidth: number;
        /**
         * The viewer's nameplate: a strip along the top of its playmat, by the seam, as each opponent's runs along the
         * top of theirs. The mat begins at it.
         */
        plateTop: number;
        plateHeight: number;
        /** Where the viewer's playmat ends, just above the hand. */
        matBottom: number;
        /** The viewer's commander, beside its piles. */
        commander: { w: number; h: number };
    };
    opponent: {
        land: RowSize;
        creature: RowSize;
        landY: number;
        creatureY: number;
        rowWidth: number;
        /** The top of each opponent's nameplate (portrait, name, life and hand in one plate). */
        portraitTop: number;
        portraitSize: number;
        /** Where the opponent's playmat begins: under its nameplate's foot, or past its portrait with several. */
        matTop: number;
        /** The top edge of each shared opponent panel (several opponents); the panels end at the seam. */
        panelTop: number;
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
    const stackW = 224;
    const stackH = 312;
    const stack = {
        x: Math.round(cx - stackW / 2),
        y: Math.round(height / 2 - stackH / 2 - 24),
        w: stackW,
        h: stackH,
    };

    if (!multi) {
        // Every permanent on the battlefield is one size, lands and creatures alike, and the piles match it, as real
        // cards on a real mat would.
        // Seen from above, nothing recedes, so the whole table must fit on the screen at smaller cards.
        const flat = view === 'flat';
        // Creatures sit large on the frontline; lands and artifacts/enchantments sit compact on the backline.
        const creature: RowSize = flat ? [100, 140, 14] : [140, 196, 18];
        const land: RowSize = flat ? [72, 100, 10] : [98, 137, 12];
        const compact = mode === 'compact';
        const rowGap = 16;
        // The opponent's mat begins under the foot of its nameplate, near the top of the screen. The viewer's mat runs
        // down to just above the hand, its nameplate along its top edge over the creatures.
        const oppPortraitTop = flat ? 56 : 4;
        const oppPortraitSize = PLATE_HEIGHT;
        const oppMatTop = oppPortraitTop + PLATE_HEIGHT - PLATE_FOOT;
        const myMatBottom = hand.top - 8;
        const landY = oppMatTop + MAT_PAD;
        const creatureY = landY + land[1] + rowGap;
        const myLandY = myMatBottom - MAT_PAD - land[1];
        const myCreatureY = myLandY - rowGap - creature[1];
        const myPlateTop = myCreatureY - 10 - PLATE_HEIGHT;
        // The two sides stand this far apart across the seam, once the opponent's side is pushed up the plane.
        const across = flat ? 70 : 92;
        const shift = Math.min(flat ? 8 : Infinity, Math.max(0, creatureY + creature[1] - (myPlateTop - across)));
        return {
            width,
            height,
            cx,
            pile: [land[0], land[1]],
            seam: Math.round((creatureY + creature[1] - shift + myPlateTop) / 2),
            multi,
            // 26 degrees: the camera looks down more steeply than the old 40, so the board fills the top of the
            // screen, without going fully top-down.
            tilt: 26,
            me: {
                land,
                creature,
                landY: myLandY,
                creatureY: myCreatureY,
                // A default; the table page fits the rows to the field it draws at a playmat's proportions.
                rowWidth: width - 788,
                plateTop: myPlateTop,
                plateHeight: PLATE_HEIGHT,
                matBottom: myMatBottom,
                commander: compact ? { w: 112, h: 82 } : { w: 66, h: 92 },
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
                panelTop: 0,
                panels: [{ x: 0, width, cx }],
                shift,
            },
            hand,
            settings: { x: width - 64, y: 16 },
            preview: { x: 20, y: height - 486, w: 264, h: 368 },
            dock,
            stack,
        };
    }

    // Two or three opponents share the top of the table, one panel each. Tilted, the far edge of the plane recedes and
    // narrows on screen, so the panels reach this far past the stage's sides and still fit the screen.
    const gap = 16;
    const spread = view === 'flat' ? 0 : 90;
    const panelWidth = Math.floor((width + 2 * spread - 16 - gap * (opponents - 1)) / opponents);
    const panels = Array.from({ length: opponents }, (_, i) => {
        const x = 8 - spread + i * (panelWidth + gap);
        return { x, width: panelWidth, cx: x + Math.round(panelWidth / 2) };
    });
    // The viewer's nameplate is a strip along the top of its mat, by the seam, like each opponent's panel header.
    const plateHeight = 42;
    const seam = 344;
    const plateTop = seam + 14;
    // The slots are whole cards in both styles, as with one opponent: compact only draws a landscape crop inside them.
    const compact = mode === 'compact';
    const myLand: RowSize = [74, 103, 10];
    const myCreature: RowSize = [114, 159, 18];
    // Tilted, the far edge of the plane still has a little room above the panels' flat place: they reach this far up
    // into it, and their cards grow to use the depth. Flat, they start at the top of the stage.
    const lift = view === 'flat' ? 0 : 90;
    const oppLand: RowSize = lift > 0 ? [64, 90, 8] : [58, 81, 8];
    const oppCreature: RowSize = lift > 0 ? [98, 137, 16] : [90, 126, 16];
    const panelTop = 8 - lift;
    const panelBottom = 334;
    // Each panel's header is the nameplate along its top edge; the mat begins under it. Lands lie along the top of the
    // mat and creatures along the seam, as with one opponent. The viewer's creatures stand under its nameplate and its
    // lands along the bottom of its mat, just above the hand.
    const oppMatTop = panelTop + 4 + 42 + 6;
    const myMatBottom = hand.top - 8;
    const meLandY = myMatBottom - 16 - myLand[1];
    const oppLandY = oppMatTop + 10;
    return {
        width,
        height,
        cx,
        pile: [70, 98],
        seam,
        multi,
        tilt: 26,
        me: {
            land: myLand,
            creature: myCreature,
            landY: meLandY,
            creatureY: plateTop + plateHeight + 10,
            rowWidth: width - 640,
            plateTop,
            plateHeight,
            matBottom: myMatBottom,
            commander: compact ? { w: 112, h: 82 } : { w: 62, h: 86 },
        },
        opponent: {
            land: oppLand,
            creature: oppCreature,
            landY: oppLandY,
            // Lands along the top of the mat, creatures along the seam, as with one opponent.
            creatureY: Math.max(oppLandY + oppLand[1] + 7, panelBottom - 12 - oppCreature[1]),
            rowWidth: panelWidth - 24,
            portraitTop: panelTop + 4,
            portraitSize: 42,
            matTop: oppMatTop,
            panelTop,
            panels,
            shift: 0,
        },
        hand,
        // Under the seam, beside the viewer's mat, clear of the widened panels above.
        settings: { x: width - 56, y: seam + 64 },
        preview: { x: 20, y: height - 472, w: 252, h: 351 },
        dock,
        stack,
    };
}

/** A card in compact mode is the art crop of a whole card: landscape, this tall for its width. */
const CROP_RATIO = 0.72;
/** A compact card is wider than the whole card's slot, as the landscape cards of the prototype are. */
const CROP_WIDEN = 1.6;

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
    // Prefix sums: the width of any slice is prefix[to] - prefix[from] plus the gaps between its items.
    const prefix: number[] = [0];
    for (const value of widths) prefix.push(prefix[prefix.length - 1] + value);
    const width = (from: number, to: number) => prefix[to] - prefix[from] + gap * Math.max(0, to - from - 1);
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
    artifacts?: RowItem[];
}

/**
 * Lays out one seat's rows in the block of the table between `top` and `bottom`. Creatures sit large on the frontline;
 * lands sit on the left of the backline and artifacts/enchantments sit on the right, with no visible divider. All the
 * seat's cards share one scale `k`, shrinking together when crowded.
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
): { creatures: RowSpot[]; lands: RowSpot[]; artifacts: RowSpot[] } {
    const artifacts = rows.artifacts ?? [];
    const planLine = (items: RowItem[], size: RowSize, k: number, widthLimit: number) => {
        if (items.length === 0) return { splits: [] as number[], height: 0 };
        const splits = splitRow(itemWidths(items, size, k), size[2] * k, widthLimit);
        return { splits, height: splits.length * size[1] * k + (splits.length - 1) * LINE_GAP };
    };
    const backWidths = (k: number) => {
        const groupGap = Math.max(16, 28 * k);
        if (rows.lands.length === 0) return { landMax: 0, artMax: maxWidth };
        if (artifacts.length === 0) return { landMax: maxWidth, artMax: 0 };
        const avail = Math.max(120, maxWidth - groupGap);
        const lw =
            itemWidths(rows.lands, landSize, k).reduce((t, v) => t + v, 0) +
            landSize[2] * k * Math.max(0, rows.lands.length - 1);
        const aw =
            itemWidths(artifacts, landSize, k).reduce((t, v) => t + v, 0) +
            landSize[2] * k * Math.max(0, artifacts.length - 1);
        if (lw + aw <= avail) return { landMax: lw + 1, artMax: aw + 1 };
        const ratio = Math.min(0.72, Math.max(0.28, lw / Math.max(1, lw + aw)));
        return { landMax: avail * ratio, artMax: avail * (1 - ratio) };
    };
    const rowGap = (k: number) => Math.max(MIN_ROW_GAP, 16 * k);
    const room = bottom - top;
    // Every plan at one scale: the lines each row needs and the height they take.
    const planAt = (k: number) => {
        const c = planLine(rows.creatures, creatureSize, k, maxWidth);
        const bw = backWidths(k);
        const l = planLine(rows.lands, landSize, k, bw.landMax);
        const a = planLine(artifacts, landSize, k, bw.artMax);
        const back = Math.max(l.height, a.height);
        const needed = c.height + back + (c.height > 0 && back > 0 ? rowGap(k) : 0);
        return { c, bw, l, a, needed };
    };
    // The scale walks the same 0.01 grid the old loop stepped by 0.02: 1.00, 0.98, …, 0.40. A binary search finds the
    // largest step whose rows still fit, in a handful of plans instead of up to thirty-one.
    const scaleAt = (step: number) => Math.round((1 - 0.02 * step) * 100) / 100;
    const lastStep = Math.round((1 - MIN_SCALE) / 0.02);
    let fit = -1;
    let lo = 0;
    let hi = lastStep;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (planAt(scaleAt(mid)).needed <= room) {
            fit = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    const k = fit < 0 ? MIN_SCALE : scaleAt(fit);
    const { c, bw, l, a } = planAt(k);
    // Where each group's top edge falls: centred on its row's place, then pushed into the block and apart.
    const creatureFirst = creatureCentre <= landCentre;
    const bh = Math.max(l.height, a.height);
    const first = creatureFirst ? { height: c.height, centre: creatureCentre } : { height: bh, centre: landCentre };
    const second = creatureFirst ? { height: bh, centre: landCentre } : { height: c.height, centre: creatureCentre };
    const gap = first.height > 0 && second.height > 0 ? rowGap(k) : 0;
    let firstTop = Math.max(top, first.centre - first.height / 2);
    let secondTop = Math.min(bottom - second.height, second.centre - second.height / 2);
    if (firstTop + first.height + gap > secondTop) {
        secondTop = Math.min(bottom - second.height, firstTop + first.height + gap);
        firstTop = Math.max(top, Math.min(firstTop, secondTop - gap - first.height));
    }
    const place = (
        items: RowItem[],
        size: RowSize,
        p: { splits: number[] },
        groupTop: number,
        align: 'center' | 'left' | 'right',
        widthLimit: number,
    ): RowSpot[] => {
        const w = size[0] * k;
        const h = size[1] * k;
        const widths = itemWidths(items, size, k);
        const leftEdge = cx - maxWidth / 2;
        const rightEdge = cx + maxWidth / 2;
        return p.splits.flatMap((from, line) => {
            const to = p.splits[line + 1] ?? items.length;
            let gapX = size[2] * k;
            const body = widths.slice(from, to).reduce((t, v) => t + v, 0);
            const count = to - from;
            if (count > 1 && body + gapX * (count - 1) > widthLimit) gapX = (widthLimit - body) / (count - 1);
            const totalW = body + gapX * Math.max(0, count - 1);
            let x = align === 'left' ? leftEdge : align === 'right' ? rightEdge - totalW : cx - totalW / 2;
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
        creatures: place(rows.creatures, creatureSize, c, creatureTop, 'center', maxWidth),
        lands: place(rows.lands, landSize, l, landTop, 'left', bw.landMax || maxWidth),
        artifacts: place(artifacts, landSize, a, landTop, 'right', bw.artMax || maxWidth),
    };
}
