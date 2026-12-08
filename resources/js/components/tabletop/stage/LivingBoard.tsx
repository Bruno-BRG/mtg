import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/** The look of the table's ground. Each is a playmat with its own palette, rings and motes. */
export type BoardTheme = 'marble' | 'tide' | 'obsidian' | 'ember' | 'grove' | 'arcane';

interface Palette {
    base: string;
    edge: string;
    line: string;
    glow: string;
    mote: string;
    light: string;
}

const PALETTES: Record<BoardTheme, Palette> = {
    marble: { base: '#2a2823', edge: '#0d0c0a', line: '#e9d9a6', glow: '#f2c46d', mote: '#fff1c4', light: '#ffd99a' },
    tide: { base: '#0b2233', edge: '#03080f', line: '#7cc4ff', glow: '#4fa3ff', mote: '#bfe6ff', light: '#8fd0ff' },
    obsidian: { base: '#1d1726', edge: '#06040a', line: '#c9a5ff', glow: '#a98bc4', mote: '#e6d4ff', light: '#c8a8ff' },
    ember: { base: '#2b1510', edge: '#0a0403', line: '#ffb070', glow: '#ff5a3d', mote: '#ffd0a0', light: '#ff9a60' },
    grove: { base: '#132616', edge: '#040a05', line: '#c7f08a', glow: '#3fd08a', mote: '#e8ffb8', light: '#b8f08a' },
    arcane: { base: '#18181f', edge: '#050508', line: '#f2c46d', glow: '#c9b98a', mote: '#fff0c2', light: '#e8d7a0' },
};

/** A board for a deck's colours: its main colour picks the place, several colours or none play on arcane stone. */
export function boardThemeFor(colors: string[]): BoardTheme {
    const unique = Array.from(new Set(colors.filter((c) => 'WUBRG'.includes(c))));
    if (unique.length !== 1) return 'arcane';
    const byColour: Record<string, BoardTheme> = { W: 'marble', U: 'tide', B: 'obsidian', R: 'ember', G: 'grove' };
    return byColour[unique[0]] ?? 'arcane';
}

/** The playmat as a texture: a base colour, a sigil of rings and spokes, and fine speckle so it reads as cloth or stone. */
function matTexture(palette: Palette, theme: BoardTheme): THREE.CanvasTexture {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const c = size / 2;

    const bg = ctx.createRadialGradient(c, c, 40, c, c, c * 1.05);
    bg.addColorStop(0, palette.base);
    bg.addColorStop(1, palette.edge);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Speckle: fine dots so the surface does not look like plastic.
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9000; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }

    // Sigil: rings and spokes, drawn in the palette's line colour.
    ctx.strokeStyle = palette.line;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 3;
    for (const r of [c * 0.92, c * 0.7, c * 0.46, c * 0.22]) {
        ctx.beginPath();
        ctx.arc(c, c, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.lineWidth = 2;
    const spokes = theme === 'marble' ? 8 : theme === 'ember' ? 5 : 12;
    for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * c * 0.22, c + Math.sin(a) * c * 0.22);
        ctx.lineTo(c + Math.cos(a) * c * 0.92, c + Math.sin(a) * c * 0.92);
        ctx.stroke();
    }
    // Small runes on the outer ring.
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const x = c + Math.cos(a) * c * 0.81;
        const y = c + Math.sin(a) * c * 0.81;
        ctx.beginPath();
        ctx.arc(x, y, i % 3 === 0 ? 7 : 4, 0, Math.PI * 2);
        ctx.fillStyle = palette.line;
        ctx.fill();
    }

    // Warm pool of light at the centre.
    ctx.globalAlpha = 0.22;
    const pool = ctx.createRadialGradient(c, c, 0, c, c, c * 0.6);
    pool.addColorStop(0, palette.glow);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

/** Soft round sprite for the motes and light shafts, drawn once. */
function glowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
}

/**
 * The table's ground as a 3D scene: a playmat under a slowly moving light, a raised rim with a glowing seam, motes
 * drifting up through light shafts. It renders behind the cards, at reduced resolution, about 30 frames a second. It
 * pauses while the tab is hidden and holds still when card motion is off. Without WebGL the CSS ground shows instead.
 */
export function LivingBoard({ theme, seam, still }: { theme: BoardTheme; seam: number; still: boolean }) {
    const hostRef = useRef<HTMLDivElement>(null);
    const props = useRef({ theme, seam, still });
    props.current = { theme, seam, still };

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        // A fresh canvas for each mount: React's development double mount would otherwise reuse a context that is lost.
        const canvas = document.createElement('canvas');
        canvas.style.cssText = 'display:block;width:100%;height:100%';
        canvas.setAttribute('aria-hidden', 'true');
        host.appendChild(canvas);
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' });
        } catch {
            canvas.remove();
            return;
        }
        renderer.setPixelRatio(0.6);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.85;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

        const palette = PALETTES[props.current.theme];
        const playmat = matTexture(palette, props.current.theme);
        const glow = glowTexture();
        const disposables: { dispose: () => void }[] = [renderer, playmat, glow];

        // The playmat: a round table seen from above at an angle.
        const tableGeometry = new THREE.CircleGeometry(7.2, 96);
        const tableMaterial = new THREE.MeshStandardMaterial({ map: playmat, roughness: 0.78, metalness: 0.05 });
        const table = new THREE.Mesh(tableGeometry, tableMaterial);
        table.rotation.x = -Math.PI / 2;
        scene.add(table);
        disposables.push(tableGeometry, tableMaterial);

        // A raised rim with a gold seam, the 3D version of the field's divider.
        const rimGeometry = new THREE.TorusGeometry(7.2, 0.12, 16, 128);
        const rimMaterial = new THREE.MeshStandardMaterial({
            color: new THREE.Color(palette.glow),
            emissive: new THREE.Color(palette.glow),
            emissiveIntensity: 0.55,
            roughness: 0.35,
            metalness: 0.6,
        });
        const rim = new THREE.Mesh(rimGeometry, rimMaterial);
        rim.rotation.x = -Math.PI / 2;
        rim.position.y = 0.06;
        scene.add(rim);
        disposables.push(rimGeometry, rimMaterial);

        // A thin glowing ring across the middle, where the two halves meet.
        const seamGeometry = new THREE.RingGeometry(0.0, 7.1, 128, 1, 0, Math.PI * 2);
        const seamMaterial = new THREE.MeshBasicMaterial({
            color: new THREE.Color(palette.glow),
            transparent: true,
            opacity: 0.12,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const seamRing = new THREE.Mesh(seamGeometry, seamMaterial);
        seamRing.rotation.x = -Math.PI / 2;
        seamRing.position.y = 0.02;
        scene.add(seamRing);
        disposables.push(seamGeometry, seamMaterial);

        // Lights: a warm key from above, a cool fill, and a point light that drifts over the mat.
        scene.add(new THREE.AmbientLight(0xffffff, 0.5));
        const key = new THREE.DirectionalLight(new THREE.Color(palette.light), 0.9);
        key.position.set(3, 9, 5);
        scene.add(key);
        const drift = new THREE.PointLight(new THREE.Color(palette.glow), 6, 14, 1.6);
        drift.position.set(0, 3, 0);
        scene.add(drift);

        // Light shafts from above: tall soft planes that sway.
        const shafts: THREE.Mesh[] = [];
        for (let i = 0; i < 5; i++) {
            const material = new THREE.MeshBasicMaterial({
                map: glow,
                color: new THREE.Color(palette.light),
                transparent: true,
                opacity: 0.09,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 16), material);
            shaft.position.set(-5 + i * 2.5, 7, -4 - (i % 2) * 2);
            shaft.rotation.set(0.25, 0.3 * (i - 2), -0.18 + i * 0.09);
            scene.add(shaft);
            shafts.push(shaft);
            disposables.push(shaft.geometry, material);
        }

        // Motes: points that rise and drift, brighter near the table.
        const MOTES = 260;
        const positions = new Float32Array(MOTES * 3);
        const speeds = new Float32Array(MOTES);
        const phases = new Float32Array(MOTES);
        for (let i = 0; i < MOTES; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 16;
            positions[i * 3 + 1] = Math.random() * 6;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
            speeds[i] = 0.12 + Math.random() * 0.35;
            phases[i] = Math.random() * Math.PI * 2;
        }
        const moteGeometry = new THREE.BufferGeometry();
        moteGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const moteMaterial = new THREE.PointsMaterial({
            map: glow,
            color: new THREE.Color(palette.mote),
            size: 0.22,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true,
        });
        const motes = new THREE.Points(moteGeometry, moteMaterial);
        scene.add(motes);
        disposables.push(moteGeometry, moteMaterial);

        const resize = () => {
            const w = Math.max(1, canvas.clientWidth);
            const h = Math.max(1, canvas.clientHeight);
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        };
        resize();

        // Camera: looking down at the table from the player's side, easing with the pointer.
        const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
        const onMove = (event: PointerEvent) => {
            pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
            pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        let frame = 0;
        let last = 0;
        const started = performance.now();
        const observer = new ResizeObserver(resize);
        observer.observe(canvas);

        const render = (now: number) => {
            frame = requestAnimationFrame(render);
            if (document.hidden || now - last < 33) return;
            last = now;
            const { still: frozen } = props.current;
            const t = frozen ? 12 : (now - started) / 1000;

            pointer.sx += (pointer.x - pointer.sx) * 0.03;
            pointer.sy += (pointer.y - pointer.sy) * 0.03;
            const orbit = frozen ? 0 : Math.sin(t * 0.07) * 0.12;
            camera.position.set(pointer.sx * 0.9 + orbit * 4, 15 + pointer.sy * 0.4, 12 - pointer.sy * 0.6);
            camera.lookAt(0, 0, -0.5);

            seamMaterial.opacity = 0.1 + 0.05 * Math.sin(t * 1.3);
            rimMaterial.emissiveIntensity = 0.5 + 0.15 * Math.sin(t * 0.9);

            drift.position.set(Math.sin(t * 0.21) * 4.5, 3 + Math.sin(t * 0.37) * 0.5, Math.cos(t * 0.17) * 3.5);
            shafts.forEach((shaft, i) => {
                shaft.rotation.z = -0.18 + i * 0.09 + Math.sin(t * 0.2 + i) * 0.04;
                (shaft.material as THREE.MeshBasicMaterial).opacity = 0.07 + 0.03 * Math.sin(t * 0.6 + i * 1.7);
            });

            const pos = moteGeometry.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < MOTES; i++) {
                if (!frozen) {
                    let y = pos.getY(i) + speeds[i] * 0.016;
                    if (y > 7) y = 0;
                    const x = pos.getX(i) + Math.sin(t * 0.4 + phases[i]) * 0.002;
                    pos.setXYZ(i, x, y, pos.getZ(i));
                }
            }
            pos.needsUpdate = true;

            renderer.render(scene, camera);
        };
        frame = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            window.removeEventListener('pointermove', onMove);
            disposables.forEach((item) => item.dispose());
            renderer.dispose();
            canvas.remove();
        };
    }, []);

    return <div ref={hostRef} className="stage-living" aria-hidden="true" />;
}
