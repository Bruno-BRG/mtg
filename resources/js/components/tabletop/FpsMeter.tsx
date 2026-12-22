import { useEffect, useRef } from 'react';
import { performanceLevel } from '../../lib/performance';
import { t } from '../../lib/i18n';

/** Frames per second under this read as a table that is struggling. */
const SLOW_FPS = 30;
const SAMPLE_MS = 500;

/**
 * The page's frame rate, counted from animation frames and written straight to the element, so the counter itself
 * costs the table no render. For judging a performance mode on the device it is meant for.
 */
export function FpsMeter() {
    const value = useRef<HTMLElement>(null);
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let raf = 0;
        let frames = 0;
        let since = performance.now();
        const tick = (now: number) => {
            frames += 1;
            if (now - since >= SAMPLE_MS) {
                const fps = Math.round((frames * 1000) / (now - since));
                if (value.current) value.current.textContent = String(fps);
                if (root.current) {
                    if (fps < SLOW_FPS) root.current.setAttribute('data-slow', '');
                    else root.current.removeAttribute('data-slow');
                }
                frames = 0;
                since = now;
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, []);

    return (
        <div ref={root} className="fps-meter" aria-hidden="true">
            <b ref={value}>--</b>
            {` ${t('fps · {performanceLevel}', { performanceLevel: performanceLevel() })}`}
        </div>
    );
}
