// Merge card-library arrays by rules id.
//
// Workers add CardDef entries to the same library files, so cherry-picking their commits onto
// a moving main produces interleaved conflicts. This module keeps every entry already in the
// target file and appends the entries from the source whose rules id is not present yet.
// It also unions the `use` imports of both files.
//
// Usage (CLI, edits <target.rs> in place):
//   node database/card-rules/generators/merge-library.mjs <target.rs> <source.rs>
//
// Import: mergeLibraryText(targetText, sourceText) returns { text, added, skipped }.
// Run `cargo fmt` after merging.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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

/** Union the brace imports of both files into the target text. */
export function mergeImports(targetText, sourceText) {
    let merged = targetText;
    for (const path of ['super::super', 'crate::game']) {
        const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`use ${escaped}::\\{([^}]*)\\};`);
        const target = merged.match(re);
        const source = sourceText.match(re);
        if (!source) continue;
        const sourceNames = source[1].split(',').map((name) => name.trim()).filter(Boolean);
        if (!target) {
            const names = [...new Set(sourceNames)].sort().join(', ');
            merged = merged.replace(/(use super::super::\{[^}]*\};\r?\n)/, (block) => `${block}use ${path}::{ ${names} };\n`);
            continue;
        }
        const names = new Set([...target[1].split(',').map((name) => name.trim()).filter(Boolean), ...sourceNames]);
        merged = merged.replace(re, `use ${path}::{ ${[...names].sort().join(', ')} };`);
    }
    return merged;
}

/** Merge the entries of sourceText into targetText. Pure: returns the new text and counts. */
export function mergeLibraryText(targetText, sourceText) {
    const withImports = mergeImports(targetText, sourceText);
    const target = parseEntries(withImports);
    const source = parseEntries(sourceText);
    if (target.entries.length === 0) throw new Error('target library file has no CardDef entries');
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
    return { text: target.prefix + body + target.suffix, added: added.length, skipped };
}

function main() {
    const [targetPath, sourcePath] = process.argv.slice(2);
    if (!targetPath || !sourcePath) {
        console.error('usage: node merge-library.mjs <target.rs> <source.rs>');
        process.exit(2);
    }
    const result = mergeLibraryText(readFileSync(targetPath, 'utf8'), readFileSync(sourcePath, 'utf8'));
    writeFileSync(targetPath, result.text);
    console.log(JSON.stringify({ file: targetPath, added: result.added, skipped: result.skipped }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
