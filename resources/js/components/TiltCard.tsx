import React, { useRef } from 'react';
import { cardMotionStrength } from '../lib/cardMotion';

interface TiltCardProps {
    children: React.ReactNode;
    className?: string;
    /** Largest tilt in degrees at the card's edge. */
    max?: number;
}

/**
 * 3D hover tilt with a moving glare. Writes CSS variables from a single
 * animation frame instead of React state, so a grid of cards never re-renders
 * while the pointer moves.
 */
export function TiltCard({ children, className = '', max = 8 }: TiltCardProps) {
    const ref = useRef<HTMLDivElement>(null);
    const frame = useRef(0);

    const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType !== 'mouse') return;
        const strength = cardMotionStrength();
        if (!strength) return;
        const { clientX, clientY } = e;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
            const el = ref.current;
            if (!el) return;
            const rect = el.getBoundingClientRect();
            const px = (clientX - rect.left) / rect.width;
            const py = (clientY - rect.top) / rect.height;
            el.style.setProperty('--rx', `${((0.5 - py) * max * strength).toFixed(2)}deg`);
            el.style.setProperty('--ry', `${((px - 0.5) * max * strength).toFixed(2)}deg`);
            el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
            el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
            el.dataset.tilting = '';
        });
    };

    const handleLeave = () => {
        cancelAnimationFrame(frame.current);
        const el = ref.current;
        if (!el) return;
        el.style.removeProperty('--rx');
        el.style.removeProperty('--ry');
        delete el.dataset.tilting;
    };

    return (
        <div ref={ref} className={`tilt-card ${className}`} onPointerMove={handleMove} onPointerLeave={handleLeave}>
            {children}
            <span className="tilt-glare" aria-hidden="true" />
        </div>
    );
}
