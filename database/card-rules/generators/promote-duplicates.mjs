// Promote printings whose rules identity already has an implemented sibling.
//
// These rows need no new rules: the card definition already exists. They still
// need an engine lookup by their own stable id, so a row is promoted only when
// its scryfall_id is present in src/game/cards/library/*.rs. That check makes
// the alias requirement explicit instead of silently marking a printing the
// engine cannot resolve.
//
// Usage:
//   node database/card-rules/generators/promote-duplicates.mjs            # dry run
//   node database/card-rules/generators/promote-duplicates.mjs --apply
//   node database/card-rules/generators/promote-duplicates.mjs --db=<path> --library=<dir>

import { pathToFileURL } from 'node:url';
import {
    COVERAGE_PATH,
    DEFAULT_DB_PATH,
    LIBRARY_DIR,
    groupPrintings,
    loadLibraryIds,
    readCatalog,
    readCoverage,
    replaceRowStatus,
    writeCoverage,
} from './lib.mjs';

/**
 * @returns {{promotions: object[], skipped: object[]}}
 * `promotions` are pending/audited rows whose id the library already knows and
 * whose group contains an implemented or verified printing.
 */
export function collectPromotions(groups, libraryIds, { statuses = ['pending', 'audited'] } = {}) {
    const promotions = [];
    const skipped = [];
    for (const group of groups.values()) {
        const implemented = group.printings.filter(
            (printing) => printing.status === 'implemented' || printing.status === 'verified',
        );
        if (implemented.length === 0) continue;
        const source = implemented[0];
        for (const printing of group.printings) {
            if (!statuses.includes(printing.status)) continue;
            const candidate = {
                oracle_id: group.identity.id,
                name: group.name,
                scryfall_id: printing.scryfall_id,
                status: printing.status,
                batch: printing.batch,
                duplicate_of: source.scryfall_id,
                lineIndex: printing.lineIndex,
            };
            if (libraryIds.has(printing.scryfall_id)) promotions.push(candidate);
            else skipped.push({ ...candidate, reason: 'library-id-missing' });
        }
    }
    promotions.sort((a, b) => a.batch - b.batch || (a.scryfall_id < b.scryfall_id ? -1 : 1));
    skipped.sort((a, b) => a.batch - b.batch || (a.scryfall_id < b.scryfall_id ? -1 : 1));
    return { promotions, skipped };
}

/** Apply the promotions to the ledger in one write. */
export function applyPromotions(coveragePath, promotions) {
    const coverage = readCoverage(coveragePath);
    let changed = 0;
    for (const promotion of promotions) {
        const row = coverage.rows.find(
            (candidate) =>
                candidate.scryfall_id === promotion.scryfall_id
                && (candidate.status === 'pending' || candidate.status === 'audited'),
        );
        if (!row) continue;
        replaceRowStatus(coverage.lines, row, 'implemented');
        changed += 1;
    }
    if (changed > 0) writeCoverage(coveragePath, coverage);
    return changed;
}

export function parseArgs(argv) {
    const options = {
        apply: false,
        coverage: COVERAGE_PATH,
        db: DEFAULT_DB_PATH,
        library: LIBRARY_DIR,
        statuses: ['pending', 'audited'],
        json: false,
        help: false,
    };
    for (const argument of argv) {
        if (argument === '--apply') {
            options.apply = true;
            continue;
        }
        if (argument === '--json') {
            options.json = true;
            continue;
        }
        if (argument === '--help' || argument === '-h') {
            options.help = true;
            continue;
        }
        const match = /^--([a-z-]+)=(.*)$/.exec(argument);
        if (!match) throw new Error(`Unknown argument: ${argument}`);
        const [, key, value] = match;
        if (key === 'coverage') options.coverage = value;
        else if (key === 'db') options.db = value;
        else if (key === 'library') options.library = value;
        else if (key === 'status') options.statuses = value.split(',').map((status) => status.trim().toLowerCase()).filter(Boolean);
        else throw new Error(`Unknown option: --${key}`);
    }
    return options;
}

export function runPromote(options) {
    const coverage = readCoverage(options.coverage);
    const catalog = readCatalog(options.db);
    const groups = groupPrintings(coverage.rows, catalog);
    const libraryIds = loadLibraryIds(options.library);
    const { promotions, skipped } = collectPromotions(groups, libraryIds, { statuses: options.statuses });
    const promoted = options.apply ? applyPromotions(options.coverage, promotions) : 0;
    return {
        groups: groups.size,
        candidates: promotions.length + skipped.length,
        promotions,
        skipped,
        promoted,
        applied: options.apply,
    };
}

export function formatSummary(result) {
    const lines = [];
    lines.push(`Rules-identity groups: ${result.groups}`);
    lines.push(`Duplicate candidates (${result.applied ? 'apply' : 'dry run'}): ${result.candidates}`);
    lines.push(`Promotable (library id already present): ${result.promotions.length}`);
    lines.push(`Skipped (library id missing): ${result.skipped.length}`);
    const sample = result.promotions.slice(0, 10);
    if (sample.length > 0) {
        lines.push('Promotable printings:');
        for (const entry of sample) lines.push(`  ${entry.scryfall_id}  ${entry.name} (${entry.status} -> implemented, duplicate of ${entry.duplicate_of})`);
        if (result.promotions.length > sample.length) lines.push(`  ... ${result.promotions.length - sample.length} more`);
    }
    if (result.skipped.length > 0) {
        lines.push('Skipped:');
        for (const entry of result.skipped.slice(0, 10)) lines.push(`  ${entry.scryfall_id}  ${entry.name} (add this id to the library first)`);
        if (result.skipped.length > 10) lines.push(`  ... ${result.skipped.length - 10} more`);
    }
    lines.push(result.applied ? `Marked implemented: ${result.promoted}` : 'Dry run: pass --apply to update coverage.csv.');
    return lines.join('\n');
}

const USAGE = `Usage: node promote-duplicates.mjs [options]

Options:
  --apply            Write the promotions (default: dry run)
  --status=<a,b>     Candidate statuses (default: pending,audited)
  --db=<path>        Catalog SQLite path
  --coverage=<path>  Ledger path
  --library=<dir>    Library directory
  --json             Print a machine-readable summary
  --help             Show this help`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const options = parseArgs(process.argv.slice(2));
        if (options.help) {
            console.log(USAGE);
        } else {
            const result = runPromote(options);
            if (options.json) {
                console.log(JSON.stringify({
                    groups: result.groups,
                    candidates: result.candidates,
                    promotable: result.promotions.length,
                    skipped: result.skipped.length,
                    promoted: result.promoted,
                    applied: result.applied,
                }, null, 2));
            } else {
                console.log(formatSummary(result));
            }
        }
    } catch (error) {
        console.error(`promote-duplicates: ${error.message}`);
        process.exitCode = 1;
    }
}
