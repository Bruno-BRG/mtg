import { memo, type ReactNode } from 'react';
import { playmatStyle } from '../../../lib/cosmeticArt';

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

/** The largest side of one mat tile, in stage pixels. Kept small enough to stay under 4096 device pixels on a phone. */
const MAT_TILE = 640;
/** Darkens the mat toward its edges so the field in the middle reads first. */
const MAT_VIGNETTE =
    'radial-gradient(38% 34% at 50% 52%, rgb(0 0 0 / 0) 0%, rgb(0 0 0 / 0.25) 60%, rgb(0 0 0 / 0.72) 100%)';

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
    angle = BOARD_TILT.angle,
    detail = 1,
}: {
    layout: BoardLayout;
    playmatId: string | null;
    glow: string;
    /** The plane's tilt in degrees (0 when flat), so the mat can be sized to cover the screen exactly. */
    angle?: number;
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
    // The mat element must cover the whole screen once the plane is tilted, but no larger: an oversized element
    // overflowed the phone GPU texture and the print vanished from part of the screen, while one sized by the flat
    // stage showed its projected edge as a diagonal seam. Invert the projection instead: screen rows depend only on
    // the plane row, so solve for the plane rows seen at the top and bottom of the screen, then widen enough for
    // the corners at those rows (the perspective factor there says how far a plane pixel lands from the centre).
    const theta = (angle * Math.PI) / 180;
    const P = BOARD_TILT.perspective;
    const A = layout.pivot - h / 2;
    const uFor = (screenY: number) => {
        const dy = screenY - h / 2;
        return (P * (dy - A)) / (dy * Math.sin(theta) + P * Math.cos(theta));
    };
    const uTop = uFor(0);
    const uBottom = uFor(h);
    const sFor = (u: number) => P / (P - u * Math.sin(theta));
    const halfW = Math.max(w / 2 / sFor(uTop), w / 2 / sFor(uBottom)) + 48;
    const matX = w / 2 - halfW;
    const matY = layout.pivot + uTop - 48;
    const matW = halfW * 2;
    const matH = layout.pivot + uBottom + 48 - matY;
    // The print and its vignette keep the box they always had (2.4w x 2.9h from -0.7w, -1.6h), so the mat looks the
    // same whatever part of it the screen shows.
    const printW = w * 2.4;
    const printH = h * 2.9;
    const printX = -w * 0.7;
    const printY = -h * 1.6;
    const mat = playmatStyle(playmatId);
    // A phone's web view draws each element on the tilted plane as one texture of at most 4096 device pixels, and
    // leaves the rest of a larger one blank: that was the half of the screen without a mat. The mat is cut into tiles
    // well under that limit, each drawing its part of the one print. Neighbours overlap by a pixel, so no seam shows.
    const cols = Math.max(1, Math.ceil(matW / MAT_TILE));
    const rows = Math.max(1, Math.ceil(matH / MAT_TILE));
    const tileW = matW / cols;
    const tileH = matH / rows;
    // Each tile is laid out at k of its size (print included) and enlarged by 1/k from its top left corner.
    const tiles = Array.from({ length: cols * rows }, (_, i) => {
        const x = matX + (i % cols) * tileW - 1;
        const y = matY + Math.floor(i / cols) * tileH - 1;
        const at = `${(printX - x) * k}px ${(printY - y) * k}px`;
        return { key: i, x, y, at };
    });
    const R = Math.min(92, h * 0.11);
    const left = Math.min(...fields.map((f) => f.x));
    const right = Math.max(...fields.map((f) => f.x + f.w));
    const knots = [-1, 1].flatMap((dir) => {
        const from = cx + dir * R * 1.3;
        const to = dir < 0 ? left : right;
        return [0.3, 0.62].map((at) => from + (to - from) * at);
    });
    return (
        <>
            {tiles.map((tile) => (
                <div
                    key={tile.key}
                    className="stage-mat"
                    style={{
                        left: tile.x,
                        top: tile.y,
                        width: (tileW + 2) * k,
                        height: (tileH + 2) * k,
                        transform: `scale(${1 / k})`,
                        backgroundColor: mat.backgroundColor,
                        backgroundImage: `${MAT_VIGNETTE}, ${String(mat.backgroundImage)}`,
                        backgroundSize: `${printW * k}px ${printH * k}px`,
                        backgroundPosition: `${tile.at}, ${tile.at}`,
                        backgroundRepeat: 'no-repeat',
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
                {fields.map((f, i) => (
                    <rect
                        key={`fill${i}`}
                        className="stage-holo-fill"
                        x={f.x}
                        y={f.y}
                        width={f.w}
                        height={f.h}
                        rx={22}
                    />
                ))}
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

/** The mat, the hologram and its tiles are drawn again only when the plane they print on really moved. */
export const HoloField = memo(
    HoloFieldBase,
    (prev, next) =>
        sameBoardLayout(prev.layout, next.layout) &&
        prev.playmatId === next.playmatId &&
        prev.glow === next.glow &&
        prev.angle === next.angle &&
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
