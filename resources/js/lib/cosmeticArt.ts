import type { CSSProperties } from 'react';
import { getPlaymat, getSleeve } from './cosmetics';

/*
 * Artwork for card backs and playmats, drawn as SVG and used as CSS background images. Each picture is its
 * own document, so its gradient and pattern ids cannot clash with the page or with another picture.
 * Colours of the sleeve or mat behind the picture come from cosmetics.ts.
 */

type Pt = [number, number];

const round = (n: number) => Math.round(n * 10) / 10;

// A point on a circle, with 0 degrees pointing up.
function polar(cx: number, cy: number, r: number, deg: number): Pt {
    const a = ((deg - 90) * Math.PI) / 180;
    return [round(cx + r * Math.cos(a)), round(cy + r * Math.sin(a))];
}

function starPoints(cx: number, cy: number, n: number, outer: number, inner: number): Pt[] {
    return Array.from({ length: n * 2 }, (_, i) => polar(cx, cy, i % 2 ? inner : outer, (i * 180) / n));
}

const points = (list: Pt[]) => list.map(([x, y]) => `${x},${y}`).join(' ');

// A fixed sequence, so stars and embers land in the same places on every render.
function seeded(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
}

function doc(viewBox: string, body: string): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;
}

// ---------- Sleeves: 200 x 280 ----------

/** Inlaid trim, built into each print so even a whole pile only needs one background per card. */
function engraved(id: string, framed = true): string {
    const { accent, border } = getSleeve(id);
    const foil = `<defs>
        <linearGradient id="metal" x1="0" y1="0" x2=".8" y2="1">
            <stop stop-color="${border}"/><stop offset=".18" stop-color="#fff5da"/>
            <stop offset=".33" stop-color="${accent}"/><stop offset=".48" stop-color="${border}"/>
            <stop offset=".69" stop-color="${accent}"/><stop offset=".8" stop-color="#fff7d9"/>
            <stop offset="1" stop-color="${border}"/>
        </linearGradient>
        <radialGradient id="fire"><stop stop-color="#fff"/><stop offset=".15" stop-color="${accent}"/>
            <stop offset="1" stop-color="${border}" stop-opacity="0"/></radialGradient>
        <g id="corner" fill="none" stroke="url(#metal)">
            <path d="M5 94V5H86L69 9H33L9 33V69Z" fill="#090b14" stroke-width="1.8"/>
            <path d="M12 88V44Q12 12 44 12H84M8 72Q12 30 57 9M9 57Q30 12 72 8" stroke-width=".85"/>
            <path d="M11 11L25 15L36 36L15 25Z M13 47L21 30L16 52Z M47 13L30 21L52 16Z" fill="url(#metal)"/>
            <path d="M13 13L24 18L28 28L18 24Z" fill="${border}"/>
            <path d="M6 96L10 80L14 96L10 108Z" fill="${accent}"/>
        </g>
        <g id="crown" fill="url(#metal)">
            <path d="M40 5H160L118 12L100 25L82 12Z" fill="#080b16" stroke="url(#metal)"/>
            <path d="M53 9L88 13L97 25Z M147 9L112 13L103 25Z M100 6L107 14L100 31L93 14Z"/>
            <path d="M100 9L104 14L100 21L96 14Z" fill="${border}"/>
            <circle cx="100" cy="14" r="9" fill="url(#fire)"/>
        </g>
    </defs>`;
    const frame = `<rect x="4" y="4" width="192" height="272" fill="none" stroke="url(#metal)" stroke-width="2" rx="5"/>
        <rect x="10" y="10" width="180" height="260" fill="none" stroke="${accent}" stroke-opacity=".6" rx="32"/>
        <use href="#corner"/><use href="#corner" transform="translate(200 0) scale(-1 1)"/>
        <use href="#corner" transform="translate(0 280) scale(1 -1)"/><use href="#corner" transform="translate(200 280) scale(-1)"/>
        <use href="#crown"/><use href="#crown" transform="translate(0 280) scale(1 -1)"/>`;
    const art = (SLEEVE_ART[id] ?? manaHalo)();
    if (!framed) return art.replace('>', `>${foil}<g opacity=".56">`).replace('</svg>', '</g></svg>');
    return art.replace('>', `>${foil}`).replace('</svg>', `${frame}</svg>`);
}

function manaHalo(): string {
    const orbs: [string, number][] = [
        ['#fff1b9', 0],
        ['#449bff', 72],
        ['#ac75ed', 144],
        ['#ff5533', 216],
        ['#32e68a', 288],
    ];
    const rays = Array.from({ length: 12 }, (_, i) => {
        const [x1, y1] = polar(100, 128, 84, i * 30);
        const [x2, y2] = polar(100, 128, 98, i * 30);
        return `M${x1} ${y1}L${x2} ${y2}`;
    }).join('');
    const orbMarks = orbs
        .map(([fill, deg]) => {
            return `<g transform="rotate(${deg} 100 140)">
                <path d="M100 47Q32 98 100 140Q168 98 100 47Z" fill="none" stroke="url(#metal)" stroke-width="1.6"/>
                <path d="M100 58L110 100L100 123L90 100Z" fill="url(#metal)"/>
                <path d="M100 75L107 100L100 112Z" fill="#212332"/>
                <circle cx="100" cy="70" r="15" fill="#0b1020" stroke="url(#metal)" stroke-width="2.4"/>
                <circle cx="100" cy="70" r="11" fill="${fill}"/><circle cx="98" cy="67" r="9" fill="url(#fire)"/>
                <circle cx="96" cy="66" r="3" fill="white"/>
            </g>`;
        })
        .join('');
    return doc(
        '0 0 200 280',
        `<defs><radialGradient id="g"><stop offset="0" stop-color="#ecd19c" stop-opacity=".3"/><stop offset="1" stop-color="#ecd19c" stop-opacity="0"/></radialGradient></defs>
        <circle cx="100" cy="128" r="120" fill="url(#g)"/>
        <path d="${rays}" transform="translate(0 12)" stroke="#ecd19c" stroke-opacity=".55" stroke-width=".8"/>
        <circle cx="100" cy="140" r="80" fill="#041520" fill-opacity=".65" stroke="url(#metal)" stroke-width="3"/>
        <circle cx="100" cy="140" r="75" fill="none" stroke="#ecd19c" stroke-dasharray="1 3"/>
        <circle cx="100" cy="140" r="70" fill="none" stroke="#ecd19c" stroke-width="2"/>
        ${orbMarks}
        <circle cx="100" cy="140" r="29" fill="url(#fire)"/>
        <polygon points="${points(starPoints(100, 140, 8, 28, 10))}" fill="url(#metal)" stroke="#fff2be"/>
        <path d="M100 125L108 140L100 155L92 140Z" fill="#0f6360" stroke="white"/>`,
    );
}

function dragonscale(): string {
    const wing = 'M100 138L12 58Q28 70 34 96Q44 84 58 86Q62 100 72 106Q80 96 96 100Q100 126 100 176Z';
    const bones = 'M100 138L34 96M100 138L58 86M100 138L72 106M100 138L96 100';
    const rnd = seeded(3);
    const embers = Array.from({ length: 14 }, () => {
        const x = round(20 + rnd() * 160);
        const y = round(196 + rnd() * 70);
        return `<circle cx="${x}" cy="${y}" r="${round(0.6 + rnd() * 1.2)}" fill="#ffb27a" fill-opacity="${(0.3 + rnd() * 0.6).toFixed(2)}"/>`;
    }).join('');
    return doc(
        '0 0 200 280',
        `<defs>
            <pattern id="s" width="12" height="10" patternUnits="userSpaceOnUse">
                <path d="M0 5Q6 -1 12 5M-6 10Q0 4 6 10M6 10Q12 4 18 10" fill="none" stroke="#f0a090" stroke-opacity=".5" stroke-width=".7"/>
            </pattern>
            <radialGradient id="f" cx="50%" cy="100%" r="75%"><stop offset="0" stop-color="#d8643a" stop-opacity=".5"/><stop offset="1" stop-color="#d8643a" stop-opacity="0"/></radialGradient>
            <g id="wing">
                <path d="${wing}" fill="#3e1620" stroke="#c4553f" stroke-width="1.2"/>
                <path d="${wing}" fill="url(#s)"/>
                <path d="${bones}" fill="none" stroke="#e08979" stroke-opacity=".6" stroke-width=".8"/>
            </g>
        </defs>
        <rect width="200" height="280" fill="url(#f)"/>
        <use href="#wing"/>
        <use href="#wing" transform="translate(200 0) scale(-1 1)"/>
        <ellipse cx="100" cy="156" rx="7" ry="30" fill="#2a0f14" stroke="#a84432" stroke-width="1.1"/>
        <path d="M100 116L108 128L100 136L92 128Z" fill="#2a0f14" stroke="#a84432" stroke-width="1"/>
        <path d="M96 118L86 104M104 118L114 104" stroke="#a84432" stroke-width="1.2" stroke-linecap="round"/>
        <circle cx="100" cy="126" r="1.5" fill="#ffb27a"/>
        ${embers}`,
    );
}

function gildedEbony(): string {
    const rays = Array.from(
        { length: 12 },
        (_, i) => `<path d="M100 56L105 96L100 112L95 96Z" transform="rotate(${i * 30} 100 140)"/>`,
    ).join('');
    const corners = [
        [17, 17, 1, 1],
        [183, 17, -1, 1],
        [17, 263, 1, -1],
        [183, 263, -1, -1],
    ]
        .map(
            ([x, y, sx, sy]) =>
                `<path d="M${x} ${y + sy * 26}Q${x} ${y} ${x + sx * 26} ${y}" fill="none" stroke="#e4cf93" stroke-width="1.2"/><circle cx="${x + sx * 7}" cy="${y + sy * 7}" r="2.2" fill="#e4cf93"/>`,
        )
        .join('');
    return doc(
        '0 0 200 280',
        `<defs><radialGradient id="g"><stop offset="0" stop-color="#e4cf93" stop-opacity=".26"/><stop offset="1" stop-color="#e4cf93" stop-opacity="0"/></radialGradient></defs>
        <circle cx="100" cy="140" r="120" fill="url(#g)"/>
        <rect x="11" y="11" width="178" height="258" rx="5" fill="none" stroke="#bfa054" stroke-width="1.2" stroke-opacity=".75"/>
        <rect x="17" y="17" width="166" height="246" rx="3" fill="none" stroke="#e4cf93" stroke-width=".5" stroke-opacity=".45"/>
        ${corners}
        <g fill="#bfa054" fill-opacity=".8">${rays}</g>
        <circle cx="100" cy="140" r="58" fill="none" stroke="#e4cf93" stroke-width=".8" stroke-opacity=".6"/>
        <circle cx="100" cy="140" r="46" fill="none" stroke="#bfa054" stroke-width="1" stroke-dasharray="1.5 3"/>
        <circle cx="100" cy="140" r="18" fill="#e4cf93" fill-opacity=".9"/>
        <circle cx="100" cy="140" r="8" fill="#6b5222"/>`,
    );
}

function astralSlate(): string {
    const rnd = seeded(11);
    const stars = Array.from({ length: 48 }, () => {
        const x = round(8 + rnd() * 184);
        const y = round(8 + rnd() * 264);
        return `<circle cx="${x}" cy="${y}" r="${round(0.4 + rnd() * 1.1)}" fill="#dce9f7" fill-opacity="${(0.3 + rnd() * 0.6).toFixed(2)}"/>`;
    }).join('');
    const chain: Pt[] = [
        [26, 176],
        [46, 194],
        [70, 184],
        [86, 206],
    ];
    return doc(
        '0 0 200 280',
        `<defs>
            <radialGradient id="n"><stop offset="0" stop-color="#5a7fa3" stop-opacity=".45"/><stop offset="1" stop-color="#5a7fa3" stop-opacity="0"/></radialGradient>
            <radialGradient id="p" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#4a719b"/><stop offset="1" stop-color="#0c1526"/></radialGradient>
            <mask id="m"><rect width="200" height="280" fill="#fff"/><circle cx="76" cy="56" r="20" fill="#000"/></mask>
        </defs>
        <ellipse cx="140" cy="150" rx="84" ry="46" transform="rotate(-20 140 150)" fill="url(#n)"/>
        ${stars}
        <circle cx="62" cy="64" r="24" fill="#dce9f7" mask="url(#m)"/>
        <circle cx="100" cy="208" r="34" fill="url(#p)"/>
        <ellipse cx="100" cy="208" rx="64" ry="13" transform="rotate(-14 100 208)" fill="none" stroke="#9cc1df" stroke-width="1.3" stroke-opacity=".8"/>
        <polyline points="${points(chain)}" fill="none" stroke="#9cc1df" stroke-opacity=".4" stroke-width=".8"/>
        ${chain.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#9cc1df"/>`).join('')}`,
    );
}

function kintsugi(): string {
    const cracks = [
        'M16 92L38 104L46 124L66 130L84 146',
        'M184 64L162 80L154 102L136 112L118 124',
        'M52 230L70 212L86 204L98 186',
        'M176 206L156 190L142 170L126 162',
        'M100 16L106 40L94 56L100 70',
        'M24 176L40 170L52 152',
        'M46 124L34 142M154 102L172 96',
    ].join('');
    const joints: Pt[] = [
        [46, 124],
        [66, 130],
        [154, 102],
        [136, 112],
        [70, 212],
        [142, 170],
        [106, 40],
    ];
    const rnd = seeded(29);
    const dust = Array.from({ length: 36 }, () => {
        const x = round(8 + rnd() * 184);
        const y = round(8 + rnd() * 264);
        return `<circle cx="${x}" cy="${y}" r="0.7" fill="#dfd09f" fill-opacity="${(0.08 + rnd() * 0.22).toFixed(2)}"/>`;
    }).join('');
    return doc(
        '0 0 200 280',
        `${dust}
        <circle cx="100" cy="140" r="66" fill="none" stroke="#b59348" stroke-width="2.2" stroke-dasharray="128 10 72 8 96 6" stroke-opacity=".9"/>
        <path d="${cracks}" fill="none" stroke="#dfd09f" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
        ${joints.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#dfd09f"/>`).join('')}`,
    );
}

// Six glyphs in a 12 x 16 box, drawn as strokes.
const RUNES = [
    'M2 0V16M2 4L10 0M2 10L10 6',
    'M3 0L10 6L3 16',
    'M2 0V16M2 4L9 8L2 12',
    'M2 0V16M2 4L9 0M2 9L9 5',
    'M2 0V16L9 12L2 8',
    'M9 0L2 8L9 16',
];

function sylvanRunes(): string {
    const glyphs = Array.from({ length: 12 }, (_, i) => {
        const [x, y] = polar(100, 140, 84, i * 30);
        return `<path d="${RUNES[i % RUNES.length]}" transform="translate(${x - 6} ${y - 8})"/>`;
    }).join('');
    return doc(
        '0 0 200 280',
        `<circle cx="100" cy="140" r="84" fill="none" stroke="#96c9a8" stroke-width=".7" stroke-dasharray="1 5" stroke-opacity=".6"/>
        <circle cx="100" cy="140" r="70" fill="none" stroke="#96c9a8" stroke-width=".6" stroke-opacity=".3"/>
        <g fill="none" stroke="#96c9a8" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".85">${glyphs}</g>
        <path d="M100 62L122 104L108 104L128 140L110 140L134 178L66 178L90 140L72 140L92 104L78 104Z" fill="#132a20" stroke="#96c9a8" stroke-width=".9"/>
        <rect x="95" y="178" width="10" height="16" fill="#132a20" stroke="#96c9a8" stroke-width=".8"/>
        <path d="M46 196Q100 186 154 196" fill="none" stroke="#96c9a8" stroke-opacity=".5" stroke-width=".8"/>`,
    );
}

function pewterFacet(): string {
    const facets: [string, string, number][] = [
        ['48,118 70,96 100,118', '#9aa5af', 0.85],
        ['70,96 130,96 100,118', '#e9eef3', 0.55],
        ['130,96 152,118 100,118', '#5f6973', 0.9],
        ['48,118 100,118 100,226', '#c4cdd4', 0.35],
        ['100,118 152,118 100,226', '#3c454f', 0.8],
    ];
    const sparkle = (x: number, y: number, s: number) =>
        `<path d="M${x} ${y - s}L${round(x + s * 0.2)} ${round(y - s * 0.2)}L${x + s} ${y}L${round(x + s * 0.2)} ${round(y + s * 0.2)}L${x} ${y + s}L${round(x - s * 0.2)} ${round(y + s * 0.2)}L${x - s} ${y}L${round(x - s * 0.2)} ${round(y - s * 0.2)}Z" fill="#fff" fill-opacity=".85"/>`;
    return doc(
        '0 0 200 280',
        `<circle cx="100" cy="161" r="92" fill="none" stroke="#c4cdd4" stroke-width=".7" stroke-opacity=".3"/>
        <circle cx="100" cy="161" r="102" fill="none" stroke="#c4cdd4" stroke-width=".7" stroke-dasharray="2 5" stroke-opacity=".3"/>
        ${facets.map(([p, fill, o]) => `<polygon points="${p}" fill="${fill}" fill-opacity="${o}"/>`).join('')}
        <polygon points="48,118 70,96 130,96 152,118 100,226" fill="none" stroke="#dfe6ec" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M48 118H152M70 96L100 118L130 96M84 118L100 226M116 118L100 226" fill="none" stroke="#dfe6ec" stroke-width=".6" stroke-opacity=".5"/>
        ${sparkle(156, 58, 8)}${sparkle(40, 196, 6)}`,
    );
}

const PETAL = 'M0 0C-14-10-13-34 0-42C13-34 14-10 0 0Z';

function crimsonVelvet(): string {
    const outer = Array.from({ length: 5 }, (_, i) => `<use href="#petal" transform="rotate(${i * 72})"/>`).join('');
    const inner = Array.from(
        { length: 5 },
        (_, i) => `<use href="#petal" transform="rotate(${i * 72 + 36}) scale(.66)"/>`,
    ).join('');
    const corners = [
        [26, 26],
        [174, 26],
        [26, 254],
        [174, 254],
    ]
        .map(
            ([x, y]) =>
                `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" transform="rotate(45 ${x} ${y})" fill="#d89aa5" fill-opacity=".55"/>`,
        )
        .join('');
    return doc(
        '0 0 200 280',
        `<defs>
            <linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
            <path id="petal" d="${PETAL}"/>
        </defs>
        <rect width="200" height="280" fill="url(#v)"/>
        <circle cx="100" cy="140" r="72" fill="none" stroke="#d89aa5" stroke-width=".7" stroke-dasharray="1 4" stroke-opacity=".7"/>
        <g transform="translate(100 140)">
            <g fill="#5a1a2a" stroke="#d89aa5" stroke-width=".8" stroke-opacity=".8">${outer}</g>
            <g fill="#7a2538" stroke="#d89aa5" stroke-width=".6" stroke-opacity=".7">${inner}</g>
            <circle r="13" fill="#9f3b4d"/>
            <circle r="7" fill="#c96a7a"/>
            <circle r="2" fill="#f2c4cc"/>
        </g>
        <path d="M100 184Q82 196 76 216Q96 208 100 192Z" fill="#3d1a22" stroke="#d89aa5" stroke-width=".6"/>
        <path d="M100 184Q118 196 124 216Q104 208 100 192Z" fill="#3d1a22" stroke="#d89aa5" stroke-width=".6"/>
        <path d="M100 184V240" stroke="#d89aa5" stroke-width=".8" stroke-opacity=".6"/>
        ${corners}`,
    );
}

function izzetFoundry(): string {
    return doc(
        '0 0 200 280',
        `<circle cx="100" cy="134" r="64" fill="none" stroke="#4fa3d1" stroke-width="1.4" stroke-opacity=".75"/>
        <circle cx="100" cy="134" r="46" fill="none" stroke="#e08963" stroke-width="1.1" stroke-dasharray="6 4" stroke-opacity=".8"/>
        <polygon points="100,72 152,134 100,196 48,134" fill="none" stroke="#4fa3d1" stroke-width="1.1" stroke-opacity=".65"/>
        <circle cx="100" cy="134" r="18" fill="#4fa3d1" fill-opacity=".18" stroke="#e08963" stroke-width="1.4"/>
        <circle cx="100" cy="134" r="6" fill="#bae6fd"/>
        <path d="M100 50V72M100 196V218M28 134H48M152 134H172" stroke="#e08963" stroke-width="1.2" stroke-opacity=".7"/>`,
    );
}

function phyrexianOil(): string {
    return doc(
        '0 0 200 280',
        `<circle cx="100" cy="136" r="56" fill="none" stroke="#e2e6ed" stroke-width="2" stroke-opacity=".85"/>
        <circle cx="100" cy="136" r="46" fill="none" stroke="#8f96a3" stroke-width=".9" stroke-opacity=".5"/>
        <path d="M100 56V216" stroke="#e2e6ed" stroke-width="2.4" stroke-opacity=".9"/>
        <path d="M100 56L94 74H106Z M100 216L94 198H106Z" fill="#e2e6ed" fill-opacity=".85"/>`,
    );
}

function bloodMoon(): string {
    return doc(
        '0 0 200 280',
        `<circle cx="100" cy="132" r="54" fill="#c84b3e" fill-opacity=".24" stroke="#c84b3e" stroke-width="1.6" stroke-opacity=".85"/>
        <circle cx="100" cy="132" r="38" fill="#7a1f1b" fill-opacity=".55" stroke="#f0b8a8" stroke-width="1" stroke-opacity=".7"/>
        <circle cx="114" cy="124" r="30" fill="#170b0d" fill-opacity=".85"/>
        <circle cx="100" cy="132" r="70" fill="none" stroke="#f0b8a8" stroke-width=".7" stroke-dasharray="2 5" stroke-opacity=".55"/>`,
    );
}

const SLEEVE_ART: Record<string, () => string> = {
    'mana-halo': manaHalo,
    'obsidian-dragon': dragonscale,
    'izzet-foundry': izzetFoundry,
    'phyrexian-oil': phyrexianOil,
    'blood-moon': bloodMoon,
    'arcane-gold': gildedEbony,
    'nebula-aurora': astralSlate,
    'kintsugi-onyx': kintsugi,
    'emerald-runes': sylvanRunes,
    'prismatic-diamond': pewterFacet,
    'crimson-velvet': crimsonVelvet,
};

// ---------- Playmats: 1600 x 1000, drawn in the mat's ink colour ----------

function blackWeave(ink: string): string {
    const ticks = Array.from({ length: 48 }, (_, i) => {
        const [x1, y1] = polar(800, 500, 452, i * 7.5);
        const [x2, y2] = polar(800, 500, i % 4 === 0 ? 470 : 462, i * 7.5);
        return `M${x1} ${y1}L${x2} ${y2}`;
    }).join('');
    return doc(
        '0 0 1600 1000',
        `<defs>
            <pattern id="w" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M0 0L28 28M28 0L0 28" stroke="${ink}" stroke-opacity=".05"/>
                <path d="M14 0V28M0 14H28" stroke="${ink}" stroke-opacity=".025"/>
            </pattern>
        </defs>
        <rect width="1600" height="1000" fill="url(#w)"/>
        <g fill="none" stroke="${ink}">
            <circle cx="800" cy="500" r="180" stroke-opacity=".14" stroke-width="1.5"/>
            <circle cx="800" cy="500" r="300" stroke-opacity=".14" stroke-width="1.5"/>
            <circle cx="800" cy="500" r="420" stroke-opacity=".14" stroke-width="1.5"/>
            <circle cx="800" cy="500" r="240" stroke-opacity=".12" stroke-width="2" stroke-dasharray="3 9"/>
            <polygon points="${points(starPoints(800, 500, 8, 330, 236))}" stroke-opacity=".2" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="${ticks}" stroke-opacity=".2"/>
            <circle cx="800" cy="500" r="36" stroke-opacity=".3"/>
        </g>
        <circle cx="800" cy="500" r="6" fill="${ink}" fill-opacity=".35"/>`,
    );
}

function navyFelt(ink: string): string {
    const rnd = seeded(7);
    const stars = Array.from({ length: 170 }, () => {
        const x = round(rnd() * 1600);
        const y = round(rnd() * 1000);
        return `<circle cx="${x}" cy="${y}" r="${round(0.6 + rnd() * 1.8)}" fill-opacity="${(0.1 + rnd() * 0.5).toFixed(2)}"/>`;
    }).join('');
    const chains: Pt[][] = [
        [
            [420, 300],
            [520, 340],
            [600, 300],
            [690, 360],
            [760, 300],
        ],
        [
            [1040, 640],
            [1120, 600],
            [1210, 650],
            [1260, 720],
        ],
        [
            [300, 760],
            [380, 700],
            [470, 740],
        ],
    ];
    const constellations = chains
        .map(
            (chain) =>
                `<polyline points="${points(chain)}" fill="none" stroke="${ink}" stroke-opacity=".32" stroke-width="1.2"/>` +
                chain
                    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${ink}" fill-opacity=".75"/>`)
                    .join(''),
        )
        .join('');
    return doc(
        '0 0 1600 1000',
        `<defs><radialGradient id="n"><stop offset="0" stop-color="${ink}" stop-opacity=".07"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></radialGradient></defs>
        <circle cx="800" cy="500" r="620" fill="url(#n)"/>
        <g fill="${ink}">${stars}</g>
        <circle cx="800" cy="500" r="380" fill="none" stroke="${ink}" stroke-opacity=".14" stroke-width="1.5" stroke-dasharray="2 8"/>
        ${constellations}`,
    );
}

function baizeGreen(ink: string): string {
    const petals = Array.from(
        { length: 12 },
        (_, i) => `<ellipse cx="800" cy="390" rx="46" ry="110" transform="rotate(${i * 30} 800 500)"/>`,
    ).join('');
    return doc(
        '0 0 1600 1000',
        `<g fill="none" stroke="${ink}">
            <rect x="70" y="70" width="1460" height="860" rx="200" stroke-opacity=".28" stroke-width="3"/>
            <rect x="100" y="100" width="1400" height="800" rx="170" stroke-opacity=".16" stroke-width="1.5" stroke-dasharray="2 12" stroke-linecap="round"/>
            <g stroke-opacity=".2">${petals}</g>
            <circle cx="800" cy="500" r="120" stroke-opacity=".22" stroke-width="1.2"/>
        </g>
        <circle cx="800" cy="500" r="26" fill="${ink}" fill-opacity=".22"/>`,
    );
}

function graphiteForge(ink: string): string {
    // Gear teeth: each tooth is a short trapezoid between the inner and outer radius.
    const gear = (n: number, rIn: number, rOut: number) => {
        const out: Pt[] = [];
        for (let i = 0; i < n; i++) {
            const a = (i * 360) / n;
            out.push(
                polar(800, 500, rIn, a - 6),
                polar(800, 500, rOut, a - 3.5),
                polar(800, 500, rOut, a + 3.5),
                polar(800, 500, rIn, a + 6),
            );
        }
        return points(out);
    };
    const spokes = Array.from({ length: 6 }, (_, i) => {
        const [x1, y1] = polar(800, 500, 96, i * 60);
        const [x2, y2] = polar(800, 500, 236, i * 60);
        return `M${x1} ${y1}L${x2} ${y2}`;
    }).join('');
    return doc(
        '0 0 1600 1000',
        `<defs>
            <pattern id="g1" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${ink}" stroke-opacity=".05"/></pattern>
            <pattern id="g2" width="200" height="200" patternUnits="userSpaceOnUse"><path d="M200 0H0V200" fill="none" stroke="${ink}" stroke-opacity=".12"/></pattern>
        </defs>
        <rect width="1600" height="1000" fill="url(#g1)"/>
        <rect width="1600" height="1000" fill="url(#g2)"/>
        <g fill="none" stroke="${ink}">
            <polygon points="${gear(18, 296, 332)}" stroke-opacity=".28" stroke-width="2" stroke-linejoin="round"/>
            <circle cx="800" cy="500" r="236" stroke-opacity=".2" stroke-width="1.5"/>
            <circle cx="800" cy="500" r="96" stroke-opacity=".28" stroke-width="1.5"/>
            <path d="${spokes}" stroke-opacity=".12" stroke-width="18"/>
        </g>
        <circle cx="800" cy="500" r="40" fill="${ink}" fill-opacity=".14"/>`,
    );
}

function oxbloodSeal(ink: string): string {
    const diamonds = Array.from({ length: 24 }, (_, i) => {
        const [x, y] = polar(800, 500, 352, i * 15);
        return `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" transform="rotate(45 ${x} ${y})"/>`;
    }).join('');
    return doc(
        '0 0 1600 1000',
        `<defs>
            <pattern id="d" width="60" height="60" patternUnits="userSpaceOnUse">
                <path d="M30 6L54 30L30 54L6 30Z" fill="none" stroke="${ink}" stroke-opacity=".07" stroke-width="1.2"/>
                <circle cx="30" cy="30" r="2" fill="${ink}" fill-opacity=".1"/>
            </pattern>
        </defs>
        <rect width="1600" height="1000" fill="url(#d)"/>
        <g fill="none" stroke="${ink}">
            <polygon points="800,120 1180,500 800,880 420,500" fill="${ink}" fill-opacity=".05" stroke-opacity=".3" stroke-width="2"/>
            <polygon points="800,220 1080,500 800,780 520,500" stroke-opacity=".16" stroke-width="1.2"/>
            <circle cx="800" cy="500" r="256" stroke-opacity=".2" stroke-dasharray="4 10" stroke-width="2"/>
            <circle cx="800" cy="500" r="352" stroke-opacity=".18" stroke-width="1"/>
        </g>
        <g fill="${ink}" fill-opacity=".2">${diamonds}</g>
        <polygon points="${points(starPoints(800, 500, 8, 112, 78))}" fill="${ink}" fill-opacity=".16"/>`,
    );
}

function tealFelt(ink: string): string {
    const waves = Array.from({ length: 9 }, (_, k) => {
        const y0 = 620 + k * 44;
        const line: Pt[] = [];
        for (let x = 0; x <= 1600; x += 40) line.push([x, round(y0 + 14 * Math.sin(x / 150 + k * 0.6))]);
        return `<polyline points="${points(line)}" stroke-opacity="${(0.1 + k * 0.012).toFixed(3)}"/>`;
    }).join('');
    const rnd = seeded(41);
    const stars = Array.from(
        { length: 60 },
        () =>
            `<circle cx="${round(rnd() * 1600)}" cy="${round(rnd() * 480)}" r="${round(0.6 + rnd() * 1.4)}" fill-opacity="${(0.15 + rnd() * 0.4).toFixed(2)}"/>`,
    ).join('');
    return doc(
        '0 0 1600 1000',
        `<g fill="${ink}">${stars}</g>
        <g fill="none" stroke="${ink}" stroke-width="1.6">
            <circle cx="1240" cy="230" r="120" fill="${ink}" fill-opacity=".1" stroke-opacity=".3"/>
            <circle cx="1240" cy="230" r="162" stroke-opacity=".16" stroke-dasharray="3 9"/>
            ${waves}
        </g>`,
    );
}

const PLAYMAT_ART: Record<string, (ink: string) => string> = {
    'obsidian-aether': blackWeave,
    'astral-nebula': navyFelt,
    'emerald-sanctum': baizeGreen,
    'molten-forge': graphiteForge,
    'azorius-marble': oxbloodSeal,
    'velvet-void': tealFelt,
};

// ---------- Exports ----------

// Built once per picture: the SVG is generated and encoded the first time it is asked for.
const cache = new Map<string, string>();
const textures = import.meta.glob<string>('../../images/cosmetics/*.webp', { eager: true, import: 'default' });

function texture(id: string): string {
    return `url("${textures[`../../images/cosmetics/${id}.webp`]}")`;
}

function cachedUrl(key: string, build: () => string): string {
    let url = cache.get(key);
    if (url === undefined) {
        url = `url("data:image/svg+xml,${encodeURIComponent(build())}")`;
        cache.set(key, url);
    }
    return url;
}

export function sleeveArtUrl(id?: string | null): string {
    const sleeve = getSleeve(id);
    const emblem = cachedUrl(`sleeve:${sleeve.id}`, () => engraved(sleeve.id));
    return `${emblem}, ${texture(sleeve.id)}`;
}

// Other seats publish their sleeve, but not their profile's mat. Pair the print with a complementary cloth.
const matchingMats: Record<string, string> = {
    'obsidian-dragon': 'azorius-marble',
    'nebula-aurora': 'astral-nebula',
    'emerald-runes': 'emerald-sanctum',
    'prismatic-diamond': 'velvet-void',
    'crimson-velvet': 'azorius-marble',
    'izzet-foundry': 'molten-forge',
    'phyrexian-oil': 'molten-forge',
    'blood-moon': 'azorius-marble',
};

export function playmatStyle(id?: string | null, sleeveId?: string | null): CSSProperties {
    const mat = getPlaymat(id);
    const sleeve = getSleeve(sleeveId);
    const crest = cachedUrl(`crest:${sleeve.id}`, () => engraved(sleeve.id, false));
    const print = cachedUrl(`playmat:${mat.id}`, () => PLAYMAT_ART[mat.id](mat.ink));
    const shade = 'linear-gradient(#04060dbd, #06091566 23%, #06091547 70%, #05081380)';
    return {
        backgroundColor: mat.base,
        backgroundImage: `${shade}, ${crest}, ${print}, ${texture(mat.id)}`,
        backgroundSize: '100% 100%, auto 108%, auto 164%, 100% 100%',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center, center 10%, center, center',
    };
}

export function opponentMat(sleeveId: string | null): CSSProperties {
    return playmatStyle(matchingMats[getSleeve(sleeveId).id], sleeveId);
}
