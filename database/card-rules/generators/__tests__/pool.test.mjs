import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
    PRIMITIVE_CLASSES,
    buildEntries,
    classifyCard,
    parseArgs,
    runPool,
    selectEntries,
    shardEntries,
} from '../pool.mjs';
import { groupPrintings, readCatalog } from '../lib.mjs';
import { tempDir, writeCatalog, writeCoverage, writeLibrary } from './fixtures.mjs';

const POOL_SCRIPT = fileURLToPath(new URL('../pool.mjs', import.meta.url));

const IMPLEMENTED = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const DUPLICATE = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const FLASH_CARD = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const VANILLA_CARD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const DONE_CARD = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const NO_CATALOG = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

function catalogCard(overrides = {}) {
    return {
        scryfall_id: '', name: 'Test Card', mana_cost: '{1}{G}', cmc: 2, type_line: 'Creature — Beast',
        oracle_text: '', keywords: '', power: '2', toughness: '2', ...overrides,
    };
}

test('classifyCard tags the primitive classes a card needs', () => {
    const card = catalogCard({
        keywords: 'Flash',
        oracle_text: [
            'Flash',
            'Cycling {2}',
            'Ward {2}',
            'Protection from red',
            'Crew 3',
            'Scry 2',
            'For each creature you control, exile target creature.',
            'Target creature gets +1/+1 until end of turn.',
            'Draw two cards.',
        ].join('\n'),
    });
    const classes = classifyCard(card);
    for (const expected of [
        'flash', 'cycling', 'ward', 'protection', 'crew', 'scry-surveil',
        'for-each', 'exile', 'target-creature-gets', 'draw', 'pump',
    ]) {
        assert.ok(classes.includes(expected), `missing class ${expected}; got ${classes.join(',')}`);
    }
});

test('classifyCard handles X and falls back to unclassified', () => {
    assert.ok(classifyCard(catalogCard({ mana_cost: '{X}{R}', oracle_text: 'Deals X damage to any target.' })).includes('x-spell'));
    assert.deepEqual(classifyCard(catalogCard({ oracle_text: '' })), ['unclassified']);
    assert.ok(PRIMITIVE_CLASSES.every((entry) => entry.name && entry.description));
});

test('groupPrintings dedupes by derived rules identity and keeps missing rows separate', () => {
    const dir = tempDir();
    const dbPath = join(dir, 'catalog.sqlite');
    writeCatalog(dbPath, [
        catalogCard({ scryfall_id: IMPLEMENTED }),
        catalogCard({ scryfall_id: DUPLICATE }),
        catalogCard({ scryfall_id: FLASH_CARD, name: 'Flashy', oracle_text: 'Flash' }),
        catalogCard({ scryfall_id: NO_CATALOG, name: 'Not In Catalog' }),
    ]);
    const catalog = readCatalog(dbPath);
    const rows = [
        { scryfall_id: IMPLEMENTED, status: 'implemented', name: 'Test Card' },
        { scryfall_id: DUPLICATE, status: 'pending', name: 'Test Card' },
        { scryfall_id: FLASH_CARD, status: 'audited', name: 'Flashy' },
        { scryfall_id: NO_CATALOG, status: 'pending', name: 'Not In Catalog' },
    ].map((row, index) => ({ ...row, lineIndex: index + 1, batch: 1 }));

    const groups = groupPrintings(rows, catalog);
    const siblingGroup = [...groups.values()].find((group) => group.printings.length === 2);
    assert.ok(siblingGroup, 'expected the two equivalent printings to share a group');
    assert.equal(siblingGroup.printings[0].scryfall_id, IMPLEMENTED);

    // The missing catalog row already exists as its own row, so there are three groups.
    assert.equal(groups.size, 3);
});

test('groupPrintings prefers a real oracle_id when the catalog stores one', () => {
    const dir = tempDir();
    const dbPath = join(dir, 'catalog.sqlite');
    const oracleId = '01234567-89ab-4cde-8f01-23456789abcd';
    writeCatalog(dbPath, [
        catalogCard({ scryfall_id: IMPLEMENTED, oracle_id: oracleId, oracle_text: 'First wording.' }),
        catalogCard({ scryfall_id: DUPLICATE, oracle_id: oracleId, oracle_text: 'Different wording, same object.' }),
    ], { oracleIdColumn: true });
    const catalog = readCatalog(dbPath);
    const groups = groupPrintings([
        { scryfall_id: IMPLEMENTED, status: 'implemented', name: 'Test Card', lineIndex: 1, batch: 1 },
        { scryfall_id: DUPLICATE, status: 'pending', name: 'Test Card', lineIndex: 2, batch: 1 },
    ], catalog);
    assert.equal(groups.size, 1);
    assert.equal([...groups.keys()][0], oracleId);
    assert.equal(groups.get(oracleId).identity.source, 'catalog');
});

test('buildEntries separates duplicate printings from primitive work', () => {
    const dir = tempDir();
    const dbPath = join(dir, 'catalog.sqlite');
    writeCatalog(dbPath, [
        catalogCard({ scryfall_id: IMPLEMENTED }),
        catalogCard({ scryfall_id: DUPLICATE }),
        catalogCard({ scryfall_id: FLASH_CARD, name: 'Flashy', oracle_text: 'Flash' }),
        catalogCard({ scryfall_id: DONE_CARD, name: 'Done', oracle_text: 'Nothing to do.' }),
        catalogCard({ scryfall_id: VANILLA_CARD, name: 'Vanilla', oracle_text: '' }),
    ]);
    const catalog = readCatalog(dbPath);
    const groups = groupPrintings([
        { scryfall_id: IMPLEMENTED, status: 'implemented', name: 'Test Card', lineIndex: 1, batch: 1 },
        { scryfall_id: DUPLICATE, status: 'pending', name: 'Test Card', lineIndex: 2, batch: 1 },
        { scryfall_id: FLASH_CARD, status: 'audited', name: 'Flashy', lineIndex: 3, batch: 1 },
        { scryfall_id: DONE_CARD, status: 'implemented', name: 'Done', lineIndex: 4, batch: 1 },
        { scryfall_id: VANILLA_CARD, status: 'pending', name: 'Vanilla', lineIndex: 5, batch: 1 },
    ], catalog);

    const entries = buildEntries(groups, { statuses: ['pending', 'audited'], libraryIds: new Set([IMPLEMENTED, DUPLICATE]) });
    const duplicate = entries.find((entry) => entry.oracle_id === entries.find((candidate) => candidate.scryfall_id === DUPLICATE).oracle_id);
    const flash = entries.find((entry) => entry.scryfall_id === FLASH_CARD);
    const vanilla = entries.find((entry) => entry.scryfall_id === VANILLA_CARD);

    assert.deepEqual(duplicate.classes, ['duplicate-of-implemented']);
    assert.deepEqual(duplicate.duplicate_of, [IMPLEMENTED]);
    assert.ok(duplicate.printings.find((printing) => printing.scryfall_id === DUPLICATE).library_id_present);
    assert.ok(flash.classes.includes('flash'));
    assert.deepEqual(vanilla.classes, ['unclassified']);
    assert.ok(!entries.some((entry) => entry.scryfall_id === DONE_CARD), 'implemented-only groups are not work');
});

test('shardEntries partitions disjointly and covers every entry', () => {
    const entries = Array.from({ length: 10 }, (_, index) => ({ id: index }));
    const shards = [1, 2, 3].map((index) => shardEntries(entries, { index, count: 3 }));
    assert.deepEqual(shards.flat().map((entry) => entry.id), entries.map((entry) => entry.id));
    assert.equal(new Set(shards.flat().map((entry) => entry.id)).size, entries.length);
    assert.deepEqual(shardEntries(entries, { index: 3, count: 3 }).map((entry) => entry.id), [8, 9]);
});

test('parseArgs validates statuses, classes and shards', () => {
    const options = parseArgs(['--status=audited,pending', '--class=flash', '--limit=2', '--shard=2/4']);
    assert.deepEqual(options.statuses, ['audited', 'pending']);
    assert.deepEqual(options.classes, ['flash']);
    assert.equal(options.limit, 2);
    assert.deepEqual(options.shard, { index: 2, count: 4 });
    assert.match(options.out, /database[\\/]card-rules[\\/]pools$/);
    assert.throws(() => parseArgs(['--class=nope']), /Unknown class/);
    assert.throws(() => parseArgs(['--shard=5/4']), /i must be <= n/);
    assert.throws(() => parseArgs(['--status=done']), /Unknown status/);
});

test('parseArgs treats --limit=0 as unlimited and rejects junk', () => {
    assert.equal(parseArgs(['--limit=0']).limit, 0);
    assert.throws(() => parseArgs(['--limit=nope']), /Invalid --limit/);
    assert.throws(() => parseArgs(['--wat=1']), /Unknown option/);
});

test('runPool writes one file per class with counts', () => {
    const dir = tempDir();
    const coveragePath = join(dir, 'coverage.csv');
    const dbPath = join(dir, 'catalog.sqlite');
    const libraryDir = writeLibrary(join(dir, 'library'), [{ id: IMPLEMENTED, name: 'Test Card' }]);
    const outDir = join(dir, 'pools');
    writeCoverage(coveragePath, [
        { scryfall_id: IMPLEMENTED, name: 'Test Card', status: 'implemented' },
        { scryfall_id: DUPLICATE, name: 'Test Card', status: 'pending' },
        { scryfall_id: FLASH_CARD, name: 'Flashy', status: 'pending' },
        { scryfall_id: VANILLA_CARD, name: 'Vanilla', status: 'pending' },
    ]);
    writeCatalog(dbPath, [
        catalogCard({ scryfall_id: IMPLEMENTED }),
        catalogCard({ scryfall_id: DUPLICATE }),
        catalogCard({ scryfall_id: FLASH_CARD, name: 'Flashy', oracle_text: 'Flash' }),
        catalogCard({ scryfall_id: VANILLA_CARD, name: 'Vanilla', oracle_text: '' }),
    ]);

    const result = runPool({
        coverage: coveragePath,
        db: dbPath,
        library: libraryDir,
        out: outDir,
        statuses: ['pending', 'audited'],
        classes: null,
        limit: 0,
        shard: null,
    });

    assert.equal(result.rows, 4);
    assert.equal(result.entries, 3);
    assert.equal(result.counts['duplicate-of-implemented'], 1);
    assert.equal(result.counts.flash, 1);
    assert.equal(result.counts.unclassified, 1);
    assert.ok(existsSync(join(outDir, 'flash.json')));
    assert.deepEqual(JSON.parse(readFileSync(join(outDir, 'flash.json'), 'utf8')).map((entry) => entry.scryfall_id), [FLASH_CARD]);
    assert.ok(existsSync(join(outDir, '_index.json')));
});

test('selectEntries applies class filter, shard and limit in that order', () => {
    const entries = Array.from({ length: 6 }, (_, index) => ({ id: index, classes: ['flash'] }));
    const selected = selectEntries(entries, { classes: ['flash'], shard: { index: 2, count: 3 }, limit: 1 });
    assert.deepEqual(selected.map((entry) => entry.id), [2]);
});

test('pool CLI writes a shard for one class', () => {
    const dir = tempDir();
    const coveragePath = join(dir, 'coverage.csv');
    const dbPath = join(dir, 'catalog.sqlite');
    const libraryDir = writeLibrary(join(dir, 'library'), []);
    const outDir = join(dir, 'pools');
    writeCoverage(coveragePath, [
        { scryfall_id: FLASH_CARD, name: 'Flashy One', status: 'pending' },
        { scryfall_id: VANILLA_CARD, name: 'Vanilla', status: 'pending' },
    ]);
    writeCatalog(dbPath, [
        catalogCard({ scryfall_id: FLASH_CARD, name: 'Flashy One', oracle_text: 'Flash' }),
        catalogCard({ scryfall_id: VANILLA_CARD, name: 'Vanilla', oracle_text: '' }),
    ]);

    const result = spawnSync(process.execPath, [
        POOL_SCRIPT,
        `--coverage=${coveragePath}`,
        `--db=${dbPath}`,
        `--library=${libraryDir}`,
        `--out=${outDir}`,
        '--class=flash',
        '--shard=1/1',
        '--limit=5',
    ], { encoding: 'utf8' });

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /flash: 1/);
    assert.equal(JSON.parse(readFileSync(join(outDir, 'flash.json'), 'utf8')).length, 1);
    assert.ok(!existsSync(join(outDir, 'unclassified.json')));
});
