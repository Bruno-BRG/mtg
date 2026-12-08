import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** The look of the table's ground. Each is a playmat with its own palette, trim and motes. */
export type BoardTheme = 'marble' | 'tide' | 'obsidian' | 'ember' | 'grove' | 'arcane';

interface Palette {
    base: string;
    edge: string;
    line: string;
    glow: string;
    mote: string;
    light: string;
    wood: string;
}

const PALETTES: Record<BoardTheme, Palette> = {
    marble: {
        base: '#4a4436',
        edge: '#16130e',
        line: '#f0dfa8',
        glow: '#f2c46d',
        mote: '#fff1c4',
        light: '#ffe2b0',
        wood: '#5a3a22',
    },
    tide: {
        base: '#123a55',
        edge: '#040c16',
        line: '#9ad2ff',
        glow: '#4fa3ff',
        mote: '#bfe6ff',
        light: '#cfe8ff',
        wood: '#2e2a33',
    },
    obsidian: {
        base: '#2c2238',
        edge: '#08050c',
        line: '#d4b6ff',
        glow: '#a77bff',
        mote: '#e6d4ff',
        light: '#e0ccff',
        wood: '#2a1d22',
    },
    ember: {
        base: '#4a1f14',
        edge: '#120504',
        line: '#ffc08a',
        glow: '#ff6a3d',
        mote: '#ffd0a0',
        light: '#ffc89a',
        wood: '#3e2216',
    },
    grove: {
        base: '#1d3d22',
        edge: '#050d06',
        line: '#d2f59a',
        glow: '#3fd08a',
        mote: '#e8ffb8',
        light: '#e2ffc0',
        wood: '#4a3420',
    },
    arcane: {
        base: '#2a2a36',
        edge: '#09090d',
        line: '#f2d48a',
        glow: '#e0b860',
        mote: '#fff0c2',
        light: '#fff0d0',
        wood: '#43301f',
    },
};

/** A board for a deck's colours: its main colour picks the place, several colours or none play on arcane stone. */
export function boardThemeFor(colors: string[]): BoardTheme {
    const unique = Array.from(new Set(colors.filter((c) => 'WUBRG'.includes(c))));
    if (unique.length !== 1) return 'arcane';
    const byColour: Record<string, BoardTheme> = { W: 'marble', U: 'tide', B: 'obsidian', R: 'ember', G: 'grove' };
    return byColour[unique[0]] ?? 'arcane';
}

// Table measurements in scene units: the wooden frame and the playmat set into it.
const TABLE_W = 27;
const TABLE_D = 17;
const MAT_W = 24;
const MAT_D = 14;

function seeded(seed: number) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function roundedShape(w: number, h: number, r: number): THREE.Shape {
    const s = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
}

/**
 * The engraving on the playmat: a frame for each half, the seam across the middle and a sigil at the centre. Drawn
 * twice, once in colour for the mat and once in grey for its bump map, so the lines read as carved.
 */
function engrave(ctx: CanvasRenderingContext2D, w: number, h: number, stroke: string, fill: string) {
    const c = { x: w / 2, y: h / 2 };
    ctx.strokeStyle = stroke;
    ctx.fillStyle = fill;
    ctx.lineCap = 'round';

    // Outer border, double line.
    ctx.lineWidth = 6;
    roundedRect(ctx, 40, 40, w - 80, h - 80, 60);
    ctx.stroke();
    ctx.lineWidth = 2;
    roundedRect(ctx, 62, 62, w - 124, h - 124, 46);
    ctx.stroke();

    // One frame per half, where each player's permanents sit.
    ctx.lineWidth = 3;
    const gap = 70;
    roundedRect(ctx, 150, 110, w - 300, c.y - 110 - gap, 30);
    ctx.stroke();
    roundedRect(ctx, 150, c.y + gap, w - 300, c.y - 110 - gap, 30);
    ctx.stroke();

    // The seam: a line with a diamond knot each side of the sigil.
    ctx.lineWidth = 4;
    for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c.x + dir * 220, c.y);
        ctx.lineTo(c.x + dir * (w / 2 - 110), c.y);
        ctx.stroke();
        for (const at of [0.38, 0.7]) {
            const x = c.x + dir * (w / 2) * at;
            ctx.beginPath();
            ctx.moveTo(x, c.y - 16);
            ctx.lineTo(x + 16, c.y);
            ctx.lineTo(x, c.y + 16);
            ctx.lineTo(x - 16, c.y);
            ctx.closePath();
            ctx.fill();
        }
    }

    // Centre sigil: rings, a five-point star for the five colours, rune dots.
    ctx.lineWidth = 5;
    for (const r of [200, 170]) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
        const a = -Math.PI / 2 + ((i * 2) % 5) * ((Math.PI * 2) / 5);
        const x = c.x + Math.cos(a) * 160;
        const y = c.y + Math.sin(a) * 160;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.x, c.y, 62, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * ((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.arc(c.x + Math.cos(a) * 185, c.y + Math.sin(a) * 185, 13, 0, Math.PI * 2);
        ctx.fill();
    }
    for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(c.x + Math.cos(a) * 230, c.y + Math.sin(a) * 230, i % 5 === 0 ? 6 : 3, 0, Math.PI * 2);
        ctx.fill();
    }

    // Filigree in the corners of each frame.
    ctx.lineWidth = 2.5;
    for (const [x, y, sx, sy] of [
        [150, 110, 1, 1],
        [w - 150, 110, -1, 1],
        [150, h - 110, 1, -1],
        [w - 150, h - 110, -1, -1],
    ]) {
        for (const r of [40, 64, 88]) {
            ctx.beginPath();
            ctx.arc(
                x,
                y,
                r,
                sx > 0 ? (sy > 0 ? 0 : -Math.PI / 2) : sy > 0 ? Math.PI / 2 : Math.PI,
                (sx > 0 ? (sy > 0 ? 0 : -Math.PI / 2) : sy > 0 ? Math.PI / 2 : Math.PI) + Math.PI / 2,
            );
            ctx.stroke();
        }
    }
}

/** The playmat's colour map and bump map, at a resolution that stays sharp on a large screen. */
function matTextures(palette: Palette, maxAnisotropy: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const w = 2400;
    const h = Math.round((w * MAT_D) / MAT_W);
    const rand = seeded(11);

    const color = document.createElement('canvas');
    color.width = w;
    color.height = h;
    const ctx = color.getContext('2d')!;
    const bg = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.62);
    bg.addColorStop(0, palette.base);
    bg.addColorStop(1, palette.edge);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // Cloth fibres: short faint strokes so the mat reads as fabric under light.
    for (let i = 0; i < 60000; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1);
    }
    // Clouded patches.
    for (let i = 0; i < 40; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 120 + rand() * 360;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 0.55;
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 18;
    engrave(ctx, w, h, palette.line, palette.line);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    // Warm pool at the centre.
    const pool = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * 0.55);
    pool.addColorStop(0, `${palette.glow}33`);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, w, h);

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = w;
    bumpCanvas.height = h;
    const b = bumpCanvas.getContext('2d')!;
    b.fillStyle = '#808080';
    b.fillRect(0, 0, w, h);
    const rb = seeded(5);
    for (let i = 0; i < 90000; i++) {
        b.fillStyle = rb() > 0.5 ? '#8a8a8a' : '#767676';
        b.fillRect(rb() * w, rb() * h, 2, 1);
    }
    engrave(b, w, h, '#303030', '#303030');

    const map = new THREE.CanvasTexture(color);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = maxAnisotropy;
    const bump = new THREE.CanvasTexture(bumpCanvas);
    bump.anisotropy = maxAnisotropy;
    return { map, bump };
}

/** Wood grain for the frame: long wavy streaks and a few knots. */
function woodTexture(palette: Palette, maxAnisotropy: number): THREE.CanvasTexture {
    const w = 1024;
    const h = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = palette.wood;
    ctx.fillRect(0, 0, w, h);
    const rand = seeded(23);
    for (let i = 0; i < 260; i++) {
        const y0 = rand() * h;
        const amp = 4 + rand() * 14;
        const freq = 0.004 + rand() * 0.01;
        ctx.strokeStyle =
            rand() > 0.55 ? `rgba(255,220,170,${0.03 + rand() * 0.06})` : `rgba(0,0,0,${0.08 + rand() * 0.14})`;
        ctx.lineWidth = 0.6 + rand() * 2.4;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
            const y = y0 + Math.sin(x * freq + i) * amp;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
        const x = rand() * w;
        const y = rand() * h;
        for (let r = 4; r < 28; r += 4) {
            ctx.strokeStyle = 'rgba(0,0,0,0.18)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(x, y, r * 2.4, r, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(0.08, 0.08);
    texture.anisotropy = maxAnisotropy;
    return texture;
}

/** Soft round sprite for the motes, drawn once. */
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
 * The table as a 3D scene: a carved wooden table with a gold inlay, a cloth playmat set into it with engraved zones and
 * a sigil, glowing gems at the corners, warm light pooled on the cloth and motes drifting above. It renders behind the
 * cards at the screen's pixel density, about 30 frames a second. It pauses while the tab is hidden and holds still when
 * card motion is off. Without WebGL the CSS ground shows instead.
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
            renderer = new THREE.WebGLRenderer({
                canvas,
                antialias: true,
                alpha: true,
                powerPreference: 'high-performance',
            });
        } catch {
            canvas.remove();
            return;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const aniso = renderer.capabilities.getMaxAnisotropy();

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

        // Reflections for the gold and the varnish come from a soft studio room.
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envTarget.texture;
        scene.environmentIntensity = 0.45;

        const palette = PALETTES[props.current.theme];
        const { map: matMap, bump: matBump } = matTextures(palette, aniso);
        const wood = woodTexture(palette, aniso);
        const glow = glowTexture();
        const disposables: { dispose: () => void }[] = [pmrem, envTarget, matMap, matBump, wood, glow];
        const track = <T extends { dispose: () => void }>(item: T) => (disposables.push(item), item);

        const table = new THREE.Group();
        scene.add(table);

        // The floor under the table, falling off into darkness.
        const floor = new THREE.Mesh(
            track(new THREE.PlaneGeometry(120, 120)),
            track(new THREE.MeshStandardMaterial({ color: new THREE.Color(palette.edge), roughness: 1 })),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -1.6;
        floor.receiveShadow = true;
        scene.add(floor);

        // Wooden frame: a bevelled slab.
        const frameGeometry = track(
            new THREE.ExtrudeGeometry(roundedShape(TABLE_W, TABLE_D, 1.4), {
                depth: 1.0,
                bevelEnabled: true,
                bevelThickness: 0.25,
                bevelSize: 0.3,
                bevelSegments: 6,
                curveSegments: 24,
            }),
        );
        const frameMaterial = track(
            new THREE.MeshPhysicalMaterial({
                map: wood,
                roughness: 0.42,
                metalness: 0,
                clearcoat: 0.35,
                clearcoatRoughness: 0.45,
            }),
        );
        const frame = new THREE.Mesh(frameGeometry, frameMaterial);
        frame.rotation.x = -Math.PI / 2;
        frame.position.y = -1.25;
        frame.castShadow = true;
        frame.receiveShadow = true;
        table.add(frame);

        // Gold inlay: a ring between the wood and the cloth, and a thin outer bead.
        const gold = track(
            new THREE.MeshStandardMaterial({
                color: new THREE.Color('#d9a94e'),
                metalness: 1,
                roughness: 0.28,
                envMapIntensity: 1.6,
            }),
        );
        const inlay = (outerW: number, outerD: number, r: number, width: number, height: number, y: number) => {
            const shape = roundedShape(outerW, outerD, r);
            shape.holes.push(roundedShape(outerW - width * 2, outerD - width * 2, Math.max(0.05, r - width)));
            const geometry = track(
                new THREE.ExtrudeGeometry(shape, {
                    depth: height,
                    bevelEnabled: true,
                    bevelThickness: 0.03,
                    bevelSize: 0.03,
                    bevelSegments: 3,
                    curveSegments: 24,
                }),
            );
            const mesh = new THREE.Mesh(geometry, gold);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = y;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            table.add(mesh);
        };
        inlay(MAT_W + 0.7, MAT_D + 0.7, 0.75, 0.35, 0.08, 0);
        inlay(TABLE_W + 0.62, TABLE_D + 0.62, 1.72, 0.08, 0.12, -0.75);

        // The playmat, sunk a little into the frame.
        const matMaterial = track(
            new THREE.MeshStandardMaterial({
                map: matMap,
                bumpMap: matBump,
                bumpScale: 2.2,
                roughness: 0.92,
                metalness: 0,
                envMapIntensity: 0.25,
            }),
        );
        const matGeometry = track(new THREE.ShapeGeometry(roundedShape(MAT_W, MAT_D, 0.5), 24));
        // ShapeGeometry's UVs are in shape units: map them onto 0..1 across the mat.
        const uv = matGeometry.attributes.uv as THREE.BufferAttribute;
        const position = matGeometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / MAT_W + 0.5, position.getY(i) / MAT_D + 0.5);
        const mat = new THREE.Mesh(matGeometry, matMaterial);
        mat.rotation.x = -Math.PI / 2;
        mat.position.y = 0.03;
        mat.receiveShadow = true;
        table.add(mat);

        // A glowing seam laid over the cloth, breathing slowly.
        const seamMaterial = track(
            new THREE.MeshBasicMaterial({
                map: glow,
                color: new THREE.Color(palette.glow),
                transparent: true,
                opacity: 0.35,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }),
        );
        const seamMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(MAT_W * 0.95, 0.7)), seamMaterial);
        seamMesh.rotation.x = -Math.PI / 2;
        seamMesh.position.y = 0.05;
        table.add(seamMesh);

        // Gems in the four corners of the frame, set in gold.
        const gemMaterial = track(
            new THREE.MeshPhysicalMaterial({
                color: new THREE.Color(palette.glow),
                emissive: new THREE.Color(palette.glow),
                emissiveIntensity: 0.9,
                roughness: 0.05,
                metalness: 0,
                transmission: 0.4,
                thickness: 0.5,
                clearcoat: 1,
            }),
        );
        const gemGeometry = track(new THREE.OctahedronGeometry(0.38, 0));
        const settingGeometry = track(new THREE.CylinderGeometry(0.55, 0.62, 0.14, 32));
        const gems: THREE.Mesh[] = [];
        const gemLights: THREE.PointLight[] = [];
        for (const [sx, sz] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
        ]) {
            const x = sx * (TABLE_W / 2 - 0.85);
            const z = sz * (TABLE_D / 2 - 0.85);
            const setting = new THREE.Mesh(settingGeometry, gold);
            setting.position.set(x, 0.02, z);
            setting.castShadow = true;
            table.add(setting);
            const gem = new THREE.Mesh(gemGeometry, gemMaterial);
            gem.position.set(x, 0.42, z);
            gem.scale.y = 1.4;
            table.add(gem);
            gems.push(gem);
            const light = new THREE.PointLight(new THREE.Color(palette.glow), 2.2, 5, 2);
            light.position.set(x, 0.8, z);
            table.add(light);
            gemLights.push(light);
        }

        // Lights: a soft sky, a warm spot pooled on the cloth with shadows, and a light that drifts over the mat.
        scene.add(new THREE.HemisphereLight(new THREE.Color(palette.light), new THREE.Color(palette.edge), 0.55));
        const spot = new THREE.SpotLight(new THREE.Color(palette.light), 520, 60, 0.62, 0.65, 2);
        spot.position.set(2, 24, 6);
        spot.target.position.set(0, 0, 0);
        spot.castShadow = true;
        spot.shadow.mapSize.set(2048, 2048);
        spot.shadow.bias = -0.0004;
        spot.shadow.radius = 6;
        scene.add(spot, spot.target);
        const rimLight = new THREE.DirectionalLight(new THREE.Color(palette.glow), 0.6);
        rimLight.position.set(-10, 6, -12);
        scene.add(rimLight);
        const drift = new THREE.PointLight(new THREE.Color(palette.glow), 8, 12, 1.8);
        drift.position.set(0, 2.5, 0);
        scene.add(drift);

        // Motes: points that rise and drift above the cloth.
        const MOTES = 160;
        const positions = new Float32Array(MOTES * 3);
        const speeds = new Float32Array(MOTES);
        const phases = new Float32Array(MOTES);
        for (let i = 0; i < MOTES; i++) {
            positions[i * 3] = (Math.random() - 0.5) * MAT_W;
            positions[i * 3 + 1] = Math.random() * 6;
            positions[i * 3 + 2] = (Math.random() - 0.5) * MAT_D;
            speeds[i] = 0.1 + Math.random() * 0.3;
            phases[i] = Math.random() * Math.PI * 2;
        }
        const moteGeometry = track(new THREE.BufferGeometry());
        moteGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const moteMaterial = track(
            new THREE.PointsMaterial({
                map: glow,
                color: new THREE.Color(palette.mote),
                size: 0.16,
                transparent: true,
                opacity: 0.75,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                sizeAttenuation: true,
            }),
        );
        scene.add(new THREE.Points(moteGeometry, moteMaterial));

        // Frame the camera so the playmat fills the screen whatever its shape, the way a card table does.
        const viewDir = new THREE.Vector3(0, 0.93, 0.36).normalize();
        let distance = 30;
        const resize = () => {
            const w = Math.max(1, canvas.clientWidth);
            const h = Math.max(1, canvas.clientHeight);
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            const fitWidth = (MAT_W * 1.02) / 2 / (halfTan * camera.aspect);
            const fitDepth = (MAT_D * 0.93 * viewDir.y) / 2 / halfTan;
            distance = Math.max(fitWidth, fitDepth);
        };
        resize();

        const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
        const onMove = (event: PointerEvent) => {
            pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
            pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        let frameId = 0;
        let last = 0;
        const started = performance.now();
        const observer = new ResizeObserver(resize);
        observer.observe(canvas);

        const render = (now: number) => {
            frameId = requestAnimationFrame(render);
            if (document.hidden || now - last < 33) return;
            last = now;
            const { still: frozen } = props.current;
            const t = frozen ? 12 : (now - started) / 1000;

            pointer.sx += (pointer.x - pointer.sx) * 0.03;
            pointer.sy += (pointer.y - pointer.sy) * 0.03;
            const sway = frozen ? 0 : 1;
            camera.position.copy(viewDir).multiplyScalar(distance);
            camera.position.x += pointer.sx * 0.35 * sway;
            camera.position.z += pointer.sy * 0.2 * sway;
            camera.lookAt(0, 0, 0.15);

            seamMaterial.opacity = 0.28 + 0.1 * Math.sin(t * 1.2);
            gemMaterial.emissiveIntensity = 0.8 + 0.3 * Math.sin(t * 1.4);
            gems.forEach((gem, i) => (gem.rotation.y = t * 0.5 + i));
            gemLights.forEach((light, i) => (light.intensity = 1.8 + 0.6 * Math.sin(t * 1.4 + i)));
            drift.position.set(Math.sin(t * 0.21) * 8, 2.5 + Math.sin(t * 0.37) * 0.4, Math.cos(t * 0.17) * 4);

            if (!frozen) {
                const pos = moteGeometry.attributes.position as THREE.BufferAttribute;
                for (let i = 0; i < MOTES; i++) {
                    let y = pos.getY(i) + speeds[i] * 0.016;
                    if (y > 6) y = 0;
                    pos.setXYZ(i, pos.getX(i) + Math.sin(t * 0.4 + phases[i]) * 0.002, y, pos.getZ(i));
                }
                pos.needsUpdate = true;
            }

            renderer.render(scene, camera);
        };
        frameId = requestAnimationFrame(render);

        return () => {
            cancelAnimationFrame(frameId);
            observer.disconnect();
            window.removeEventListener('pointermove', onMove);
            disposables.forEach((item) => item.dispose());
            renderer.dispose();
            canvas.remove();
        };
    }, []);

    return <div ref={hostRef} className="stage-living" aria-hidden="true" />;
}
