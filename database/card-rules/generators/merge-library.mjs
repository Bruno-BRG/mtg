// Structurally merge two card-library arrays.
//
// Workers build card batches in isolated worktrees. Their commits append entries to the
// same arrays, so cherry-picking them onto a moving main produces interleaved conflicts.
// This script merges by rules identity instead: keep every entry already in the target
// file, then append entries from the source whose rules_id is not present.
//
// Usage:
//   node database/card-rules/generators/merge-library.mjs <target.rs> <source.rs>
//
// It edits <target.rs> in place and prints { file, added, skipped } as JSON. The target
// must already contain at least one entry; the source may be any library file of the
// same card type. Whitespace between entries is normalized to one blank-free newline;
// run `cargo fmt` afterwards.

import { readFileSync, writeFileSync } from 'node:fs';

/** Split a library file into its prefix, top-level CardDef entries and suffix. */
export function parseEntries(text) {
    const entries = [];
    let i = 0;
    while (i < text.length) {
        while (i < text.length && !(text.startsWith('    CardDef', i) && (i === 0 || text[i - 1] === '\n'))) i++;
        if (i >= text.length) break;
        const start = i;
        let depth = 0;
        let inString = false;
        let inComment = false;
        let j = i;
        for (; j < text.length; j++) {
            const c = text[j];
            if (inComment) {
                if (c === '\n') inComment = false;
                continue;
            }
            if (inString) {
                if (c === '\\') {
                    j++;
                } else if (c === '"') {
                    inString = false;
                }
                continue;
            }
            if (c === '"') {
                inString = true;
                continue;
            }
            if (c === '/' && text[j + 1] === '/') {
                inComment = true;
                continue;
            }
            if (c === '(' || c === '{' || c === '[') depth++;
            else if (c === ')' || c === '}' || c === ']') depth--;
            else if (c === ',' && depth === 0) {
                j++;
                break;
            }
        }
        entries.push({ start, end: j, text: text.slice(start, j) });
        i = j;
    }
    if (entries.length === 0) return { prefix: text, entries, suffix: '' };
    return {
        prefix: text.slice(0, entries[0].start),
        entries,
        suffix: text.slice(entries[entries.length - 1].end),
    };
}

/** The stable rules id of one entry: its rules_id field or first quoted UUID. */
export function idOf(entry) {
    const match =
        entry.match(/rules_id:\s*"([^"]+)"/) ||
        entry.match(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/);
    return match ? match[1] : null;
}

const [targetPath, sourcePath] = process.argv.slice(2);
if (!targetPath || !sourcePath) {
    console.error('usage: node merge-library.mjs <target.rs> <source.rs>');
    process.exit(2);
}

/** Union the brace imports of both files into the target text. */
export function mergeImports(targetText, sourceText) {
    const union = (path) => {
        const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`use ${escaped}::\\{([^}]*)\\};`);
        const target = targetText.match(re);
        const source = sourceText.match(re);
        if (!source) return;
        if (!target) {
            targetText = targetText.replace(
                /(use super::super::\{[^}]*\};\r?\n)/,
                (block) => `${block}use ${path}::{ ${[...new Set(source[1].split(',').map((n) => n.trim()).filter(Boolean))].sort().join(', ')} };\n`,
            );
            return;
        }
        const names = new Set(
            target[1]
                .split(',')
                .map((name) => name.trim())
                .filter(Boolean),
        );
        for (const name of source[1]
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)) {
            names.add(name);
        }
        targetText = targetText.replace(re, `use ${path}::{ ${[...names].sort().join(', ')} };`);
    };
    union('super::super');
    union('crate::game');
    return targetText;
}

const sourceText = readFileSync(sourcePath, 'utf8');
const withImports = mergeImports(readFileSync(targetPath, 'utf8'), sourceText);
const target = parseEntries(withImports);
const source = parseEntries(sourceText);
if (target.entries.length === 0) throw new Error(`no CardDef entries in ${targetPath}`);

const seen = new Set(target.entries.map((entry) => idOf(entry.text)).filter(Boolean));
const added = [];
let skipped = 0;
for (const entry of source.entries) {
    const id = idOf(entry.text);
    if (id && seen.has(id)) {
        skipped++;
        continue;
    }
    if (id) seen.add(id);
    added.push(entry.text);
}

const body = [...target.entries.map((entry) => entry.text), ...added].join('\n');
writeFileSync(targetPath, target.prefix + body + target.suffix);
console.log(JSON.stringify({ file: targetPath, added: added.length, skipped }));
