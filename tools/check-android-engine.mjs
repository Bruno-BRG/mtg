#!/usr/bin/env node
// Guards the Android port: mtg-mobile patches engine sources to drop Java APIs Android does not have.
// This fails when engine/src/main/java gains a new use of one of them, so the patch cannot silently rot.
// The allowlist holds today's occurrences. When one is fixed or removed, lower its count or delete the entry.
// `.getFirst()` on Forge's own FCollection is fine on Android, but this scan cannot see types: it needs an allowlist
// entry too.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = join(root, 'engine', 'src', 'main', 'java');

const RULES = [
    { id: 'virtual-thread', pattern: /Thread\.ofVirtual\b/, fix: 'use EngineThreads.start' },
    { id: 'platform-thread', pattern: /Thread\.ofPlatform\b/, fix: 'use EngineThreads.daemon' },
    { id: 'system-logger', pattern: /System\s*\.\s*(?:getLogger|Logger)\b/, fix: 'use EngineLog' },
    { id: 'stream-to-list', pattern: /\.toList\s*\(\s*\)/, fix: 'use .collect(Collectors.toList())' },
    { id: 'get-first', pattern: /\.getFirst\s*\(\s*\)/, fix: 'use .get(0), or allowlist a Forge collection' },
    { id: 'get-last', pattern: /\.getLast\s*\(\s*\)/, fix: 'use .get(size - 1)' },
    { id: 'reversed', pattern: /\.reversed\s*\(\s*\)/, fix: 'copy and reverse' },
];

// file, rule, how many occurrences the mtg-mobile patch (patches/engine-android.patch) or a Forge collection covers.
const INTERNAL = 'engine/src/main/java/com/manaforge/engine/internal/';
const ALLOWED = [
    { file: `${INTERNAL}DeckResolver.java`, rule: 'stream-to-list', count: 3 },
    { file: `${INTERNAL}ForgeMatchEngine.java`, rule: 'stream-to-list', count: 2 },
    { file: `${INTERNAL}ForgeMatchEngine.java`, rule: 'virtual-thread', count: 1 },
    { file: `${INTERNAL}ForgeRuntime.java`, rule: 'platform-thread', count: 1 },
    { file: `${INTERNAL}ForgeRuntime.java`, rule: 'system-logger', count: 3 },
    { file: `${INTERNAL}HeadlessGui.java`, rule: 'virtual-thread', count: 1 },
    { file: `${INTERNAL}HumanController.java`, rule: 'get-first', count: 1 },
    { file: `${INTERNAL}HumanController.java`, rule: 'stream-to-list', count: 5 },
    { file: `${INTERNAL}MatchRuntime.java`, rule: 'system-logger', count: 3 },
    { file: `${INTERNAL}ViewProjector.java`, rule: 'get-first', count: 1 },
    { file: `${INTERNAL}ViewProjector.java`, rule: 'stream-to-list', count: 1 },
];

function javaFiles(dir) {
    const found = [];
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
            found.push(...javaFiles(path));
        } else if (name.endsWith('.java')) {
            found.push(path);
        }
    }
    return found;
}

let files;
try {
    files = javaFiles(sourceRoot);
} catch (error) {
    console.error(`Cannot read ${sourceRoot}: ${error.message}`);
    process.exit(1);
}

const found = new Map(); // "file\0rule" -> [{line, text}]
for (const path of files) {
    const file = relative(root, path).split(sep).join('/');
    const lines = readFileSync(path, 'utf8').split(/\r?\n/);
    lines.forEach((text, index) => {
        for (const rule of RULES) {
            if (rule.pattern.test(text)) {
                const key = `${file}\0${rule.id}`;
                if (!found.has(key)) {
                    found.set(key, []);
                }
                found.get(key).push({ line: index + 1, text: text.trim() });
            }
        }
    });
}

const extra = [];
for (const [key, hits] of found) {
    const [file, ruleId] = key.split('\0');
    const allowed = ALLOWED.find((entry) => entry.file === file && entry.rule === ruleId);
    const limit = allowed ? allowed.count : 0;
    if (hits.length > limit) {
        const rule = RULES.find((candidate) => candidate.id === ruleId);
        for (const hit of hits.slice(limit)) {
            extra.push({ file, line: hit.line, text: hit.text, rule, count: `${hits.length} found, ${limit} allowed` });
        }
    }
}

if (extra.length > 0) {
    console.error('Android engine guard: new uses of APIs the mobile build patches out:');
    for (const item of extra) {
        console.error(`  ${item.file}:${item.line}  [${item.rule.id}]  ${item.text}`);
        console.error(`      ${item.rule.fix} (${item.count})`);
    }
    console.error('Update tools/check-android-engine.mjs only for code the Android patch already handles.');
    process.exit(1);
}

const allowedTotal = ALLOWED.reduce((sum, entry) => sum + entry.count, 0);
console.log(`Android engine guard: ok (${files.length} files, ${allowedTotal} allowlisted occurrences)`);
