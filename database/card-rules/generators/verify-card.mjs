// Independent verification workflow for one printing.
//
// inspect:  node .../verify-card.mjs <scryfall_id|oracle_id>
// verify:   node .../verify-card.mjs <scryfall_id|oracle_id> --reviewer=<name> --evidence=<test name>
//
// The script prints the Oracle text, the library definition and the harness/test
// coverage hints. It only flips `implemented -> verified` when both flags are
// present, and it refuses every other starting status. The audit trail is
// appended to database/card-rules/verification-log.csv.

import { relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    COVERAGE_PATH,
    DEFAULT_DB_PATH,
    GAME_DIR,
    LIBRARY_DIR,
    REPO_ROOT,
    TESTS_DIR,
    VERIFICATION_LOG_PATH,
    appendCsvRow,
    extractLibraryDefinition,
    findTextOccurrences,
    identityFor,
    readCatalog,
    readCoverage,
    replaceRowStatus,
    writeCoverage,
} from './lib.mjs';

export const VERIFICATION_LOG_HEADER = 'verified_at,scryfall_id,name,oracle_id,reviewer,evidence';

function identityOfRow(row, catalog) {
    const card = catalog.get(row.scryfall_id);
    if (!card) return { id: `printing:${row.scryfall_id}`, source: 'printing', signature: null };
    return identityFor(card);
}

/**
 * Resolve a scryfall_id or oracle/rules identity to one ledger row. When an
 * identity maps to several printings, exactly one implemented printing is
 * required; otherwise the caller must name the printing.
 */
export function resolveCard(input, coverage, catalog) {
    const needle = String(input ?? '').trim().toLowerCase();
    if (!needle) throw new Error('Pass a scryfall_id or oracle_id.');
    const exact = coverage.rows.find((row) => row.scryfall_id === needle);
    if (exact) {
        const identity = identityOfRow(exact, catalog);
        const group = coverage.rows.filter((row) => identityOfRow(row, catalog).id === identity.id);
        return { row: exact, identity, group, matchedBy: 'scryfall_id' };
    }

    const matches = [];
    for (const row of coverage.rows) {
        const card = catalog.get(row.scryfall_id);
        if (!card) continue;
        const identity = identityFor(card);
        if (identity.id === needle || (card.oracle_id && card.oracle_id.toLowerCase() === needle)) matches.push(row);
    }
    if (matches.length === 0) return null;
    if (matches.length === 1) return { row: matches[0], identity: identityOfRow(matches[0], catalog), group: matches, matchedBy: 'identity' };

    const implemented = matches.filter((row) => row.status === 'implemented');
    if (implemented.length === 1) {
        return { row: implemented[0], identity: identityOfRow(implemented[0], catalog), group: matches, matchedBy: 'identity' };
    }
    const ids = matches.map((row) => `${row.scryfall_id} (${row.status})`).join(', ');
    throw new Error(`Identity "${input}" matches ${matches.length} printings; pass a scryfall_id. Candidates: ${ids}.`);
}

function indent(text, prefix = '  ') {
    return String(text ?? '')
        .split(/\r?\n/)
        .map((line) => `${prefix}${line}`)
        .join('\n');
}

function displayPath(file) {
    const relativePath = relative(REPO_ROOT, file);
    return relativePath.startsWith('..') ? file : relativePath.split('\\').join('/');
}

function describeHits(hits, emptyMessage) {
    if (hits.length === 0) return `  ${emptyMessage}`;
    return hits.slice(0, 10).map((hit) => `  ${displayPath(hit.file)}:${hit.line}: ${hit.text}`).join('\n')
        + (hits.length > 10 ? `\n  ... ${hits.length - 10} more` : '');
}

export function buildReport({ resolved, card, definition, idHits, evidenceHits, evidence, catalogWarning }) {
    const { row, identity, group } = resolved;
    const lines = [];
    lines.push(`Card: ${row.name}`);
    lines.push(`Printing: ${row.scryfall_id}`);
    lines.push(`Status: ${row.status}`);
    lines.push(`Batch: ${row.batch}`);
    lines.push(`Rules identity: ${identity.id} (${identity.source})`);
    if (card) {
        lines.push(`Mana cost: ${card.mana_cost || '(none)'}`);
        lines.push(`Type: ${card.type_line || '(unknown)'}`);
        if (card.power || card.toughness) lines.push(`Power/Toughness: ${card.power ?? '?'}/${card.toughness ?? '?'}`);
    } else {
        lines.push('Catalog: (printing missing from the catalog)');
    }
    lines.push('Oracle text:');
    lines.push(card?.oracle_text ? indent(card.oracle_text) : '  (no catalog row or empty Oracle text)');
    lines.push('Library definition:');
    if (definition) {
        lines.push(`  ${displayPath(definition.file)}:${definition.line}`);
        lines.push(indent(definition.snippet, '    '));
    } else {
        lines.push('  (not found in src/game/cards/library; an implemented row should have an entry)');
    }
    lines.push('Harness hint:');
    lines.push('  tests/cards_library.rs plays every library entry: cargo test --test cards_library');
    lines.push('Id references in tests and engine sources:');
    lines.push(describeHits(idHits, 'no test or engine source mentions this id'));
    if (evidence) {
        lines.push(`Evidence "${evidence}":`);
        lines.push(describeHits(evidenceHits, 'WARNING: test name not found in tests/ or src/game; confirm it manually'));
    }
    if (group.length > 1) {
        lines.push('Rules-identity group:');
        for (const sibling of group) lines.push(`  ${sibling.scryfall_id} (${sibling.status}) ${sibling.name}`);
    }
    if (catalogWarning) lines.push(`Catalog warning: ${catalogWarning}`);
    return lines.join('\n');
}

/**
 * Inspect the row and, with reviewer + evidence, promote implemented -> verified.
 * Any other starting status is refused. Without the two flags this is read-only.
 */
export function verifyCard({
    input,
    reviewer = '',
    evidence = '',
    coveragePath = COVERAGE_PATH,
    dbPath = DEFAULT_DB_PATH,
    libraryDir = LIBRARY_DIR,
    testsDir = TESTS_DIR,
    gameDir = GAME_DIR,
    logPath = VERIFICATION_LOG_PATH,
    now = () => new Date().toISOString(),
}) {
    const coverage = readCoverage(coveragePath);

    let catalog = new Map();
    let catalogWarning = null;
    try {
        catalog = readCatalog(dbPath);
    } catch (error) {
        catalogWarning = error.message;
    }

    const resolved = resolveCard(input, coverage, catalog);
    if (!resolved) throw new Error(`No ledger row matches "${input}".`);

    const card = catalog.get(resolved.row.scryfall_id) ?? null;
    const definition = extractLibraryDefinition(libraryDir, resolved.row.scryfall_id);
    const idHits = findTextOccurrences([testsDir, gameDir], resolved.row.scryfall_id);
    const cleanEvidence = String(evidence ?? '').trim();
    const evidenceHits = cleanEvidence
        ? findTextOccurrences([testsDir, gameDir], cleanEvidence)
        : [];
    const report = buildReport({ resolved, card, definition, idHits, evidenceHits, evidence: cleanEvidence, catalogWarning });

    if (resolved.row.status !== 'implemented') {
        return {
            ok: false,
            refused: true,
            reason: `status is "${resolved.row.status}", not "implemented"`,
            report,
            row: resolved.row,
        };
    }

    const cleanReviewer = String(reviewer ?? '').trim();
    if (!cleanReviewer || !cleanEvidence) {
        return { ok: false, refused: false, dryRun: true, report, row: resolved.row };
    }

    replaceRowStatus(coverage.lines, resolved.row, 'verified');
    writeCoverage(coveragePath, coverage);
    appendCsvRow(logPath, VERIFICATION_LOG_HEADER, [
        now(),
        resolved.row.scryfall_id,
        resolved.row.name,
        resolved.identity.id,
        cleanReviewer,
        cleanEvidence,
    ]);

    return { ok: true, verified: true, report, row: { ...resolved.row, status: 'verified' } };
}

export function parseArgs(argv) {
    const options = {
        input: null,
        reviewer: '',
        evidence: '',
        coverage: COVERAGE_PATH,
        db: DEFAULT_DB_PATH,
        library: LIBRARY_DIR,
        tests: TESTS_DIR,
        game: GAME_DIR,
        log: VERIFICATION_LOG_PATH,
        json: false,
        help: false,
    };
    for (const argument of argv) {
        if (argument === '--json') {
            options.json = true;
            continue;
        }
        if (argument === '--help' || argument === '-h') {
            options.help = true;
            continue;
        }
        const match = /^--([a-z-]+)=(.*)$/.exec(argument);
        if (!match) {
            if (argument.startsWith('-')) throw new Error(`Unknown argument: ${argument}`);
            if (options.input !== null) throw new Error(`Unexpected second card argument: ${argument}`);
            options.input = argument;
            continue;
        }
        const [, key, value] = match;
        if (key === 'reviewer') options.reviewer = value;
        else if (key === 'evidence') options.evidence = value;
        else if (key === 'coverage') options.coverage = value;
        else if (key === 'db') options.db = value;
        else if (key === 'library') options.library = value;
        else if (key === 'tests') options.tests = value;
        else if (key === 'game') options.game = value;
        else if (key === 'log') options.log = value;
        else throw new Error(`Unknown option: --${key}`);
    }
    return options;
}

const USAGE = `Usage: node verify-card.mjs <scryfall_id|oracle_id> [options]

Options:
  --reviewer=<name>  Reviewer for the verification log
  --evidence=<name>  Test name used as evidence
  --db=<path>        Catalog SQLite path
  --coverage=<path>  Ledger path
  --library=<dir>    Library directory
  --tests=<dir>      Tests directory
  --log=<path>       Verification log path
  --json             Print a machine-readable result
  --help             Show this help

Without --reviewer and --evidence the command only prints the review packet.
With both it promotes "implemented" to "verified"; every other status is refused.`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const options = parseArgs(process.argv.slice(2));
        if (options.help) {
            console.log(USAGE);
        } else if (!options.input) {
            throw new Error('Pass a scryfall_id or oracle_id.');
        } else {
            const result = verifyCard({
                input: options.input,
                reviewer: options.reviewer,
                evidence: options.evidence,
                coveragePath: options.coverage,
                dbPath: options.db,
                libraryDir: options.library,
                testsDir: options.tests,
                gameDir: options.game,
                logPath: options.log,
            });
            if (options.json) {
                console.log(JSON.stringify({
                    ok: result.ok,
                    refused: Boolean(result.refused),
                    dryRun: Boolean(result.dryRun),
                    reason: result.reason ?? null,
                    scryfall_id: result.row?.scryfall_id ?? null,
                    status: result.row?.status ?? null,
                    report: result.report,
                }, null, 2));
            } else {
                console.log(result.report);
                if (result.refused) console.error(`\nRefused: ${result.reason}.`);
                else if (result.dryRun) console.log('\nRead-only: pass --reviewer=<name> and --evidence=<test name> to record verification.');
                else console.log(`\nVerified ${result.row.name} (${result.row.scryfall_id}) -> ${result.row.status}.`);
            }
            if (result.refused) process.exitCode = 1;
        }
    } catch (error) {
        console.error(`verify-card: ${error.message}`);
        process.exitCode = 1;
    }
}
