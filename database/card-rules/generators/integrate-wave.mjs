// Integrate finished worker branches into the working tree in one pass. Nothing is committed.
//
// Usage:
//   node database/card-rules/generators/integrate-wave.mjs <branch> [<branch> ...]
//
// Library files merge by rules id (merge-library.mjs). Every other changed file is applied
// as a three-way patch from the branch's diff against its merge base with HEAD. After this the
// supervisor runs one build and one harness pass, drops failing entries, marks the rest
// implemented, and commits once.

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from './lib.mjs';
import { mergeLibraryText } from './merge-library.mjs';

const LIBRARY_PREFIX = 'src/game/cards/library/';
const branches = process.argv.slice(2);
if (branches.length === 0) {
    console.error('usage: node integrate-wave.mjs <branch> [<branch> ...]');
    process.exit(2);
}

const git = (args) => execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const outDir = join(REPO_ROOT, '.card-pools', 'integrate');
mkdirSync(outDir, { recursive: true });

const report = [];
for (const branch of branches) {
    const base = git(['merge-base', 'HEAD', branch]).trim();
    const changed = git(['diff', '--name-only', base, branch]).split(/\r?\n/).filter(Boolean);
    const libraryFiles = changed.filter((file) => file.startsWith(LIBRARY_PREFIX) && file.endsWith('.rs'));
    const otherFiles = changed.filter((file) => !libraryFiles.includes(file));

    for (const file of libraryFiles) {
        const source = git(['show', `${branch}:${file}`]);
        const target = readFileSync(join(REPO_ROOT, file), 'utf8');
        const result = mergeLibraryText(target, source);
        writeFileSync(join(REPO_ROOT, file), result.text);
        report.push({ branch, file, added: result.added, skipped: result.skipped });
    }

    if (otherFiles.length > 0) {
        const patchPath = join(outDir, `${branch}.patch`);
        writeFileSync(patchPath, git(['diff', base, branch, '--', ...otherFiles]));
        const applied = spawnSync('git', ['apply', '--3way', patchPath], { cwd: REPO_ROOT, encoding: 'utf8' });
        if (applied.status !== 0) {
            console.error(`git apply failed for ${branch}:\n${applied.stderr}`);
            process.exit(1);
        }
        report.push({ branch, patched: otherFiles });
    }
}

for (const line of report) console.log(JSON.stringify(line));
const added = report.reduce((total, line) => total + (line.added ?? 0), 0);
console.log(JSON.stringify({ branches: branches.length, cardsAdded: added }));
