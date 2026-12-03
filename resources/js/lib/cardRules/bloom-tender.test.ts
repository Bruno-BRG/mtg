import test from 'node:test';
import assert from 'node:assert/strict';

import type { ControlledPermanent } from './bloom-tender';

/*
 * The test runs under Node's native TypeScript type stripping, which requires
 * an explicit `.ts` extension on the relative import. A non-literal specifier
 * keeps `tsc --noEmit` happy (the project does not enable
 * `allowImportingTsExtensions`), while the type-only imports above and the
 * cast below keep the module typed.
 */
const runtimeSpecifier: string = './bloom-tender.ts';
const {
    BLOOM_TENDER_COLORS,
    canActivateBloomTender,
    getBloomTenderColors,
    getBloomTenderMana,
    getBloomTenderManaTotal,
    hasBloomTenderAbility,
    isBloomTender,
    normalizePermanentColors,
} = (await import(runtimeSpecifier)) as typeof import('./bloom-tender');

function permanent(colors: string | readonly string[]): ControlledPermanent {
    return { colors };
}

void test('identifies Bloom Tender by its exact card name', () => {
    assert.equal(isBloomTender({ name: 'Bloom Tender' }), true);
    assert.equal(isBloomTender({ name: '  bloom tender  ' }), true);
    assert.equal(isBloomTender({ name: 'Bloom Tender Clone' }), false);
    assert.equal(isBloomTender({ name: 'Llanowar Elves' }), false);
    assert.equal(isBloomTender({ name: null }), false);
});

void test('recognizes the distinct-color wording and rejects other tap abilities', () => {
    const oracle = 'Vivid — {T}: For each color among permanents you control, add one mana of that color.';

    assert.equal(hasBloomTenderAbility({ oracle_text: oracle }), true);
    assert.equal(hasBloomTenderAbility({ oracle_text: '{T}: Add {G}.' }), false);
    assert.equal(hasBloomTenderAbility({ oracle_text: '' }), false);
    assert.equal(BLOOM_TENDER_COLORS.length, 5);
    assert.equal((BLOOM_TENDER_COLORS as readonly string[]).includes('C'), false);
});

void test('counts each distinct color once across controlled permanents', () => {
    const permanents = [
        permanent('G'), // Bloom Tender itself
        permanent('W,U'), // one multicolor permanent contributes both colors
        permanent(''), // colorless land
        permanent('G,R'), // another green permanent adds nothing new
        permanent(['G', 'R']),
    ];

    assert.deepEqual(getBloomTenderColors(permanents), ['W', 'U', 'R', 'G']);
    assert.deepEqual(getBloomTenderMana(permanents), { W: 1, U: 1, R: 1, G: 1 });
    assert.equal(getBloomTenderManaTotal(permanents), 4);
});

void test('produces exactly one mana per color, never colorless and never extra', () => {
    const mana = getBloomTenderMana([permanent('W,U,B,R,G,C')]);

    assert.deepEqual(mana, { W: 1, U: 1, B: 1, R: 1, G: 1 });
    assert.deepEqual(Object.keys(mana).sort(), ['B', 'G', 'R', 'U', 'W']);
    assert.equal('C' in mana, false);
    assert.equal(getBloomTenderManaTotal([permanent('W,U,B,R,G,C')]), 5);
});

void test('a board with a single green Bloom Tender yields exactly {G: 1}', () => {
    const sourcePermanent = { name: 'Bloom Tender', colors: 'G' };

    assert.deepEqual(getBloomTenderMana([sourcePermanent]), { G: 1 });
    assert.deepEqual(getBloomTenderMana([permanent('G')]), { G: 1 });
    assert.deepEqual(getBloomTenderColors([permanent('G')]), ['G']);
});

void test('normalizes Scryfall color codes but ignores color identity', () => {
    assert.deepEqual(normalizePermanentColors('g, r'), ['R', 'G']);
    assert.deepEqual(normalizePermanentColors(['W', 'U']), ['W', 'U']);
    assert.deepEqual(normalizePermanentColors('WU'), ['W', 'U']);
    assert.deepEqual(normalizePermanentColors(''), []);
    assert.deepEqual(normalizePermanentColors([]), []);
    assert.deepEqual(normalizePermanentColors('C'), []);
    // Full color names are not Scryfall codes and must not be misread as G/R.
    assert.deepEqual(normalizePermanentColors('GREEN'), []);

    const signet = { colors: '', color_identity: 'G,R' };
    assert.deepEqual(getBloomTenderColors([signet]), []);
    assert.deepEqual(getBloomTenderMana([signet]), {});
});

void test('token and multicolor permanents count; colorless permanents do not', () => {
    // Tokens are permanents, so a colored token contributes its colors.
    const board = [permanent('B,U'), permanent('C'), permanent('')];
    assert.deepEqual(getBloomTenderColors(board), ['U', 'B']);
});

void test('no controlled colored permanents means no mana', () => {
    assert.deepEqual(getBloomTenderColors([]), []);
    assert.deepEqual(getBloomTenderMana([]), {});
    assert.equal(getBloomTenderManaTotal([]), 0);
});

void test('cannot add colors that no controlled permanent has', () => {
    const greenOnly = getBloomTenderMana([permanent('G')]);

    assert.deepEqual(Object.keys(greenOnly), ['G']);
    assert.equal('W' in greenOnly, false);
    assert.equal('U' in greenOnly, false);
    assert.equal('B' in greenOnly, false);
    assert.equal('R' in greenOnly, false);
});

void test('rejects activating a source that is not Bloom Tender', () => {
    const llanowar = {
        name: 'Llanowar Elves',
        colors: 'G',
        tapped: false,
        summoningSick: false,
    };

    const result = canActivateBloomTender({
        source: llanowar,
        permanents: [llanowar],
    });

    assert.equal(result.legal, false);
    if (!result.legal) assert.match(result.reason, /Bloom Tender/i);
});

void test('rejects tapping an already tapped Bloom Tender', () => {
    const source = { name: 'Bloom Tender', colors: 'G', tapped: true };

    const result = canActivateBloomTender({ source, permanents: [source] });

    assert.equal(result.legal, false);
    if (!result.legal) assert.match(result.reason, /already tapped/i);
});

void test('rejects a summoning-sick Bloom Tender', () => {
    const source = {
        name: 'Bloom Tender',
        colors: 'G',
        tapped: false,
        summoningSick: true,
    };

    const result = canActivateBloomTender({ source, permanents: [source] });

    assert.equal(result.legal, false);
    if (!result.legal) assert.match(result.reason, /summoning sickness/i);
});

void test('always counts the source even when it is omitted from the permanents list', () => {
    const source = {
        name: 'Bloom Tender',
        colors: 'G',
        tapped: false,
        summoningSick: false,
    };

    const omitted = canActivateBloomTender({ source, permanents: [] });
    const included = canActivateBloomTender({ source, permanents: [source] });

    assert.equal(omitted.legal, true);
    assert.equal(included.legal, true);
    if (!omitted.legal) assert.fail('expected a legal activation');
    if (!included.legal) assert.fail('expected a legal activation');

    assert.deepEqual(omitted.mana, { G: 1 });
    assert.deepEqual(included.mana, { G: 1 });
});

void test('legal activation returns the exact distinct-color output', () => {
    const source = {
        name: 'Bloom Tender',
        colors: 'G',
        tapped: false,
        summoningSick: false,
    };

    const result = canActivateBloomTender({
        source,
        permanents: [source, permanent('W,U'), permanent(''), permanent('G')],
    });

    assert.equal(result.legal, true);
    if (!result.legal) assert.fail('expected a legal activation');

    assert.deepEqual(result.colors, ['W', 'U', 'G']);
    assert.deepEqual(result.mana, { W: 1, U: 1, G: 1 });
});

void test('a legal tap with no colored permanents adds nothing', () => {
    const source = {
        name: 'Bloom Tender',
        colors: '', // e.g. a continuous effect removed its colors
        tapped: false,
        summoningSick: false,
    };

    const result = canActivateBloomTender({
        source,
        permanents: [source, permanent('C'), permanent('')],
    });

    assert.equal(result.legal, true);
    if (!result.legal) assert.fail('expected a legal activation');

    assert.deepEqual(result.colors, []);
    assert.deepEqual(result.mana, {});
});

void test('is deterministic and does not mutate its input', () => {
    const permanents = Object.freeze([Object.freeze({ colors: 'G' }), Object.freeze({ colors: 'U' })]);

    assert.deepEqual(getBloomTenderMana(permanents), { U: 1, G: 1 });
    assert.deepEqual(getBloomTenderMana(permanents), { U: 1, G: 1 });
    assert.deepEqual(permanents, [{ colors: 'G' }, { colors: 'U' }]);
});
