import type { CardFinish } from '../types/mtg';

export interface SleeveOption {
    id: string;
    name: string;
    subtitle: string;
    bg: string;
    border: string;
    accent: string;
}

export interface PlaymatOption {
    id: string;
    name: string;
    subtitle: string;
    /** The cloth under the print. */
    base: string;
    /** The colour of the printed zone lines and labels. */
    ink: string;
    /** The table hologram drawn over the mat: field frames, seam and sigil. */
    glow: string;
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
}

export const SLEEVE_OPTIONS: SleeveOption[] = [
    {
        id: 'mana-halo',
        name: 'Mana Halo',
        subtitle: 'Five mana orbs under a gold ring',
        bg: 'linear-gradient(145deg, #101624 0%, #172034 50%, #0b0f19 100%)',
        border: '#4f9c7f',
        accent: '#ecd19c',
    },
    {
        id: 'obsidian-dragon',
        name: 'Dragonscale',
        subtitle: 'Wings spread over ember light',
        bg: 'linear-gradient(155deg, #1b0f13 0%, #2a141a 55%, #0e080a 100%)',
        border: '#a84432',
        accent: '#e08979',
    },
    {
        id: 'arcane-gold',
        name: 'Gilded Ebony',
        subtitle: 'Gold sun ornament on ebony',
        bg: 'linear-gradient(150deg, #19150d 0%, #282012 50%, #0e0b06 100%)',
        border: '#bfa054',
        accent: '#e4cf93',
    },
    {
        id: 'nebula-aurora',
        name: 'Astral Slate',
        subtitle: 'Crescent moon and a ringed planet',
        bg: 'linear-gradient(145deg, #151726 0%, #1c2238 48%, #0d1220 100%)',
        border: '#5a7fa3',
        accent: '#9cc1df',
    },
    {
        id: 'kintsugi-onyx',
        name: 'Onyx Kintsugi',
        subtitle: 'Cracked ring mended with gold seams',
        bg: 'linear-gradient(145deg, #121316 0%, #1c1e23 50%, #0a0b0d 100%)',
        border: '#b59348',
        accent: '#dfd09f',
    },
    {
        id: 'emerald-runes',
        name: 'Sylvan Runes',
        subtitle: 'Pine tree inside a ring of runes',
        bg: 'linear-gradient(145deg, #0b1913 0%, #132a20 50%, #07110d 100%)',
        border: '#3d7d59',
        accent: '#96c9a8',
    },
    {
        id: 'prismatic-diamond',
        name: 'Pewter Facet',
        subtitle: 'A cut gem in pewter light',
        bg: 'linear-gradient(135deg, #1c2028 0%, #272d38 45%, #161c26 100%)',
        border: '#7c868e',
        accent: '#c4cdd4',
    },
    {
        id: 'crimson-velvet',
        name: 'Crimson Velvet',
        subtitle: 'Heraldic rose on burgundy velvet',
        bg: 'linear-gradient(145deg, #230d14 0%, #38131f 50%, #14070b 100%)',
        border: '#9f3b4d',
        accent: '#d89aa5',
    },
    {
        id: 'izzet-foundry',
        name: 'Izzet Foundry',
        subtitle: 'Cobalt steel & burnished copper filigree',
        bg: 'linear-gradient(145deg, #0d1a2e 0%, #182c47 52%, #1c1216 100%)',
        border: '#4fa3d1',
        accent: '#e08963',
    },
    {
        id: 'phyrexian-oil',
        name: 'Phyrexian Lacquer',
        subtitle: 'Pitch-black oil with bone-silver trim',
        bg: 'linear-gradient(155deg, #09090b 0%, #16161c 50%, #050507 100%)',
        border: '#8f96a3',
        accent: '#e2e6ed',
    },
    {
        id: 'blood-moon',
        name: 'Blood Moon',
        subtitle: 'Charcoal obsidian & crimson eclipse',
        bg: 'linear-gradient(150deg, #170b0d 0%, #2b1116 48%, #0b0607 100%)',
        border: '#c84b3e',
        accent: '#f0b8a8',
    },
];

// Ids are stored in user profiles and decks, so they stay as they were; only the names and cloth changed.
export const PLAYMAT_OPTIONS: PlaymatOption[] = [
    {
        id: 'obsidian-aether',
        name: 'Black Weave',
        subtitle: 'Woven black cloth with an eight-point seal',
        base: '#16181b',
        ink: '#d9d3c1',
        glow: '#f2c46d',
    },
    {
        id: 'astral-nebula',
        name: 'Navy Felt',
        subtitle: 'Night felt with a star chart',
        base: '#162a41',
        ink: '#c5d6e8',
        glow: '#6fc3ff',
    },
    {
        id: 'emerald-sanctum',
        name: 'Baize Green',
        subtitle: 'Card-room baize with a rosette',
        base: '#1d3a2c',
        ink: '#e0d9bd',
        glow: '#7be0a0',
    },
    {
        id: 'molten-forge',
        name: 'Graphite',
        subtitle: 'Blueprint grid with a cog',
        base: '#2d3238',
        ink: '#d5dae0',
        glow: '#8fd8ff',
    },
    {
        id: 'azorius-marble',
        name: 'Oxblood',
        subtitle: 'Damask cloth with a heraldic seal',
        base: '#3c1c21',
        ink: '#e4c995',
        glow: '#ff8a5c',
    },
    {
        id: 'velvet-void',
        name: 'Teal Felt',
        subtitle: 'Moonlit sea with rolling waves',
        base: '#174444',
        ink: '#c9e3da',
        glow: '#5ff0d8',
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
    { id: 'dragon', label: 'Dragon wing' },
    { id: 'lotus', label: 'Lotus' },
    { id: 'crown', label: 'Crown' },
    { id: 'flame', label: 'Flame' },
    { id: 'crystal', label: 'Gem' },
    { id: 'skull', label: 'Skull' },
    { id: 'leaf', label: 'Leaf' },
    { id: 'bolt', label: 'Bolt' },
    { id: 'moon', label: 'Moon' },
    { id: 'sword', label: 'Blade' },
];

export const AVATAR_COLORS = ['#d9b26a', '#10b981', '#0ea5e9', '#3b82f6', '#14b8a6', '#f59e0b', '#ef4444', '#94a3b8'];

export function getSleeve(id?: string | null): SleeveOption {
    return SLEEVE_OPTIONS.find((s) => s.id === id) ?? SLEEVE_OPTIONS[0];
}

export function getPlaymat(id?: string | null): PlaymatOption {
    return PLAYMAT_OPTIONS.find((p) => p.id === id) ?? PLAYMAT_OPTIONS[0];
}

export function getAvatar(id?: string | null): AvatarOption {
    return AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
}
