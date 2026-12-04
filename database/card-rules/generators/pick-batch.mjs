// Print a slice of a card pool that is still open (not in the library), so a worker can
// implement it without searching the pool itself.
//
// Usage:
//   node database/card-rules/generators/pick-batch.mjs --pool=<name> --slice=<k> [--size=14]
//       print slice k (0-based) of the open entries
//   node database/card-rules/generators/pick-batch.mjs --pool=<name> --claim [--size=14]
//       claim the next unclaimed slice for this pool, print it, and advance the claim counter
//
// Open entries are pending or audited pool rows whose scryfall_id is not in any library file.
// Audited rows come first. Each row prints on one line with its Oracle text.

import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { LIBRARY_DIR, REPO_ROOT } from './lib.mjs';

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
const size = Number(args.size ?? 14);
// Worker worktrees do not carry the untracked pool files, so fall back to the main checkout.
const MAIN_CHECKOUT = 'C:/dev/pessoal/mtg/.card-pools';
const poolsDir =
    typeof args.pools === 'string'
        ? args.pools
        : existsSync(join(REPO_ROOT, '.card-pools', `${pool}.json`))
          ? join(REPO_ROOT, '.card-pools')
          : MAIN_CHECKOUT;
const claimsPath = join(poolsDir, 'claims.json');

const UUID = /"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/g;
const inLibrary = new Set();
for (const file of readdirSync(LIBRARY_DIR)) {
    if (!file.endsWith('.rs') || file === 'mod.rs') continue;
    for (const match of readFileSync(join(LIBRARY_DIR, file), 'utf8').matchAll(UUID)) inLibrary.add(match[1]);
}

const rows = JSON.parse(readFileSync(join(poolsDir, `${pool}.json`), 'utf8'));
const open = rows
    .filter((row) => (row.status === 'pending' || row.status === 'audited') && !inLibrary.has(row.scryfall_id))
    .sort((a, b) => (a.status === 'audited' ? 0 : 1) - (b.status === 'audited' ? 0 : 1));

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
        [row.scryfall_id, row.name, row.mana_cost || '-', row.type_line, row.status, flat(row.oracle_text)].join(' | '),
    );
}
if (batch.length === 0) console.log('no open entries in this slice; the pool is exhausted at this offset');
