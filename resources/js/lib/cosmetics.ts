import type { CardFinish } from '../types/mtg';

export interface SleeveOption {
    id: string;
    name: string;
    subtitle: string;
    bg: string;
    border: string;
    accent: string;
    pattern: 'halo' | 'dragon' | 'kintsugi' | 'nebula' | 'runes' | 'diamond' | 'velvet' | 'gold';
}

export interface PlaymatOption {
    id: string;
    name: string;
    subtitle: string;
    surfaceClass: string;
    accentHex: string;
    gridColor: string;
}

export interface FinishOption {
    id: CardFinish;
    name: string;
    badge: string;
    description: string;
}

export interface AvatarOption {
    id: string;
    label: string;
    glyph: string;
}

export const SLEEVE_OPTIONS: SleeveOption[] = [
    {
        id: 'mana-halo',
        name: 'Mana Halo',
        subtitle: 'Classic arcane ring with muted emerald inlay',
        bg: 'linear-gradient(145deg, #101624 0%, #172034 50%, #0b0f19 100%)',
        border: '#4f9c7f',
        accent: '#ecd19c',
        pattern: 'halo',
    },
    {
        id: 'obsidian-dragon',
        name: 'Dragonscale',
        subtitle: 'Forged obsidian linen with brushed crimson trim',
        bg: 'linear-gradient(155deg, #1b0f13 0%, #2a141a 55%, #0e080a 100%)',
        border: '#a84432',
        accent: '#e08979',
        pattern: 'dragon',
    },
    {
        id: 'arcane-gold',
        name: 'Gilded Ebony',
        subtitle: 'Antique gold filigree over dark ebony weave',
        bg: 'linear-gradient(150deg, #19150d 0%, #282012 50%, #0e0b06 100%)',
        border: '#bfa054',
        accent: '#e4cf93',
        pattern: 'gold',
    },
    {
        id: 'nebula-aurora',
        name: 'Astral Slate',
        subtitle: 'Deep twilight indigo with muted silver-blue foil',
        bg: 'linear-gradient(145deg, #151726 0%, #1c2238 48%, #0d1220 100%)',
        border: '#5a7fa3',
        accent: '#9cc1df',
        pattern: 'nebula',
    },
    {
        id: 'kintsugi-onyx',
        name: 'Onyx Kintsugi',
        subtitle: 'Brushed bronze seams across matte black stoneware',
        bg: 'linear-gradient(145deg, #121316 0%, #1c1e23 50%, #0a0b0d 100%)',
        border: '#b59348',
        accent: '#dfd09f',
        pattern: 'kintsugi',
    },
    {
        id: 'emerald-runes',
        name: 'Sylvan Runes',
        subtitle: 'Elvish sigils stamped in deep forest pine',
        bg: 'linear-gradient(145deg, #0b1913 0%, #132a20 50%, #07110d 100%)',
        border: '#3d7d59',
        accent: '#96c9a8',
        pattern: 'runes',
    },
    {
        id: 'prismatic-diamond',
        name: 'Pewter Facet',
        subtitle: 'Brushed steel-pewter linen with cool alloy crest',
        bg: 'linear-gradient(135deg, #1c2028 0%, #272d38 45%, #161c26 100%)',
        border: '#7c868e',
        accent: '#c4cdd4',
        pattern: 'diamond',
    },
    {
        id: 'crimson-velvet',
        name: 'Crimson Velvet',
        subtitle: 'Tournament burgundy cloth with antique rose ink',
        bg: 'linear-gradient(145deg, #230d14 0%, #38131f 50%, #14070b 100%)',
        border: '#9f3b4d',
        accent: '#d89aa5',
        pattern: 'velvet',
    },
];

export const PLAYMAT_OPTIONS: PlaymatOption[] = [
    {
        id: 'obsidian-aether',
        name: 'Obsidian Carbon',
        subtitle: 'Deep carbon black surface with subtle slate grid lines',
        surfaceClass:
            'bg-[radial-gradient(ellipse_at_center,_rgba(30,41,59,0.22),_transparent_70%),linear-gradient(180deg,_#0a0e14_0%,_#06090e_100%)]',
        accentHex: '#1e293b',
        gridColor: 'rgba(30, 41, 59, 0.35)',
    },
    {
        id: 'astral-nebula',
        name: 'Abyssal Cerulean',
        subtitle: 'Deep navy-black tabletop with crisp cerulean accents',
        surfaceClass:
            'bg-[radial-gradient(ellipse_at_center,_rgba(2,132,199,0.14),_transparent_70%),linear-gradient(180deg,_#08111d_0%,_#050b14_100%)]',
        accentHex: '#0284c7',
        gridColor: 'rgba(2, 132, 199, 0.14)',
    },
    {
        id: 'emerald-sanctum',
        name: 'Emerald Sanctum',
        subtitle: 'Deep black-green tabletop with crisp emerald grid lines',
        surfaceClass:
            'bg-[radial-gradient(ellipse_at_center,_rgba(16,185,129,0.14),_transparent_72%),linear-gradient(180deg,_#071410_0%,_#040c09_100%)]',
        accentHex: '#10b981',
        gridColor: 'rgba(16, 185, 129, 0.15)',
    },
    {
        id: 'molten-forge',
        name: 'Dark Slate',
        subtitle: 'Crisp dark slate surface with sky-blue architectural lines',
        surfaceClass:
            'bg-[radial-gradient(ellipse_at_center,_rgba(56,189,248,0.11),_transparent_72%),linear-gradient(180deg,_#0f141b_0%,_#090d12_100%)]',
        accentHex: '#38bdf8',
        gridColor: 'rgba(56, 189, 248, 0.13)',
    },
    {
        id: 'azorius-marble',
        name: 'Arctic Midnight',
        subtitle: 'Steel blue-black tabletop with crisp arctic-blue trim',
        surfaceClass:
            'bg-[radial-gradient(ellipse_at_center,_rgba(96,165,250,0.12),_transparent_70%),linear-gradient(180deg,_#0b1320_0%,_#070c15_100%)]',
        accentHex: '#60a5fa',
        gridColor: 'rgba(96, 165, 250, 0.13)',
    },
    {
        id: 'velvet-void',
        name: 'Teal Horizon',
        subtitle: 'Deep petrol-teal tabletop with sharp teal grid lines',
        surfaceClass:
            'bg-[radial-gradient(ellipse_at_center,_rgba(20,184,166,0.14),_transparent_72%),linear-gradient(180deg,_#071316_0%,_#040b0d_100%)]',
        accentHex: '#14b8a6',
        gridColor: 'rgba(20, 184, 166, 0.14)',
    },
];

export const FINISH_OPTIONS: FinishOption[] = [
    { id: 'standard', name: 'Standard', badge: 'STD', description: 'Classic matte printed proxy finish' },
    { id: 'foil', name: 'Holo Foil', badge: 'FOIL', description: 'Dynamic rainbow holographic sheen' },
    { id: 'gilded', name: 'Gilded', badge: 'GOLD', description: 'Liquid antique gold frame accents' },
    { id: 'prismatic', name: 'Prismatic', badge: 'PRISM', description: 'Multicolor crystalline refraction' },
    { id: 'ghost', name: 'Ghost Foil', badge: 'GHOST', description: 'Animated spectral mist luster' },
    { id: 'nebula', name: 'Nebula', badge: 'NEBULA', description: 'Deep astral shimmer across the card' },
    { id: 'borderless', name: 'Full-Art', badge: 'FULL', description: 'Expanded art with minimal side borders' },
];

export const AVATAR_OPTIONS: AvatarOption[] = [
    { id: 'dragon', label: 'Elder Dragon', glyph: '🐉' },
    { id: 'lotus', label: 'Arcane Lotus', glyph: '🪷' },
    { id: 'crown', label: 'Royal Crown', glyph: '👑' },
    { id: 'flame', label: 'Pyromancer Flame', glyph: '🔥' },
    { id: 'crystal', label: 'Mana Crystal', glyph: '💎' },
    { id: 'skull', label: 'Necromancer', glyph: '💀' },
    { id: 'leaf', label: 'Sylvan Warden', glyph: '🌿' },
    { id: 'bolt', label: 'Stormcaller Bolt', glyph: '⚡' },
    { id: 'moon', label: 'Silver Moon', glyph: '🌙' },
    { id: 'sword', label: 'Mythic Blade', glyph: '⚔️' },
];

export const AVATAR_COLORS = [
    '#10b981',
    '#0ea5e9',
    '#3b82f6',
    '#14b8a6',
    '#6366f1',
    '#f59e0b',
    '#ef4444',
    '#94a3b8',
];

export function getSleeve(id?: string | null): SleeveOption {
    return SLEEVE_OPTIONS.find((s) => s.id === id) ?? SLEEVE_OPTIONS[0];
}

export function getPlaymat(id?: string | null): PlaymatOption {
    return PLAYMAT_OPTIONS.find((p) => p.id === id) ?? PLAYMAT_OPTIONS[0];
}

export function getAvatar(id?: string | null): AvatarOption {
    return AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
}
