import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const HEADER = 'batch,scryfall_id,name,status';
const BATCH_SIZE = 100; // 10 agents x 10 cards
const ROW = /^(\d+),([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}),"(?:[^"\r\n]|"")*",(pending|audited|implemented|verified)$/i;

export function summarizeCoverage(csv) {
    const [header, ...rows] = csv.trimEnd().split(/\r?\n/);
    if (header !== HEADER || rows.length === 0) throw new Error('Missing coverage header or rows.');
    const batches = [];
    const seen = new Set();
    for (const [index, row] of rows.entries()) {
        const match = ROW.exec(row);
        if (!match) throw new Error(`Invalid coverage row at line ${index + 2}.`);
        const [, rawBatch, rawId, rawStatus] = match;
        const id = rawId.toLowerCase();
        const status = rawStatus.toLowerCase();
        const expectedBatch = Math.floor(index / BATCH_SIZE) + 1;
        if (Number(rawBatch) !== expectedBatch) throw new Error(`Expected batch ${expectedBatch} at line ${index + 2}.`);
        if (seen.has(id)) throw new Error(`Duplicate card ID: ${id}.`);
        seen.add(id);
        const totals = (batches[expectedBatch - 1] ??= { pending: 0, audited: 0, implemented: 0, verified: 0 });
        totals[status]++;
    }
    return batches;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const batches = summarizeCoverage(readFileSync(new URL('./coverage.csv', import.meta.url), 'utf8'));
    const complete = (batch) => batch.pending + batch.audited + batch.implemented === 0;
    if (process.argv.length === 3 && /^[1-9]\d*$/.test(process.argv[2])) {
        const id = Number(process.argv[2]);
        const batch = batches[id - 1];
        if (!batch) throw new Error(`No batch ${id}.`);
        console.log(JSON.stringify({ batch: id, ...batch, complete: complete(batch) }, null, 2));
        if (!complete(batch)) process.exitCode = 1;
    } else if (process.argv.length === 2) {
        const totals = { pending: 0, audited: 0, implemented: 0, verified: 0 };
        for (const batch of batches) for (const status of Object.keys(totals)) totals[status] += batch[status];
        console.log(JSON.stringify({ ...totals, batches: batches.length, completeBatches: batches.filter(complete).length }, null, 2));
    } else {
        throw new Error('Pass no arguments for totals, or a positive batch number to check a batch.');
    }
}
