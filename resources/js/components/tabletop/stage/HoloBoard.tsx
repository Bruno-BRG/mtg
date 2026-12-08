import type { ReactNode } from 'react';
import { playmatStyle } from '../../../lib/cosmeticArt';

export interface BoardRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * Where the hologram goes, in the same pixels as the cards: the stage's size, the seam between the halves, the centre
 * of the sigil, one field frame per side and the row the plane tilts about.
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
export const BOARD_TILT = { perspective: 1400, angle: 40 };

/**
 * The battlefield's plane. Everything inside lies on the playmat in perspective: the mat, the hologram, the cards and
 * the piles, so a card dropped on the field lands on the same surface the frames are drawn on.
 */
export function BoardPlane({
    layout,
    glow,
    flat = false,
    children,
}: {
    layout: BoardLayout;
    glow: string;
    flat?: boolean;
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
                    transform: flat ? 'none' : `rotateX(${BOARD_TILT.angle}deg)`,
                    ['--holo' as string]: glow,
                }}
            >
                {children}
            </div>
        </div>
    );
}

/** The five points of the sigil's star, drawn as one stroke from point to every second point. */
function starPath(cx: number, cy: number, r: number): string {
    return Array.from({ length: 6 }, (_, i) => {
        const a = -Math.PI / 2 + ((i * 2) % 5) * ((Math.PI * 2) / 5);
        return `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ');
}

/** Quarter rings in each corner of a frame, the frame's ornament. */
function cornerArcs(f: BoardRect, inset: number): string {
    const corners: [number, number, number, number][] = [
        [f.x + inset, f.y + inset, 1, 1],
        [f.x + f.w - inset, f.y + inset, -1, 1],
        [f.x + f.w - inset, f.y + f.h - inset, -1, -1],
        [f.x + inset, f.y + f.h - inset, 1, -1],
    ];
    return corners
        .flatMap(([x, y, sx, sy]) =>
            [14, 24].map((r) => `M${x + sx * r} ${y} A${r} ${r} 0 0 ${sx * sy > 0 ? 1 : 0} ${x} ${y + sy * r}`),
        )
        .join(' ');
}

/**
 * The field under the cards: the seat's playmat as a flat print, and over it a hologram in the mat's glow colour (a
 * frame around each side's field, the seam and the sigil where it crosses the middle).
 */
export function HoloField({
    layout,
    playmatId,
    glow,
}: {
    layout: BoardLayout;
    playmatId: string | null;
    glow: string;
}) {
    const { width: w, height: h, seam, cx, fields } = layout;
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
            {/* The mat runs well past the screen's edges, since the far side of the tilted plane recedes. */}
            <div
                className="stage-mat"
                style={{
                    ...playmatStyle(playmatId),
                    left: -w * 0.7,
                    top: -h * 1.6,
                    width: w * 2.4,
                    height: h * 2.9,
                }}
            />
            <svg
                className="stage-holo"
                width={w}
                height={h}
                viewBox={`0 0 ${w} ${h}`}
                style={{ ['--holo' as string]: glow }}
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
                    <linearGradient id="holo-sweep" x1="0" x2="1" y1="0" y2="0.3">
                        <stop offset="0" stopColor={glow} stopOpacity="0" />
                        <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.9" />
                        <stop offset="1" stopColor={glow} stopOpacity="0" />
                        <animateTransform
                            attributeName="gradientTransform"
                            type="translate"
                            from="-1 0"
                            to="1.4 0"
                            dur="6s"
                            repeatCount="indefinite"
                        />
                    </linearGradient>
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
                    {fields.map((f, i) => (
                        <g key={`frame${i}`}>
                            <rect x={f.x} y={f.y} width={f.w} height={f.h} rx={22} strokeWidth={2} />
                            <rect
                                x={f.x + 7}
                                y={f.y + 7}
                                width={f.w - 14}
                                height={f.h - 14}
                                rx={16}
                                strokeWidth={1}
                                opacity={0.5}
                            />
                            <path d={cornerArcs(f, 7)} strokeWidth={1.4} />
                        </g>
                    ))}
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
                {/* A band of light sweeping across the frames now and then, as a hologram refreshes. */}
                <g className="stage-holo-sweep" stroke="url(#holo-sweep)">
                    {fields.map((f, i) => (
                        <rect key={`sweep${i}`} x={f.x} y={f.y} width={f.w} height={f.h} rx={22} strokeWidth={2.5} />
                    ))}
                </g>
            </svg>
        </>
    );
}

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
