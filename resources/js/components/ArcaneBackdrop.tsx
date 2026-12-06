import React, { useEffect, useRef } from 'react';

interface Ember {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    alpha: number;
    color: string;
    phase: number;
}

interface Streak {
    x: number;
    y: number;
    vx: number;
    vy: number;
    len: number;
    life: number;
    maxLife: number;
    color: string;
}

const MANA_COLORS = ['#fff3d1', '#38bdf8', '#a855f7', '#ef4444', '#22c55e'];

/**
 * Full-screen 60fps HTML5 Canvas MTG Planar Orrery & Mana Rift:
 * - Counter-rotating glowing astrolabe rings & 8-point Planeswalker compass
 * - 5 orbiting W/U/B/R/G mana orbs with luminous comet trails & crackling leyline arcs
 * - Mouse-reactive glowing mana embers & shooting astral streaks
 */
export const ArcaneBackdrop: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let width = window.innerWidth;
        let height = window.innerHeight;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);

        const resize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener('resize', resize);

        const mouse = { x: -9999, y: -9999 };
        const onMove = (e: PointerEvent) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        const getThemeGold = () =>
            getComputedStyle(document.documentElement).getPropertyValue('--color-gold').trim() || '#d9b26a';

        // Seed 52 glowing mana embers
        const embers: Ember[] = Array.from({ length: 52 }, (_, i) => ({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.35,
            vy: -(0.35 + Math.random() * 0.85),
            r: 1.5 + Math.random() * 3.2,
            alpha: 0.3 + Math.random() * 0.65,
            color: i % 3 === 0 ? getThemeGold() : MANA_COLORS[i % MANA_COLORS.length],
            phase: Math.random() * Math.PI * 2,
        }));

        const streaks: Streak[] = [];
        let raf = 0;
        let t = 0;

        const spawnStreak = () => {
            const fromLeft = Math.random() > 0.5;
            const speed = 7 + Math.random() * 6;
            const angle = fromLeft ? -0.35 + Math.random() * 0.35 : Math.PI + 0.05 + Math.random() * 0.3;
            streaks.push({
                x: fromLeft ? -40 : width + 40,
                y: Math.random() * height * 0.75,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed * 0.5 + 1.2,
                len: 70 + Math.random() * 90,
                life: 0,
                maxLife: 45 + Math.random() * 30,
                color: Math.random() > 0.4 ? getThemeGold() : MANA_COLORS[Math.floor(Math.random() * 5)],
            });
        };

        const draw = () => {
            if (document.hidden) {
                raf = requestAnimationFrame(draw);
                return;
            }

            t += reducedMotion ? 0 : 0.006;
            const gold = getThemeGold();
            const cx = width / 2;
            const cy = height / 2;
            const scale = Math.min(width, height) * 0.46;

            ctx.clearRect(0, 0, width, height);

            // 1. Subtle pulsing central planar core glow
            const corePulse = 0.12 + Math.sin(t * 2.2) * 0.04;
            const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.15);
            coreGrad.addColorStop(0, `${gold}30`);
            coreGrad.addColorStop(0.45, `${gold}0d`);
            coreGrad.addColorStop(1, 'transparent');
            ctx.fillStyle = coreGrad;
            ctx.globalAlpha = corePulse * 3.5;
            ctx.fillRect(0, 0, width, height);
            ctx.globalAlpha = 1;

            // 2. Outer rotating astrolabe & 36-tick dial
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(t * 0.22);

            ctx.strokeStyle = gold;
            ctx.lineWidth = 1.4;
            ctx.globalAlpha = 0.28;
            ctx.beginPath();
            ctx.arc(0, 0, scale, 0, Math.PI * 2);
            ctx.stroke();

            ctx.setLineDash([8, 14]);
            ctx.lineWidth = 1;
            ctx.globalAlpha = 0.22;
            ctx.beginPath();
            ctx.arc(0, 0, scale * 0.92, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            for (let i = 0; i < 36; i++) {
                const a = (i * Math.PI * 2) / 36;
                const major = i % 3 === 0;
                const r1 = scale * (major ? 0.93 : 0.96);
                const r2 = scale * 1.015;
                ctx.lineWidth = major ? 1.8 : 0.8;
                ctx.globalAlpha = major ? 0.45 : 0.2;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
                ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
                ctx.stroke();
            }

            // 5-mana pentagram + orbiting blazing W U B R G mana orbs with trails
            const orbPts: { x: number; y: number; color: string }[] = [];
            for (let i = 0; i < 5; i++) {
                const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
                orbPts.push({ x: Math.cos(a) * scale * 0.84, y: Math.sin(a) * scale * 0.84, color: MANA_COLORS[i] });
            }

            // Leyline pentagram connecting the 5 mana orbs with W-U-B-R-G color gradients
            for (let i = 0; i < 5; i++) {
                const p1 = orbPts[i];
                const p2 = orbPts[(i + 1) % 5];
                const edgeGrad = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
                edgeGrad.addColorStop(0, p1.color);
                edgeGrad.addColorStop(1, p2.color);
                ctx.strokeStyle = edgeGrad;
                ctx.lineWidth = 1.8;
                ctx.globalAlpha = 0.42;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
            }

            // Inner 5-color star lines
            for (let i = 0; i < 5; i++) {
                const p1 = orbPts[i];
                const p2 = orbPts[(i + 2) % 5];
                const starGrad = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
                starGrad.addColorStop(0, p1.color);
                starGrad.addColorStop(1, p2.color);
                ctx.strokeStyle = starGrad;
                ctx.lineWidth = 1.1;
                ctx.globalAlpha = 0.28;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
            }

            // Draw each orbiting mana orb with vivid aura & glowing comet trail
            orbPts.forEach((orb, idx) => {
                const a = (idx * Math.PI * 2) / 5 - Math.PI / 2;
                // Wide atmospheric mana bloom
                const bloom = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, scale * 0.36);
                bloom.addColorStop(0, `${orb.color}38`);
                bloom.addColorStop(0.5, `${orb.color}12`);
                bloom.addColorStop(1, 'transparent');
                ctx.fillStyle = bloom;
                ctx.globalAlpha = 0.9;
                ctx.beginPath();
                ctx.arc(orb.x, orb.y, scale * 0.36, 0, Math.PI * 2);
                ctx.fill();

                // Luminous comet trail behind the orb
                ctx.strokeStyle = orb.color;
                ctx.lineWidth = 4;
                ctx.globalAlpha = 0.55;
                ctx.beginPath();
                ctx.arc(0, 0, scale * 0.84, a - 0.48, a);
                ctx.stroke();

                // Outer halo
                const halo = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, 30);
                halo.addColorStop(0, orb.color);
                halo.addColorStop(1, 'transparent');
                ctx.fillStyle = halo;
                ctx.globalAlpha = 0.85;
                ctx.beginPath();
                ctx.arc(orb.x, orb.y, 30, 0, Math.PI * 2);
                ctx.fill();

                // Bright core
                ctx.fillStyle = '#ffffff';
                ctx.globalAlpha = 0.95;
                ctx.beginPath();
                ctx.arc(orb.x, orb.y, 5.5, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.restore();

            // 3. Inner counter-rotating 8-point Planeswalker compass & runic wheel
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(-t * 0.34);

            ctx.strokeStyle = gold;
            ctx.lineWidth = 1.2;
            ctx.globalAlpha = 0.26;
            ctx.setLineDash([22, 16]);
            ctx.beginPath();
            ctx.arc(0, 0, scale * 0.64, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.globalAlpha = 0.22;
            ctx.beginPath();
            ctx.arc(0, 0, scale * 0.42, 0, Math.PI * 2);
            ctx.stroke();

            // 8-point compass star
            ctx.globalAlpha = 0.3;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            for (let i = 0; i < 16; i++) {
                const a = (i * Math.PI) / 8;
                const r = i % 2 === 0 ? scale * 0.6 : scale * 0.14;
                const px = Math.cos(a) * r;
                const py = Math.sin(a) * r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
            ctx.restore();

            // 4. Mouse-reactive rising mana embers
            for (const e of embers) {
                if (!reducedMotion) {
                    e.x += e.vx + Math.sin(t * 2 + e.phase) * 0.35;
                    e.y += e.vy;

                    // Gentle attraction/swirl near cursor
                    const dx = mouse.x - e.x;
                    const dy = mouse.y - e.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist < 180 && dist > 1) {
                        const pull = (1 - dist / 180) * 0.45;
                        e.x += (dx / dist) * pull;
                        e.y += (dy / dist) * pull;
                    }

                    if (e.y < -20) {
                        e.y = height + 20;
                        e.x = Math.random() * width;
                    }
                    if (e.x < -20) e.x = width + 20;
                    if (e.x > width + 20) e.x = -20;
                }

                const twinkle = 0.65 + 0.35 * Math.sin(t * 4 + e.phase);
                const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 4);
                g.addColorStop(0, e.color);
                g.addColorStop(1, 'transparent');
                ctx.fillStyle = g;
                ctx.globalAlpha = e.alpha * twinkle;
                ctx.beginPath();
                ctx.arc(e.x, e.y, e.r * 4, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#ffffff';
                ctx.globalAlpha = e.alpha * twinkle * 0.85;
                ctx.beginPath();
                ctx.arc(e.x, e.y, e.r * 0.65, 0, Math.PI * 2);
                ctx.fill();
            }

            // 5. Occasional shooting astral mana streaks
            if (!reducedMotion && Math.random() < 0.018 && streaks.length < 4) {
                spawnStreak();
            }
            for (let i = streaks.length - 1; i >= 0; i--) {
                const s = streaks[i];
                s.x += s.vx;
                s.y += s.vy;
                s.life += 1;
                const progress = s.life / s.maxLife;
                const alpha = Math.sin(progress * Math.PI) * 0.75;
                const tailX = s.x - (s.vx / Math.hypot(s.vx, s.vy)) * s.len;
                const tailY = s.y - (s.vy / Math.hypot(s.vx, s.vy)) * s.len;
                const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
                grad.addColorStop(0, '#ffffff');
                grad.addColorStop(0.25, s.color);
                grad.addColorStop(1, 'transparent');
                ctx.strokeStyle = grad;
                ctx.lineWidth = 2.2;
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.moveTo(s.x, s.y);
                ctx.lineTo(tailX, tailY);
                ctx.stroke();
                if (s.life >= s.maxLife) streaks.splice(i, 1);
            }

            ctx.globalAlpha = 1;
            raf = requestAnimationFrame(draw);
        };

        raf = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', resize);
            window.removeEventListener('pointermove', onMove);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 h-full w-full"
        />
    );
};
