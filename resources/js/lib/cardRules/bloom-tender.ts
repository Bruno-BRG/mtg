import type { ManaColor, ManaPool } from '../../components/tabletop/ManaPoolBar';

/**
 * Bloom Tender — {1}{G}, Creature — Elf Druid (Oracle):
 * "{T}: For each color among permanents you control, add one mana of that color."
 *
 * This module owns the pure rules for that ability: which colors are actually
 * present among controlled permanents and the exact mana the ability adds.
 *
 * Contract for callers (human seat and bot seats alike):
 * - Pass the current battlefield permanents controlled by the activating
 *   player. The source's own colors are always folded in, so the source may
 *   appear in the list or be passed only as `source`. The source is green
 *   unless an effect says otherwise, so a normal board always yields {G}.
 * - Pass each permanent's effective colors (the `colors` field on `Card`),
 *   never its color identity. Colorless permanents pass `""` or `[]`.
 * - Tokens are permanents and count. Colorless lands, artifacts and Eldrazi
 *   add no colors. Devoid and face-down permanents should be passed as empty.
 *
 * Not modeled here: layer/continuous effects that change a permanent's colors
 * or abilities (the caller must supply the effective colors), ability removal,
 * copies, and timing beyond tapped/summoning-sick. This module neither taps
 * nor mutates anything; callers apply the tap after a legal activation.
 */

/** Bloom Tender can only add the five colored mana types, never colorless. */
export type BloomTenderManaColor = Exclude<ManaColor, 'C'>;

export const BLOOM_TENDER_COLORS: readonly BloomTenderManaColor[] = ['W', 'U', 'B', 'R', 'G'];

const BLOOM_TENDER_COLOR_SET: ReadonlySet<string> = new Set(BLOOM_TENDER_COLORS);

/** The minimum a caller must expose about one permanent on the battlefield. */
export interface ControlledPermanent {
    /**
     * Effective colors as Scryfall color codes: `"G"`, `"W,U"`, `"WU"`, or an
     * array such as `["W", "U"]`. This is the card's color, not its color
     * identity. Empty means colorless.
     */
    colors: string | readonly string[];
}

export interface BloomTenderSource extends ControlledPermanent {
    name: string;
    tapped?: boolean;
    /**
     * True when the caller determined the creature has summoning sickness.
     * The caller should already account for Haste; this module does not know
     * about keyword-granting effects.
     */
    summoningSick?: boolean;
}

export interface BloomTenderActivationInput {
    source: BloomTenderSource;
    /**
     * Every permanent the activating player controls. Including `source` is
     * harmless; duplicate colors collapse to a single mana.
     */
    permanents: readonly ControlledPermanent[];
}

export type BloomTenderActivation =
    | { legal: true; colors: BloomTenderManaColor[]; mana: Partial<ManaPool> }
    | { legal: false; reason: string };

function colorTokens(colors: string | readonly string[]): string[] {
    const values = typeof colors === 'string' ? [colors] : colors;
    const tokens: string[] = [];

    for (const value of values) {
        if (typeof value !== 'string') continue;
        for (const token of value.split(/[^A-Za-z]+/)) {
            if (token.length > 0) tokens.push(token.toUpperCase());
        }
    }

    return tokens;
}

/**
 * Normalizes one permanent's colors into the canonical W, U, B, R, G order,
 * dropping duplicates and anything that is not a colored mana code.
 *
 * A multi-letter token is only accepted when every letter is a color code, so
 * `"WU"` works while a full name such as `"GREEN"` is ignored rather than
 * misread as G and R.
 */
export function normalizePermanentColors(colors: string | readonly string[]): BloomTenderManaColor[] {
    const found = new Set<BloomTenderManaColor>();

    for (const token of colorTokens(colors)) {
        const letters = token.split('');
        if (!letters.every((letter) => BLOOM_TENDER_COLOR_SET.has(letter))) continue;
        for (const letter of letters) found.add(letter as BloomTenderManaColor);
    }

    return BLOOM_TENDER_COLORS.filter((color) => found.has(color));
}

/** Distinct colors among the given controlled permanents, in W, U, B, R, G order. */
export function getBloomTenderColors(permanents: readonly ControlledPermanent[]): BloomTenderManaColor[] {
    const found = new Set<BloomTenderManaColor>();

    for (const permanent of permanents) {
        for (const color of normalizePermanentColors(permanent.colors)) {
            found.add(color);
        }
    }

    return BLOOM_TENDER_COLORS.filter((color) => found.has(color));
}

function manaFromColors(colors: readonly BloomTenderManaColor[]): Partial<ManaPool> {
    const mana: Partial<ManaPool> = {};

    for (const color of colors) {
        mana[color] = 1;
    }

    return mana;
}

/**
 * Exact mana Bloom Tender's tap ability adds: one mana per distinct color
 * among the controlled permanents, with no colorless mana and no phantom
 * colors. A board with no colored permanents yields `{}`.
 */
export function getBloomTenderMana(permanents: readonly ControlledPermanent[]): Partial<ManaPool> {
    return manaFromColors(getBloomTenderColors(permanents));
}

/** Number of mana the tap ability adds, equal to the number of distinct colors. */
export function getBloomTenderManaTotal(permanents: readonly ControlledPermanent[]): number {
    return getBloomTenderColors(permanents).length;
}

export function isBloomTender(card: { name?: string | null }): boolean {
    return (card.name ?? '').trim().toLowerCase() === 'bloom tender';
}

/** Matches the printed distinct-color wording, independent of the card name. */
export function hasBloomTenderAbility(card: { oracle_text?: string | null }): boolean {
    const oracle = card.oracle_text ?? '';
    return /for each color among permanents you control,\s*add one mana of that color/i.test(oracle);
}

/**
 * Legal activation check plus the exact output, so a human or bot caller can
 * share the same decision. A tap with no colored permanents is still a legal
 * activation (the tap cost is paid and the effect adds nothing).
 */
export function canActivateBloomTender(input: BloomTenderActivationInput): BloomTenderActivation {
    const { source, permanents } = input;

    if (!isBloomTender(source)) {
        return { legal: false, reason: 'Only Bloom Tender has this mana ability.' };
    }

    if (source.tapped) {
        return { legal: false, reason: 'Bloom Tender is already tapped.' };
    }

    if (source.summoningSick) {
        return {
            legal: false,
            reason: 'Summoning sickness prevents Bloom Tender from using its {T} ability.',
        };
    }

    // The source is itself a permanent the player controls; always count its
    // colors even if the caller forgot to include it in `permanents`.
    const colors = getBloomTenderColors([...permanents, source]);

    return { legal: true, colors, mana: manaFromColors(colors) };
}
