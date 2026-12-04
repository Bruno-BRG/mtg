import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs, resolveCard, verifyCard, VERIFICATION_LOG_HEADER } from '../verify-card.mjs';
import { readCatalog, readCoverage } from '../lib.mjs';
import { tempDir, writeCatalog, writeCoverage, writeFiles, writeLibrary } from './fixtures.mjs';

const VERIFY_SCRIPT = fileURLToPath(new URL('../verify-card.mjs', import.meta.url));

const IMPLEMENTED = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PENDING = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ALREADY_VERIFIED = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SECOND_IMPLEMENTED = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function card(overrides = {}) {
    return {
        name: 'Widget', mana_cost: '{2}{U}', cmc: 3, type_line: 'Creature — Construct',
        oracle_text: 'Flying\nWhen Widget enters, draw a card.', keywords: 'Flying', power: '2', toughness: '3',
        ...overrides,
    };
}

function setup({ oracleIdColumn = false } = {}) {
    const dir = tempDir();
    const coveragePath = join(dir, 'coverage.csv');
    const dbPath = join(dir, 'catalog.sqlite');
    const libraryDir = join(dir, 'library');
    const testsDir = join(dir, 'tests');
    const gameDir = join(dir, 'game');
    const logPath = join(dir, 'verification-log.csv');

    const oracleId = '01234567-89ab-4cde-8f01-23456789abcd';
    writeCoverage(coveragePath, [
        { scryfall_id: IMPLEMENTED, name: 'Widget', status: 'implemented' },
        { scryfall_id: PENDING, name: 'Widget Later', status: 'pending' },
        { scryfall_id: ALREADY_VERIFIED, name: 'Widget Verified', status: 'verified' },
    ]);
    writeCatalog(dbPath, [
        card({ scryfall_id: IMPLEMENTED, oracle_id: oracleId }),
        card({ scryfall_id: PENDING, name: 'Widget Later', oracle_text: 'Flying.' }),
        card({ scryfall_id: ALREADY_VERIFIED, name: 'Widget Verified', oracle_text: 'Trample.' }),
    ], { oracleIdColumn });
    writeLibrary(libraryDir, [{ id: IMPLEMENTED, name: 'Widget (Alt)' }]);
    writeFiles(testsDir, {
        'game_core.rs': `const WIDGET: &str = "${IMPLEMENTED}";\n\n#[test]\nfn widget_verification_evidence() {\n    assert!(true);\n}\n`,
    });
    writeFiles(gameDir, { 'mod.rs': '// engine sources\n' });
    return { dir, coveragePath, dbPath, libraryDir, testsDir, gameDir, logPath, oracleId };
}

function run(overrides = {}) {
    const paths = setup(overrides.setup);
    return {
        paths,
        result: verifyCard({
            input: IMPLEMENTED,
            reviewer: 'Alice Reviewer',
            evidence: 'widget_verification_evidence',
            coveragePath: paths.coveragePath,
            dbPath: paths.dbPath,
            libraryDir: paths.libraryDir,
            testsDir: paths.testsDir,
            gameDir: paths.gameDir,
            logPath: paths.logPath,
            now: () => '2026-12-03T12:00:00.000Z',
            ...overrides,
        }),
    };
}

test('verifyCard promotes implemented -> verified and appends the audit log', () => {
    const { paths, result } = run();
    assert.equal(result.ok, true);
    assert.equal(result.verified, true);
    assert.equal(readCoverage(paths.coveragePath).rows.find((row) => row.scryfall_id === IMPLEMENTED).status, 'verified');

    const log = readFileSync(paths.logPath, 'utf8').trimEnd().split('\n');
    assert.equal(log[0], VERIFICATION_LOG_HEADER);
    assert.equal(log.length, 2);
    assert.match(log[1], /^2026-12-03T12:00:00.000Z,aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa,Widget,/);
    assert.match(log[1], /Alice Reviewer/);
    assert.match(log[1], /widget_verification_evidence/);
});

test('verifyCard refuses a printing that is not implemented', () => {
    const { paths, result } = run({ input: PENDING });
    assert.equal(result.ok, false);
    assert.equal(result.refused, true);
    assert.match(result.reason, /status is "pending"/);
    assert.equal(readCoverage(paths.coveragePath).rows.find((row) => row.scryfall_id === PENDING).status, 'pending');
    assert.ok(!existsSync(paths.logPath), 'refusals must not write the log');
});

test('verifyCard refuses an already verified printing', () => {
    const { result } = run({ input: ALREADY_VERIFIED });
    assert.equal(result.refused, true);
    assert.match(result.reason, /already|verified/i);
});

test('verifyCard is read-only without reviewer and evidence', () => {
    const paths = setup();
    const result = verifyCard({
        input: IMPLEMENTED,
        coveragePath: paths.coveragePath,
        dbPath: paths.dbPath,
        libraryDir: paths.libraryDir,
        testsDir: paths.testsDir,
        gameDir: paths.gameDir,
        logPath: paths.logPath,
    });
    assert.equal(result.ok, false);
    assert.equal(result.dryRun, true);
    assert.equal(readCoverage(paths.coveragePath).rows.find((row) => row.scryfall_id === IMPLEMENTED).status, 'implemented');
    assert.ok(!existsSync(paths.logPath));
});

test('the report prints Oracle text, the library definition and evidence hits', () => {
    const { result } = run();
    assert.match(result.report, /Oracle text:/);
    assert.match(result.report, /When Widget enters, draw a card\./);
    assert.match(result.report, /Library definition:/);
    assert.match(result.report, /creatures\.rs:\d+/);
    assert.match(result.report, /widget_verification_evidence/);
    assert.match(result.report, /Id references/);
});

test('resolveCard selects the implemented printing when given a shared oracle_id', () => {
    const paths = setup({ oracleIdColumn: true });
    const catalog = readCatalog(paths.dbPath);
    catalog.set(SECOND_IMPLEMENTED, card({ scryfall_id: SECOND_IMPLEMENTED, oracle_id: paths.oracleId }));
    const coverage = readCoverage(paths.coveragePath);
    const pendingRow = coverage.rows.find((row) => row.scryfall_id === PENDING);
    const rows = [...coverage.rows, { ...pendingRow, scryfall_id: SECOND_IMPLEMENTED, name: 'Widget Copy', status: 'pending', lineIndex: 99, raw: '' }];
    const resolved = resolveCard(paths.oracleId, { ...coverage, rows }, catalog);
    assert.equal(resolved.row.scryfall_id, IMPLEMENTED);
    assert.equal(resolved.matchedBy, 'identity');
    assert.equal(resolved.group.length, 2);
});

test('resolveCard rejects an ambiguous identity with several implemented printings', () => {
    const paths = setup({ oracleIdColumn: true });
    const catalog = readCatalog(paths.dbPath);
    catalog.set(SECOND_IMPLEMENTED, card({ scryfall_id: SECOND_IMPLEMENTED, oracle_id: paths.oracleId }));
    const coverage = readCoverage(paths.coveragePath);
    const rows = [
        ...coverage.rows,
        { scryfall_id: SECOND_IMPLEMENTED, name: 'Widget Copy', status: 'implemented', lineIndex: 99, raw: '' },
    ];
    assert.throws(() => resolveCard(paths.oracleId, { ...coverage, rows }, catalog), /matches 2 printings/);
});

test('resolveCard returns null for an unknown id', () => {
    const paths = setup();
    const catalog = readCatalog(paths.dbPath);
    assert.equal(resolveCard('11111111-1111-4111-8111-111111111111', readCoverage(paths.coveragePath), catalog), null);
});

test('verifyCard escapes CSV fields in the log', () => {
    const paths = setup();
    writeCoverage(paths.coveragePath, [
        { scryfall_id: IMPLEMENTED, name: 'Widget, The Second "Copy"', status: 'implemented' },
    ]);
    const result = verifyCard({
        input: IMPLEMENTED,
        reviewer: 'Alice, Reviewer',
        evidence: 'widget_verification_evidence',
        coveragePath: paths.coveragePath,
        dbPath: paths.dbPath,
        libraryDir: paths.libraryDir,
        testsDir: paths.testsDir,
        gameDir: paths.gameDir,
        logPath: paths.logPath,
        now: () => '2026-12-03T12:00:00.000Z',
    });
    assert.equal(result.ok, true);
    const row = readFileSync(paths.logPath, 'utf8').trimEnd().split('\n')[1];
    assert.match(row, /"Widget, The Second ""Copy"""/);
    assert.match(row, /"Alice, Reviewer"/);
});

test('parseArgs accepts a positional id and verification flags', () => {
    const options = parseArgs([IMPLEMENTED, '--reviewer=Alice', '--evidence=test_name']);
    assert.equal(options.input, IMPLEMENTED);
    assert.equal(options.reviewer, 'Alice');
    assert.equal(options.evidence, 'test_name');
    assert.equal(parseArgs([]).input, null);
    assert.throws(() => parseArgs([IMPLEMENTED, PENDING]), /second card argument/);
    assert.throws(() => parseArgs(['--reviewer=Alice', '--nope=1']), /Unknown option/);
});

test('verify-card CLI records verification with both flags', () => {
    const paths = setup();
    const result = spawnSync(process.execPath, [
        VERIFY_SCRIPT,
        IMPLEMENTED,
        '--reviewer=Alice Reviewer',
        '--evidence=widget_verification_evidence',
        `--coverage=${paths.coveragePath}`,
        `--db=${paths.dbPath}`,
        `--library=${paths.libraryDir}`,
        `--tests=${paths.testsDir}`,
        `--game=${paths.gameDir}`,
        `--log=${paths.logPath}`,
    ], { encoding: 'utf8' });

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Verified Widget/);
    assert.equal(readCoverage(paths.coveragePath).rows.find((row) => row.scryfall_id === IMPLEMENTED).status, 'verified');
    assert.ok(existsSync(paths.logPath));
});

test('verify-card CLI refuses a non-implemented row with a nonzero exit', () => {
    const paths = setup();
    const result = spawnSync(process.execPath, [
        VERIFY_SCRIPT,
        PENDING,
        '--reviewer=Alice',
        '--evidence=widget_verification_evidence',
        `--coverage=${paths.coveragePath}`,
        `--db=${paths.dbPath}`,
        `--library=${paths.libraryDir}`,
        `--tests=${paths.testsDir}`,
        `--game=${paths.gameDir}`,
        `--log=${paths.logPath}`,
    ], { encoding: 'utf8' });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Refused/);
    assert.equal(readCoverage(paths.coveragePath).rows.find((row) => row.scryfall_id === PENDING).status, 'pending');
});
