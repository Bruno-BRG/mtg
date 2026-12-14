import { cardMotionStrength, motionMs } from './cardMotion';

export const CONTACT_MS = 245;

/** A brief screen-space effect. The board's perspective is already in the two measured positions. */
export function combatImpact(
    root: HTMLElement,
    from: DOMRect,
    target: HTMLElement,
    blocked: boolean,
    scale: number,
    delay: number,
) {
    const strength = cardMotionStrength();
    if (!strength) return;
    const light = document.documentElement.dataset.perf === 'light';
    const body = target.querySelector<HTMLElement>('.table-card-body');
    const to = (body ?? target).getBoundingClientRect();
    // Card waves live on the card so perspective, tapping and the hit recoil transform them together.
    if (body) {
        const wave = document.createElement('span');
        wave.className = 'combat-card-wave';
        body.append(wave);
        const animation = wave.animate(
            [
                { opacity: strength, transform: 'scale(1)' },
                { opacity: 0, transform: 'scale(1.45)' },
            ],
            { duration: motionMs(460), delay: delay + motionMs(CONTACT_MS), easing: 'ease-out' },
        );
        animation.onfinish = animation.oncancel = () => wave.remove();
    }
    const x = to.left + to.width / 2;
    const y = to.top + to.height / 2;
    const dx = from.left + from.width / 2 - x;
    const dy = from.top + from.height / 2 - y;
    const radius = 165 * scale * Math.sqrt(strength);
    const left = Math.min(x, x + dx) - radius;
    const top = Math.min(y, y + dy) - radius;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = Math.ceil(Math.abs(dx) + 2 * radius);
    canvas.height = Math.ceil(Math.abs(dy) + 2 * radius);
    canvas.className = 'combat-impact';
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    canvas.setAttribute('aria-hidden', 'true');
    root.append(canvas);

    const hot = blocked ? '#84efff' : '#ffce75';
    const edge = blocked ? '#397cff' : '#ff254b';
    const sparks = Array.from({ length: light ? 10 : 32 }, (_, i) => ({
        angle: i * 2.4,
        reach: 0.3 + Math.random() * 0.68,
        width: 0.007 + Math.random() * 0.018,
    }));
    const start = performance.now() + delay;
    const travel = motionMs(CONTACT_MS);
    const decay = motionMs(540);
    const angle = Math.atan2(dy, dx);
    const distance = Math.hypot(dx, dy);
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, '#fffef0');
    glow.addColorStop(0.12, hot);
    glow.addColorStop(0.33, edge + 'aa');
    glow.addColorStop(1, edge + '00');

    function draw(now: number) {
        const elapsed = now - start;
        if (elapsed >= travel + decay || document.hidden || !canvas.isConnected) {
            canvas.remove();
            return;
        }
        requestAnimationFrame(draw);
        if (elapsed < 0 || !ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(x - left, y - top);
        ctx.rotate(angle);
        const t = Math.max(0, (elapsed - travel) / decay);
        const progress = Math.min(1, elapsed / travel) ** 2;
        const fade = (1 - t) ** 2 * strength;
        // Three tapered ribbons converge at contact, then burn away from the tail.
        const head = distance * (1 - progress);
        const tail = (distance - head) * Math.max(0, 1 - 4 * t);
        if (tail > 0) {
            const streak = ctx.createLinearGradient(head, 0, head + tail, 0);
            streak.addColorStop(0, '#fffff6');
            streak.addColorStop(0.23, hot);
            streak.addColorStop(1, edge + '00');
            ctx.fillStyle = streak;
            ctx.globalAlpha = fade;
            for (const side of [-1, 0, 1]) {
                const bend = side * radius * 0.35 * progress;
                const width = radius * (side ? 0.025 : 0.12);
                ctx.beginPath();
                ctx.moveTo(head, 0);
                ctx.quadraticCurveTo(head + tail * 0.22, bend + width, head + tail, 0);
                ctx.quadraticCurveTo(head + tail * 0.22, bend - width, head, 0);
                ctx.fill();
            }
        }
        ctx.save();
        ctx.translate(head, 0);
        const size = t ? 0.55 + t : 0.24 + 0.18 * progress;
        ctx.scale(size, size);
        ctx.globalAlpha = fade;
        ctx.fillStyle = glow;
        ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
        ctx.restore();
        if (t > 0) {
            const spread = 1 - (1 - t) ** 3;
            ctx.globalAlpha = fade;
            for (const ring of body ? [] : [0.48, 0.78]) {
                ctx.strokeStyle = ring > 0.5 ? edge : hot;
                ctx.lineWidth = (1 - t) * 4 * scale;
                ctx.beginPath();
                ctx.arc(0, 0, radius * spread * ring, 0, 2 * Math.PI);
                ctx.stroke();
            }
            for (const spark of sparks) {
                ctx.save();
                ctx.rotate(spark.angle);
                const tip = radius * spark.reach * spread;
                ctx.fillStyle = spark.reach > 0.62 ? hot : '#ffffff';
                ctx.beginPath();
                ctx.moveTo(tip, 0);
                ctx.lineTo(tip * (0.42 + 0.58 * t), radius * spark.width);
                ctx.lineTo(tip * 0.86, -radius * spark.width);
                ctx.fill();
                ctx.restore();
            }
        }
        ctx.restore();
    }
    requestAnimationFrame(draw);
}
