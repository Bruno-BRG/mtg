import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeCoverage } from './check-coverage.mjs';

const HEADER = 'batch,scryfall_id,name,status';
const row = (id, status, batch = 1) =>
    `${batch},00000000-0000-0000-0000-${String(id).padStart(12, '0')},"Card, the ""Quoted""",${status}`;

test('keeps implementation and verification counts separate', () => {
    assert.deepEqual(summarizeCoverage([HEADER, row(1, 'implemented'), row(2, 'verified')].join('\n')), [
        { pending: 0, audited: 0, implemented: 1, verified: 1 },
    ]);
});

test('rejects duplicate cards, unknown statuses and skipped batches', () => {
    assert.throws(() => summarizeCoverage([HEADER, row(1, 'pending'), row(1, 'verified')].join('\n')), /Duplicate/);
    assert.throws(() => summarizeCoverage([HEADER, row(1, 'done')].join('\n')), /Invalid coverage row/);
    assert.throws(() => summarizeCoverage([HEADER, row(1, 'pending', 2)].join('\n')), /Expected batch 1/);
});
