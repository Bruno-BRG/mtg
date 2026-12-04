// Generate CardDef entries for printings whose entire rules text is a template the engine
// already executes: vanilla creatures, creatures whose only text is supported keywords, and
// the five basic lands plus Wastes. No model is involved. The Oracle text is the audit, and
// the library harness (`cargo test --test cards_library`) is the gate: any entry the engine
// cannot execute fails closed and is removed by drop-failing.mjs.
//
// Usage:
//   node database/card-rules/generators/generate-simple.mjs [--out=<dir>] [--dry-run]
//
// Writes creatures.rs and lands.rs staging files (entries only) for merge-library.mjs.
// Only printings still pending or audited are emitted; ids already in the library are skipped.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { COVERAGE_PATH, DEFAULT_DB_PATH, LIBRARY_DIR, REPO_ROOT } from './lib.mjs';

const args = Object.fromEntries(
    process.argv.slice(2).map((arg) => {
        const [key, value] = arg.replace(/^--/, '').split('=');
        return [key, value ?? true];
    }),
);
const outDir = typeof args.out === 'string' ? args.out : join(REPO_ROOT, '.card-pools', 'simple');

const UUID = /"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/g;
const CREATURE_PREFIX = 'Creature — ';
const BASIC_NAMES = new Set(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Wastes']);
const PLAIN_NUMBER = /^\d+$/;

// Keyword lines the engine enforces exactly, mapped to their Rust constructors.
const KEYWORDS = new Map([
    ['flying', 'Keyword::Flying'],
    ['trample', 'Keyword::Trample'],
    ['first strike', 'Keyword::FirstStrike'],
    ['double strike', 'Keyword::DoubleStrike'],
    ['vigilance', 'Keyword::Vigilance'],
    ['haste', 'Keyword::Haste'],
    ['deathtouch', 'Keyword::Deathtouch'],
    ['lifelink', 'Keyword::Lifelink'],
    ['reach', 'Keyword::Reach'],
    ['menace', 'Keyword::Menace'],
    ['defender', 'Keyword::Defender'],
    ['indestructible', 'Keyword::Indestructible'],
    ['hexproof', 'Keyword::Hexproof'],
    ['shroud', 'Keyword::Shroud'],
    ['flash', 'Keyword::Flash'],
    ['protection from artifacts', 'Keyword::Protection(ProtectionFrom::Artifacts)'],
    ['protection from creatures', 'Keyword::Protection(ProtectionFrom::Creatures)'],
    ['protection from white', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::White))'],
    ['protection from blue', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Blue))'],
    ['protection from black', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Black))'],
    ['protection from red', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Red))'],
    ['protection from green', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Green))'],
]);

/** Rust keyword expressions for an Oracle text, or null when any text is not a keyword. */
export function keywordsOf(oracleText) {
    const text = (oracleText ?? '').replace(/\([^)]*\)/g, '').trim();
    if (text === '') return [];
    const found = [];
    for (const line of text.split('\n')) {
        const trimmed = line.trim();
        if (trimmed === '') continue;
        for (const part of trimmed.split(',')) {
            const key = part.trim().toLowerCase();
            const ward = key.match(/^ward \{(\d)\}$/);
            if (ward) {
                found.push(`Keyword::Ward(${ward[1]})`);
                continue;
            }
            const rust = KEYWORDS.get(key);
            if (!rust) return null;
            found.push(rust);
        }
    }
    return found;
}

function isPlainCreature(row) {
    return (
        typeof row.type_line === 'string' &&
        row.type_line.startsWith(CREATURE_PREFIX) &&
        !row.name.includes(' // ') &&
        row.mana_cost &&
        PLAIN_NUMBER.test(String(row.power ?? '')) &&
        PLAIN_NUMBER.test(String(row.toughness ?? ''))
    );
}

function isBasicLand(row) {
    return (
        BASIC_NAMES.has(row.name) &&
        (row.type_line === 'Basic Land' || row.type_line === `Basic Land — ${row.name}`)
    );
}

const escapeRust = (text) => text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function creatureEntry(row, keywords) {
    return [
        '    CardDef::creature(',
        `        "${row.scryfall_id}",`,
        `        "${escapeRust(row.name)}",`,
        `        "${escapeRust(row.mana_cost)}",`,
        `        ${Number(row.power)},`,
        `        ${Number(row.toughness)},`,
        `        &[${keywords.join(', ')}],`,
        '        &[],',
        '    ),',
    ].join('\n');
}

function landEntry(row) {
    return [
        '    CardDef {',
        `        rules_id: "${row.scryfall_id}",`,
        `        name: "${escapeRust(row.name)}",`,
        '        cost: "",',
        '        kind: Kind::Land,',
        '        keywords: &[],',
        '        abilities: &[],',
        '    },',
    ].join('\n');
}

function readStatuses() {
    const statuses = new Map();
    for (const line of readFileSync(COVERAGE_PATH, 'utf8').split(/\r?\n/).slice(1)) {
        if (!line) continue;
        const firstComma = line.indexOf(',');
        const secondComma = line.indexOf(',', firstComma + 1);
        const lastComma = line.lastIndexOf(',');
        statuses.set(line.slice(firstComma + 1, secondComma), line.slice(lastComma + 1).trim());
    }
    return statuses;
}

function readLibraryIds() {
    const ids = new Set();
    for (const file of readdirSync(LIBRARY_DIR)) {
        if (!file.endsWith('.rs') || file === 'mod.rs') continue;
        for (const match of readFileSync(join(LIBRARY_DIR, file), 'utf8').matchAll(UUID)) ids.add(match[1]);
    }
    return ids;
}

const statuses = readStatuses();
const inLibrary = readLibraryIds();
const db = new DatabaseSync(DEFAULT_DB_PATH, { readOnly: true });
const rows = db
    .prepare('select scryfall_id, name, mana_cost, type_line, oracle_text, power, toughness from cards')
    .all();

const creatures = [];
const lands = [];
const skipped = { implemented: 0, library: 0 };
for (const row of rows) {
    const status = statuses.get(row.scryfall_id);
    if (status !== 'pending' && status !== 'audited') {
        skipped.implemented++;
        continue;
    }
    if (inLibrary.has(row.scryfall_id)) {
        skipped.library++;
        continue;
    }
    if (isBasicLand(row)) {
        lands.push(landEntry(row));
        continue;
    }
    if (!isPlainCreature(row)) continue;
    const keywords = keywordsOf(row.oracle_text);
    if (keywords === null) continue;
    creatures.push({ row, text: creatureEntry(row, keywords), keywords });
}

const header = '// Generated by database/card-rules/generators/generate-simple.mjs. Entries only.\n';
const summary = {
    creatures: creatures.length,
    creaturesWithKeywords: creatures.filter((c) => c.keywords.length > 0).length,
    basicLands: lands.length,
    skipped,
};
console.log(JSON.stringify(summary));
console.log('sample creatures:', creatures.slice(0, 3).map((c) => c.row.name).join(' | '));

if (!args['dry-run']) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'creatures.rs'), header + creatures.map((c) => c.text).join('\n') + '\n');
    writeFileSync(join(outDir, 'lands.rs'), header + lands.join('\n') + '\n');
    console.log(`wrote staging files to ${outDir}`);
}
