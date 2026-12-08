import type { CardView } from '../../../types/match';

/** Mana colours as the prototype draws them. */
export const MANA_HEX: Record<string, string> = {
    W: '#f6ecc4',
    U: '#4fa3ff',
    B: '#a98bc4',
    R: '#ff5a3d',
    G: '#3fd08a',
    C: '#c4cad6',
};

const ORDER = ['W', 'U', 'B', 'R', 'G'];
const BASIC_TYPES: [string, string][] = [
    ['plains', 'W'],
    ['island', 'U'],
    ['swamp', 'B'],
    ['mountain', 'R'],
    ['forest', 'G'],
];

/**
 * The colours a card's border shows. A land has no colour, so it shows the mana it makes: its basic land types, or the
 * coloured symbols its rules text adds. This only decorates the frame; it decides nothing.
 */
export function frameColors(card: CardView): string[] {
    if (card.colors) {
        const listed = card.colors
            .split(',')
            .map((c) => c.trim())
            .filter((c) => c in MANA_HEX && c !== 'C');
        if (listed.length > 0) return sortColors(listed);
    }
    const type = card.type_line.toLowerCase();
    if (type.includes('land')) {
        const basic = BASIC_TYPES.filter(([name]) => type.includes(name)).map(([, c]) => c);
        if (basic.length > 0) return sortColors(basic);
        const made = [...(card.oracle_text ?? '').matchAll(/\{([WUBRG])\}/g)].map((m) => m[1]);
        if (made.length > 0) return sortColors([...new Set(made)]);
    }
    return ['C'];
}

function sortColors(colors: string[]): string[] {
    return [...new Set(colors)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
}

/** The three border stops of the prototype's colorVars(): one colour fills all three, two split, three each get one. */
export function frameVars(colors: string[]): Record<string, string> {
    const hex = colors.slice(0, 3).map((c) => MANA_HEX[c] ?? MANA_HEX.C);
    // Four or five colours read as gold, the way multicolour cards are framed.
    const [a, b = a, d = b] = colors.length > 3 ? ['#f2c46d'] : hex;
    return { '--b1': a, '--b2': b, '--b3': d };
}
