import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import sky from '../../images/sky.webp';
import { performanceLevel } from '../lib/performance';
import { usePageTitle } from '../lib/useApi';

export default function Welcome() {
    usePageTitle('ManaForge');

    return (
        <>
            <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-white text-ink-faint">
                <Terrain />

                <footer className="absolute inset-x-0 bottom-6 flex items-center justify-center gap-4">
                    <span className="flex items-center gap-2 text-zinc-600">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                            <rect
                                x="5.5"
                                y="5.5"
                                width="13"
                                height="13"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                transform="rotate(45 12 12)"
                            />
                        </svg>
                        <span className="font-display text-sm font-semibold uppercase tracking-[0.18em]">
                            ManaForge
                        </span>
                    </span>
                    <Link
                        to="/"
                        className="font-medium text-zinc-450 underline decoration-zinc-500/30 underline-offset-4 transition hover:decoration-zinc-500 text-xs"
                    >
                        Play
                    </Link>
                </footer>
            </div>
        </>
    );
}

/** Draws the WebGPU terrain, keeping the sky image for browsers without WebGPU. */
function Terrain() {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [rendering, setRendering] = useState(false);

    useEffect(() => {
        let stop: (() => void) | undefined;
        let cancelled = false;
        const level = performanceLevel();
        // Light keeps the sky image: the terrain draws over 170 000 instances every frame.
        if (level === 'light') return;

        import('../welcome/terrain')
            .then(({ renderTerrain }) => renderTerrain(canvas.current!, level === 'high'))
            .then((dispose) => {
                if (cancelled) return dispose();
                stop = dispose;
                setRendering(true);
            })
            .catch(() => undefined);

        return () => {
            cancelled = true;
            stop?.();
        };
    }, []);

    return (
        <>
            {!rendering && (
                <div
                    className="absolute inset-0 bg-cover bg-top bg-no-repeat opacity-20"
                    style={{ backgroundImage: `url(${sky})` }}
                />
            )}
            <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
        </>
    );
}
