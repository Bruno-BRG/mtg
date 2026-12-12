import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import { performanceLevel } from '../../../lib/performance';

/** A room where the layout put it: its row (steps from the entrance) and its place in that row. */
export interface SceneRoom {
    name: string;
    text: string;
    next: string[];
    row: number;
    column: number;
    rowSize: number;
}

export interface ScenePawn {
    seat: number;
    room: string;
    me: boolean;
}

export interface SceneState {
    rooms: SceneRoom[];
    pawns: ScenePawn[];
    /** Rooms the person may venture into now, by name. */
    offered: string[];
}

export interface DungeonScene {
    update(state: SceneState): void;
    dispose(): void;
}

/** The dungeon block: every row spans the full width, split evenly between its rooms. */
const WIDTH = 12;
const ROW_DEPTH = 3.7;
const WALL_T = 0.36;
const WALL_H = 0.9;
const RIM_T = 0.75;
const RIM_H = 1.3;
const DOOR = 1.15;
const SLAB_TOP = 0.08;
const PX = 128;
const RISE_MS = 1400;
const PAWN_COLORS = [0xd9b26a, 0x8fb6e8, 0xe07a7a, 0x8fd19e];

type Theme = 'water' | 'fungi' | 'mine' | 'goblin' | 'store' | 'temple' | 'plain';

interface Cell {
    room: SceneRoom;
    x0: number;
    x1: number;
    z0: number;
    z1: number;
}

interface Chamber {
    cell: Cell;
    group: THREE.Group;
    hit: THREE.Mesh;
    writing: THREE.MeshStandardMaterial;
    glow: THREE.Mesh;
    light: THREE.PointLight;
    frame: THREE.Group;
    sparks: THREE.Points;
}

/** One stone of the masonry: where it sits, its size, a slight tilt and its tone. */
interface Stone {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    d: number;
    tilt: [number, number, number];
    color: THREE.Color;
}

/**
 * The dungeon as a semi-realistic model: one block of laid stone in a heavy frame, the rooms row by row as chambers
 * whose walls are built stone by stone, doorways where one room leads to the next, flagstone floors with each room's
 * name and effect written on them, torches in iron sconces, rubble along the walls and a few props that tell the rooms
 * apart (a sunken pool, glowing mushrooms, a mine track and gold, crates and barrels, an altar between columns). Bloom
 * makes the flames glow and dust drifts through the light. The rooms the person may choose light up and send sparks
 * up; the players' pieces stand in their rooms. The camera orbits (drag) and zooms (wheel or pinch), and the block
 * rises out of the dark when it opens. Only a picture of what the engine sent: choosing a room calls onPick with its
 * name.
 */
export function createDungeonScene(
    host: HTMLElement,
    onPick: (room: string) => void,
    onHover: (room: SceneRoom | null, x: number, y: number) => void,
): DungeonScene {
    // The level the page draws at decides what this scene may afford: on Balanced and Light the screen-space passes,
    // the shadow maps and the multisampling go, so a phone can orbit the dungeon without dropping frames.
    const level = performanceLevel();
    const reduced = level !== 'high';
    const renderer = new THREE.WebGLRenderer({ antialias: !reduced });
    const pixelRatio = Math.min(window.devicePixelRatio, level === 'light' ? 1 : reduced ? 1.25 : 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = !reduced;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The lights never move, so the shadows are drawn again only when the dungeon or a piece changes.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    host.append(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0806);
    scene.fog = new THREE.FogExp2(0x0a0806, 0.012);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.environmentIntensity = 0.22;

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI * 0.42;
    controls.minDistance = 4;
    controls.maxDistance = 45;
    controls.enablePan = false;

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    // Ambient occlusion darkens the joints, the foot of every wall and the ground under each prop. Phones and the
    // reduced levels skip it.
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let occlusion: GTAOPass | null = null;
    if (level === 'high' && !coarse) {
        occlusion = new GTAOPass(scene, camera, 256, 256);
        occlusion.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 16 });
        occlusion.blendIntensity = 1;
        composer.addPass(occlusion);
    }
    // The bloom is what the torches glow by; on the reduced levels they keep their colour and lose the spread.
    const bloom = reduced ? null : new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.82);
    if (bloom) composer.addPass(bloom);
    const output = new OutputPass();
    composer.addPass(output);
    const vignette = new ShaderPass(VignetteShader);
    vignette.uniforms.offset.value = 0.95;
    vignette.uniforms.darkness.value = 1.25;
    composer.addPass(vignette);

    // A faint cool fill from above; the torches carry the scene.
    scene.add(new THREE.HemisphereLight(0x9aa4b8, 0x120c08, 0.32));
    const moon = new THREE.DirectionalLight(0x9fb0d8, 0.35);
    moon.position.set(-7, 16, 6);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.bias = -0.0004;
    moon.shadow.normalBias = 0.02;
    scene.add(moon);
    scene.add(moon.target);

    // Surfaces: rough stone, packed earth for the joints, wood grain, a rippling normal for water.
    const stone = stoneTextures(512, 7);
    const earth = earthTexture(512);
    const wood = woodTexture();
    const ripple = rippleTexture();
    const stoneMaterial = new THREE.MeshStandardMaterial({
        map: stone.map,
        normalMap: stone.normal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.9,
    });
    // Carved pieces outside the masonry (altar, columns, fire ring) take a tone of their own.
    const carvedMaterial = stoneMaterial.clone();
    carvedMaterial.color.set(0x8c7c68);
    const earthMaterial = new THREE.MeshStandardMaterial({ map: earth, roughness: 1, color: 0x6a5a48 });
    const woodMaterial = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.78 });
    const ironMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2826, metalness: 0.85, roughness: 0.45 });
    const goldMaterial = new THREE.MeshStandardMaterial({
        color: 0xe2b85c,
        metalness: 1,
        roughness: 0.22,
        emissive: 0x2a1a02,
    });
    const flameMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.45) });
    const flameCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.1) });
    const glowTexture = radialTexture('rgba(255,170,70,1)', 'rgba(255,120,30,0)');
    const sparkTexture = radialTexture('rgba(255,236,180,1)', 'rgba(255,200,90,0)');
    const roomGlowTexture = radialTexture('rgba(255,214,130,0.9)', 'rgba(255,190,90,0)');
    const shared = new Set<THREE.Material>([
        stoneMaterial,
        carvedMaterial,
        earthMaterial,
        woodMaterial,
        ironMaterial,
        goldMaterial,
        flameMaterial,
        flameCore,
    ]);
    const stoneGeometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
    const rubbleGeometry = roughRock();

    const dungeon = new THREE.Group();
    scene.add(dungeon);

    let chambers = new Map<string, Chamber>();
    const flames: { halo: THREE.Object3D; tongue: THREE.Object3D; seed: number }[] = [];
    let pawns: THREE.Group[] = [];
    let dust: THREE.Points | null = null;
    let water: THREE.Mesh[] = [];
    let signature = '';
    let state: SceneState = { rooms: [], pawns: [], offered: [] };
    const opened = performance.now();

    function build(rooms: SceneRoom[]) {
        clearGroup(dungeon, shared);
        chambers = new Map();
        flames.length = 0;
        water = [];
        const rows = Math.max(1, ...rooms.map((room) => room.row + 1));
        const depth = rows * ROW_DEPTH;
        const random = seeded(rooms.length * 131 + rows);
        const cells = rooms.map((room): Cell => {
            const width = WIDTH / room.rowSize;
            return {
                room,
                x0: -WIDTH / 2 + room.column * width,
                x1: -WIDTH / 2 + (room.column + 1) * width,
                z0: room.row * ROW_DEPTH - depth / 2,
                z1: (room.row + 1) * ROW_DEPTH - depth / 2,
            };
        });
        const byName = new Map(cells.map((cell) => [cell.room.name, cell]));
        const stones: Stone[] = [];
        const rubble: Stone[] = [];

        // The packed earth under everything, and the plinth the block stands on.
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH + RIM_T * 2, depth + RIM_T * 2), earthMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        dungeon.add(ground);
        const plinthTone = new THREE.Color(0x4a3f34);
        for (const [ax, az, bx, bz] of [
            [-WIDTH / 2 - RIM_T - 0.3, -depth / 2 - RIM_T - 0.3, WIDTH / 2 + RIM_T + 0.3, -depth / 2 - RIM_T - 0.3],
            [-WIDTH / 2 - RIM_T - 0.3, depth / 2 + RIM_T + 0.3, WIDTH / 2 + RIM_T + 0.3, depth / 2 + RIM_T + 0.3],
            [-WIDTH / 2 - RIM_T - 0.3, -depth / 2 - RIM_T - 0.3, -WIDTH / 2 - RIM_T - 0.3, depth / 2 + RIM_T + 0.3],
            [WIDTH / 2 + RIM_T + 0.3, -depth / 2 - RIM_T - 0.3, WIDTH / 2 + RIM_T + 0.3, depth / 2 + RIM_T + 0.3],
        ]) {
            masonry(stones, random, ax, az, bx, bz, -0.75, 0.6, 1.1, 1.3, 0.3, plinthTone, false);
        }
        const under = new THREE.Mesh(
            new THREE.BoxGeometry(WIDTH + RIM_T * 2 + 0.6, 0.5, depth + RIM_T * 2 + 0.6),
            earthMaterial,
        );
        under.position.y = -0.5;
        dungeon.add(under);

        // The frame: heavy blocks, a capstone course on top.
        const rimTone = new THREE.Color(0x6a5a4a);
        const half = RIM_T / 2;
        for (const [ax, az, bx, bz] of [
            [-WIDTH / 2 - RIM_T, -depth / 2 - half, WIDTH / 2 + RIM_T, -depth / 2 - half],
            [-WIDTH / 2 - RIM_T, depth / 2 + half, WIDTH / 2 + RIM_T, depth / 2 + half],
            [-WIDTH / 2 - half, -depth / 2, -WIDTH / 2 - half, depth / 2],
            [WIDTH / 2 + half, -depth / 2, WIDTH / 2 + half, depth / 2],
        ]) {
            masonry(stones, random, ax, az, bx, bz, -0.15, RIM_H, RIM_T, 0.85, 0.29, rimTone, true);
        }

        // Inner walls: between the rooms of a row, and between rows with a doorway for every link.
        const wallTone = new THREE.Color(0x8a7660);
        for (const cell of cells) {
            if (cell.room.column > 0) {
                masonry(
                    stones,
                    random,
                    cell.x0,
                    cell.z0,
                    cell.x0,
                    cell.z1,
                    0,
                    WALL_H,
                    WALL_T,
                    0.5,
                    0.2,
                    wallTone,
                    true,
                );
            }
        }
        for (let row = 1; row < rows; row++) {
            const z = row * ROW_DEPTH - depth / 2;
            const gaps: number[] = [];
            for (const cell of cells) {
                for (const name of cell.room.next) {
                    const to = byName.get(name);
                    if (!to) continue;
                    if (cell.room.row === row - 1 && to.room.row === row) {
                        const lo = Math.max(cell.x0, to.x0);
                        const hi = Math.min(cell.x1, to.x1);
                        gaps.push(lo < hi ? (lo + hi) / 2 : (cell.x0 + cell.x1) / 2);
                    } else if (cell.room.row === row - 1 && to.room.row > row) {
                        gaps.push((cell.x0 + cell.x1) / 2);
                    } else if (to.room.row === row && cell.room.row < row - 1) {
                        gaps.push((to.x0 + to.x1) / 2);
                    }
                }
            }
            const cuts = [...new Set(gaps.map((gap) => Math.round(gap * 100) / 100))].sort((a, b) => a - b);
            let start = -WIDTH / 2;
            for (const door of cuts) {
                masonry(stones, random, start, z, door - DOOR / 2, z, 0, WALL_H, WALL_T, 0.5, 0.2, wallTone, true);
                // A worn threshold stone in each doorway.
                stones.push(stoneAt(door, SLAB_TOP - 0.02, z, DOOR - 0.1, 0.1, WALL_T + 0.1, wallTone, random, 0.85));
                start = door + DOOR / 2;
            }
            masonry(stones, random, start, z, WIDTH / 2, z, 0, WALL_H, WALL_T, 0.5, 0.2, wallTone, true);
        }

        for (const cell of cells) chambers.set(cell.room.name, chamber(cell, stones, rubble, random));

        dungeon.add(instanced(stoneGeometry, stoneMaterial, stones));
        dungeon.add(instanced(rubbleGeometry, stoneMaterial, rubble));

        // Dust drifting through the torchlight.
        const motes = 260;
        const positions = new Float32Array(motes * 3);
        for (let i = 0; i < motes; i++) {
            positions[i * 3] = (random() - 0.5) * WIDTH;
            positions[i * 3 + 1] = random() * 2.4;
            positions[i * 3 + 2] = (random() - 0.5) * depth;
        }
        const dustGeometry = new THREE.BufferGeometry();
        dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        dust = new THREE.Points(
            dustGeometry,
            new THREE.PointsMaterial({
                map: sparkTexture,
                color: 0xffd8a0,
                size: 0.05,
                transparent: true,
                opacity: 0.45,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        dungeon.add(dust);

        controls.target.set(0, 0, 0.4);
        // Back off until the whole block, frame included, fits the view both ways.
        const span = Math.max(WIDTH + 2.5, depth + 2.5);
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const fit = Math.max((depth / 2 + RIM_T + 0.8) / tan, (WIDTH / 2 + RIM_T + 0.8) / (tan * camera.aspect));
        camera.position.copy(new THREE.Vector3(0, 1, 0.5).normalize().multiplyScalar(fit * 1.12));
        moon.shadow.camera.left = -span;
        moon.shadow.camera.right = span;
        moon.shadow.camera.top = span;
        moon.shadow.camera.bottom = -span;
        moon.shadow.camera.updateProjectionMatrix();
        controls.update();
    }

    function chamber(cell: Cell, stones: Stone[], rubble: Stone[], random: () => number): Chamber {
        const { room } = cell;
        const theme = themeOf(room);
        const width = cell.x1 - cell.x0;
        const depth = cell.z1 - cell.z0;
        const group = new THREE.Group();
        group.position.set((cell.x0 + cell.x1) / 2, 0, (cell.z0 + cell.z1) / 2);
        dungeon.add(group);
        const cx = group.position.x;
        const cz = group.position.z;

        // Flagstones in courses of uneven length, toned for the room; a pool leaves a hollow in the middle.
        const tone = new THREE.Color(FLOOR_TONES[theme]);
        const pool = theme === 'water' ? { rx: width * 0.3, rz: depth * 0.3 } : null;
        for (let z = cell.z0; z < cell.z1 - 0.05; z += 0.44) {
            let x = cell.x0 - random() * 0.3;
            while (x < cell.x1) {
                const length = 0.42 + random() * 0.4;
                const a = Math.max(x, cell.x0);
                const b = Math.min(x + length, cell.x1);
                const mx = (a + b) / 2;
                const mz = z + 0.22;
                const inPool = pool && ((mx - cx) / (pool.rx + 0.25)) ** 2 + ((mz - cz) / (pool.rz + 0.25)) ** 2 < 1;
                if (b - a > 0.08 && !inPool) {
                    const height = 0.07 + random() * 0.025;
                    stones.push({
                        x: mx,
                        y: height / 2 - 0.01,
                        z: mz,
                        w: b - a - 0.035,
                        h: height,
                        d: Math.min(0.44, cell.z1 - z) - 0.035,
                        tilt: [(random() - 0.5) * 0.025, (random() - 0.5) * 0.02, (random() - 0.5) * 0.025],
                        color: tone.clone().multiplyScalar(0.7 + random() * 0.45),
                    });
                }
                x += length;
            }
        }
        if (pool) {
            const basin = new THREE.Mesh(
                new THREE.CircleGeometry(1, 40),
                new THREE.MeshStandardMaterial({ color: 0x050a0c }),
            );
            basin.scale.set(pool.rx + 0.2, pool.rz + 0.2, 1);
            basin.rotation.x = -Math.PI / 2;
            basin.position.y = -0.08;
            group.add(basin);
            const surface = new THREE.Mesh(
                new THREE.CircleGeometry(1, 40),
                new THREE.MeshPhysicalMaterial({
                    color: 0x1f5a66,
                    roughness: 0.22,
                    metalness: 0,
                    normalMap: ripple,
                    normalScale: new THREE.Vector2(0.35, 0.35),
                    transparent: true,
                    opacity: 0.92,
                    clearcoat: 0.3,
                    clearcoatRoughness: 0.3,
                    specularIntensity: 0.4,
                }),
            );
            surface.scale.set(pool.rx + 0.15, pool.rz + 0.15, 1);
            surface.rotation.x = -Math.PI / 2;
            surface.position.y = 0.01;
            group.add(surface);
            water.push(surface);
            // A ring of rounded stones around the water's edge.
            for (let i = 0; i < 34; i++) {
                const angle = (i / 34) * Math.PI * 2;
                const size = 0.12 + random() * 0.1;
                rubble.push({
                    x: cx + Math.cos(angle) * (pool.rx + 0.2),
                    y: 0.05,
                    z: cz + Math.sin(angle) * (pool.rz + 0.2),
                    w: size * 1.3,
                    h: size * 0.7,
                    d: size,
                    tilt: [random(), random() * 6, random()],
                    color: new THREE.Color(0x5a5248).multiplyScalar(0.7 + random() * 0.4),
                });
            }
        }

        // Rubble gathered against the walls.
        for (let i = 0; i < 14; i++) {
            const side = Math.floor(random() * 4);
            const along = random() - 0.5;
            const size = 0.04 + random() * 0.1;
            const inset = WALL_T / 2 + size * 0.8;
            const x = side < 2 ? cx + along * (width - 0.6) : side === 2 ? cell.x0 + inset : cell.x1 - inset;
            const z = side >= 2 ? cz + along * (depth - 0.6) : side === 0 ? cell.z0 + inset : cell.z1 - inset;
            rubble.push({
                x,
                y: SLAB_TOP + size * 0.3,
                z,
                w: size * (1 + random() * 0.6),
                h: size * 0.7,
                d: size,
                tilt: [random() * 3, random() * 6, random() * 3],
                color: new THREE.Color(0x6a5c4c).multiplyScalar(0.6 + random() * 0.5),
            });
        }

        props(group, theme, width, depth, room.next.length === 0, random);

        // The name and effect, written on the floor.
        const writing = new THREE.MeshStandardMaterial({
            map: writingTexture(room, width, depth),
            transparent: true,
            depthWrite: false,
            roughness: 0.6,
            emissive: new THREE.Color(0xffd890),
            emissiveIntensity: 0.05,
        });
        writing.emissiveMap = writing.map;
        writing.userData.own = true;
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), writing);
        decal.rotation.x = -Math.PI / 2;
        // Over a pool the lettering floats clear of the stones around the water.
        decal.position.y = theme === 'water' ? 0.3 : SLAB_TOP + 0.03;
        decal.renderOrder = 2;
        group.add(decal);

        // An invisible floor to pick the room with.
        const hit = new THREE.Mesh(
            new THREE.PlaneGeometry(width, depth),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
        );
        hit.rotation.x = -Math.PI / 2;
        hit.position.y = SLAB_TOP;
        hit.userData.room = room.name;
        group.add(hit);

        // Torches in sconces on the far wall, and the warm light they throw.
        const torches = width > 5 ? [-width / 3, width / 3] : [-width / 4.2, width / 4.2];
        for (const x of torches) group.add(torch(x, -depth / 2 + WALL_T / 2));
        // Each room is lit from its torch wall, and that light casts the room's shadows: walls, props and pieces.
        const light = new THREE.PointLight(0xff8a36, 9, Math.max(width, depth) + 3.5, 1.4);
        light.position.set(0, WALL_H + 0.2, -depth / 2 + WALL_T / 2 + 0.45);
        light.castShadow = true;
        light.shadow.mapSize.set(512, 512);
        light.shadow.bias = -0.002;
        light.shadow.normalBias = 0.03;
        light.shadow.radius = 4;
        light.shadow.camera.near = 0.05;
        light.shadow.camera.far = Math.max(width, depth) + 4;
        group.add(light);

        // A chosen-room glow, its border of light and the sparks rising from it.
        const glow = new THREE.Mesh(
            new THREE.PlaneGeometry(width * 0.95, depth * 0.95),
            new THREE.MeshBasicMaterial({
                map: roomGlowTexture,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = SLAB_TOP + 0.04;
        glow.visible = false;
        group.add(glow);
        const frame = new THREE.Group();
        const inset = WALL_T / 2 + 0.12;
        for (const [w, d, x, z] of [
            [width - inset * 2, 0.05, 0, -depth / 2 + inset],
            [width - inset * 2, 0.05, 0, depth / 2 - inset],
            [0.05, depth - inset * 2, -width / 2 + inset, 0],
            [0.05, depth - inset * 2, width / 2 - inset, 0],
        ]) {
            const bar = new THREE.Mesh(
                new THREE.BoxGeometry(w, 0.02, d),
                new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 0.7), transparent: true }),
            );
            bar.position.set(x, SLAB_TOP + 0.04, z);
            frame.add(bar);
        }
        frame.visible = false;
        group.add(frame);
        const count = 46;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (random() - 0.5) * (width - 0.8);
            positions[i * 3 + 1] = random() * 2.2;
            positions[i * 3 + 2] = (random() - 0.5) * (depth - 0.8);
        }
        const sparkGeometry = new THREE.BufferGeometry();
        sparkGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const sparks = new THREE.Points(
            sparkGeometry,
            new THREE.PointsMaterial({
                map: sparkTexture,
                color: new THREE.Color(2, 1.6, 0.9),
                size: 0.13,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        sparks.visible = false;
        group.add(sparks);

        return { cell, group, hit, writing, glow, light, frame, sparks };
    }

    /** An iron sconce with a wooden torch, its flame and a soft halo. */
    function torch(x: number, z: number): THREE.Group {
        const group = new THREE.Group();
        group.position.set(x, WALL_H - 0.18, z + WALL_T / 2);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.02), ironMaterial);
        group.add(plate);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), ironMaterial);
        arm.rotation.x = Math.PI / 2;
        arm.position.set(0, -0.03, 0.07);
        group.add(arm);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.025, 0.06, 10, 1, true), ironMaterial);
        cup.position.set(0, 0.02, 0.14);
        group.add(cup);
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.26, 8), woodMaterial);
        handle.position.set(0, 0.07, 0.14);
        handle.rotation.x = 0.18;
        group.add(handle);
        const tongue = new THREE.Group();
        tongue.position.set(0, 0.24, 0.17);
        const outer = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 10), flameMaterial);
        outer.position.y = 0.05;
        tongue.add(outer);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 8), flameCore);
        inner.position.y = 0.02;
        tongue.add(inner);
        group.add(tongue);
        const halo = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glowTexture,
                transparent: true,
                opacity: 0.55,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        halo.position.set(0, 0.28, 0.18);
        halo.scale.setScalar(0.42);
        group.add(halo);
        group.traverse((node) => {
            if (node instanceof THREE.Mesh && node.material !== flameMaterial && node.material !== flameCore) {
                node.castShadow = true;
            }
        });
        flames.push({ halo, tongue, seed: flames.length * 1.7 });
        return group;
    }

    /** The objects that tell the rooms apart, kept to the corners so the writing stays clear. */
    function props(
        group: THREE.Group,
        theme: Theme,
        width: number,
        depth: number,
        last: boolean,
        random: () => number,
    ) {
        const ex = width / 2 - WALL_T / 2 - 0.45;
        const ez = depth / 2 - WALL_T / 2 - 0.4;
        const put = (object: THREE.Object3D, x: number, z: number, turn = 0): THREE.Object3D => {
            object.position.x += x;
            object.position.y += SLAB_TOP;
            object.position.z += z;
            object.rotation.y += turn;
            object.traverse((node) => {
                node.castShadow = true;
                node.receiveShadow = true;
            });
            group.add(object);
            return object;
        };
        if (theme === 'fungi') {
            const caps = [0xb4442e, 0xd49a4e, 0x8a5ac8, 0x5ab8a0];
            for (const [sx, sz, n] of [
                [-1, -1, 7],
                [1, 1, 9],
                [1, -1, 5],
                [-1, 1, 4],
            ]) {
                for (let i = 0; i < n; i++) {
                    const scale = 0.5 + random() * 0.9;
                    put(
                        mushroom(caps[Math.floor(random() * caps.length)], scale, random),
                        sx * ex + (random() - 0.5) * 0.6,
                        sz * ez + (random() - 0.5) * 0.45,
                        random() * 6,
                    );
                }
            }
        } else if (theme === 'mine') {
            // A track of iron rails on wooden sleepers, a loaded cart and spilled gold.
            const track = new THREE.Group();
            const length = depth - WALL_T - 0.2;
            for (let z = -length / 2; z < length / 2; z += 0.28) {
                const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.09), woodMaterial);
                sleeper.position.set(0, 0.02, z);
                track.add(sleeper);
            }
            for (const x of [-0.16, 0.16]) {
                const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, length), ironMaterial);
                rail.position.set(x, 0.055, 0);
                track.add(rail);
            }
            put(track, -ex + 0.05, 0);
            const cart = new THREE.Group();
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.55), woodMaterial);
            body.position.y = 0.2;
            cart.add(body);
            for (const [wx, wz] of [
                [-0.2, -0.17],
                [0.2, -0.17],
                [-0.2, 0.17],
                [0.2, 0.17],
            ]) {
                const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14), ironMaterial);
                wheel.rotation.z = Math.PI / 2;
                wheel.position.set(wx, 0.08, wz);
                cart.add(wheel);
            }
            for (let i = 0; i < 6; i++) {
                const nugget = new THREE.Mesh(rubbleGeometry, goldMaterial);
                nugget.scale.setScalar(0.06 + random() * 0.04);
                nugget.position.set((random() - 0.5) * 0.28, 0.33, (random() - 0.5) * 0.4);
                cart.add(nugget);
            }
            put(cart, -ex + 0.05, ez - 0.55);
            for (const [sx, sz] of [
                [1, -1],
                [1, 1],
            ]) {
                const pile = new THREE.Group();
                for (let i = 0; i < 14; i++) {
                    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.014, 16), goldMaterial);
                    coin.position.set((random() - 0.5) * 0.4, 0.008 + random() * 0.05, (random() - 0.5) * 0.3);
                    coin.rotation.set((random() - 0.5) * 0.6, 0, (random() - 0.5) * 0.6);
                    pile.add(coin);
                }
                put(pile, sx * ex, sz * ez);
            }
        } else if (theme === 'goblin' || theme === 'store') {
            put(crate(0.42, random), -ex, -ez, 0.3);
            put(crate(0.32, random), -ex + 0.1, -ez + 0.1, 0.9).position.y += 0.42;
            put(barrel(), -ex + 0.55, -ez);
            put(barrel(), ex, ez);
            put(crate(0.38, random), ex - 0.5, ez, -0.4);
            if (theme === 'goblin') {
                const fire = new THREE.Group();
                for (let i = 0; i < 9; i++) {
                    const angle = (i / 9) * Math.PI * 2;
                    const rock = new THREE.Mesh(rubbleGeometry, carvedMaterial);
                    rock.scale.setScalar(0.07);
                    rock.position.set(Math.cos(angle) * 0.24, 0.03, Math.sin(angle) * 0.24);
                    fire.add(rock);
                }
                for (let i = 0; i < 4; i++) {
                    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.34, 7), woodMaterial);
                    log.rotation.set(Math.PI / 2 - 0.4, (i * Math.PI) / 2, 0);
                    log.position.y = 0.08;
                    fire.add(log);
                }
                const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 10), flameMaterial);
                tongue.position.y = 0.22;
                fire.add(tongue);
                const core = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), flameCore);
                core.position.y = 0.16;
                fire.add(core);
                put(fire, ex - 0.1, -ez + 0.15);
                flames.push({ halo: core, tongue, seed: 9 });
            }
        }
        if (theme === 'temple' || last) {
            // An altar with candles and a turning relic, between two columns.
            const altar = new THREE.Group();
            const top = new THREE.Mesh(stoneGeometry, carvedMaterial);
            top.scale.set(1.2, 0.12, 0.6);
            top.position.y = 0.5;
            altar.add(top);
            const foot = new THREE.Mesh(stoneGeometry, carvedMaterial);
            foot.scale.set(1, 0.44, 0.46);
            foot.position.y = 0.22;
            altar.add(foot);
            const relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), goldMaterial);
            relic.position.y = 0.76;
            relic.userData.spin = true;
            altar.add(relic);
            for (const x of [-0.45, -0.32, 0.32, 0.45]) {
                const candle = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.025, 0.028, 0.1 + Math.abs(x) * 0.2, 8),
                    new THREE.MeshStandardMaterial({ color: 0xeee0c0, roughness: 0.6 }),
                );
                candle.position.set(x, 0.6 + Math.abs(x) * 0.1, 0);
                altar.add(candle);
                const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), flameCore);
                tip.position.set(x, 0.68 + Math.abs(x) * 0.2, 0);
                altar.add(tip);
            }
            put(altar, 0, -depth / 2 + WALL_T / 2 + 0.6);
            for (const sx of [-1, 1]) {
                const column = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.1, 16), carvedMaterial);
                column.position.y = 0.62;
                const base = new THREE.Mesh(stoneGeometry, carvedMaterial);
                base.scale.set(0.42, 0.1, 0.42);
                base.position.y = 0.05;
                const head = new THREE.Mesh(stoneGeometry, carvedMaterial);
                head.scale.set(0.42, 0.1, 0.42);
                head.position.y = 1.2;
                const pillar = new THREE.Group();
                pillar.add(column, base, head);
                put(pillar, sx * 1.2, -depth / 2 + WALL_T / 2 + 0.55);
            }
        }
        if (theme === 'plain' && random() > 0.3) {
            put(barrel(), ex, -ez);
        }
    }

    function crate(size: number, random: () => number): THREE.Group {
        const group = new THREE.Group();
        const box = new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 2, 0.015), woodMaterial);
        box.position.y = size / 2;
        group.add(box);
        // Darker battens across the faces.
        for (const turn of [0, Math.PI / 2]) {
            const batten = new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, 0.04, size * 1.02), ironMaterial);
            batten.position.y = size * (0.25 + random() * 0.02);
            batten.rotation.y = turn;
            group.add(batten);
        }
        return group;
    }

    function barrel(): THREE.Group {
        const group = new THREE.Group();
        const profile: THREE.Vector2[] = [];
        for (let i = 0; i <= 10; i++) {
            const t = i / 10;
            profile.push(new THREE.Vector2(0.15 + Math.sin(t * Math.PI) * 0.04, t * 0.5));
        }
        const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 20), woodMaterial);
        group.add(body);
        const lid = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), woodMaterial);
        lid.rotation.x = -Math.PI / 2;
        lid.position.y = 0.5;
        group.add(lid);
        for (const y of [0.08, 0.42]) {
            const band = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.008, 6, 24), ironMaterial);
            band.rotation.x = Math.PI / 2;
            band.position.y = y;
            group.add(band);
        }
        return group;
    }

    function placePawns(list: ScenePawn[]) {
        pawns.forEach((pawn) => {
            dungeon.remove(pawn);
            clearGroup(pawn, shared);
        });
        pawns = [];
        const perRoom = new Map<string, ScenePawn[]>();
        for (const pawn of list) perRoom.set(pawn.room, [...(perRoom.get(pawn.room) ?? []), pawn]);
        for (const [roomName, here] of perRoom) {
            const room = chambers.get(roomName);
            if (!room) continue;
            const depth = room.cell.z1 - room.cell.z0;
            here.forEach((pawn, index) => {
                const piece = pawnMesh(pawn.me ? 0xd9b26a : PAWN_COLORS[(pawn.seat % (PAWN_COLORS.length - 1)) + 1]);
                piece.position.copy(room.group.position);
                piece.position.x += (index - (here.length - 1) / 2) * 0.55;
                piece.position.y = SLAB_TOP;
                piece.position.z += depth / 2 - WALL_T / 2 - 0.55;
                dungeon.add(piece);
                pawns.push(piece);
            });
        }
    }

    function update(next: SceneState) {
        const shape = next.rooms.map((room) => `${room.name}>${room.next.join(',')}:${room.text}`).join('|');
        state = next;
        if (shape !== signature) {
            signature = shape;
            build(next.rooms);
        }
        placePawns(next.pawns);
        renderer.shadowMap.needsUpdate = true;
        const occupied = new Set(next.pawns.map((pawn) => pawn.room));
        for (const [name, room] of chambers) {
            const offered = next.offered.includes(name);
            room.frame.visible = offered;
            room.sparks.visible = offered;
            room.glow.visible = offered;
            room.light.userData.base = occupied.has(name) ? 14 : offered ? 12 : 8;
        }
    }

    // Picking: a press that did not drag the camera picks the room under it, when that room is offered.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pressAt: { x: number; y: number } | null = null;
    function roomAt(event: PointerEvent): SceneRoom | null {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.set(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(pointer, camera);
        const floors = [...chambers.values()].map((room) => room.hit);
        const hit = raycaster.intersectObjects(floors, false)[0];
        const name = hit?.object.userData.room as string | undefined;
        return name ? (chambers.get(name)?.cell.room ?? null) : null;
    }
    const onDown = (event: PointerEvent) => {
        pressAt = { x: event.clientX, y: event.clientY };
    };
    const onUp = (event: PointerEvent) => {
        const start = pressAt;
        pressAt = null;
        if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
        const room = roomAt(event);
        if (room && state.offered.includes(room.name)) onPick(room.name);
    };
    const onMove = (event: PointerEvent) => {
        if (pressAt) return;
        const room = roomAt(event);
        renderer.domElement.style.cursor = room && state.offered.includes(room.name) ? 'pointer' : 'grab';
        const rect = host.getBoundingClientRect();
        onHover(room, event.clientX - rect.left, event.clientY - rect.top);
    };
    const onLeave = () => onHover(null, 0, 0);
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerleave', onLeave);

    const resize = () => {
        const width = host.clientWidth;
        const height = host.clientHeight;
        if (width === 0 || height === 0) return;
        renderer.setSize(width, height, false);
        composer.setPixelRatio(pixelRatio);
        composer.setSize(width, height);
        bloom?.resolution.set(width / 2, height / 2);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    let frame = 0;
    let running = false;
    let onScreen = typeof IntersectionObserver === 'undefined';
    const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        // The block rises out of the dark and turns into place.
        const rise = ease(Math.min(1, (now - opened) / RISE_MS));
        dungeon.position.y = (1 - rise) * -10;
        dungeon.rotation.y = (1 - rise) * -0.6;
        if (now - opened < RISE_MS + 250) renderer.shadowMap.needsUpdate = true;
        const pulse = 0.5 + 0.5 * Math.sin(now / 300);
        for (const room of chambers.values()) {
            const base = (room.light.userData.base as number | undefined) ?? 8;
            room.light.intensity = base * (0.92 + Math.sin(now / 90 + room.cell.x0 * 3) * 0.05 + Math.random() * 0.06);
            if (room.glow.visible) {
                (room.glow.material as THREE.MeshBasicMaterial).opacity = 0.18 + pulse * 0.3;
                room.writing.emissiveIntensity = 0.25 + pulse * 0.5;
                for (const bar of room.frame.children) {
                    ((bar as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.5 + pulse * 0.5;
                }
                const positions = room.sparks.geometry.attributes.position as THREE.BufferAttribute;
                for (let i = 0; i < positions.count; i++) {
                    const y = positions.getY(i) + 0.01;
                    positions.setY(i, y > 2.4 ? 0 : y);
                }
                positions.needsUpdate = true;
            } else {
                room.writing.emissiveIntensity = 0.05;
            }
            room.group.traverse((node) => {
                if (node.userData.spin) node.rotation.y = now / 800;
            });
        }
        for (const surface of water) {
            const material = surface.material as THREE.MeshPhysicalMaterial;
            material.normalMap!.offset.set(now / 40000, now / 55000);
        }
        for (const { halo, tongue, seed } of flames) {
            const flicker = 1 + Math.sin(now / 60 + seed) * 0.08 + Math.random() * 0.08;
            tongue.scale.set(1, flicker, 1);
            if (halo instanceof THREE.Sprite) halo.scale.setScalar(0.4 * flicker);
        }
        if (dust) {
            dust.rotation.y = now / 90000;
            dust.position.y = Math.sin(now / 4000) * 0.05;
        }
        for (const pawn of pawns) pawn.rotation.y = now / 2400;
        controls.update();
        composer.render();
    };
    // The loop rests while the page is hidden or the model is off screen, and picks up where it stopped.
    const sync = () => {
        if (document.hidden || !onScreen) {
            if (!running) return;
            running = false;
            cancelAnimationFrame(frame);
            frame = 0;
            return;
        }
        if (running) return;
        running = true;
        frame = requestAnimationFrame(tick);
    };
    const intersections = new IntersectionObserver(
        ([entry]) => {
            onScreen = entry.isIntersecting;
            sync();
        },
        { threshold: 0 },
    );
    intersections.observe(host);
    const onVisibility = () => sync();
    document.addEventListener('visibilitychange', onVisibility);
    sync();

    return {
        update,
        dispose() {
            running = false;
            cancelAnimationFrame(frame);
            intersections.disconnect();
            document.removeEventListener('visibilitychange', onVisibility);
            observer.disconnect();
            renderer.domElement.removeEventListener('pointerdown', onDown);
            renderer.domElement.removeEventListener('pointerup', onUp);
            renderer.domElement.removeEventListener('pointermove', onMove);
            renderer.domElement.removeEventListener('pointerleave', onLeave);
            controls.dispose();
            clearGroup(scene, shared);
            shared.forEach((material) => material.dispose());
            stoneGeometry.dispose();
            rubbleGeometry.dispose();
            [
                stone.map,
                stone.normal,
                earth,
                wood,
                ripple,
                glowTexture,
                sparkTexture,
                roomGlowTexture,
                environment,
            ].forEach((texture) => texture.dispose());
            pmrem.dispose();
            occlusion?.dispose();
            bloom?.dispose();
            renderPass.dispose();
            output.dispose();
            vignette.dispose();
            composer.dispose();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}

const FLOOR_TONES: Record<Theme, number> = {
    water: 0x5c6a6c,
    fungi: 0x6a7258,
    mine: 0x6e6256,
    goblin: 0x7c6450,
    store: 0x7e6c58,
    temple: 0x9a8c74,
    plain: 0x857560,
};

/** Which props and floor a room gets, read from its name and effect. Only looks: the room's effect is the engine's. */
function themeOf(room: SceneRoom): Theme {
    const words = `${room.name} ${room.text}`.toLowerCase();
    if (/pool|lake|water|river|\bsea\b/.test(words)) return 'water';
    if (/fung|mushroom|spore|cavern/.test(words)) return 'fungi';
    if (/mine|tunnel|treasure|gold/.test(words)) return 'mine';
    if (/goblin|lair|\bden\b|bazaar/.test(words)) return 'goblin';
    if (/store|cellar|vault|armory|forge/.test(words)) return 'store';
    if (/temple|throne|shrine|altar|tomb|crypt|sanctum|cradle/.test(words)) return 'temple';
    return 'plain';
}

/**
 * Lays a wall of stones from one point to another along an axis: courses of blocks of uneven length, each course offset
 * from the one below, every stone a little off square and its own tone, with a course of wider capstones on top.
 */
function masonry(
    stones: Stone[],
    random: () => number,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    y0: number,
    height: number,
    thickness: number,
    stoneLength: number,
    courseHeight: number,
    tone: THREE.Color,
    capped: boolean,
) {
    const alongX = Math.abs(az - bz) < 1e-6;
    const from = alongX ? Math.min(ax, bx) : Math.min(az, bz);
    const to = alongX ? Math.max(ax, bx) : Math.max(az, bz);
    if (to - from < 0.05) return;
    const fixed = alongX ? az : ax;
    const courses = Math.max(1, Math.round((height - (capped ? 0.08 : 0)) / courseHeight));
    const course = (height - (capped ? 0.08 : 0)) / courses;
    for (let k = 0; k < courses; k++) {
        let s = from - (k % 2) * stoneLength * 0.5;
        while (s < to) {
            const length = stoneLength * (0.7 + random() * 0.6);
            const a = Math.max(s, from);
            const b = Math.min(s + length, to);
            if (b - a > 0.07) {
                const mid = (a + b) / 2;
                const w = b - a - 0.03;
                const d = thickness * (0.94 + random() * 0.08);
                const y = y0 + k * course + course / 2;
                stones.push({
                    x: alongX ? mid : fixed + (random() - 0.5) * 0.02,
                    y,
                    z: alongX ? fixed + (random() - 0.5) * 0.02 : mid,
                    w: alongX ? w : d,
                    h: course - 0.028,
                    d: alongX ? d : w,
                    tilt: [(random() - 0.5) * 0.03, (random() - 0.5) * 0.03, (random() - 0.5) * 0.03],
                    color: tone.clone().multiplyScalar(0.68 + random() * 0.45),
                });
            }
            s += length;
        }
    }
    if (!capped) return;
    let s = from;
    while (s < to) {
        const length = stoneLength * (1 + random() * 0.5);
        const a = s;
        const b = Math.min(s + length, to);
        if (b - a > 0.07) {
            const mid = (a + b) / 2;
            stones.push({
                x: alongX ? mid : fixed,
                y: y0 + height - 0.04,
                z: alongX ? fixed : mid,
                w: alongX ? b - a - 0.02 : thickness + 0.09,
                h: 0.09,
                d: alongX ? thickness + 0.09 : b - a - 0.02,
                tilt: [(random() - 0.5) * 0.02, (random() - 0.5) * 0.02, (random() - 0.5) * 0.02],
                color: tone.clone().multiplyScalar(0.85 + random() * 0.3),
            });
        }
        s += length;
    }
}

function stoneAt(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tone: THREE.Color,
    random: () => number,
    shade: number,
): Stone {
    return { x, y, z, w, h, d, tilt: [0, (random() - 0.5) * 0.04, 0], color: tone.clone().multiplyScalar(shade) };
}

/** Every stone in one draw: a shared shape scaled, turned and tinted per stone. */
function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, stones: Stone[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, stones.length));
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const euler = new THREE.Euler();
    stones.forEach((stone, index) => {
        rotation.setFromEuler(euler.set(...stone.tilt));
        matrix.compose(
            new THREE.Vector3(stone.x, stone.y, stone.z),
            rotation,
            new THREE.Vector3(stone.w, stone.h, stone.d),
        );
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, stone.color);
    });
    mesh.count = stones.length;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.shared = true;
    return mesh;
}

/** A lumpy rock: an icosphere with its points pushed in and out. */
function roughRock(): THREE.BufferGeometry {
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const random = seeded(41);
    const offsets = new Map<string, number>();
    for (let i = 0; i < position.count; i++) {
        const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
        if (!offsets.has(key)) offsets.set(key, 0.75 + random() * 0.45);
        const scale = offsets.get(key)!;
        position.setXYZ(i, position.getX(i) * scale, position.getY(i) * scale * 0.8, position.getZ(i) * scale);
    }
    geometry.computeVertexNormals();
    return geometry;
}

function mushroom(color: number, scale: number, random: () => number): THREE.Group {
    const group = new THREE.Group();
    const stemProfile = [
        new THREE.Vector2(0.045, 0),
        new THREE.Vector2(0.035, 0.08),
        new THREE.Vector2(0.03, 0.16),
        new THREE.Vector2(0.034, 0.2),
    ];
    const stem = new THREE.Mesh(
        new THREE.LatheGeometry(stemProfile, 12),
        new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.7 }),
    );
    group.add(stem);
    const capProfile: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        capProfile.push(new THREE.Vector2(Math.cos((t * Math.PI) / 2) * 0.13, Math.sin((t * Math.PI) / 2) * 0.08));
    }
    capProfile.unshift(new THREE.Vector2(0.02, -0.01));
    const cap = new THREE.Mesh(
        new THREE.LatheGeometry(capProfile, 18),
        new THREE.MeshStandardMaterial({
            color,
            roughness: 0.45,
            emissive: color,
            emissiveIntensity: 0.55,
            side: THREE.DoubleSide,
        }),
    );
    cap.position.y = 0.19;
    cap.rotation.z = (random() - 0.5) * 0.3;
    group.add(cap);
    group.scale.setScalar(scale);
    return group;
}

/** A player's piece, turned on a lathe: a stepped base, a waist, a collar and a round head. */
function pawnMesh(color: number): THREE.Group {
    const profile = [
        [0, 0],
        [0.2, 0],
        [0.2, 0.05],
        [0.17, 0.08],
        [0.16, 0.11],
        [0.1, 0.16],
        [0.075, 0.32],
        [0.065, 0.46],
        [0.12, 0.5],
        [0.12, 0.53],
        [0.06, 0.56],
        [0, 0.56],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const material = new THREE.MeshStandardMaterial({
        color,
        metalness: 0.85,
        roughness: 0.28,
        emissive: color,
        emissiveIntensity: 0.12,
    });
    const piece = new THREE.Group();
    const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), material);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 18), material);
    head.position.y = 0.65;
    for (const part of [body, head]) {
        part.castShadow = true;
        piece.add(part);
    }
    piece.scale.setScalar(1.25);
    return piece;
}

function seeded(seed: number): () => number {
    let value = Math.max(1, Math.floor(seed)) % 2147483647;
    return () => {
        value = (value * 16807) % 2147483647;
        return value / 2147483647;
    };
}

/** Tileable fractal noise in [0, 1]. */
function noise(size: number, cells: number, octaves: number, seed: number): Float32Array {
    const out = new Float32Array(size * size);
    const random = seeded(seed);
    let amplitude = 1;
    let total = 0;
    for (let octave = 0; octave < octaves; octave++) {
        const period = cells << octave;
        const lattice = Array.from({ length: period * period }, random);
        for (let y = 0; y < size; y++) {
            const fy = (y / size) * period;
            const y0 = Math.floor(fy);
            const ty = smooth(fy - y0);
            for (let x = 0; x < size; x++) {
                const fx = (x / size) * period;
                const x0 = Math.floor(fx);
                const tx = smooth(fx - x0);
                const at = (i: number, j: number) => lattice[(j % period) * period + (i % period)];
                const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
                const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
                out[y * size + x] += (top * (1 - ty) + bottom * ty) * amplitude;
            }
        }
        total += amplitude;
        amplitude *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
}

function smooth(t: number): number {
    return t * t * (3 - 2 * t);
}

/** A normal map from a height field, by its slopes. */
function normalMap(height: Float32Array, size: number, strength: number): THREE.DataTexture {
    const data = new Uint8Array(size * size * 4);
    const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
            const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
            const length = Math.hypot(dx, dy, 1);
            const index = (y * size + x) * 4;
            data[index] = ((-dx / length) * 0.5 + 0.5) * 255;
            data[index + 1] = ((dy / length) * 0.5 + 0.5) * 255;
            data[index + 2] = ((1 / length) * 0.5 + 0.5) * 255;
            data[index + 3] = 255;
        }
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.needsUpdate = true;
    return texture;
}

/** Weathered stone: a grey grain with pits and darker veins, and its relief as a normal map. */
function stoneTextures(size: number, seed: number): { map: THREE.CanvasTexture; normal: THREE.DataTexture } {
    const grain = noise(size, 4, 6, seed);
    const pits = noise(size, 24, 2, seed + 5);
    const veins = noise(size, 3, 4, seed + 9);
    const height = new Float32Array(size * size);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
        const vein = Math.abs(veins[i] - 0.5) < 0.012 ? 0.55 : 1;
        const pit = pits[i] > 0.72 ? 0.7 : 1;
        const value = (0.62 + grain[i] * 0.5) * vein * pit;
        height[i] = grain[i] * 0.8 + (pit < 1 ? -0.25 : 0) + (vein < 1 ? -0.2 : 0);
        image.data[i * 4] = Math.min(255, value * 235);
        image.data[i * 4 + 1] = Math.min(255, value * 228);
        image.data[i * 4 + 2] = Math.min(255, value * 218);
        image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    return { map, normal: normalMap(height, size, 6) };
}

/** Packed earth and grit for the joints between stones. */
function earthTexture(size: number): THREE.CanvasTexture {
    const grain = noise(size, 8, 5, 3);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
        const value = 0.25 + grain[i] * 0.5;
        image.data[i * 4] = value * 150;
        image.data[i * 4 + 1] = value * 125;
        image.data[i * 4 + 2] = value * 100;
        image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(6, 6);
    return texture;
}

/** Planks of wood with their grain. */
function woodTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d')!;
    const random = seeded(17);
    context.fillStyle = '#4a2f18';
    context.fillRect(0, 0, size, size);
    const plank = size / 4;
    for (let p = 0; p < 4; p++) {
        const shade = 0.8 + random() * 0.4;
        context.fillStyle = `rgb(${110 * shade},${72 * shade},${40 * shade})`;
        context.fillRect(p * plank + 2, 0, plank - 4, size);
        for (let line = 0; line < 14; line++) {
            context.strokeStyle = `rgba(40,22,10,${0.15 + random() * 0.3})`;
            context.lineWidth = 1 + random();
            context.beginPath();
            const x = p * plank + 4 + random() * (plank - 8);
            context.moveTo(x, 0);
            for (let y = 0; y <= size; y += 16) context.lineTo(x + Math.sin(y / 30 + line) * 2, y);
            context.stroke();
        }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/** A gentle swell for still water, as a normal map. */
function rippleTexture(): THREE.DataTexture {
    const size = 256;
    const texture = normalMap(noise(size, 6, 3, 23), size, 3);
    texture.repeat.set(2, 2);
    return texture;
}

/** A room's name and effect, lettered on a transparent sheet laid over its floor. */
function writingTexture(room: SceneRoom, width: number, depth: number): THREE.CanvasTexture {
    const w = Math.round(width * PX);
    const h = Math.round(depth * PX);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d')!;
    const nameSize = Math.min(PX * 0.5, (w * 0.82) / Math.max(6, room.name.length * 0.62));
    const textSize = PX * 0.25;
    const textFont = `600 ${textSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const lines = wrap(c, room.text, w * 0.72, textFont);
    const block = nameSize + 14 + lines.length * textSize * 1.25;
    let y = h / 2 - block / 2 + nameSize / 2;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(0,0,0,1)';
    c.shadowBlur = 14;
    c.fillStyle = '#f2dcaa';
    c.font = `700 ${nameSize}px Cinzel, Georgia, serif`;
    c.fillText(room.name, w / 2, y);
    c.fillText(room.name, w / 2, y);
    y += nameSize / 2 + 14 + textSize * 0.62;
    c.fillStyle = '#ece4d4';
    c.font = textFont;
    for (const line of lines) {
        c.fillText(line, w / 2, y);
        c.fillText(line, w / 2, y);
        y += textSize * 1.25;
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number, font: string): string[] {
    context.font = font;
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
        const tried = line ? `${line} ${word}` : word;
        if (context.measureText(tried).width > width && line) {
            lines.push(line);
            line = word;
        } else {
            line = tried;
        }
    }
    if (line) lines.push(line);
    return lines.slice(0, 4);
}

function radialTexture(inner: string, outer: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d')!;
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(1, outer);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
}

function ease(t: number): number {
    return 1 - Math.pow(1 - t, 3);
}

/**
 * Removes an object's children and frees what only they use. Shared materials, the shared stone shapes and their
 * textures stay for dispose; a room's own lettering goes with it.
 */
function clearGroup(group: THREE.Object3D, shared: Set<THREE.Material>): void {
    // A copy: removing a child changes the array being walked.
    for (const child of group.children.slice()) {
        group.remove(child);
        child.traverse((node) => {
            const mesh = node as THREE.Mesh;
            if (mesh.userData.shared) {
                (mesh as unknown as THREE.InstancedMesh).dispose?.();
                return;
            }
            if (!(mesh.geometry instanceof RoundedBoxGeometry) || mesh.geometry.parameters.width !== 1) {
                mesh.geometry?.dispose();
            }
            const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
            for (const material of materials) {
                if (shared.has(material)) continue;
                const standard = material as THREE.MeshStandardMaterial;
                if (standard.userData.own) standard.map?.dispose();
                material.dispose();
            }
        });
    }
}
