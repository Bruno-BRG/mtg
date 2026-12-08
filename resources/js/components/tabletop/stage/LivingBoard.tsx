import { useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
    PARTICLE_STYLE,
    buildProp,
    cardBackTexture,
    cardEdgeTexture,
    detailTexture,
    fieldSpec,
    paintGround,
    surfaceMaps,
    seeded,
    type FieldSpec,
    type FieldTheme,
} from './fieldThemes';

/** A rectangle on the stage, in stage pixels. */
export interface BoardRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * Where the battlefield's carvings go, in the same pixels as the cards: the stage's size, the seam between the halves,
 * the centre of the sigil, one field frame per side and the row the plane tilts about.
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
 * How the battlefield lies: tilted back by `angle` degrees about the pivot row and seen from `perspective` pixels away.
 * The cards (CSS) and the ground (WebGL) use these same numbers, so they are one scene.
 */
export const BOARD_TILT = { perspective: 1600, angle: 20 };

/** A place on the ground where a piece of the interface sits: a portrait's medallion or a pile's pad. */
interface Socket {
    kind: 'circle' | 'pad';
    rect: BoardRect;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const k = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.arcTo(x + w, y, x + w, y + h, k);
    ctx.arcTo(x + w, y + h, x, y + h, k);
    ctx.arcTo(x, y + h, x, y, k);
    ctx.arcTo(x, y, x + w, y, k);
    ctx.closePath();
}

/**
 * The carvings on the ground, in stage pixels on a transparent canvas: a frame for each field, the seam with its
 * knots, the sigil where the seam crosses the centre, a medallion under every portrait and a pad under every pile.
 */
function paintCarvings(layout: BoardLayout, sockets: Socket[], spec: FieldSpec, pixels: number): HTMLCanvasElement {
    const { width: w, height: h, seam, cx, fields } = layout;
    const s = Math.min(pixels, 8192 / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * s);
    canvas.height = Math.round(h * s);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Each field is a darker inlay in the ground, so cards read against it, framed by a carved double line.
    for (const f of fields) {
        const g = ctx.createLinearGradient(0, f.y, 0, f.y + f.h);
        g.addColorStop(0, 'rgba(0,0,0,0.30)');
        g.addColorStop(0.5, 'rgba(0,0,0,0.20)');
        g.addColorStop(1, 'rgba(0,0,0,0.30)');
        ctx.fillStyle = g;
        roundedRect(ctx, f.x, f.y, f.w, f.h, 22);
        ctx.fill();
    }
    ctx.strokeStyle = spec.line;
    ctx.fillStyle = spec.line;
    ctx.shadowColor = spec.glow;
    ctx.shadowBlur = 8;
    for (const f of fields) {
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 2;
        roundedRect(ctx, f.x, f.y, f.w, f.h, 22);
        ctx.stroke();
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 1;
        roundedRect(ctx, f.x + 7, f.y + 7, f.w - 14, f.h - 14, 16);
        ctx.stroke();
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 1.4;
        for (const [x, y, start] of [
            [f.x + 7, f.y + 7, 0],
            [f.x + f.w - 7, f.y + 7, Math.PI / 2],
            [f.x + f.w - 7, f.y + f.h - 7, Math.PI],
            [f.x + 7, f.y + f.h - 7, -Math.PI / 2],
        ]) {
            for (const r of [14, 24]) {
                ctx.beginPath();
                ctx.arc(x, y, r, start, start + Math.PI / 2);
                ctx.stroke();
            }
        }
    }

    // The sigil: two rings, a five-point star for the five colours and a ring of rune dots.
    ctx.globalAlpha = 0.6;
    const R = Math.min(92, h * 0.11);
    ctx.lineWidth = 2;
    for (const r of [R, R * 0.86]) {
        ctx.beginPath();
        ctx.arc(cx, seam, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
        const a = -Math.PI / 2 + ((i * 2) % 5) * ((Math.PI * 2) / 5);
        const x = cx + Math.cos(a) * R * 0.8;
        const y = seam + Math.sin(a) * R * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * R * 1.15, seam + Math.sin(a) * R * 1.15, i % 6 === 0 ? 2.6 : 1.3, 0, Math.PI * 2);
        ctx.fill();
    }

    // The seam, broken by the sigil, running out past the fields and fading.
    const left = Math.min(...fields.map((f) => f.x));
    const right = Math.max(...fields.map((f) => f.x + f.w));
    for (const dir of [-1, 1]) {
        const from = cx + dir * R * 1.3;
        const to = dir < 0 ? left - 40 : right + 40;
        const g = ctx.createLinearGradient(from, 0, to, 0);
        g.addColorStop(0, spec.line);
        g.addColorStop(0.85, spec.line);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(from, seam);
        ctx.lineTo(to, seam);
        ctx.stroke();
        ctx.fillStyle = spec.line;
        for (const at of [0.3, 0.62]) {
            const x = from + (to - from) * at;
            ctx.beginPath();
            ctx.moveTo(x, seam - 7);
            ctx.lineTo(x + 7, seam);
            ctx.lineTo(x, seam + 7);
            ctx.lineTo(x - 7, seam);
            ctx.closePath();
            ctx.fill();
        }
    }
    ctx.strokeStyle = spec.line;

    // Sockets: the interface sits in the ground, not over it.
    for (const socket of sockets) {
        const { x, y, w: sw, h: sh } = socket.rect;
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        if (socket.kind === 'circle') {
            const r = Math.max(sw, sh) / 2 + 16;
            const mx = x + sw / 2;
            const my = y + sh / 2;
            const g = ctx.createRadialGradient(mx, my, r * 0.5, mx, my, r * 1.25);
            g.addColorStop(0, 'rgba(0,0,0,0.55)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(mx, my, r * 1.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 10;
            ctx.globalAlpha = 0.85;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(mx, my, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 0.5;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(mx, my, r + 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = spec.line;
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(mx + Math.cos(a) * (r + 8), my + Math.sin(a) * (r + 8), i % 4 === 0 ? 3 : 1.5, 0, Math.PI * 2);
                ctx.fill();
            }
        } else {
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            roundedRect(ctx, x - 7, y - 7, sw + 14, sh + 14, 10);
            ctx.fill();
            ctx.shadowBlur = 6;
            ctx.globalAlpha = 0.6;
            ctx.lineWidth = 1.4;
            roundedRect(ctx, x - 7, y - 7, sw + 14, sh + 14, 10);
            ctx.stroke();
        }
    }
    return canvas;
}

/** How light moves over each field's ground: drifting cloud shadow, water caustics, the heat of lava, or a slow sweep. */
const GROUND_LIGHT: Record<FieldTheme, 0 | 1 | 2 | 3> = {
    sanctum: 0,
    reef: 1,
    bog: 0,
    caldera: 2,
    grove: 0,
    ruins: 0,
    foundry: 3,
    tundra: 0,
    dunes: 0,
    geode: 3,
};

const NOISE_GLSL = /* glsl */ `
float mfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mfNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mfHash(i), mfHash(i + vec2(1.0, 0.0)), f.x), mix(mfHash(i + vec2(0.0, 1.0)), mfHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float mfFbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * mfNoise(p); p *= 2.03; a *= 0.5; }
    return v;
}
`;

/**
 * Animated light on the ground, added to its standard material: cloud shadow drifting over it (every field), plus
 * caustics rippling like light through water, the glow of lava breathing, or a slow band of light sweeping across.
 */
function animateGroundLight(material: THREE.MeshStandardMaterial, mode: number, glow: THREE.Color) {
    const uniforms = { uTime: { value: 0 }, uMode: { value: mode }, uGlow: { value: glow } };
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
uniform float uTime;
uniform int uMode;
uniform vec3 uGlow;
${NOISE_GLSL}`,
            )
            .replace(
                '#include <map_fragment>',
                `#include <map_fragment>
vec2 gp = vMapUv * 0.35;
float cloud = smoothstep(0.32, 0.78, mfFbm(gp * 0.55 + vec2(uTime * 0.018, uTime * 0.011)));
diffuseColor.rgb *= mix(0.7, 1.1, cloud);`,
            )
            .replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
if (uMode == 1) {
    float a = mfFbm(gp * 7.0 + vec2(uTime * 0.12, -uTime * 0.08));
    float b = mfFbm(gp * 8.0 - vec2(uTime * 0.09, uTime * 0.11));
    float c = pow(1.0 - abs(sin((a + b) * 14.0)), 12.0);
    totalEmissiveRadiance += uGlow * c * 0.16;
} else if (uMode == 2) {
    totalEmissiveRadiance *= 0.55 + 1.1 * mfFbm(gp * 1.4 + vec2(uTime * 0.07, uTime * 0.04));
    totalEmissiveRadiance += uGlow * 0.05 * mfFbm(gp * 0.6 + uTime * 0.03);
} else if (uMode == 3) {
    float band = smoothstep(0.0, 0.5, 0.5 - abs(fract(gp.x * 0.12 + gp.y * 0.05 - uTime * 0.025) - 0.5) * 3.0);
    totalEmissiveRadiance += uGlow * band * 0.08;
}`,
            );
    };
    return uniforms;
}

/**
 * The final grade, applied to the finished frame: a tint toward the field's light, a little extra saturation and
 * contrast, chromatic fringing at the edges, a vignette that pulls the eye to the centre, and fine film grain.
 */
const GradeShader = {
    uniforms: {
        tDiffuse: { value: null as THREE.Texture | null },
        uTint: { value: new THREE.Color('#ffffff') },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec3 uTint;
uniform float uTime;
uniform vec2 uResolution;
varying vec2 vUv;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
    vec2 c = vUv - 0.5;
    float d = length(c);
    vec2 off = c * d * 0.006;
    vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, 1.12);
    col = (col - 0.5) * 1.06 + 0.5;
    col *= mix(vec3(1.0), uTint, 0.14);
    col *= 1.0 - 0.55 * smoothstep(0.38, 0.9, d);
    col += (gHash(vUv * uResolution + fract(uTime) * 91.0) - 0.5) * 0.025;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
};

/** Soft round sprite for particles and the landing flash, drawn once. */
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

/** A thin bright ring, for the ripple a card makes when it lands. */
function ringTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 30, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
}

/** A soft-edged dark rectangle: the contact shadow a card casts on the ground. */
function shadowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.filter = 'blur(10px)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.fillRect(24, 24, 80, 80);
    return new THREE.CanvasTexture(canvas);
}

/** An element's box in stage pixels, from its offsets: the tilt does not change these. */
function stageBox(element: HTMLElement, stage: HTMLElement): BoardRect | null {
    let x = 0;
    let y = 0;
    let node: HTMLElement | null = element;
    while (node && node !== stage) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
    }
    if (node !== stage) return null;
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
}

/** Where a battlefield card lies on the plane, read from its spot. */
function cardOnPlane(card: HTMLElement, real: boolean): (BoardRect & { turn: number; lift: number }) | null {
    const spot = card.closest<HTMLElement>('.stage-spot');
    if (!spot) return null;
    const x = parseFloat(spot.style.left);
    const y = parseFloat(spot.style.top);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const turn = card.hasAttribute('data-tapped') ? (real ? 90 : 20) : 0;
    // A card still dropping in casts a wider, fainter shadow.
    const lift = spot.getAnimations({ subtree: true }).length > 0 ? 1 : 0;
    return { x, y, w: card.offsetWidth, h: card.offsetHeight, turn, lift };
}

/**
 * The battlefield as a 3D place under the cards. The cards are laid on a plane that `BoardPlane` tilts with CSS; this
 * draws the ground under that same plane with a WebGL camera that matches the CSS perspective, so carvings, cards,
 * shadows and the things standing around the fields share one space. The ground runs past every edge of the screen,
 * with each field theme's own surface, props, light, haze and particles; portraits and piles sit in sockets carved into
 * it. Each card casts a shadow on the ground and ripples it when it lands. It renders at the screen's own resolution,
 * about 30 frames a second, and pauses while the tab is hidden. Without WebGL the CSS ground shows instead.
 */
export function LivingBoard({
    theme,
    layout,
    scale,
    real,
    still,
    landings,
}: {
    theme: FieldTheme;
    layout: BoardLayout;
    /** The stage's CSS scale, so the canvas draws one pixel per screen pixel. */
    scale: number;
    real: boolean;
    still: boolean;
    /** Ids of the cards on the battlefield. A new one is a card landing, and the ground ripples under it. */
    landings: number[];
}) {
    const hostRef = useRef<HTMLDivElement>(null);
    const stillRef = useRef(still);
    stillRef.current = still;
    const realRef = useRef(real);
    realRef.current = real;
    const rippleRef = useRef<((rect: BoardRect) => void) | null>(null);
    const seen = useRef<Set<string> | null>(null);
    const layoutKey = JSON.stringify(layout);
    const pixels = Math.min(3, (window.devicePixelRatio || 1) * scale);

    useEffect(() => {
        // The first set of cards is the table as it was found, not cards landing.
        if (seen.current === null) {
            seen.current = new Set(landings.map(String));
            return;
        }
        const stage = hostRef.current?.parentElement;
        for (const id of landings) {
            const key = String(id);
            if (seen.current.has(key)) continue;
            seen.current.add(key);
            const card = stage?.querySelector<HTMLElement>(`.stage-plane [data-card-id="${id}"]`);
            const spot = card ? cardOnPlane(card, realRef.current) : null;
            if (spot) rippleRef.current?.(spot);
        }
    }, [landings]);

    useEffect(() => {
        const host = hostRef.current;
        const stage = host?.parentElement;
        if (!host || !stage) return;
        const L: BoardLayout = JSON.parse(layoutKey);
        const { width: W, height: H } = L;
        const spec = fieldSpec(theme);
        const canvas = document.createElement('canvas');
        canvas.style.cssText = 'display:block;width:100%;height:100%';
        canvas.setAttribute('aria-hidden', 'true');
        host.appendChild(canvas);
        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        } catch {
            canvas.remove();
            return;
        }
        renderer.setPixelRatio(pixels);
        renderer.setSize(W, H, false);
        renderer.setClearColor(new THREE.Color(spec.sky), 1);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const aniso = renderer.capabilities.getMaxAnisotropy();

        // The CSS camera: perspective P from the stage's centre, looking straight at it. One unit is one stage pixel.
        const P = BOARD_TILT.perspective;
        const camera = new THREE.PerspectiveCamera(
            THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / P)),
            W / H,
            10,
            P * 8,
        );
        camera.position.set(0, 0, P);
        camera.lookAt(0, 0, 0);

        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(new THREE.Color(spec.sky), P * 1.15, P * 2.6);
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envTarget.texture;
        scene.environmentIntensity = 0.35;
        const disposables: { dispose: () => void }[] = [pmrem, envTarget];
        const track = <T extends { dispose: () => void }>(item: T) => (disposables.push(item), item);

        // The tilt: the same rotation as the CSS plane, about the same row. Inside `field`, x is stage x, z is stage y
        // (down the screen) and y rises out of the ground, both measured from the stage's centre.
        const tilt = new THREE.Group();
        tilt.position.y = H / 2 - L.pivot;
        tilt.rotation.x = -THREE.MathUtils.degToRad(BOARD_TILT.angle);
        scene.add(tilt);
        const field = new THREE.Group();
        field.rotation.x = Math.PI / 2;
        field.position.y = -(H / 2 - L.pivot);
        tilt.add(field);
        const at = (x: number, y: number) => new THREE.Vector3(x - W / 2, 0, y - H / 2);
        const flatOn = (mesh: THREE.Object3D, x: number, y: number, height: number) => {
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.copy(at(x, y)).setY(height);
        };

        // The ground: a photographed PBR surface repeating far past every edge of the screen once tilted. Lava and
        // crystal fields add glowing veins painted procedurally over it.
        const loader = new THREE.TextureLoader();
        const tile = spec.surface.glow ? paintGround(spec.ground, theme.length * 7919 + 13, 512) : null;
        const tex = (source: HTMLCanvasElement, srgb: boolean) => {
            const t = track(new THREE.CanvasTexture(source));
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = aniso;
            if (srgb) t.colorSpace = THREE.SRGBColorSpace;
            return t;
        };
        const groundW = W * 3;
        const groundH = H * 4;
        const surface = surfaceMaps(spec.surface.asset, loader);
        for (const map of [surface.color, surface.normal, surface.arm]) {
            track(map);
            map.anisotropy = aniso;
            map.repeat.set(groundW / spec.surface.tile, groundH / spec.surface.tile);
        }
        const veins = tile?.glow ? tex(tile.glow, true) : null;
        veins?.repeat.set(groundW / 640, groundH / 640);
        const groundMaterial = track(
            new THREE.MeshStandardMaterial({
                color: new THREE.Color(spec.surface.tint ?? '#ffffff'),
                map: surface.color,
                normalMap: surface.normal,
                normalScale: new THREE.Vector2(1.4, 1.4),
                aoMap: surface.arm,
                aoMapIntensity: 1,
                roughnessMap: surface.arm,
                metalnessMap: surface.arm,
                roughness: 1,
                metalness: spec.ground.metalness ? 1 : 0,
                emissive: veins ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
                emissiveMap: veins,
                emissiveIntensity: veins ? 1 : 0,
            }),
        );
        const groundMaps = [null, null, veins];
        const groundLight = animateGroundLight(groundMaterial, GROUND_LIGHT[theme], new THREE.Color(spec.glow));
        const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(groundW, groundH)), groundMaterial);
        flatOn(ground, L.cx, L.seam - H * 0.6, 0);
        ground.receiveShadow = true;
        field.add(ground);

        // The carvings, laid just over the ground and glowing faintly in the theme's colour.
        const sockets: Socket[] = [];
        for (const element of stage.querySelectorAll<HTMLElement>('[data-board-socket]')) {
            const rect = stageBox(element, stage);
            if (rect && rect.w > 0)
                sockets.push({ kind: element.dataset.boardSocket === 'circle' ? 'circle' : 'pad', rect });
        }
        const carvingTexture = track(new THREE.CanvasTexture(paintCarvings(L, sockets, spec, pixels)));
        carvingTexture.colorSpace = THREE.SRGBColorSpace;
        carvingTexture.anisotropy = aniso;
        const carvingMaterial = track(
            new THREE.MeshBasicMaterial({ map: carvingTexture, transparent: true, depthWrite: false, fog: false }),
        );
        const carvings = new THREE.Mesh(track(new THREE.PlaneGeometry(W, H)), carvingMaterial);
        flatOn(carvings, W / 2, H / 2, 0.6);
        field.add(carvings);

        // Props stand on the ground around the fields, never on them, and further out the further from the cards.
        const fieldsLeft = Math.min(...L.fields.map((f) => f.x));
        const fieldsRight = Math.max(...L.fields.map((f) => f.x + f.w));
        const fieldsTop = Math.min(...L.fields.map((f) => f.y));
        const rand = seeded(theme.length * 131 + 7);
        const detail = track(detailTexture());
        detail.anisotropy = aniso;
        const rockSurface = surfaceMaps('rock_boulder_cracked', loader);
        [rockSurface.color, rockSurface.normal, rockSurface.arm].forEach((map) => track(map));
        const weighted = spec.props.flatMap((p) => Array.from({ length: p.weight }, () => p));
        const animated: THREE.Mesh[] = [];
        const PROPS = 40;
        // How far a point lies outside every field frame (0 inside one).
        const clearance = (x: number, y: number) =>
            Math.min(
                ...L.fields.map((f) => {
                    const dx = Math.max(f.x - x, 0, x - f.x - f.w);
                    const dy = Math.max(f.y - y, 0, y - f.y - f.h);
                    return Math.hypot(dx, dy);
                }),
            );
        const contactMaterial = track(
            new THREE.MeshBasicMaterial({
                map: track(shadowTexture()),
                color: 0x000000,
                transparent: true,
                opacity: 0.75,
                depthWrite: false,
                fog: false,
            }),
        );
        const contactQuad = track(new THREE.PlaneGeometry(1, 1));
        const bounds = new THREE.Box3();
        const extent = new THREE.Vector3();
        for (let i = 0; i < PROPS; i++) {
            const kind = weighted[Math.floor(rand() * weighted.length)];
            const prop = buildProp(kind.kind, kind.colors, rand, spec.glow, rockSurface);
            bounds.setFromObject(prop).getSize(extent);
            const radius = Math.max(extent.x, extent.z) / 2;
            // Keep the whole prop, plus a gap, off the field frames: try a few spots, give up on the prop if none fits.
            let x = 0;
            let y = 0;
            let fits = false;
            for (let attempt = 0; attempt < 16 && !fits; attempt++) {
                const band = rand();
                // Most stand in the margins either side of the fields, where they are on screen; a few further out.
                const reach = rand() < 0.75 ? fieldsLeft - 60 : W * 0.4;
                if (band < 0.36) {
                    x = fieldsLeft - 30 - rand() * reach;
                    y = fieldsTop - H * 0.3 + rand() * H * 1.2;
                } else if (band < 0.72) {
                    x = fieldsRight + 30 + rand() * reach;
                    y = fieldsTop - H * 0.3 + rand() * H * 1.2;
                } else {
                    x = fieldsLeft - W * 0.2 + rand() * (fieldsRight - fieldsLeft + W * 0.4);
                    y = fieldsTop - 60 - rand() * H * 0.9;
                }
                fits = clearance(x, y) > radius + 40;
            }
            if (!fits) continue;
            prop.position.copy(at(x, y));
            prop.rotation.y = rand() * Math.PI * 2;
            // A soft contact shadow grounds the prop even where the key light's shadow falls behind it.
            const contact = new THREE.Mesh(contactQuad, contactMaterial);
            flatOn(contact, x, y, 0.6);
            contact.scale.set(radius * 2.8, radius * 2.8, 1);
            field.add(contact);
            prop.traverse((node) => {
                if (node instanceof THREE.Mesh) {
                    node.castShadow = true;
                    node.receiveShadow = true;
                    track(node.geometry);
                    track(node.material as THREE.Material);
                    if (node.userData.pulse) animated.push(node);
                }
            });
            field.add(prop);
        }

        // Debris: hundreds of small stones scattered over the ground outside the fields, so it has texture at every scale.
        const insideField = (x: number, y: number) =>
            L.fields.some((f) => x > f.x - 16 && x < f.x + f.w + 16 && y > f.y - 16 && y < f.y + f.h + 16);
        const DEBRIS = 420;
        const pebble = track(new THREE.DodecahedronGeometry(1, 0));
        const debris = new THREE.InstancedMesh(
            pebble,
            track(
                new THREE.MeshStandardMaterial({
                    color: new THREE.Color(
                        (spec.props.find((p) => p.kind === 'rock') ?? spec.props[0]).colors[0],
                    ).multiplyScalar(0.85),
                    map: detail,
                    bumpMap: detail,
                    bumpScale: 2,
                    roughness: 0.9,
                    flatShading: true,
                }),
            ),
            DEBRIS,
        );
        const drand = seeded(theme.length * 17 + 3);
        const dm = new THREE.Matrix4();
        const dq = new THREE.Quaternion();
        const de = new THREE.Euler();
        const ds = new THREE.Vector3();
        let placed = 0;
        for (let i = 0; i < DEBRIS * 3 && placed < DEBRIS; i++) {
            const x = L.cx + (drand() - 0.5) * W * 1.5;
            const y = L.seam + (drand() - 0.7) * H * 1.7;
            if (insideField(x, y)) continue;
            const r = 2 + Math.pow(drand(), 3) * 16;
            de.set(drand() * 6, drand() * 6, drand() * 6);
            ds.set(r * (0.8 + drand() * 0.6), r * (0.4 + drand() * 0.4), r * (0.8 + drand() * 0.6));
            debris.setMatrixAt(placed++, dm.compose(at(x, y).setY(r * 0.2), dq.setFromEuler(de), ds));
        }
        debris.count = placed;
        debris.castShadow = true;
        debris.receiveShadow = true;
        field.add(debris);

        // Piles: the library, graveyard and exile of every seat as real stacks of cards on their pads, as tall as
        // the pile is deep. The HTML pile above stays for clicks and the count; its picture is hidden (stage.css).
        const edgeTexture = track(cardEdgeTexture());
        const backTexture = track(cardBackTexture(spec));
        const images = new Map<string, THREE.Texture>();
        const imageTexture = (src: string) => {
            let texture = images.get(src);
            if (!texture) {
                texture = track(loader.load(src));
                texture.colorSpace = THREE.SRGBColorSpace;
                texture.anisotropy = aniso;
                images.set(src, texture);
            }
            return texture;
        };
        const pileGroup = new THREE.Group();
        field.add(pileGroup);
        const pileGeometry = track(new THREE.BoxGeometry(1, 1, 1));
        let pileKey = '';
        const buildPiles = () => {
            const piles = [...stage.querySelectorAll<HTMLElement>('[data-pile]')];
            const read = piles.map((element) => ({
                kind: element.dataset.pile ?? '',
                count: Number(element.dataset.count ?? 0),
                src: element.querySelector('img')?.src ?? '',
                rect: stageBox(element.firstElementChild as HTMLElement, stage) ?? stageBox(element, stage),
            }));
            const key = JSON.stringify(read);
            if (key === pileKey) return;
            pileKey = key;
            pileGroup.children.forEach((child) => {
                const mesh = child as THREE.Mesh;
                // Each stack owns its side texture (a clone with its own repeat) and its materials.
                const materials = mesh.material as THREE.MeshStandardMaterial[];
                materials[0].map?.dispose();
                new Set(materials).forEach((material) => material.dispose());
            });
            pileGroup.clear();
            const prand = seeded(5);
            for (const pile of read) {
                if (!pile.rect || pile.count === 0) continue;
                const { x, y, w, h } = pile.rect;
                const layers = Math.min(pile.count, 70);
                const height = 2 + layers * 0.9;
                const top =
                    pile.kind === 'library'
                        ? pile.src
                            ? imageTexture(pile.src)
                            : backTexture
                        : pile.kind === 'graveyard' && pile.src
                          ? imageTexture(pile.src)
                          : null;
                const edge = edgeTexture.clone();
                edge.repeat.set(1, layers / 32);
                edge.needsUpdate = true;
                const side = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.8 });
                const face =
                    pile.kind === 'exile'
                        ? new THREE.MeshStandardMaterial({
                              color: new THREE.Color(spec.glow),
                              emissive: new THREE.Color(spec.glow),
                              emissiveIntensity: 0.35,
                              transparent: true,
                              opacity: 0.55,
                              roughness: 0.2,
                          })
                        : new THREE.MeshStandardMaterial({
                              map: top,
                              color: top ? 0xffffff : 0x332a22,
                              roughness: 0.45,
                          });
                const stack = new THREE.Mesh(pileGeometry, [side, side, face, side, side, side]);
                stack.scale.set(w, height, h);
                stack.position.copy(at(x + w / 2, y + h / 2)).setY(height / 2);
                // A graveyard is a heap, not a neat stack.
                if (pile.kind !== 'library') stack.rotation.y = (prand() - 0.5) * 0.18;
                stack.castShadow = true;
                stack.receiveShadow = true;
                pileGroup.add(stack);
            }
        };
        buildPiles();
        let lastPiles = 0;

        // Light: a key from over the viewer's shoulder casting soft shadows, the theme's ambient, a rim and a pool of
        // light over the centre of the fields.
        field.add(
            new THREE.HemisphereLight(new THREE.Color(spec.light), new THREE.Color(spec.sky), spec.ambient * 0.75),
        );
        const key = new THREE.DirectionalLight(new THREE.Color(spec.light), 3.0);
        // Low, from the far left, so every prop throws a long shadow toward the viewer where it stays on screen.
        key.position.copy(at(L.cx - W * 0.35, L.seam - H * 0.9)).setY(850);
        key.target.position.copy(at(L.cx, L.seam));
        key.castShadow = true;
        key.shadow.mapSize.set(4096, 4096);
        const shadowCam = key.shadow.camera as THREE.OrthographicCamera;
        shadowCam.left = -W * 1.2;
        shadowCam.right = W * 1.2;
        shadowCam.top = H * 1.6;
        shadowCam.bottom = -H * 1.6;
        shadowCam.near = 10;
        shadowCam.far = 5000;
        key.shadow.bias = -0.0005;
        key.shadow.radius = 4;
        field.add(key, key.target);
        const rim = new THREE.DirectionalLight(new THREE.Color(spec.glow), 0.6);
        rim.position.copy(at(L.cx + W, L.seam - H * 2)).setY(600);
        rim.target.position.copy(at(L.cx, L.seam));
        field.add(rim, rim.target);
        const pool = new THREE.PointLight(new THREE.Color(spec.light), 0.7, Math.max(W, H) * 0.7, 0);
        pool.position.copy(at(L.cx, L.seam)).setY(300);
        field.add(pool);
        const drift = new THREE.PointLight(new THREE.Color(spec.glow), 0.9, Math.max(W, H) * 0.35, 0);
        field.add(drift);

        // The seam's glow, breathing along the carved line.
        const glow = track(glowTexture());
        const seamMaterial = track(
            new THREE.MeshBasicMaterial({
                map: glow,
                color: new THREE.Color(spec.glow),
                transparent: true,
                opacity: 0.4,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false,
            }),
        );
        const seamGlow = new THREE.Mesh(
            track(new THREE.PlaneGeometry(fieldsRight - fieldsLeft + 80, 28)),
            seamMaterial,
        );
        flatOn(seamGlow, L.cx, L.seam, 1.2);
        field.add(seamGlow);

        // Card shadows: one soft quad per battlefield card, lying on the ground under it.
        const MAX_SHADOWS = 160;
        const shadows = new THREE.InstancedMesh(
            track(new THREE.PlaneGeometry(1, 1)),
            track(
                new THREE.MeshBasicMaterial({
                    map: track(shadowTexture()),
                    color: 0x000000,
                    transparent: true,
                    opacity: 0.6,
                    depthWrite: false,
                    fog: false,
                }),
            ),
            MAX_SHADOWS,
        );
        shadows.count = 0;
        shadows.frustumCulled = false;
        field.add(shadows);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
        const spin = new THREE.Quaternion();
        const up = new THREE.Vector3(0, 1, 0);
        const v = new THREE.Vector3();
        const sc = new THREE.Vector3();
        const readShadows = () => {
            const plane = stage.querySelector('.stage-plane');
            const cards = plane ? plane.querySelectorAll<HTMLElement>('[data-card-id]') : [];
            let n = 0;
            for (const card of cards) {
                if (n >= MAX_SHADOWS) break;
                const r = cardOnPlane(card, realRef.current);
                if (!r || r.w === 0) continue;
                // The light is behind and above the viewer, so shadows fall a little up the field.
                const spread = 1.25 + r.lift * 0.5;
                v.copy(at(r.x + r.w / 2, r.y + r.h / 2 - 4 - r.lift * 18)).setY(1);
                spin.setFromAxisAngle(up, -THREE.MathUtils.degToRad(r.turn));
                q.copy(spin).multiply(flat);
                sc.set(r.w * spread, r.h * spread, 1);
                shadows.setMatrixAt(n++, m.compose(v, q, sc));
            }
            shadows.count = n;
            shadows.instanceMatrix.needsUpdate = true;
        };

        // Particles: the theme's own (embers, snow, fireflies...), over the whole visible ground.
        const style = PARTICLE_STYLE[spec.particles];
        const count = style.count;
        const positions = new Float32Array(count * 3);
        const phases = new Float32Array(count);
        const spreadX = W * 1.6;
        const spreadZ = H * 1.8;
        const prand = seeded(99);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = L.cx - W / 2 + (prand() - 0.5) * spreadX;
            positions[i * 3 + 1] = prand() * 320;
            positions[i * 3 + 2] = L.seam - H / 2 - H * 0.3 + (prand() - 0.5) * spreadZ;
            phases[i] = prand() * Math.PI * 2;
        }
        const particleGeometry = track(new THREE.BufferGeometry());
        particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const particleMaterial = track(
            new THREE.PointsMaterial({
                map: glow,
                color: new THREE.Color(spec.particleColor),
                size: style.size * pixels,
                transparent: true,
                opacity: style.opacity,
                blending:
                    spec.particles === 'snow' || spec.particles === 'dust'
                        ? THREE.NormalBlending
                        : THREE.AdditiveBlending,
                depthWrite: false,
                sizeAttenuation: false,
            }),
        );
        field.add(new THREE.Points(particleGeometry, particleMaterial));

        // Landing ripples: a ring of light that spreads from under the card, and a flash on the ground beneath it.
        const ring = track(ringTexture());
        const ripples: { mesh: THREE.Mesh; flash: THREE.Mesh; born: number; size: number }[] = [];
        const rippleGeometry = track(new THREE.PlaneGeometry(1, 1));
        rippleRef.current = (rect) => {
            const additive = (map: THREE.Texture, color: string) =>
                new THREE.MeshBasicMaterial({
                    map,
                    color: new THREE.Color(color),
                    transparent: true,
                    opacity: 0,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    fog: false,
                });
            const mesh = new THREE.Mesh(rippleGeometry, additive(ring, spec.glow));
            flatOn(mesh, rect.x + rect.w / 2, rect.y + rect.h / 2, 2);
            const flash = new THREE.Mesh(rippleGeometry, additive(glow, spec.light));
            flatOn(flash, rect.x + rect.w / 2, rect.y + rect.h / 2, 1.8);
            flash.scale.set(rect.w * 1.8, rect.h * 1.4, 1);
            field.add(mesh, flash);
            ripples.push({ mesh, flash, born: performance.now() + 260, size: Math.max(rect.w, rect.h) });
        };

        // Post-processing: the scene, then bloom on whatever is brighter than white (lava, crystals, runes, sparks),
        // then tone mapping, then the grade. Drawn at most twice the stage's pixels to keep the frame cheap.
        const composer = new EffectComposer(renderer);
        composer.setPixelRatio(Math.min(pixels, 2));
        composer.setSize(W, H);
        composer.addPass(new RenderPass(scene, camera));
        const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.55, 0.6, 0.82);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        const grade = new ShaderPass(GradeShader);
        grade.uniforms.uTint.value = new THREE.Color(spec.light);
        grade.uniforms.uResolution.value = new THREE.Vector2(W * Math.min(pixels, 2), H * Math.min(pixels, 2));
        composer.addPass(grade);
        disposables.push(composer, bloom, grade);

        let frameId = 0;
        let last = 0;
        let lastShadows = 0;
        const started = performance.now();
        const render = (now: number) => {
            frameId = requestAnimationFrame(render);
            if (document.hidden) return;
            const busy = ripples.length > 0;
            if (!busy && now - last < 33) return;
            const dt = Math.min(0.1, (now - (last || now)) / 1000);
            last = now;
            const frozen = stillRef.current;
            const t = frozen ? 12 : (now - started) / 1000;

            if (now - lastPiles > 400) {
                lastPiles = now;
                buildPiles();
            }
            if (busy || now - lastShadows > 120) {
                lastShadows = now;
                readShadows();
            }
            seamMaterial.opacity = 0.3 + 0.12 * Math.sin(t * 1.2);
            if (groundMaps[2]) groundMaterial.emissiveIntensity = 0.85 + 0.25 * Math.sin(t * 0.9);
            animated.forEach((mesh, i) => {
                (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1 + 0.4 * Math.sin(t * 1.7 + i);
            });
            drift.position
                .copy(at(L.cx + Math.sin(t * 0.21) * W * 0.32, L.seam + Math.cos(t * 0.17) * H * 0.25))
                .setY(140);

            if (!frozen) {
                const pos = particleGeometry.attributes.position as THREE.BufferAttribute;
                for (let i = 0; i < count; i++) {
                    let y = pos.getY(i) + style.rise * dt;
                    if (y > 340) y = 0;
                    if (y < 0) y = 340;
                    const x = pos.getX(i) + Math.sin(t * 0.5 + phases[i]) * style.drift * dt;
                    const z = pos.getZ(i) + Math.cos(t * 0.37 + phases[i]) * style.drift * 0.5 * dt;
                    pos.setXYZ(i, x, y, z);
                }
                pos.needsUpdate = true;
                if (style.blink > 0) {
                    particleMaterial.opacity = style.opacity * (1 - style.blink * 0.35 * (1 + Math.sin(t * 3)) * 0.5);
                }
            }

            for (let i = ripples.length - 1; i >= 0; i--) {
                const r = ripples[i];
                const k = (now - r.born) / 700;
                const ringMaterial = r.mesh.material as THREE.MeshBasicMaterial;
                const flashMaterial = r.flash.material as THREE.MeshBasicMaterial;
                if (k >= 1) {
                    field.remove(r.mesh, r.flash);
                    ringMaterial.dispose();
                    flashMaterial.dispose();
                    ripples.splice(i, 1);
                    continue;
                }
                if (k < 0) continue;
                const ease = 1 - Math.pow(1 - k, 3);
                const size = r.size * (0.6 + ease * 1.6);
                r.mesh.scale.set(size, size, 1);
                ringMaterial.opacity = (1 - k) * 0.9;
                flashMaterial.opacity = (1 - k) * (1 - k) * 0.55;
            }

            groundLight.uTime.value = t;
            grade.uniforms.uTime.value = now / 1000;
            composer.render();
        };
        frameId = requestAnimationFrame(render);

        return () => {
            rippleRef.current = null;
            cancelAnimationFrame(frameId);
            ripples.forEach((r) => {
                (r.mesh.material as THREE.Material).dispose();
                (r.flash.material as THREE.Material).dispose();
            });
            pileGroup.children.forEach((child) =>
                ((child as THREE.Mesh).material as THREE.Material[]).forEach((material) => material.dispose()),
            );
            disposables.forEach((item) => item.dispose());
            renderer.dispose();
            canvas.remove();
        };
    }, [theme, layoutKey, pixels]);

    return <div ref={hostRef} className="stage-living" aria-hidden="true" />;
}

/**
 * The battlefield's plane: everything that lies on the field (both sides' cards, the drop zones, the opponents' seats)
 * is laid on it and tilted back with the same perspective the WebGL ground uses, so cards lie on the ground rather than
 * over a picture of it.
 */
export function BoardPlane({ layout, children }: { layout: BoardLayout; children: ReactNode }) {
    return (
        <div
            className="stage-board3d"
            style={{
                perspective: `${BOARD_TILT.perspective}px`,
                perspectiveOrigin: `${layout.width / 2}px ${layout.height / 2}px`,
            }}
        >
            <div
                className="stage-plane"
                style={{
                    transformOrigin: `${layout.width / 2}px ${layout.pivot}px`,
                    transform: `rotateX(${BOARD_TILT.angle}deg)`,
                }}
            >
                {children}
            </div>
        </div>
    );
}
