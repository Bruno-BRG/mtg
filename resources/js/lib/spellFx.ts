import { useLayoutEffect, useRef } from 'react';
import { frameColors } from '../components/tabletop/stage/cardColors';
import type { CardView, MatchView, StackItem } from '../types/match';
import { cardMotionStrength, motionMs } from './cardMotion';
import { performanceLevel } from './performance';
import { tableSounds } from './tableSounds';

/*
 * Table effects. The frequent ones (mana, casting, a permanent arriving) are a few small elements animated with
 * transform and opacity only, which the compositor runs without the main thread. The rare, bigger ones (a permanent
 * breaking, an exile, a counter, a board wipe) draw on a canvas that exists only while they run. Every effect starts
 * from boxes measured on the page, so the tilted board's perspective is already in them.
 * These are reactions to the seat view; nothing here decides or checks anything about the game.
 */

export type Mana = 'W' | 'U' | 'B' | 'R' | 'G' | 'C';

interface Palette {
    core: string;
    hot: string;
    edge: string;
}

const PALETTES: Record<Mana, Palette> = {
    W: { core: '#fffdf0', hot: '#ffe9a8', edge: '#f2c46d' },
    U: { core: '#effcff', hot: '#86dcff', edge: '#2f7dff' },
    B: { core: '#f3e9ff', hot: '#c39af0', edge: '#5a1d86' },
    R: { core: '#fff4cc', hot: '#ffae45', edge: '#ff3a1c' },
    G: { core: '#f3ffd9', hot: '#9ff07c', edge: '#1d9e57' },
    C: { core: '#ffffff', hot: '#dbe2ee', edge: '#8792a8' },
};

const LEGEND_GOLD = '#ffd36b';

const TAU = Math.PI * 2;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** 0 → 1 over [from, to] of the effect's own time. */
const span = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));

export function manaOf(card: CardView | undefined): Mana[] {
    if (!card) return ['C'];
    return frameColors(card) as Mana[];
}

// ---------- Light effects: elements animated on the compositor ----------

function spawn(className: string, color: string, parent: Element = document.body): HTMLElement {
    const el = document.createElement('span');
    el.className = className;
    el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--c', color);
    parent.append(el);
    return el;
}

function run(el: HTMLElement, keyframes: Keyframe[], duration: number, delay = 0, easing = 'ease-out'): void {
    const animation = el.animate(keyframes, {
        duration: motionMs(duration),
        delay: motionMs(delay),
        easing,
        fill: 'backwards',
    });
    animation.onfinish = animation.oncancel = () => el.remove();
}

/** Motes per tapped land, and the most a single update may send. */
function moteBudget(): { perLand: number; total: number } {
    const level = performanceLevel();
    return level === 'high'
        ? { perLand: 3, total: 18 }
        : level === 'balanced'
          ? { perLand: 2, total: 10 }
          : { perLand: 1, total: 4 };
}

/**
 * Mana leaving a tapped land: the land's rim flashes in its colour, and a few lights rise from it and stream to where the
 * mana is spent. Returns how many motes it sent, so a caller can stay within the update's budget.
 */
export function manaFlow(
    land: Element,
    colors: Mana[],
    to: { x: number; y: number } | null,
    delay: number,
    allowed: number,
): number {
    if (!cardMotionStrength()) return 0;
    const from = land.getBoundingClientRect();
    run(
        spawn('mana-ring', PALETTES[colors[0]].hot, land),
        [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }],
        520,
        delay,
    );
    const count = Math.min(moteBudget().perLand, allowed);
    for (let i = 0; i < count; i++) {
        const color = PALETTES[colors[i % colors.length]];
        const x0 = from.left + from.width * (count > 1 ? 0.3 + (0.4 * i) / (count - 1) : 0.5);
        const y0 = from.top + from.height * 0.5;
        const lean = (i - (count - 1) / 2) * 50;
        const point = (s: number) => {
            const rise = easeOut(span(s, 0, 0.3));
            const x = x0;
            const y = y0 - 30 * rise;
            if (!to) return { x, y: y - 50 * span(s, 0.3, 1) };
            // A quadratic curve to the target, bent through a point above the midpoint.
            const go = span(s, 0.3, 1) ** 1.6;
            const mx = (x + to.x) / 2 + lean;
            const my = Math.min(y, to.y) - 50;
            const a = (1 - go) ** 2;
            const b = 2 * (1 - go) * go;
            const c = go * go;
            return { x: a * x + b * mx + c * to.x, y: a * y + b * my + c * to.y };
        };
        const steps = [0, 0.18, 0.3, 0.5, 0.7, 0.86, 1];
        const mote = spawn('mana-mote', color.hot);
        Object.assign(mote.style, { left: `${x0}px`, top: `${y0}px` });
        run(
            mote,
            steps.map((s, k) => {
                const p = point(s);
                const last = k === steps.length - 1;
                return {
                    offset: s,
                    opacity: k === 0 || last ? 0 : 1,
                    transform: `translate(${(p.x - x0).toFixed(1)}px, ${(p.y - y0).toFixed(1)}px) scale(${k === 0 ? 0.4 : last ? 0.6 : 1})`,
                };
            }),
            760,
            delay + i * 60,
            'linear',
        );
    }
    return count;
}

/** A spell or ability goes on the stack: one or two thin rings of its colours open around it, over a soft flash. */
export function castSigil(x: number, y: number, colors: Mana[], scale = 1, kind: StackItem['kind'] = 'spell'): void {
    if (!cardMotionStrength()) return;
    const size = (kind === 'spell' ? 150 : 90) * scale;
    const place = (el: HTMLElement, s: number) =>
        Object.assign(el.style, { left: `${x - s / 2}px`, top: `${y - s / 2}px`, width: `${s}px`, height: `${s}px` });
    const flash = spawn('cast-flash', PALETTES[colors[0]].hot);
    place(flash, size);
    run(
        flash,
        [
            { opacity: 0, transform: 'scale(0.3)' },
            { opacity: 0.75, transform: 'scale(0.7)', offset: 0.25 },
            { opacity: 0, transform: 'scale(1)' },
        ],
        460,
    );
    colors.slice(0, 2).forEach((c, i) => {
        const ring = spawn('cast-ring', PALETTES[c].hot);
        place(ring, size);
        run(
            ring,
            [
                { opacity: 0, transform: 'scale(0.35)' },
                { opacity: 1, transform: 'scale(0.75)', offset: 0.3 },
                { opacity: 0, transform: 'scale(1.15)' },
            ],
            620,
            i * 90,
        );
    });
}

/**
 * A creature arrives: as it lands, a ring of its colour spreads on the mat around its foot. The ring is a child of the
 * card, so the board's tilt lays it flat on the cloth. A legendary one gets a second, gold ring.
 */
export function summon(card: HTMLElement, colors: Mana[], legendary: boolean, delay = 0): void {
    if (!cardMotionStrength()) return;
    const rings = legendary ? [LEGEND_GOLD, PALETTES[colors[0]].hot] : [PALETTES[colors[0]].hot];
    rings.forEach((color, i) => {
        run(
            spawn('summon-ring', color, card),
            [
                { opacity: 0, transform: 'scale(0.4)' },
                { opacity: 1, transform: 'scale(0.8)', offset: 0.25 },
                { opacity: 0, transform: 'scale(1.25)' },
            ],
            650,
            delay + 320 + i * 130,
        );
    });
}

/** A land or another permanent settles: a small, faint ring of its colour. */
export function landFall(card: HTMLElement, colors: Mana[], delay = 0): void {
    if (!cardMotionStrength()) return;
    run(
        spawn('summon-ring summon-ring-soft', PALETTES[colors[0]].hot, card),
        [
            { opacity: 0, transform: 'scale(0.5)' },
            { opacity: 0.7, transform: 'scale(0.85)', offset: 0.3 },
            { opacity: 0, transform: 'scale(1.1)' },
        ],
        520,
        delay,
    );
}

// ---------- Heavier effects: a canvas that exists only while one runs ----------

interface Fx {
    start: number;
    duration: number;
    draw: (ctx: CanvasRenderingContext2D, t: number) => void;
}

const running: Fx[] = [];
let canvas: HTMLCanvasElement | null = null;
let frame = 0;
let pixelRatio = 1;

function surface(): CanvasRenderingContext2D | null {
    if (!canvas || !canvas.isConnected) {
        canvas = document.createElement('canvas');
        canvas.className = 'spell-fx';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.append(canvas);
    }
    // Glows need no sharp pixels: a full-screen layer at a 2x screen's whole ratio costs four times what it shows.
    pixelRatio = Math.min(window.devicePixelRatio || 1, performanceLevel() === 'high' ? 1.25 : 1);
    const width = Math.round(window.innerWidth * pixelRatio);
    const height = Math.round(window.innerHeight * pixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
    return canvas.getContext('2d');
}

function play(duration: number, draw: Fx['draw'], delay = 0): void {
    if (!cardMotionStrength() || !surface()) return;
    running.push({ start: performance.now() + motionMs(delay), duration: motionMs(duration), draw });
    if (!frame) frame = requestAnimationFrame(tick);
}

function tick(now: number): void {
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
        frame = 0;
        running.length = 0;
        return;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = running.length - 1; i >= 0; i--) {
        const fx = running[i];
        const t = (now - fx.start) / fx.duration;
        if (t >= 1) {
            running.splice(i, 1);
            continue;
        }
        if (t < 0) continue;
        ctx.save();
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        fx.draw(ctx, t);
        ctx.restore();
    }
    if (running.length > 0 && !document.hidden) {
        frame = requestAnimationFrame(tick);
    } else {
        frame = 0;
        running.length = 0;
        canvas.remove();
        canvas = null;
    }
}

/** How many particles an effect may spend on this device. */
function amount(n: number): number {
    const level = { high: 1, balanced: 0.55, light: 0.22 }[performanceLevel()];
    return Math.max(2, Math.round(n * level * Math.max(0.5, cardMotionStrength())));
}

// One soft dot per colour, drawn once and stamped wherever a glow is needed.
const sprites = new Map<string, HTMLCanvasElement>();
function glow(color: string): HTMLCanvasElement {
    let sprite = sprites.get(color);
    if (!sprite) {
        sprite = document.createElement('canvas');
        sprite.width = sprite.height = 64;
        const c = sprite.getContext('2d');
        if (c) {
            const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.18, color);
            g.addColorStop(0.5, `${color}55`);
            g.addColorStop(1, `${color}00`);
            c.fillStyle = g;
            c.fillRect(0, 0, 64, 64);
        }
        sprites.set(color, sprite);
    }
    return sprite;
}

function dot(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, size: number, alpha: number) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(glow(color), x - size, y - size, size * 2, size * 2);
}

/** The card cracks with hot light along the fractures, then breaks into falling shards. */
export function shatterCard(rect: DOMRect, colors: Mana[]): void {
    const palette = PALETTES[colors[0]];
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const cracks = Array.from({ length: 4 }, (_, i) => {
        const a = (i / 4) * TAU + Math.random() * 0.8;
        const points = [{ x: cx, y: cy }];
        for (let k = 1; k <= 4; k++) {
            const r = (k / 4) * Math.max(rect.width, rect.height) * 0.62;
            const bend = a + (Math.random() - 0.5) * 0.7;
            points.push({ x: cx + Math.cos(bend) * r, y: cy + Math.sin(bend) * r });
        }
        return points;
    });
    const shards = Array.from({ length: amount(16) }, () => ({
        x: rect.left + Math.random() * rect.width,
        y: rect.top + Math.random() * rect.height,
        vx: (Math.random() - 0.5) * 120,
        vy: -40 - Math.random() * 90,
        spin: (Math.random() - 0.5) * 10,
        size: 4 + Math.random() * 7,
    }));
    play(1000, (ctx, t) => {
        const crack = span(t, 0, 0.32);
        const fade = 1 - span(t, 0.3, 0.55);
        if (fade > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineJoin = 'round';
            for (const points of cracks) {
                const shown = 1 + Math.floor(crack * (points.length - 1));
                for (const [width, color] of [
                    [6, palette.edge],
                    [1.6, palette.core],
                ] as const) {
                    ctx.globalAlpha = fade * (width > 2 ? 0.5 : 1);
                    ctx.strokeStyle = color;
                    ctx.lineWidth = width;
                    ctx.beginPath();
                    points.slice(0, shown + 1).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
                    ctx.stroke();
                }
            }
        }
        const fall = span(t, 0.3, 1);
        if (fall <= 0) return;
        const s = fall * 1.1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1 - fall;
        ctx.fillStyle = '#1b1d24';
        ctx.strokeStyle = palette.hot;
        ctx.lineWidth = 1;
        for (const shard of shards) {
            const x = shard.x + shard.vx * s;
            const y = shard.y + shard.vy * s + 260 * s * s;
            const a = shard.spin * s;
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            const pt = (u: number, v: number): [number, number] => [x + u * cos - v * sin, y + u * sin + v * cos];
            ctx.beginPath();
            ctx.moveTo(...pt(shard.size, 0));
            ctx.lineTo(...pt(-shard.size * 0.6, shard.size * 0.7));
            ctx.lineTo(...pt(-shard.size * 0.4, -shard.size * 0.8));
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    });
}

/** A portal pulls the card out of the game: light spirals inward to a point and closes. */
export function exileVortex(rect: DOMRect): void {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const R = Math.max(rect.width, rect.height) * 0.9;
    const list = Array.from({ length: amount(28) }, (_, i) => ({
        angle: (i / 28) * TAU,
        radius: 0.5 + Math.random() * 0.6,
        size: 2 + Math.random() * 3,
        color: i % 3 ? '#9fe8ff' : '#c8a8ff',
    }));
    play(1050, (ctx, t) => {
        const open = Math.sin(Math.PI * Math.min(1, t * 1.05));
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(cx, cy);
        for (let arm = 0; arm < 3; arm++) {
            ctx.save();
            ctx.rotate(t * 7 + (arm * TAU) / 3);
            ctx.globalAlpha = open * 0.75;
            ctx.strokeStyle = arm % 2 ? '#c8a8ff' : '#9fe8ff';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            for (let k = 0; k <= 30; k++) {
                const s = k / 30;
                const r = R * open * (1 - s) * 0.9;
                const a = s * 4.2;
                if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.75);
                else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.75);
            }
            ctx.stroke();
            ctx.restore();
        }
        for (const m of list) {
            const pull = 1 - easeOut(t);
            const a = m.angle + t * 9;
            dot(
                ctx,
                m.color,
                Math.cos(a) * R * m.radius * pull,
                Math.sin(a) * R * m.radius * pull * 0.75,
                m.size * 2,
                open,
            );
        }
        const core = span(t, 0.55, 0.8) * (1 - span(t, 0.8, 1));
        if (core > 0) dot(ctx, '#ffffff', 0, 0, R * 0.5 * core, core);
    });
}

/** A countered spell shatters like glass where it sat on the stack. */
export function counterShatter(x: number, y: number, colors: Mana[]): void {
    const glass = Array.from({ length: amount(26) }, (_, i) => ({
        angle: (i / 26) * TAU + Math.random() * 0.3,
        speed: 0.4 + Math.random() * 0.8,
        size: 4 + Math.random() * 8,
        spin: (Math.random() - 0.5) * 12,
    }));
    const palette = PALETTES[colors[0]];
    play(900, (ctx, t) => {
        ctx.globalCompositeOperation = 'lighter';
        const out = easeOut(t);
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = '#dff6ff';
        ctx.lineWidth = 3 * (1 - t);
        ctx.beginPath();
        ctx.arc(x, y, 30 + 110 * out, 0, TAU);
        ctx.stroke();
        if (t < 0.3) {
            dot(ctx, palette.edge, x, y, 150 * (1 - t * 3.3), 1 - t * 3.3);
            dot(ctx, '#ffffff', x, y, 80 * (1 - t * 3.3), 1 - t * 3.3);
        }
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = `${palette.hot}b0`;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        for (const g of glass) {
            const r = 160 * g.speed * out;
            const gx = x + Math.cos(g.angle) * r;
            const gy = y + Math.sin(g.angle) * r + 80 * t * t;
            const a = g.spin * t;
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            const pt = (u: number, v: number): [number, number] => [gx + u * cos - v * sin, gy + u * sin + v * cos];
            ctx.beginPath();
            ctx.moveTo(...pt(g.size, 0));
            ctx.lineTo(...pt(-g.size * 0.5, g.size * 0.6));
            ctx.lineTo(...pt(-g.size * 0.3, -g.size * 0.7));
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    });
}

/** A sweep of light crosses the whole table when many permanents go at once. */
export function boardWipe(colors: Mana[]): void {
    const palette = PALETTES[colors[0]];
    play(1200, (ctx, t) => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const y = -80 + (h + 160) * easeOut(t);
        ctx.globalCompositeOperation = 'lighter';
        const band = ctx.createLinearGradient(0, y - 90, 0, y + 30);
        band.addColorStop(0, `${palette.edge}00`);
        band.addColorStop(0.75, `${palette.hot}88`);
        band.addColorStop(0.92, palette.core);
        band.addColorStop(1, `${palette.core}00`);
        ctx.globalAlpha = 1 - span(t, 0.7, 1);
        ctx.fillStyle = band;
        ctx.fillRect(0, y - 90, w, 120);
        const flash = 1 - span(t, 0, 0.25);
        if (flash > 0) {
            ctx.globalAlpha = flash * 0.22;
            ctx.fillStyle = palette.hot;
            ctx.fillRect(0, 0, w, h);
        }
    });
}

// ---------- What the view says happened ----------

function centre(el: Element | null | undefined): { x: number; y: number } | null {
    const rect = el?.getBoundingClientRect();
    return rect && rect.width > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
}

function signature(item: StackItem): string {
    return `${item.kind}|${item.name}|${item.controller_seat}|${item.description}|${item.targets.join(',')}`;
}

function everyCard(view: MatchView): CardView[] {
    return view.players.flatMap((p) => [...p.hand, ...p.battlefield, ...p.graveyard, ...p.exile, ...p.command]);
}

/** A spell's colours: from the card of that name its controller held, or any visible card of that name. */
function spellColors(item: StackItem, before: MatchView, now: MatchView): Mana[] {
    const named = (view: MatchView) => {
        const owner = view.players.find((p) => p.seat === item.controller_seat);
        return (
            owner?.hand.find((c) => c.name === item.name) ??
            owner?.battlefield.find((c) => c.name === item.name) ??
            everyCard(view).find((c) => c.name === item.name)
        );
    };
    return manaOf(named(before) ?? named(now));
}

/**
 * Mana leaving tapped lands, rings for each spell or ability put on the stack, and a shatter when a spell is
 * countered. Zone changes on the battlefield are drawn by useTableMotion, which already measures every card.
 */
export function useSpellFx(view: MatchView, mySeat: number): void {
    const last = useRef<MatchView | null>(null);
    const stackSpot = useRef<{ x: number; y: number } | null>(null);

    useLayoutEffect(() => {
        const before = last.current;
        last.current = view;
        if (!before || before.match_id !== view.match_id || !cardMotionStrength()) {
            stackSpot.current = centre(document.querySelector('[data-stack-top="true"]'));
            return;
        }
        // Measured only when the stack changed: each read here forces a layout in the middle of the commit.
        const stackOf = (v: MatchView) => v.stack.map(signature).join('\n');
        const stackChanged = stackOf(before) !== stackOf(view);
        const topEl = stackChanged ? document.querySelector('[data-stack-top="true"]') : null;
        const topRect = topEl?.getBoundingClientRect();
        const topNow =
            topRect && topRect.width > 0
                ? { x: topRect.left + topRect.width / 2, y: topRect.top + topRect.height / 2 }
                : null;
        const lastSpot = stackSpot.current;
        if (topNow) stackSpot.current = topNow;

        const screen = { x: window.innerWidth / 2, y: window.innerHeight * 0.46 };
        const oldSigs = before.stack.map(signature);
        const top = view.stack[view.stack.length - 1];
        const fresh = top !== undefined && !oldSigs.includes(signature(top));

        // Tapped lands send their mana to the spell, or to their controller when nothing new is on the stack.
        const tappedBefore = new Map(before.players.flatMap((p) => p.battlefield).map((c) => [c.id, c.tapped]));
        let budget = moteBudget().total;
        let taps = 0;
        for (const player of view.players) {
            let target: { x: number; y: number } | null | undefined;
            for (const card of player.battlefield) {
                if (!card.tapped || tappedBefore.get(card.id) !== false) continue;
                if (!card.type_line.toLowerCase().includes('land')) continue;
                const body = document.querySelector(`[data-card-id="${card.id}"] .table-card-body`);
                if (!body) continue;
                target ??= fresh
                    ? (topNow ?? screen)
                    : centre(document.querySelector(`[data-avatar-seat="${player.seat}"]`));
                const colors = manaOf(card);
                budget -= manaFlow(body, colors, target, taps * 60, budget);
                if (taps < 3) tableSounds.mana(colors[0], taps * 0.07);
                taps += 1;
            }
        }

        if (fresh) {
            const colors = top.kind === 'spell' ? spellColors(top, before, view) : ['C' as Mana];
            // An opponent's spell is shown big in the middle first (TableFlourishes); the rings open behind it.
            const revealed = top.kind === 'spell' && top.controller_seat !== mySeat;
            const at = revealed ? screen : (topNow ?? screen);
            const scale = revealed
                ? Math.min(2.2, window.innerHeight / 400)
                : Math.min(2.2, Math.max(0.8, (topRect?.width ?? 140) / 130));
            castSigil(at.x, at.y, colors, scale, top.kind);
            if (top.kind === 'spell') tableSounds.cast(colors[0], taps > 0 ? 0.12 : 0);
            else tableSounds.ability();
        }

        // Forge logs "Send countered spell to …" when it counters one.
        const newLines = view.log.length > before.log.length ? view.log.slice(before.log.length) : [];
        const countered = newLines.some((line) => /countered/i.test(line.text));
        if (countered && view.stack.length < before.stack.length) {
            const gone = before.stack.find((item) => !view.stack.some((s) => signature(s) === signature(item)));
            const spot = lastSpot ?? screen;
            counterShatter(spot.x, spot.y, gone ? spellColors(gone, before, view) : ['U']);
            tableSounds.shatter();
        }
    }, [view, mySeat]);
}
