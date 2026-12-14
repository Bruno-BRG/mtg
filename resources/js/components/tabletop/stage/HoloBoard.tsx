import { memo, type ReactNode } from 'react';
import { opponentMat, playmatStyle } from '../../../lib/cosmeticArt';

export interface BoardRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * Where the hologram goes, in the same pixels as the cards: the stage's size, the seam between the halves, the centre
 * of the sigil, one field per side and the row the plane tilts about.
 */
export interface BoardLayout {
    width: number;
    height: number;
    seam: number;
    cx: number;
    fields: BoardRect[];
    /** The stage row the plane tilts about. It stays exactly where it is drawn; rows above it recede. */
    pivot: number;
}

/**
 * How the battlefield lies: tilted back by `angle` degrees about the pivot row, seen from `perspective` pixels away.
 * The top-down view lays it flat.
 */
export const BOARD_TILT = { perspective: 1400, angle: 26 };

/**
 * The battlefield's plane. Everything inside lies on the playmat in perspective: the mat, the hologram, the cards and
 * the piles, so a card dropped on the field lands on the same surface the field is drawn on.
 */
function BoardPlaneBase({
    layout,
    glow,
    flat = false,
    angle = BOARD_TILT.angle,
    children,
}: {
    layout: BoardLayout;
    glow: string;
    flat?: boolean;
    /** The tilt in degrees, when the table's layout asks for another than the usual one. */
    angle?: number;
    children: ReactNode;
}) {
    return (
        <div
            className={`stage-board3d${flat ? ' stage-board-flat' : ''}`}
            style={
                flat
                    ? undefined
                    : {
                          perspective: `${BOARD_TILT.perspective}px`,
                          perspectiveOrigin: `${layout.width / 2}px ${layout.height / 2}px`,
                      }
            }
        >
            <div
                className="stage-plane"
                style={{
                    transformOrigin: `${layout.width / 2}px ${layout.pivot}px`,
                    transform: flat ? 'none' : `rotateX(${angle}deg)`,
                    ['--holo' as string]: glow,
                }}
            >
                {children}
            </div>
        </div>
    );
}

/** The plane keeps its place while its layout stays the same; its children always come from the render above. */
export const BoardPlane = memo(BoardPlaneBase);

/** Whether two layouts put the plane in the same place, whatever objects each render made. */
function sameBoardLayout(a: BoardLayout, b: BoardLayout): boolean {
    return (
        a.width === b.width &&
        a.height === b.height &&
        a.seam === b.seam &&
        a.cx === b.cx &&
        a.pivot === b.pivot &&
        a.fields.length === b.fields.length &&
        a.fields.every(
            (field, i) =>
                field.x === b.fields[i].x &&
                field.y === b.fields[i].y &&
                field.w === b.fields[i].w &&
                field.h === b.fields[i].h,
        )
    );
}

/** The five points of the sigil's star, drawn as one stroke from point to every second point. */
function starPath(cx: number, cy: number, r: number): string {
    return Array.from({ length: 6 }, (_, i) => {
        const a = -Math.PI / 2 + ((i * 2) % 5) * ((Math.PI * 2) / 5);
        return `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ');
}

/**
 * The field under the cards: the seat's playmat as a flat print, and over it a hologram in the mat's glow colour (the
 * tinted field of each side, the seam and the sigil where it crosses the middle).
 */
function HoloFieldBase({
    layout,
    playmatId,
    glow,
    sleeves,
    detail = 1,
}: {
    layout: BoardLayout;
    playmatId: string | null;
    glow: string;
    /** Same order as the field rectangles: the viewer, then each opponent. */
    sleeves: (string | null)[];
    /**
     * Screen pixels per stage pixel (the stage's scale, at most 1). Under perspective the browser rasterizes a layer
     * at the full device pixel ratio per CSS pixel and ignores the stage's own scale, so on a phone the mat and the
     * hologram cost about five times the pixels the screen shows and overflow the web view's tile memory: part of
     * the table then is not drawn at all. They are drawn at this fraction of their size and enlarged back on the
     * plane, which rasterizes them at the screen's resolution.
     */
    detail?: number;
}) {
    const k = Math.min(1, Math.max(0.25, detail));
    const { width: w, height: h, seam, cx, fields } = layout;
    const R = Math.min(34, h * 0.04);
    const left = Math.min(...fields.map((f) => f.x));
    const right = Math.max(...fields.map((f) => f.x + f.w));
    const knots = [-1, 1].flatMap((dir) => {
        const from = cx + dir * R * 1.3;
        const to = dir < 0 ? left : right;
        return [0.3, 0.62].map((at) => from + (to - from) * at);
    });
    return (
        <>
            {fields.map((field, i) => (
                <div
                    key={i}
                    aria-hidden
                    className="stage-mat"
                    style={{
                        left: field.x,
                        top: field.y,
                        width: field.w * k,
                        height: field.h * k,
                        borderRadius: 20 * k,
                        transform: `scale(${1 / k})`,
                        ...(i === 0 ? playmatStyle(playmatId, sleeves[i]) : opponentMat(sleeves[i])),
                    }}
                />
            ))}
            <svg
                className="stage-holo"
                width={w * k}
                height={h * k}
                viewBox={`0 0 ${w} ${h}`}
                style={{ ['--holo' as string]: glow, transform: `scale(${1 / k})` }}
                aria-hidden
            >
                <defs>
                    <filter id="holo-glow" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur stdDeviation="3" result="blur" />
                        <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                    <linearGradient id="holo-seam" x1="0" x2="1">
                        <stop offset="0" stopColor={glow} stopOpacity="0" />
                        <stop offset="0.12" stopColor={glow} stopOpacity="0.9" />
                        <stop offset="0.88" stopColor={glow} stopOpacity="0.9" />
                        <stop offset="1" stopColor={glow} stopOpacity="0" />
                    </linearGradient>
                </defs>
                <g className="stage-holo-lines" filter="url(#holo-glow)">
                    <line x1={left - 40} y1={seam} x2={cx - R * 1.3} y2={seam} stroke="url(#holo-seam)" />
                    <line x1={cx + R * 1.3} y1={seam} x2={right + 40} y2={seam} stroke="url(#holo-seam)" />
                    {knots.map((x) => (
                        <path
                            key={x}
                            className="stage-holo-knot"
                            d={`M${x} ${seam - 7} L${x + 7} ${seam} L${x} ${seam + 7} L${x - 7} ${seam} Z`}
                        />
                    ))}
                    <g className="stage-holo-sigil" style={{ transformOrigin: `${cx}px ${seam}px` }}>
                        <circle cx={cx} cy={seam} r={R} strokeWidth={2} />
                        <circle cx={cx} cy={seam} r={R * 0.86} strokeWidth={1} />
                        <path d={starPath(cx, seam, R * 0.8)} strokeWidth={1.3} />
                    </g>
                    <g className="stage-holo-runes" style={{ transformOrigin: `${cx}px ${seam}px` }}>
                        {Array.from({ length: 36 }, (_, i) => {
                            const a = (i / 36) * Math.PI * 2;
                            return (
                                <circle
                                    key={i}
                                    className="stage-holo-knot"
                                    cx={cx + Math.cos(a) * R * 1.15}
                                    cy={seam + Math.sin(a) * R * 1.15}
                                    r={i % 6 === 0 ? 2.6 : 1.3}
                                />
                            );
                        })}
                    </g>
                </g>
            </svg>
        </>
    );
}

/** Keep the prints stable while the cards on top change. */
export const HoloField = memo(
    HoloFieldBase,
    (prev, next) =>
        sameBoardLayout(prev.layout, next.layout) &&
        prev.playmatId === next.playmatId &&
        prev.glow === next.glow &&
        prev.sleeves.length === next.sleeves.length &&
        prev.sleeves.every((id, i) => id === next.sleeves[i]) &&
        prev.detail === next.detail,
);

/**
 * A pile as a stack of real cards lying on the mat: one slice per few cards, each lifted off the plane and set back a little so the stack's edge shows, with the top
 * card's face (a sleeve, the graveyard's top card) at the top of the stack.
 */
export function PileStack({ count, children }: { count: number; children: ReactNode }) {
    const slices = count <= 0 ? 0 : Math.min(16, Math.ceil(count / 5));
    return (
        <div className="stage-heap">
            {Array.from({ length: slices }, (_, i) => (
                <div key={i} className="stage-heap-slice" style={{ ['--i' as string]: i }} />
            ))}
            <div className="stage-heap-top" style={{ ['--i' as string]: slices }}>
                {children}
            </div>
        </div>
    );
}
