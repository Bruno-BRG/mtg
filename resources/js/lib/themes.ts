import { t } from './i18n';

export interface CommanderTheme {
    id: string;
    name: string;
    subtitle: string;
    swatch: [string, string];
    vars: Record<string, string>;
}

const STORAGE_KEY = 'manaforge:theme';

/**
 * Commander themes keep the dark obsidian/slate surfaces neutral and high-contrast,
 * changing only the metallic accent, highlight borders, and secondary rune tone.
 */
export const COMMANDER_THEMES: CommanderTheme[] = [
    {
        id: 'arcana',
        name: t('Arcana Gold'),
        subtitle: t('Antique Brass & Obsidian'),
        swatch: ['#f2c46d', '#a98543'],
        vars: {
            '--color-gold': '#f2c46d',
            '--color-gold-soft': '#ffe2a3',
            '--color-gold-deep': '#a98543',
            '--color-gold-dim': 'rgba(242, 196, 109, 0.12)',
            '--color-gold-ink': '#1f1505',
            '--theme-accent-2': '#a98543',
        },
    },
    {
        id: 'izzet',
        name: t('Izzet · Tony Stark'),
        subtitle: t('Arc-Blue & Crimson Highlights'),
        swatch: ['#4fa3d1', '#c84b3e'],
        vars: {
            '--color-gold': '#5bb2e0',
            '--color-gold-soft': '#c2e4f7',
            '--color-gold-deep': '#2b769e',
            '--color-gold-dim': 'rgba(91, 178, 224, 0.12)',
            '--color-gold-ink': '#07131c',
            '--theme-accent-2': '#c84b3e',
        },
    },
    {
        id: 'golgari',
        name: t('Golgari · Meren'),
        subtitle: t('Forest Jade & Burnished Bone'),
        swatch: ['#52b788', '#b7a97a'],
        vars: {
            '--color-gold': '#5ec293',
            '--color-gold-soft': '#c7eedb',
            '--color-gold-deep': '#2d7a58',
            '--color-gold-dim': 'rgba(94, 194, 147, 0.12)',
            '--color-gold-ink': '#06140e',
            '--theme-accent-2': '#b7a97a',
        },
    },
    {
        id: 'rakdos',
        name: t('Rakdos · Hellfire'),
        subtitle: t('Burnished Ember & Crimson'),
        swatch: ['#d96b43', '#9e2a2b'],
        vars: {
            '--color-gold': '#e07a52',
            '--color-gold-soft': '#f7cfc0',
            '--color-gold-deep': '#9e4323',
            '--color-gold-dim': 'rgba(224, 122, 82, 0.12)',
            '--color-gold-ink': '#170a07',
            '--theme-accent-2': '#9e2a2b',
        },
    },
    {
        id: 'azorius',
        name: t('Azorius · Teferi'),
        subtitle: t('Sapphire & Parchment Silver'),
        swatch: ['#7c8fd6', '#cbd5e1'],
        vars: {
            '--color-gold': '#8b9ee0',
            '--color-gold-soft': '#dce3fa',
            '--color-gold-deep': '#4b5ea6',
            '--color-gold-dim': 'rgba(139, 158, 224, 0.12)',
            '--color-gold-ink': '#0a0d1a',
            '--theme-accent-2': '#cbd5e1',
        },
    },
    {
        id: 'obsidian',
        name: t('Obsidian Black'),
        subtitle: t('Pure Black & Classic Gold'),
        swatch: ['#070709', '#d9b26a'],
        vars: {
            '--color-void': '#070709',
            '--color-surface-1': '#101013',
            '--color-surface-2': '#17171c',
            '--color-surface-3': '#202026',
            '--color-line': '#26262e',
            '--color-line-strong': '#383844',
            // The app screens read their surfaces through these, so the black reaches them too.
            '--theme-void': '#000000',
            '--theme-surface-1': '#08080a',
            '--theme-surface-2': '#0f0f12',
            '--theme-surface-3': '#1c1c22',
            '--theme-line': '#22222a',
            '--theme-line-strong': '#34343e',
            '--color-gold': '#d9b26a',
            '--color-gold-soft': '#f0d7a2',
            '--color-gold-deep': '#9c7838',
            '--color-gold-dim': 'rgba(217, 178, 106, 0.12)',
            '--color-gold-ink': '#17120a',
            '--theme-accent-2': '#8c6b32',
        },
    },
    {
        id: 'simic',
        name: t('Simic · Kinnan'),
        subtitle: t('Deep Teal & Seafoam'),
        swatch: ['#3aa8a8', '#52b788'],
        vars: {
            '--color-gold': '#46b8b8',
            '--color-gold-soft': '#bfeaea',
            '--color-gold-deep': '#237575',
            '--color-gold-dim': 'rgba(70, 184, 184, 0.12)',
            '--color-gold-ink': '#061414',
            '--theme-accent-2': '#52b788',
        },
    },
];

export function getSavedThemeId(): string {
    try {
        return localStorage.getItem(STORAGE_KEY) || 'arcana';
    } catch {
        return 'arcana';
    }
}

export function applyTheme(id: string): void {
    const theme = COMMANDER_THEMES.find((t) => t.id === id) ?? COMMANDER_THEMES[0];
    const root = document.documentElement;
    // Ensure neutral dark surfaces stay crisp and never get tinted monochrome.
    root.style.removeProperty('--color-void');
    root.style.removeProperty('--color-surface-1');
    root.style.removeProperty('--color-surface-2');
    root.style.removeProperty('--color-surface-3');
    root.style.removeProperty('--color-line');
    root.style.removeProperty('--color-line-strong');
    for (const name of ['void', 'surface-1', 'surface-2', 'surface-3', 'line', 'line-strong']) {
        root.style.removeProperty(`--theme-${name}`);
    }
    for (const [prop, value] of Object.entries(theme.vars)) {
        root.style.setProperty(prop, value);
    }
    try {
        localStorage.setItem(STORAGE_KEY, theme.id);
    } catch {
        // Ignore storage errors
    }
}
