import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const libraryDir = 'C:/dev/pessoal/mtg/src/game/cards/library';
const ids = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.startsWith('wave_') && name.endsWith('.rs'))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) {
        ids.add(match[1].toLowerCase());
    }
}
console.log(`wave ids: ${ids.size}`);

const csvPath = 'C:/dev/pessoal/mtg/database/card-rules/coverage.csv';
const source = readFileSync(csvPath, 'utf8');
const eol = source.includes('\r\n') ? '\r\n' : '\n';
const lines = source.split(/\r?\n/);
let changed = 0;
for (let index = 1; index < lines.length; index += 1) {
    const match = /^(\d+),([a-f0-9-]{36}),"(.*)",(pending|audited|implemented|verified)$/i.exec(lines[index]);
    if (!match) continue;
    const id = match[2].toLowerCase();
    if (!ids.has(id)) continue;
    const status = match[4].toLowerCase();
    if (status === 'implemented') {
        ids.delete(id);
        continue;
    }
    if (status !== 'audited' && status !== 'pending') {
        console.error(`unexpected status for ${id}: ${status}`);
        continue;
    }
    lines[index] = lines[index].replace(/,(?:audited|pending)$/, ',implemented');
    changed += 1;
    ids.delete(id);
}
if (ids.size > 0) console.error(`ids not found in ledger: ${[...ids].join(', ')}`);
writeFileSync(csvPath, lines.join(eol), 'utf8');
console.log(`marked implemented: ${changed}`);
