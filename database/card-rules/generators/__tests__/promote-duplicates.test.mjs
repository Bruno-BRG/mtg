import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyPromotions, collectPromotions, parseArgs, runPromote } from '../promote-duplicates.mjs';
import { groupPrintings, readCatalog, readCoverage } from '../lib.mjs';
import { tempDir, writeCatalog, writeCoverage, writeLibrary } from './fixtures.mjs';

const PROMOTE_SCRIPT = fileURLToPath(new URL('../promote-duplicates.mjs', import.meta.url));

const SOURCE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ALIASED = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const NOT_IN_LIBRARY = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const UNRELATED = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function card(overrides = {}) {
    return {
        name: 'Twinned Spell', mana_cost: '{1}{U}', type_line: 'Instant', oracle_text: 'Draw a card.',
        keywords: '', ...overrides,
    };
}

function setup() {
    const dir = tempDir();
    const coveragePath = join(dir, 'coverage.csv');
    const dbPath = join(dir, 'catalog.sqlite');
    const libraryDir = join(dir, 'library');
    writeCoverage(coveragePath, [
        { scryfall_id: SOURCE, name: 'Twinned Spell', status: 'implemented' },
        { scryfall_id: ALIASED, name: 'Twinned Spell', status: 'pending' },
        { scryfall_id: NOT_IN_LIBRARY, name: 'Twinned Spell', status: 'audited' },
        { scryfall_id: UNRELATED, name: 'Unrelated', status: 'pending' },
    ]);
    writeCatalog(dbPath, [
        card({ scryfall_id: SOURCE }),
        card({ scryfall_id: ALIASED }),
        card({ scryfall_id: NOT_IN_LIBRARY }),
        card({ scryfall_id: UNRELATED, name: 'Unrelated', oracle_text: 'Flying.' }),
    ]);
    writeLibrary(libraryDir, [{ id: SOURCE, name: 'Twinned Spell' }, { id: ALIASED, name: 'Twinned Spell' }]);
    return { dir, coveragePath, dbPath, libraryDir };
}

test('collectPromotions promotes only ids the library already knows', () => {
    const { coveragePath, dbPath } = setup();
    const catalog = readCatalog(dbPath);
    const coverage = readCoverage(coveragePath);
    const groups = groupPrintings(coverage.rows, catalog);
    const libraryIds = new Set([SOURCE, ALIASED]);

    const { promotions, skipped } = collectPromotions(groups, libraryIds);
    assert.deepEqual(promotions.map((entry) => entry.scryfall_id), [ALIASED]);
    assert.deepEqual(skipped.map((entry) => entry.scryfall_id), [NOT_IN_LIBRARY]);
    assert.equal(promotions[0].duplicate_of, SOURCE);
    assert.equal(promotions[0].status, 'pending');
});

test('collectPromotions ignores groups with no implemented sibling', () => {
    const dir = tempDir();
    const dbPath = join(dir, 'catalog.sqlite');
    writeCatalog(dbPath, [card({ scryfall_id: UNRELATED, name: 'Unrelated' })]);
    const catalog = readCatalog(dbPath);
    const groups = groupPrintings([
        { scryfall_id: UNRELATED, status: 'pending', name: 'Unrelated', lineIndex: 1, batch: 1 },
    ], catalog);
    const { promotions, skipped } = collectPromotions(groups, new Set([UNRELATED]));
    assert.equal(promotions.length, 0);
    assert.equal(skipped.length, 0);
});

test('applyPromotions rewrites only the promotable rows', () => {
    const { coveragePath, dbPath, libraryDir } = setup();
    const catalog = readCatalog(dbPath);
    const coverage = readCoverage(coveragePath);
    const groups = groupPrintings(coverage.rows, catalog);
    const { promotions } = collectPromotions(groups, new Set([SOURCE, ALIASED]));

    const changed = applyPromotions(coveragePath, promotions);
    assert.equal(changed, 1);

    const updated = readCoverage(coveragePath);
    const status = (id) => updated.rows.find((row) => row.scryfall_id === id).status;
    assert.equal(status(SOURCE), 'implemented');
    assert.equal(status(ALIASED), 'implemented');
    assert.equal(status(NOT_IN_LIBRARY), 'audited');
    assert.equal(status(UNRELATED), 'pending');
});

test('runPromote is a dry run unless --apply is passed', () => {
    const { coveragePath, dbPath, libraryDir } = setup();
    const options = { coverage: coveragePath, db: dbPath, library: libraryDir, statuses: ['pending', 'audited'], apply: false };
    const dry = runPromote(options);
    assert.equal(dry.candidates, 2);
    assert.equal(dry.promotions.length, 1);
    assert.equal(dry.promoted, 0);
    assert.equal(readCoverage(coveragePath).rows.find((row) => row.scryfall_id === ALIASED).status, 'pending');

    const applied = runPromote({ ...options, apply: true });
    assert.equal(applied.promoted, 1);
    assert.equal(readCoverage(coveragePath).rows.find((row) => row.scryfall_id === ALIASED).status, 'implemented');
});

test('promote-duplicates CLI defaults to a dry run and reports the skipped alias', () => {
    const { coveragePath, dbPath, libraryDir } = setup();
    const result = spawnSync(process.execPath, [
        PROMOTE_SCRIPT,
        `--coverage=${coveragePath}`,
        `--db=${dbPath}`,
        `--library=${libraryDir}`,
    ], { encoding: 'utf8' });

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Promotable \(library id already present\): 1/);
    assert.match(result.stdout, /Skipped \(library id missing\): 1/);
    assert.match(result.stdout, /pass --apply/);
    assert.equal(readCoverage(coveragePath).rows.find((row) => row.scryfall_id === ALIASED).status, 'pending');
});

test('parseArgs accepts apply and path overrides', () => {
    const options = parseArgs(['--apply', '--db=x.sqlite', '--library=lib', '--coverage=ledger.csv']);
    assert.equal(options.apply, true);
    assert.equal(options.db, 'x.sqlite');
    assert.equal(options.library, 'lib');
    assert.equal(options.coverage, 'ledger.csv');
    assert.throws(() => parseArgs(['--nope=1']), /Unknown option/);
});

test('ledger writes preserve the original row text and line endings', () => {
    const dir = tempDir();
    const coveragePath = join(dir, 'coverage.csv');
    const sharedName = 'Name, "With" Comma';
    writeCoverage(coveragePath, [
        { scryfall_id: SOURCE, name: sharedName, status: 'implemented' },
        { scryfall_id: ALIASED, name: sharedName, status: 'pending' },
    ]);
    writeCatalog(join(dir, 'catalog.sqlite'), [
        card({ scryfall_id: SOURCE, name: sharedName }),
        card({ scryfall_id: ALIASED, name: sharedName }),
    ]);
    const catalog = readCatalog(join(dir, 'catalog.sqlite'));
    const coverage = readCoverage(coveragePath);
    const { promotions } = collectPromotions(groupPrintings(coverage.rows, catalog), new Set([ALIASED]));
    assert.equal(promotions.length, 1);
    applyPromotions(coveragePath, promotions);
    const text = readFileSync(coveragePath, 'utf8');
    assert.match(text, /"Name, ""With"" Comma",implemented/);
});
