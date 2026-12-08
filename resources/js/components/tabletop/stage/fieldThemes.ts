import * as THREE from 'three';

/**
 * The battlefields a match can be fought on. Each is a whole place, not a table: a ground that runs past every edge of
 * the screen, things standing on it around the fields (rocks, pillars, trees, crystals), its own light, haze and drifting
 * particles. Every ground is painted procedurally, so nothing here loads an image.
 */
export type FieldTheme =
    | 'sanctum'
    | 'reef'
    | 'bog'
    | 'caldera'
    | 'grove'
    | 'ruins'
    | 'foundry'
    | 'tundra'
    | 'dunes'
    | 'geode';

export const FIELD_THEMES: { id: FieldTheme; label: string }[] = [
    { id: 'sanctum', label: 'Sunlit Sanctum' },
    { id: 'reef', label: 'Sunken Reef' },
    { id: 'bog', label: 'Bone Bog' },
    { id: 'caldera', label: 'Caldera' },
    { id: 'grove', label: 'Elder Grove' },
    { id: 'ruins', label: 'Ancient Ruins' },
    { id: 'foundry', label: 'Foundry' },
    { id: 'tundra', label: 'Frozen Tundra' },
    { id: 'dunes', label: 'Sunscorch Dunes' },
    { id: 'geode', label: 'Crystal Geode' },
];

/** A battlefield for a deck's colours: one colour or a pair picks its place; none is the foundry, three or more the ruins. */
export function fieldThemeFor(colors: string[]): FieldTheme {
    const set = Array.from(new Set(colors.filter((c) => 'WUBRG'.includes(c))))
        .sort((a, b) => 'WUBRG'.indexOf(a) - 'WUBRG'.indexOf(b))
        .join('');
    const byColours: Record<string, FieldTheme> = {
        '': 'foundry',
        W: 'sanctum',
        U: 'reef',
        B: 'bog',
        R: 'caldera',
        G: 'grove',
        WU: 'tundra',
        WB: 'sanctum',
        WR: 'dunes',
        WG: 'grove',
        UB: 'reef',
        UR: 'geode',
        UG: 'reef',
        BR: 'caldera',
        BG: 'bog',
        RG: 'dunes',
    };
    return byColours[set] ?? 'ruins';
}

type Particles = 'motes' | 'embers' | 'snow' | 'fireflies' | 'spores' | 'bubbles' | 'dust' | 'sparks' | 'glints';
type Prop = 'rock' | 'pillar' | 'tree' | 'deadTree' | 'mushroom' | 'crystal' | 'gear' | 'pool' | 'coral' | 'shard';

interface GroundRecipe {
    /** Cells across one tile: flagstones, cracked earth, plates. 0 for an unbroken surface. */
    cells: number;
    /** Square plates in a grid instead of irregular cells. */
    grid?: boolean;
    base: [string, string];
    /** Mortar, cracks or seams between the cells. */
    edge: string;
    edgeWidth: number;
    /** How much large-scale noise clouds the surface, 0 to 1. */
    noise: number;
    /** Fine grain: sand, moss, rust, frost. */
    grain: number;
    /** The cracks glow with this colour (lava, crystal veins, runes). */
    glowEdges?: string;
    roughness: number;
    metalness?: number;
}

/** A photographed PBR surface from public/textures/fields (see the README there). */
interface Surface {
    asset: string;
    /** Stage pixels one repeat of the texture covers. */
    tile: number;
    /** Multiplies the colour map, to move a stock texture toward the theme. */
    tint?: string;
    /** Paint glowing veins from the procedural ground over the photo (lava, crystal). */
    glow?: boolean;
}

export interface FieldSpec {
    surface: Surface;
    /** The procedural ground: its colours stand in while the photo loads, and its cracks give the veins that glow. */
    ground: GroundRecipe;
    /** Haze at the far end of the field and the colour behind everything. */
    sky: string;
    line: string;
    glow: string;
    light: string;
    ambient: number;
    particles: Particles;
    particleColor: string;
    props: { kind: Prop; weight: number; colors: string[] }[];
}

const SPECS: Record<FieldTheme, FieldSpec> = {
    sanctum: {
        surface: { asset: 'marble_tiles', tile: 520 },
        ground: {
            cells: 9,
            base: ['#d9d2c2', '#b9ae98'],
            edge: '#7d6c4d',
            edgeWidth: 3,
            noise: 0.35,
            grain: 0.15,
            roughness: 0.35,
        },
        sky: '#3b3226',
        line: '#f6dc8e',
        glow: '#f2c46d',
        light: '#fff1d6',
        ambient: 0.55,
        particles: 'motes',
        particleColor: '#fff1c4',
        props: [
            { kind: 'pillar', weight: 3, colors: ['#e8e1d0', '#cfc5ae'] },
            { kind: 'rock', weight: 2, colors: ['#cfc6b2', '#a99f88'] },
            { kind: 'crystal', weight: 1, colors: ['#ffe9a8'] },
        ],
    },
    reef: {
        surface: { asset: 'coral_ground_02', tile: 460, tint: '#9fd8e0' },
        ground: {
            cells: 14,
            base: ['#1d4f5e', '#123643'],
            edge: '#0a2129',
            edgeWidth: 2,
            noise: 0.6,
            grain: 0.25,
            glowEdges: '#2fd2d0',
            roughness: 0.25,
        },
        sky: '#06202c',
        line: '#9ae6ff',
        glow: '#38c8ff',
        light: '#c6f2ff',
        ambient: 0.5,
        particles: 'bubbles',
        particleColor: '#bff4ff',
        props: [
            { kind: 'coral', weight: 3, colors: ['#ff7a8a', '#ffb070', '#c070ff'] },
            { kind: 'rock', weight: 2, colors: ['#2c5a66', '#1c3f48'] },
            { kind: 'crystal', weight: 1, colors: ['#5ee8ff'] },
        ],
    },
    bog: {
        surface: { asset: 'mud_forest', tile: 440, tint: '#8a9a78' },
        ground: {
            cells: 0,
            base: ['#28301f', '#151a10'],
            edge: '#0a0c07',
            edgeWidth: 0,
            noise: 0.8,
            grain: 0.35,
            roughness: 0.6,
        },
        sky: '#10120c',
        line: '#c9a5ff',
        glow: '#9b6bff',
        light: '#d8c8ff',
        ambient: 0.4,
        particles: 'spores',
        particleColor: '#c8a8ff',
        props: [
            { kind: 'deadTree', weight: 3, colors: ['#2e2620', '#3a3028'] },
            { kind: 'mushroom', weight: 3, colors: ['#a070ff', '#60e0a0'] },
            { kind: 'pool', weight: 1, colors: ['#3a5030'] },
            { kind: 'rock', weight: 1, colors: ['#2a2a24'] },
        ],
    },
    caldera: {
        surface: { asset: 'dark_rock', tile: 460, tint: '#8a7066', glow: true },
        ground: {
            cells: 6,
            base: ['#2e2420', '#141010'],
            edge: '#3a1a10',
            edgeWidth: 4,
            noise: 0.5,
            grain: 0.3,
            glowEdges: '#ff6a20',
            roughness: 0.85,
        },
        sky: '#1a0806',
        line: '#ffb070',
        glow: '#ff5a2a',
        light: '#ffb88a',
        ambient: 0.35,
        particles: 'embers',
        particleColor: '#ff9a40',
        props: [
            { kind: 'rock', weight: 4, colors: ['#2a2220', '#3a2c26', '#1c1614'] },
            { kind: 'pool', weight: 2, colors: ['#ff6a1a'] },
            { kind: 'shard', weight: 1, colors: ['#1a1414'] },
        ],
    },
    grove: {
        surface: { asset: 'forest_leaves_04', tile: 400 },
        ground: {
            cells: 0,
            base: ['#3f5a2a', '#2a3d1c'],
            edge: '#1a2410',
            edgeWidth: 0,
            noise: 0.7,
            grain: 0.5,
            roughness: 0.9,
        },
        sky: '#14200f',
        line: '#dff7a0',
        glow: '#8fe36a',
        light: '#f0ffd0',
        ambient: 0.55,
        particles: 'fireflies',
        particleColor: '#e8ff90',
        props: [
            { kind: 'tree', weight: 4, colors: ['#2f5a24', '#3e6e2c', '#28501e'] },
            { kind: 'rock', weight: 2, colors: ['#5a6050', '#4a5040'] },
            { kind: 'mushroom', weight: 1, colors: ['#ff8a5a'] },
        ],
    },
    ruins: {
        surface: { asset: 'monastery_stone_floor', tile: 560 },
        ground: {
            cells: 10,
            base: ['#7a766c', '#5a564e'],
            edge: '#2c2a26',
            edgeWidth: 3,
            noise: 0.45,
            grain: 0.3,
            glowEdges: '#e8c060',
            roughness: 0.8,
        },
        sky: '#1c1b1f',
        line: '#f2d48a',
        glow: '#e0b860',
        light: '#fff0d0',
        ambient: 0.32,
        particles: 'dust',
        particleColor: '#f0e0b0',
        props: [
            { kind: 'pillar', weight: 4, colors: ['#8a857a', '#6e6a60'] },
            { kind: 'rock', weight: 3, colors: ['#6a665c', '#555149'] },
            { kind: 'crystal', weight: 1, colors: ['#f2c46d'] },
        ],
    },
    foundry: {
        surface: { asset: 'metal_plate', tile: 420 },
        ground: {
            cells: 6,
            grid: true,
            base: ['#4a4c50', '#35373a'],
            edge: '#1a1b1d',
            edgeWidth: 3,
            noise: 0.35,
            grain: 0.4,
            roughness: 0.45,
            metalness: 0.6,
        },
        sky: '#121316',
        line: '#ffd27a',
        glow: '#ffb040',
        light: '#ffe8c8',
        ambient: 0.45,
        particles: 'sparks',
        particleColor: '#ffc060',
        props: [
            { kind: 'gear', weight: 3, colors: ['#8a7a5a', '#6a6a70'] },
            { kind: 'pillar', weight: 2, colors: ['#55575c'] },
            { kind: 'rock', weight: 1, colors: ['#3a3b3e'] },
        ],
    },
    tundra: {
        surface: { asset: 'snow_02', tile: 520, tint: '#e8f2ff' },
        ground: {
            cells: 11,
            base: ['#dfeaf2', '#b8cad8'],
            edge: '#7fa2bc',
            edgeWidth: 2,
            noise: 0.4,
            grain: 0.2,
            roughness: 0.3,
        },
        sky: '#1c2a38',
        line: '#e2f4ff',
        glow: '#8fd0ff',
        light: '#eaf6ff',
        ambient: 0.6,
        particles: 'snow',
        particleColor: '#ffffff',
        props: [
            { kind: 'shard', weight: 3, colors: ['#bfe6ff', '#9fd2f5'] },
            { kind: 'rock', weight: 2, colors: ['#8a9aa8', '#6e7e8c'] },
            { kind: 'tree', weight: 1, colors: ['#e8f2f8'] },
        ],
    },
    dunes: {
        surface: { asset: 'aerial_sand', tile: 520 },
        ground: {
            cells: 0,
            base: ['#d4a86a', '#b8874c'],
            edge: '#7a5428',
            edgeWidth: 0,
            noise: 0.75,
            grain: 0.45,
            roughness: 0.95,
        },
        sky: '#3a2414',
        line: '#fff0c0',
        glow: '#ffb050',
        light: '#ffe6b8',
        ambient: 0.6,
        particles: 'dust',
        particleColor: '#ffe0a0',
        props: [
            { kind: 'rock', weight: 3, colors: ['#b07a48', '#9a643a'] },
            { kind: 'pillar', weight: 2, colors: ['#c89a62'] },
            { kind: 'shard', weight: 1, colors: ['#a06838'] },
        ],
    },
    geode: {
        surface: { asset: 'rock_face_04', tile: 480, tint: '#7a62b0', glow: true },
        ground: {
            cells: 16,
            base: ['#241d35', '#151022'],
            edge: '#7a5cff',
            edgeWidth: 2,
            noise: 0.5,
            grain: 0.25,
            glowEdges: '#8a6cff',
            roughness: 0.4,
        },
        sky: '#0b0816',
        line: '#d8c8ff',
        glow: '#9a7cff',
        light: '#e4dcff',
        ambient: 0.4,
        particles: 'glints',
        particleColor: '#c8b8ff',
        props: [
            { kind: 'crystal', weight: 5, colors: ['#9a7cff', '#5ee8ff', '#ff7ae0'] },
            { kind: 'rock', weight: 2, colors: ['#2a2238', '#1e182a'] },
        ],
    },
};

export function fieldSpec(theme: FieldTheme): FieldSpec {
    return SPECS[theme];
}

export function seeded(seed: number) {
    let s = seed % 2147483647 || 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function rgb(hex: string): [number, number, number] {
    const c = new THREE.Color(hex);
    return [c.r * 255, c.g * 255, c.b * 255];
}

/** Tileable value noise with a few octaves, sampled on a wrap-around grid. */
function fbm(size: number, rand: () => number, octaves: number): Float32Array {
    const out = new Float32Array(size * size);
    let amp = 1;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
        const cells = 4 << o;
        const grid = new Float32Array(cells * cells).map(() => rand());
        const step = size / cells;
        for (let y = 0; y < size; y++) {
            const gy = y / step;
            const y0 = Math.floor(gy) % cells;
            const y1 = (y0 + 1) % cells;
            const fy = gy - Math.floor(gy);
            const sy = fy * fy * (3 - 2 * fy);
            for (let x = 0; x < size; x++) {
                const gx = x / step;
                const x0 = Math.floor(gx) % cells;
                const x1 = (x0 + 1) % cells;
                const fx = gx - Math.floor(gx);
                const sx = fx * fx * (3 - 2 * fx);
                const a = grid[y0 * cells + x0] + (grid[y0 * cells + x1] - grid[y0 * cells + x0]) * sx;
                const b = grid[y1 * cells + x0] + (grid[y1 * cells + x1] - grid[y1 * cells + x0]) * sx;
                out[y * size + x] += (a + (b - a) * sy) * amp;
            }
        }
        total += amp;
        amp *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
}

/**
 * One tile of ground: colour, height (for the bump map) and glow, painted together so the cracks that glow are the
 * same cracks that are carved. Cells are a wrap-around Voronoi pattern, so the tile repeats without a seam.
 */
export function paintGround(recipe: GroundRecipe, seed: number, size = 1024) {
    const rand = seeded(seed);
    const n = fbm(size, rand, 5);
    const fine = fbm(size, rand, 3);
    const [a, b] = [rgb(recipe.base[0]), rgb(recipe.base[1])];
    const edge = rgb(recipe.edge);
    const glow = recipe.glowEdges ? rgb(recipe.glowEdges) : null;

    const points: [number, number, number][] = [];
    if (recipe.cells > 0) {
        if (recipe.grid) {
            const c = recipe.cells;
            for (let i = 0; i < c; i++) for (let j = 0; j < c; j++) points.push([(i + 0.5) / c, (j + 0.5) / c, rand()]);
        } else {
            // One jittered point per grid cell, so each pixel only looks at the 3 x 3 cells around it.
            const c = recipe.cells;
            for (let j = 0; j < c; j++)
                for (let i = 0; i < c; i++)
                    points.push([(i + 0.1 + rand() * 0.8) / c, (j + 0.1 + rand() * 0.8) / c, rand()]);
        }
    }

    const color = new ImageData(size, size);
    const height = new ImageData(size, size);
    const glowData = glow ? new ImageData(size, size) : null;
    const grainRand = seeded(seed + 99);
    const edgePx = recipe.edgeWidth / size;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const i = y * size + x;
            const u = x / size;
            const v = y / size;
            let shade = 0.5;
            let edgeK = 0;
            let cellTone = 0;
            if (points.length > 0) {
                if (recipe.grid) {
                    const c = recipe.cells;
                    const fx = (u * c) % 1;
                    const fy = (v * c) % 1;
                    const d = Math.min(fx, 1 - fx, fy, 1 - fy) / c;
                    edgeK = 1 - Math.min(1, d / edgePx);
                    cellTone = points[Math.floor(u * c) * c + Math.floor(v * c)][2];
                } else {
                    let d1 = 9;
                    let d2 = 9;
                    let id = 0;
                    const c = recipe.cells;
                    const ci = Math.floor(u * c);
                    const cj = Math.floor(v * c);
                    for (let n9 = 0; n9 < 9; n9++) {
                        const p = ((cj + Math.floor(n9 / 3) - 1 + c) % c) * c + ((ci + (n9 % 3) - 1 + c) % c);
                        let dx = Math.abs(u - points[p][0]);
                        let dy = Math.abs(v - points[p][1]);
                        if (dx > 0.5) dx = 1 - dx;
                        if (dy > 0.5) dy = 1 - dy;
                        const d = dx * dx + dy * dy;
                        if (d < d1) {
                            d2 = d1;
                            d1 = d;
                            id = p;
                        } else if (d < d2) d2 = d;
                    }
                    const gap = Math.sqrt(d2) - Math.sqrt(d1);
                    edgeK = 1 - Math.min(1, gap / (edgePx * 2));
                    cellTone = points[id][2];
                }
            }
            shade = 0.5 + (n[i] - 0.5) * 2 * recipe.noise + (cellTone - 0.5) * 0.35;
            const g = (fine[i] - 0.5) * recipe.grain + (grainRand() - 0.5) * recipe.grain * 0.5;
            const t = Math.max(0, Math.min(1, shade + g));
            let r = a[0] + (b[0] - a[0]) * t;
            let gg = a[1] + (b[1] - a[1]) * t;
            let bb = a[2] + (b[2] - a[2]) * t;
            const k = edgeK * edgeK;
            r += (edge[0] - r) * k;
            gg += (edge[1] - gg) * k;
            bb += (edge[2] - bb) * k;
            const o = i * 4;
            color.data[o] = r;
            color.data[o + 1] = gg;
            color.data[o + 2] = bb;
            color.data[o + 3] = 255;
            const h = 150 + (n[i] - 0.5) * 80 + g * 120 - k * 110;
            height.data[o] = height.data[o + 1] = height.data[o + 2] = h;
            height.data[o + 3] = 255;
            if (glowData && glow) {
                // Glow sits deepest in the crack, with a soft falloff and a little flicker of its own.
                // Only some cracks glow, in long runs where the large noise is high, so it never reads as a grid.
                const vein = Math.max(0, Math.min(1, (n[i] - 0.42) * 5));
                const gk = Math.pow(edgeK, 2.2) * vein * (0.7 + fine[i] * 0.6);
                glowData.data[o] = glow[0] * gk;
                glowData.data[o + 1] = glow[1] * gk;
                glowData.data[o + 2] = glow[2] * gk;
                glowData.data[o + 3] = 255;
            }
        }
    }
    const toCanvas = (data: ImageData) => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        canvas.getContext('2d')!.putImageData(data, 0, 0);
        return canvas;
    };
    return { color: toCanvas(color), height: toCanvas(height), glow: glowData ? toCanvas(glowData) : null };
}

/** Low-poly props, built in stage pixels with y up. Each returns a group standing on y = 0. */
export function buildProp(
    kind: Prop,
    colors: string[],
    rand: () => number,
    glow: string,
    stone: { color: THREE.Texture; normal: THREE.Texture; arm: THREE.Texture },
): THREE.Group {
    const g = new THREE.Group();
    const pick = () => new THREE.Color(colors[Math.floor(rand() * colors.length)]);
    // Every solid surface is photographed stone, tinted to the prop's colour, so nothing reads as plastic.
    const solid = (color: THREE.Color, rough = 0.85) =>
        new THREE.MeshStandardMaterial({
            color: color.clone().multiplyScalar(1.7),
            roughness: rough,
            flatShading: true,
            map: stone.color,
            normalMap: stone.normal,
            aoMap: stone.arm,
        });
    const shine = (color: THREE.Color) =>
        new THREE.MeshPhysicalMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.7,
            roughness: 0.1,
            clearcoat: 1,
            flatShading: true,
        });

    const rock = (size: number, color?: THREE.Color) => {
        const geometry = new THREE.IcosahedronGeometry(1, 2);
        const pos = geometry.attributes.position as THREE.BufferAttribute;
        const seen = new Map<string, number>();
        for (let i = 0; i < pos.count; i++) {
            const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
            const k = seen.get(key) ?? 0.75 + rand() * 0.45;
            seen.set(key, k);
            pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
        }
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, solid(color ?? pick()));
        mesh.scale.set(size * (0.8 + rand() * 0.6), size * (0.45 + rand() * 0.4), size * (0.8 + rand() * 0.5));
        mesh.rotation.y = rand() * Math.PI * 2;
        mesh.position.y = size * 0.15;
        return mesh;
    };

    switch (kind) {
        case 'rock': {
            const base = 30 + rand() * 70;
            g.add(rock(base));
            if (rand() > 0.5) {
                const small = rock(base * 0.45);
                small.position.x = base * (rand() > 0.5 ? 1 : -1);
                small.position.z = base * 0.4;
                g.add(small);
            }
            break;
        }
        case 'pillar': {
            const color = pick();
            const r = 18 + rand() * 12;
            const broken = rand() > 0.45;
            const h = broken ? 60 + rand() * 90 : 180 + rand() * 120;
            const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.8, 14, r * 2.8), solid(color));
            base.position.y = 7;
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 10), solid(color, 0.7));
            shaft.position.y = 14 + h / 2;
            g.add(base, shaft);
            if (!broken) {
                const cap = new THREE.Mesh(new THREE.BoxGeometry(r * 2.8, 14, r * 2.8), solid(color));
                cap.position.y = 14 + h + 7;
                g.add(cap);
            } else {
                const fallen = new THREE.Mesh(
                    new THREE.CylinderGeometry(r, r, 80 + rand() * 60, 10),
                    solid(color, 0.7),
                );
                fallen.rotation.z = Math.PI / 2;
                fallen.rotation.y = rand() * Math.PI;
                fallen.position.set(r * 3, r, r * 2);
                g.add(fallen);
            }
            break;
        }
        case 'tree': {
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 70, 7), solid(new THREE.Color('#4a3424')));
            trunk.position.y = 35;
            g.add(trunk);
            const leaf = pick();
            const tiers = 3 + Math.floor(rand() * 2);
            for (let i = 0; i < tiers; i++) {
                const r = 70 - i * 14 + rand() * 10;
                const cone = new THREE.Mesh(
                    new THREE.ConeGeometry(r, 80, 8),
                    solid(leaf.clone().offsetHSL(0, 0, i * 0.03)),
                );
                cone.position.y = 70 + i * 45;
                cone.rotation.y = rand() * Math.PI;
                g.add(cone);
            }
            g.scale.setScalar(0.8 + rand() * 0.6);
            break;
        }
        case 'deadTree': {
            const color = pick();
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(5, 12, 150, 6), solid(color));
            trunk.position.y = 75;
            trunk.rotation.z = (rand() - 0.5) * 0.2;
            g.add(trunk);
            for (let i = 0; i < 4; i++) {
                const branch = new THREE.Mesh(new THREE.CylinderGeometry(2, 5, 60 + rand() * 40, 5), solid(color));
                branch.position.y = 70 + i * 22;
                branch.rotation.z = (rand() > 0.5 ? 1 : -1) * (0.6 + rand() * 0.5);
                branch.rotation.y = rand() * Math.PI * 2;
                branch.translateY(25);
                g.add(branch);
            }
            break;
        }
        case 'mushroom': {
            const count = 2 + Math.floor(rand() * 4);
            for (let i = 0; i < count; i++) {
                const h = 14 + rand() * 30;
                const stem = new THREE.Mesh(new THREE.CylinderGeometry(3, 5, h, 6), solid(new THREE.Color('#e8dcc8')));
                stem.position.set((rand() - 0.5) * 50, h / 2, (rand() - 0.5) * 50);
                const cap = new THREE.Mesh(
                    new THREE.SphereGeometry(10 + rand() * 10, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
                    shine(pick()),
                );
                cap.position.set(stem.position.x, h, stem.position.z);
                g.add(stem, cap);
            }
            break;
        }
        case 'crystal':
        case 'shard': {
            const count = 3 + Math.floor(rand() * 4);
            const glowing = kind === 'crystal';
            for (let i = 0; i < count; i++) {
                const h = (kind === 'shard' ? 40 : 50) + rand() * 110;
                const geometry = new THREE.CylinderGeometry(0, 9 + rand() * 9, h, 5);
                const color = pick();
                const mesh = new THREE.Mesh(geometry, glowing ? shine(color) : solid(color, 0.25));
                mesh.position.set((rand() - 0.5) * 40, h / 2 - 4, (rand() - 0.5) * 40);
                mesh.rotation.z = (rand() - 0.5) * 0.7;
                mesh.rotation.x = (rand() - 0.5) * 0.7;
                g.add(mesh);
            }
            break;
        }
        case 'coral': {
            const color = pick();
            const branches = 4 + Math.floor(rand() * 4);
            for (let i = 0; i < branches; i++) {
                const h = 30 + rand() * 70;
                const mesh = new THREE.Mesh(new THREE.CylinderGeometry(3, 7, h, 6), solid(color, 0.6));
                mesh.position.set((rand() - 0.5) * 30, h / 2, (rand() - 0.5) * 30);
                mesh.rotation.z = (rand() - 0.5) * 0.9;
                mesh.rotation.x = (rand() - 0.5) * 0.9;
                const tip = new THREE.Mesh(
                    new THREE.SphereGeometry(6, 6, 4),
                    solid(color.clone().offsetHSL(0, 0, 0.12), 0.5),
                );
                tip.position.y = h / 2;
                mesh.add(tip);
                g.add(mesh);
            }
            break;
        }
        case 'gear': {
            const color = pick();
            const r = 40 + rand() * 50;
            const material = new THREE.MeshStandardMaterial({
                color,
                metalness: 0.85,
                roughness: 0.35,
                flatShading: true,
            });
            const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.22, 6, 20), material);
            const teeth = 12;
            for (let i = 0; i < teeth; i++) {
                const tooth = new THREE.Mesh(new THREE.BoxGeometry(r * 0.3, r * 0.3, r * 0.35), material);
                const a = (i / teeth) * Math.PI * 2;
                tooth.position.set(Math.cos(a) * r * 1.22, Math.sin(a) * r * 1.22, 0);
                tooth.rotation.z = a;
                ring.add(tooth);
            }
            // Lying on the ground, or half sunk and standing.
            if (rand() > 0.5) {
                ring.rotation.x = Math.PI / 2;
                ring.position.y = r * 0.18;
            } else {
                ring.rotation.y = rand() * Math.PI;
                ring.position.y = r * 0.55;
            }
            g.add(ring);
            break;
        }
        case 'pool': {
            const color = pick();
            const r = 50 + rand() * 70;
            const pool = new THREE.Mesh(
                new THREE.CircleGeometry(r, 48),
                new THREE.MeshStandardMaterial({
                    color: color.clone().multiplyScalar(0.55),
                    map: stone.color,
                    emissive: color,
                    emissiveMap: stone.color,
                    emissiveIntensity: color.getHSL({ h: 0, s: 0, l: 0 }).l > 0.3 ? 0.8 : 0.15,
                    roughness: 0.15,
                }),
            );
            pool.rotation.x = -Math.PI / 2;
            pool.position.y = 1.5;
            pool.scale.set(1, 0.6 + rand() * 0.5, 1);
            pool.userData.pulse = true;
            g.add(pool);
            for (let i = 0; i < 6; i++) {
                // The rim of the pool is the ground's own rock, scorched dark.
                const stone = rock(10 + rand() * 14, color.clone().multiplyScalar(0.12));
                const a = (i / 6) * Math.PI * 2 + rand();
                stone.position.set(Math.cos(a) * r, 4, Math.sin(a) * r * 0.8);
                g.add(stone);
            }
            break;
        }
    }
    g.userData.glow = glow;
    return g;
}

export const PARTICLE_STYLE: Record<
    Particles,
    { count: number; size: number; rise: number; drift: number; blink: number; opacity: number }
> = {
    motes: { count: 70, size: 4, rise: 8, drift: 6, blink: 0.3, opacity: 0.55 },
    embers: { count: 140, size: 4, rise: 45, drift: 12, blink: 0.8, opacity: 0.9 },
    snow: { count: 220, size: 4, rise: -30, drift: 18, blink: 0, opacity: 0.8 },
    fireflies: { count: 60, size: 6, rise: 2, drift: 22, blink: 1, opacity: 0.95 },
    spores: { count: 90, size: 4, rise: 6, drift: 10, blink: 0.4, opacity: 0.6 },
    bubbles: { count: 90, size: 5, rise: 30, drift: 6, blink: 0.2, opacity: 0.55 },
    dust: { count: 110, size: 3, rise: 2, drift: 30, blink: 0.1, opacity: 0.4 },
    sparks: { count: 70, size: 3, rise: 60, drift: 30, blink: 1, opacity: 0.9 },
    glints: { count: 90, size: 4, rise: 4, drift: 4, blink: 1, opacity: 0.85 },
};

/**
 * A grey grain shared by every prop: large mottling, pits and fine scratches. Used as a tint and as relief, so a rock or
 * a pillar has a surface rather than a flat colour.
 */
/** The maps of a photographed surface: colour, OpenGL normal, and ambient occlusion / roughness / metalness packed. */
export function surfaceMaps(asset: string, loader: THREE.TextureLoader) {
    const load = (map: string, srgb: boolean) => {
        const texture = loader.load(`/textures/fields/${asset}/${asset}_${map}_1k.jpg`);
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    };
    return { color: load('diff', true), normal: load('nor_gl', false), arm: load('arm', false) };
}

export function detailTexture(size = 512): THREE.CanvasTexture {
    const rand = seeded(4242);
    const n = fbm(size, rand, 6);
    const data = new ImageData(size, size);
    const r2 = seeded(77);
    for (let i = 0; i < size * size; i++) {
        const v = 150 + (n[i] - 0.5) * 210 + (r2() - 0.5) * 26;
        data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = Math.max(40, Math.min(255, v));
        data.data[i * 4 + 3] = 255;
    }
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.putImageData(data, 0, 0);
    // Pits and scratches.
    for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(0,0,0,${0.15 + r2() * 0.3})`;
        ctx.beginPath();
        ctx.arc(r2() * size, r2() * size, 0.6 + r2() * 2.2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 120; i++) {
        const x = r2() * size;
        const y = r2() * size;
        ctx.lineWidth = 0.5 + r2();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (r2() - 0.5) * 60, y + (r2() - 0.5) * 60);
        ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/** A card back for a library pile when the sleeve has no picture: dark field, gold ring and filigree. */
export function cardBackTexture(spec: FieldSpec): THREE.CanvasTexture {
    const w = 256;
    const h = 356;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h * 0.7);
    g.addColorStop(0, '#3a2a1c');
    g.addColorStop(1, '#120c08');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = spec.line;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 70, 95, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = spec.glow;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 34, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/** The edge of a stack of cards: fine cream and grey lines, one per card. */
export function cardEdgeTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    for (let y = 0; y < 64; y++) {
        ctx.fillStyle = y % 2 === 0 ? '#e6dcc4' : '#2a2420';
        ctx.fillRect(0, y, 8, 1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    return texture;
}
