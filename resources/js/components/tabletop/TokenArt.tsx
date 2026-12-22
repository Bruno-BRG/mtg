import { useId, type ReactNode } from 'react';
import { cardName } from '../../lib/cardWords';

/** What the art is drawn from. A token has no printing, so its picture comes from its name, types and colours. */
export interface TokenArtSource {
    name: string;
    type_line: string;
    /** Colours as the engine writes them, for example "W,R". Null or empty when colourless. */
    colors: string | null;
}

interface Palette {
    mid: string;
    dark: string;
    accent: string;
    light: string;
}

const PALETTES: Record<string, Palette> = {
    W: { mid: '#8a7d58', dark: '#2a2416', accent: '#f3e2a9', light: '#fff8dc' },
    U: { mid: '#2f6ea3', dark: '#0a2036', accent: '#8cc8f5', light: '#d6ecff' },
    B: { mid: '#5b4563', dark: '#140c18', accent: '#bd96cf', light: '#ead7f2' },
    R: { mid: '#b8472f', dark: '#2e0f08', accent: '#ff9d72', light: '#ffd9c4' },
    G: { mid: '#368252', dark: '#0c2216', accent: '#8fe3a6', light: '#d4f7dc' },
    gold: { mid: '#a98439', dark: '#2e2108', accent: '#f6d37a', light: '#fff1c4' },
    none: { mid: '#667789', dark: '#12181f', accent: '#c4d3e2', light: '#eef4fa' },
};

type GlyphName =
    | 'sword'
    | 'skull'
    | 'paw'
    | 'wing'
    | 'flame'
    | 'gear'
    | 'leaf'
    | 'gem'
    | 'magnifier'
    | 'apple'
    | 'drop'
    | 'bust'
    | 'shield'
    | 'star'
    | 'ghost';

/** First match wins, so the specific artifact tokens come before the creature kinds. */
const KINDS: [RegExp, GlyphName, string?][] = [
    [/treasure|gold|powerstone/, 'gem', 'gold'],
    [/clue|investigat/, 'magnifier'],
    [/food/, 'apple', 'G'],
    [/blood/, 'drop', 'R'],
    [/planeswalker/, 'star'],
    [/spirit|ghost|illusion|shade|specter|spectre|wraith|phantom/, 'ghost'],
    [/zombie|skeleton|vampire|lich|horror|nightmare|demon|devil|ghoul/, 'skull'],
    [/soldier|knight|warrior|samurai|paladin|monk|berserker|rogue|assassin|pirate|mercenary|archer/, 'sword'],
    [/bird|dragon|angel|drake|thopter|bat\b|griffin|pegasus|phoenix|hawk|eagle|sphinx|avatar|wurm/, 'wing'],
    [/elemental|imp\b|efreet|salamander|hellion|lightning|fire/, 'flame'],
    [/construct|golem|servo|myr\b|robot|assembly|gnome|vehicle|automaton|juggernaut|karox|walker/, 'gear'],
    [/saproling|plant|treefolk|fungus|ent\b|dryad|druid|hydra|snake|insect|spider|worm|squirrel/, 'leaf'],
    [
        /beast|wolf|cat\b|dog|bear|boar|elk|ape\b|rat\b|lizard|rhino|hound|elephant|ox\b|goat|pest|dinosaur|fish|crab|turtle|rabbit|ooze/,
        'paw',
    ],
    [
        /human|wizard|cleric|shaman|goblin|elf\b|orc\b|merfolk|ally|citizen|warlock|dwarf|faerie|pilot|advisor|peasant|scout|artificer|villain|hero/,
        'bust',
    ],
    [/creature/, 'shield'],
    [/artifact/, 'gear'],
];

function kindOf(card: TokenArtSource): { glyph: GlyphName; palette?: string } {
    const text = `${card.name} ${card.type_line}`.toLowerCase();
    for (const [pattern, glyph, palette] of KINDS) {
        if (pattern.test(text)) return { glyph, palette };
    }
    return { glyph: 'star' };
}

function paletteOf(card: TokenArtSource, forced?: string): Palette {
    if (forced) return PALETTES[forced];
    const colors = (card.colors ?? '')
        .split(',')
        .map((color) => color.trim().toUpperCase())
        .filter((color) => color in PALETTES && color.length === 1);
    if (colors.length > 1) return PALETTES.gold;
    return PALETTES[colors[0] ?? 'none'];
}

function hash(text: string): number {
    let value = 0;
    for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) >>> 0;
    return value;
}

interface Paint {
    fill: string;
    edge: string;
    hole: string;
}

/** Each emblem is drawn around (0, 0) inside a 80 by 80 box. */
const GLYPHS: Record<GlyphName, (paint: Paint) => ReactNode> = {
    sword: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M0 -38 L7 -14 V18 H-7 V-14 Z" />
            <path d="M-20 18 H20 V26 H-20 Z" />
            <path d="M-4 26 H4 V36 H-4 Z" />
            <circle cx="0" cy="40" r="5" />
            <path d="M0 -28 V12" stroke={hole} fill="none" />
        </g>
    ),
    skull: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M-22 -4 C-22 -28 22 -28 22 -4 C22 6 16 11 14 15 V26 H-14 V15 C-16 11 -22 6 -22 -4 Z" />
            <circle cx="-9" cy="-3" r="6" fill={hole} stroke="none" />
            <circle cx="9" cy="-3" r="6" fill={hole} stroke="none" />
            <path d="M0 6 L-4 13 H4 Z" fill={hole} stroke="none" />
            <path d="M-7 18 V26 M0 18 V26 M7 18 V26" stroke={hole} fill="none" />
        </g>
    ),
    paw: ({ fill, edge }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M0 6 C-14 6 -22 18 -15 27 C-9 34 9 34 15 27 C22 18 14 6 0 6 Z" />
            <ellipse cx="-23" cy="-4" rx="6.5" ry="9" transform="rotate(-25 -23 -4)" />
            <ellipse cx="-9" cy="-17" rx="6.5" ry="9.5" transform="rotate(-8 -9 -17)" />
            <ellipse cx="9" cy="-17" rx="6.5" ry="9.5" transform="rotate(8 9 -17)" />
            <ellipse cx="23" cy="-4" rx="6.5" ry="9" transform="rotate(25 23 -4)" />
        </g>
    ),
    wing: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M-34 16 L-4 -30 L10 -38 L42 -10 Q34 -4 31 3 Q24 -6 16 6 Q10 -4 0 12 Q-6 2 -14 22 Q-22 14 -34 16 Z" />
            <path d="M10 -38 L31 3 M10 -38 L16 6 M10 -38 L0 12 M10 -38 L-14 22" stroke={hole} fill="none" />
        </g>
    ),
    flame: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M2 -40 C6 -24 24 -16 24 6 C24 22 14 34 0 34 C-14 34 -24 22 -24 8 C-24 -2 -17 -9 -13 -20 C-8 -12 -3 -16 2 -40 Z" />
            <path
                d="M0 34 C-9 34 -14 27 -14 19 C-14 10 -6 6 -3 -4 C3 4 14 8 14 19 C14 27 9 34 0 34 Z"
                fill={hole}
                fillOpacity="0.35"
                stroke="none"
            />
        </g>
    ),
    gear: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            {Array.from({ length: 8 }, (_, i) => (
                <rect key={i} x="-5" y="-34" width="10" height="12" rx="2" transform={`rotate(${i * 45})`} />
            ))}
            <circle r="25" />
            <circle r="10" fill={hole} stroke="none" />
        </g>
    ),
    leaf: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M-28 26 C-30 -8 -2 -34 30 -32 C32 0 10 28 -28 26 Z" />
            <path d="M-28 26 C-12 8 4 -6 18 -20 M-8 8 L-6 -4 M4 -6 L10 6" stroke={hole} fill="none" />
        </g>
    ),
    gem: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M-28 -10 L-15 -30 H15 L28 -10 L0 34 Z" />
            <path d="M-28 -10 H28 M-15 -30 L-8 -10 L0 34 M15 -30 L8 -10 L0 34" stroke={hole} fill="none" />
        </g>
    ),
    magnifier: ({ fill, edge, hole }) => (
        <g fill="none" strokeLinecap="round">
            <path d="M8 8 L30 30" stroke={edge} strokeWidth="13" />
            <circle cx="-6" cy="-6" r="19" stroke={edge} strokeWidth="11" />
            <circle cx="-6" cy="-6" r="19" fill={hole} fillOpacity="0.3" stroke="none" />
            <path d="M8 8 L30 30" stroke={fill} strokeWidth="8" />
            <circle cx="-6" cy="-6" r="19" stroke={fill} strokeWidth="6" />
        </g>
    ),
    apple: ({ fill, edge }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M0 -12 C-10 -22 -28 -12 -26 8 C-24 26 -10 34 0 28 C10 34 24 26 26 8 C28 -12 10 -22 0 -12 Z" />
            <path d="M0 -12 C0 -22 4 -28 10 -32" fill="none" strokeWidth="3" strokeLinecap="round" />
            <path d="M4 -24 C12 -34 24 -32 26 -30 C24 -20 12 -18 4 -24 Z" />
        </g>
    ),
    drop: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M0 -36 C14 -14 24 -4 24 12 C24 26 13 34 0 34 C-13 34 -24 26 -24 12 C-24 -4 -14 -14 0 -36 Z" />
            <path d="M-12 12 C-12 18 -8 22 -3 24" stroke={hole} fill="none" strokeLinecap="round" />
        </g>
    ),
    bust: ({ fill, edge }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <circle cx="0" cy="-14" r="13" />
            <path d="M-28 34 C-28 12 -14 5 0 5 C14 5 28 12 28 34 Z" />
        </g>
    ),
    shield: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M0 -36 L27 -26 V0 C27 20 12 31 0 38 C-12 31 -27 20 -27 0 V-26 Z" />
            <path d="M0 -24 V28 M-19 -6 H19" stroke={hole} fill="none" />
        </g>
    ),
    star: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M0 -40 L9 -9 L40 0 L9 9 L0 40 L-9 9 L-40 0 L-9 -9 Z" />
            <circle r="5" fill={hole} stroke="none" />
        </g>
    ),
    ghost: ({ fill, edge, hole }) => (
        <g fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round">
            <path d="M-22 30 V-2 C-22 -32 22 -32 22 -2 V30 L14 22 L7 30 L0 22 L-7 30 L-14 22 Z" />
            <ellipse cx="-8" cy="-6" rx="4.5" ry="6" fill={hole} stroke="none" />
            <ellipse cx="8" cy="-6" rx="4.5" ry="6" fill={hole} stroke="none" />
            <ellipse cx="0" cy="8" rx="3.5" ry="4.5" fill={hole} stroke="none" />
        </g>
    ),
};

interface TokenArtProps {
    card: TokenArtSource;
    className?: string;
}

/**
 * The picture of a permanent the catalog has no art for, a token above all. It is drawn, not fetched: a glow in the
 * colours of the token, a ringed medallion, and an emblem for what it is (a sword for a Soldier, a skull for a Zombie,
 * a gem for a Treasure). The same token always looks the same.
 */
export function TokenArt({ card, className }: TokenArtProps) {
    const uid = useId().replace(/:/g, '');
    const { glyph, palette: forced } = kindOf(card);
    const colors = paletteOf(card, forced);
    const seed = hash(card.name);
    const paint: Paint = { fill: `url(#${uid}-glyph)`, edge: colors.dark, hole: colors.dark };
    const sparks = Array.from({ length: 10 }, (_, i) => {
        const s = hash(`${seed}-${i}`);
        return {
            x: 10 + (s % 180),
            y: 8 + ((s >>> 8) % 134),
            r: 1 + ((s >>> 16) % 12) / 10,
            o: 0.25 + ((s >>> 20) % 55) / 100,
        };
    });

    return (
        <svg
            viewBox="0 0 200 150"
            preserveAspectRatio="xMidYMid slice"
            className={className}
            role="img"
            aria-label={cardName(card.name)}
        >
            <defs>
                <radialGradient id={`${uid}-bg`} cx="50%" cy="46%" r="75%">
                    <stop offset="0%" stopColor={colors.mid} />
                    <stop offset="62%" stopColor={colors.dark} />
                    <stop offset="100%" stopColor="#06070b" />
                </radialGradient>
                <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={colors.accent} stopOpacity="0.55" />
                    <stop offset="100%" stopColor={colors.accent} stopOpacity="0" />
                </radialGradient>
                <linearGradient id={`${uid}-glyph`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={colors.light} />
                    <stop offset="100%" stopColor={colors.accent} />
                </linearGradient>
                <pattern
                    id={`${uid}-hatch`}
                    width="9"
                    height="9"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(35)"
                >
                    <line x1="0" y1="0" x2="0" y2="9" stroke={colors.accent} strokeOpacity="0.07" strokeWidth="1.4" />
                </pattern>
                <radialGradient id={`${uid}-vignette`} cx="50%" cy="50%" r="72%">
                    <stop offset="55%" stopColor="#000" stopOpacity="0" />
                    <stop offset="100%" stopColor="#000" stopOpacity="0.6" />
                </radialGradient>
                <filter id={`${uid}-shadow`} x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="2.5" stdDeviation="3" floodColor={colors.accent} floodOpacity="0.55" />
                </filter>
            </defs>
            <rect width="200" height="150" fill={`url(#${uid}-bg)`} />
            <rect width="200" height="150" fill={`url(#${uid}-hatch)`} />
            <circle cx="100" cy="72" r="72" fill={`url(#${uid}-glow)`} />
            {sparks.map((spark, i) => (
                <circle key={i} cx={spark.x} cy={spark.y} r={spark.r} fill={colors.light} fillOpacity={spark.o} />
            ))}
            <g fill="none" stroke={colors.accent}>
                <circle cx="100" cy="72" r="58" strokeOpacity="0.55" strokeWidth="1.3" />
                <circle cx="100" cy="72" r="66" strokeOpacity="0.35" strokeWidth="0.9" strokeDasharray="2 5" />
                <circle cx="100" cy="72" r="50" strokeOpacity="0.2" strokeWidth="0.8" />
                <g transform="translate(100 72)" strokeOpacity="0.5" strokeWidth="1.2">
                    {Array.from({ length: 12 }, (_, i) => (
                        <line
                            key={i}
                            x1="0"
                            y1="-72"
                            x2="0"
                            y2={i % 3 === 0 ? -79 : -76}
                            transform={`rotate(${i * 30})`}
                        />
                    ))}
                </g>
            </g>
            <circle cx="100" cy="72" r="46" fill={colors.dark} fillOpacity="0.45" />
            <g transform="translate(100 72) scale(1.08)" filter={`url(#${uid}-shadow)`}>
                {GLYPHS[glyph](paint)}
            </g>
            <rect width="200" height="150" fill={`url(#${uid}-vignette)`} />
        </svg>
    );
}
