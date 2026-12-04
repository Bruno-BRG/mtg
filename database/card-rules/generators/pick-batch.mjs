// Print a slice of a card pool that is still open (not in the library), so a worker can
// implement it without searching the pool itself.
//
// Usage:
//   node database/card-rules/generators/pick-batch.mjs --pool=<name> --slice=<k> [--size=20]
//       print slice k (0-based) of the open entries
//   node database/card-rules/generators/pick-batch.mjs --pool=<name> --claim [--size=20]
//       claim the next unclaimed slice for this pool, print it, and advance the claim counter
//   add --unranked to keep pool order instead of ranking
//
// Open entries are pending or audited pool rows whose scryfall_id is not in any library file.
// Rows are ranked by known-sentence coverage: the share of their Oracle sentences that already
// appear in implemented cards (after removing reminder text, replacing the card's own name with
// "~", and normalising numbers). Full coverage means every sentence has been implemented before.
// Each row prints on one line with its coverage and Oracle text.

import { DatabaseSync } from 'node:sqlite';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_DB_PATH, LIBRARY_DIR, REPO_ROOT } from './lib.mjs';

const args = Object.fromEntries(
    process.argv.slice(2).map((arg) => {
        const [key, value] = arg.replace(/^--/, '').split('=');
        return [key, value ?? true];
    }),
);
const pool = args.pool;
if (typeof pool !== 'string') {
    console.error('--pool=<name> is required');
    process.exit(2);
}
const size = Number(args.size ?? 20);
// Worker worktrees do not carry the untracked pool or catalog files, so fall back to the main checkout.
const MAIN_CHECKOUT = 'C:/dev/pessoal/mtg';
const poolsDir =
    typeof args.pools === 'string'
        ? args.pools
        : existsSync(join(REPO_ROOT, '.card-pools', `${pool}.json`))
          ? join(REPO_ROOT, '.card-pools')
          : join(MAIN_CHECKOUT, '.card-pools');
const claimsPath = join(poolsDir, 'claims.json');
const catalogPath = existsSync(DEFAULT_DB_PATH) ? DEFAULT_DB_PATH : join(MAIN_CHECKOUT, 'storage/app/database.sqlite');

const UUID = /"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/g;
const inLibrary = new Set();
for (const file of readdirSync(LIBRARY_DIR)) {
    if (!file.endsWith('.rs') || file === 'mod.rs') continue;
    for (const match of readFileSync(join(LIBRARY_DIR, file), 'utf8').matchAll(UUID)) inLibrary.add(match[1]);
}

/** Comparable sentences of an Oracle text. */
function sentencesOf(oracleText, name) {
    let text = (oracleText ?? '').replace(/\([^)]*\)/g, '');
    if (name) text = text.split(name).join('~');
    return text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((sentence) =>
            sentence
                .trim()
                .replace(/\s+/g, ' ')
                .replace(/\.$/, '')
                .toLowerCase()
                .replace(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|x|\d+)\b/g, 'n'),
        )
        .filter(Boolean);
}

// Sentences that appear in implemented cards: the DSL already expresses each of them.
const known = new Set();
for (const row of new DatabaseSync(catalogPath, { readOnly: true }).prepare('select scryfall_id, name, oracle_text from cards').all()) {
    if (!inLibrary.has(row.scryfall_id)) continue;
    for (const sentence of sentencesOf(row.oracle_text, row.name)) known.add(sentence);
}
const coverage = (row) => {
    const sentences = sentencesOf(row.oracle_text, row.name);
    if (sentences.length === 0) return 0;
    return sentences.filter((sentence) => known.has(sentence)).length / sentences.length;
};

// --pool=all reads every catalog row whose ledger status is pending or audited.
function allRows() {
    const statuses = new Map();
    for (const line of readFileSync(join(REPO_ROOT, 'database/card-rules/coverage.csv'), 'utf8').split(/\r?\n/).slice(1)) {
        if (!line) continue;
        const first = line.indexOf(',');
        const second = line.indexOf(',', first + 1);
        statuses.set(line.slice(first + 1, second), line.slice(line.lastIndexOf(',') + 1).trim());
    }
    return new DatabaseSync(catalogPath, { readOnly: true })
        .prepare('select scryfall_id, name, mana_cost, type_line, oracle_text from cards')
        .all()
        .map((row) => ({ ...row, status: statuses.get(row.scryfall_id) }));
}
const rows = pool === 'all' ? allRows() : JSON.parse(readFileSync(join(poolsDir, `${pool}.json`), 'utf8'));
const contains = typeof args.contains === 'string' ? new RegExp(args.contains, 'i') : null;
// --type=<regex> filters on the type line, e.g. --type='^(Instant|Sorcery)$'.
const typeFilter = typeof args.type === 'string' ? new RegExp(args.type, 'i') : null;
const open = rows.filter(
    (row) =>
        (row.status === 'pending' || row.status === 'audited') &&
        !inLibrary.has(row.scryfall_id) &&
        (!contains || contains.test(row.oracle_text ?? '')) &&
        (!typeFilter || typeFilter.test(row.type_line ?? '')),
);
const score = new Map(open.map((row) => [row.scryfall_id, coverage(row)]));
if (!args.unranked) {
    open.sort(
        (a, b) =>
            score.get(b.scryfall_id) - score.get(a.scryfall_id) ||
            (a.status === 'audited' ? 0 : 1) - (b.status === 'audited' ? 0 : 1),
    );
}

let slice;
if (args.claim) {
    const claims = existsSync(claimsPath) ? JSON.parse(readFileSync(claimsPath, 'utf8')) : {};
    slice = claims[pool] ?? 0;
    claims[pool] = slice + 1;
    writeFileSync(claimsPath, JSON.stringify(claims, null, 2));
} else {
    slice = Number(args.slice ?? 0);
}

const from = slice * size;
const batch = open.slice(from, from + size);
const flat = (text) => (text ?? '').replace(/\r?\n/g, ' / ');
console.log(`pool ${pool}, slice ${slice}: entries ${from + 1}-${from + batch.length} of ${open.length} open`);
for (const row of batch) {
    console.log(
        [
            row.scryfall_id,
            row.name,
            row.mana_cost || '-',
            row.type_line,
            row.status,
            `known=${score.get(row.scryfall_id).toFixed(2)}`,
            flat(row.oracle_text),
        ].join(' | '),
    );
}
if (batch.length === 0) console.log('no open entries in this slice; the pool is exhausted at this offset');
