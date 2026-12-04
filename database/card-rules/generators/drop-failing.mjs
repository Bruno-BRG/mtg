// Remove library entries that the card harness reports as failing.
//
// Usage:
//   cargo test --test cards_library 2>&1 | node database/card-rules/generators/drop-failing.mjs
//   node database/card-rules/generators/drop-failing.mjs < harness-output.txt
//
// The harness prints one line per failing card as "<name> (<rules id>): <message>". Every
// library entry with a listed rules id is removed from its file. The ledger is untouched, so
// the dropped printings stay pending until they are implemented correctly.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LIBRARY_DIR } from './lib.mjs';
import { idOf, parseEntries } from './merge-library.mjs';

const output = readFileSync(0, 'utf8');
const failing = new Set([...output.matchAll(/\(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\):/g)].map(
    (match) => match[1],
));

let dropped = 0;
if (failing.size === 0) {
    console.log('no failing rules ids found in the input');
} else {
    for (const file of readdirSync(LIBRARY_DIR)) {
        if (!file.endsWith('.rs') || file === 'mod.rs') continue;
        const path = join(LIBRARY_DIR, file);
        const parsed = parseEntries(readFileSync(path, 'utf8'));
        const kept = parsed.entries.filter((entry) => !failing.has(idOf(entry.text)));
        const removed = parsed.entries.length - kept.length;
        if (removed === 0) continue;
        dropped += removed;
        writeFileSync(path, parsed.prefix + kept.map((entry) => entry.text).join('\n') + parsed.suffix);
        console.log(`${file}: dropped ${removed}`);
    }
}
console.log(JSON.stringify({ failingIds: failing.size, dropped }));
