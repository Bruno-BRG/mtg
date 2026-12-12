import type { CSSProperties } from 'react';

/** Mana colours as flat dots, the look of the app screens (docs/design/table-prototype). */
const MANA_COLOR: Record<string, string> = {
    W: '#f6ecc4',
    U: '#4fa3ff',
    B: '#a98bc4',
    R: '#ff5a3d',
    G: '#3fd08a',
    C: '#c4cad6',
};

/** The colour letters of an identity, either "W,U" or "WU". */
function identityLetters(identity: string): string[] {
    return (identity.includes(',') ? identity.split(',') : identity.split(''))
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
}

/** A colour identity as dots. No colours shows one colourless dot. */
export function SxPips({ identity }: { identity: string }) {
    const colors = identityLetters(identity);
    const dots = colors.length > 0 ? colors : ['C'];
    return (
        <span className="sx-pips">
            {dots.map((c, i) => (
                <i key={`${c}-${i}`} style={{ background: MANA_COLOR[c] ?? MANA_COLOR.C }} />
            ))}
        </span>
    );
}

/** The colour frame of a whole card (the `ring` class reads these three variables). */
export function ringStyle(identity: string): CSSProperties {
    const colors = identityLetters(identity).map((c) => MANA_COLOR[c] ?? MANA_COLOR.C);
    const [a = MANA_COLOR.C, b = a, d = b] = colors;
    return { '--b1': a, '--b2': b, '--b3': d } as CSSProperties;
}
