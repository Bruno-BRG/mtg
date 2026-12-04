// Shared helpers for the card-rules generators.
//
// The tools here read two sources of truth:
//   - database/card-rules/coverage.csv, the per-printing status ledger
//   - storage/app/database.sqlite, the local Scryfall printing catalog
//
// Keep this module free of card classification: `pool.mjs` owns that table so it
// stays a single, editable data object.

import { createHash } from 'node:crypto';
import {
    appendFileSync,
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const COVERAGE_PATH = join(REPO_ROOT, 'database/card-rules/coverage.csv');
export const DEFAULT_DB_PATH = join(REPO_ROOT, 'storage/app/database.sqlite');
export const LIBRARY_DIR = join(REPO_ROOT, 'src/game/cards/library');
export const TESTS_DIR = join(REPO_ROOT, 'tests');
export const GAME_DIR = join(REPO_ROOT, 'src/game');
export const VERIFICATION_LOG_PATH = join(REPO_ROOT, 'database/card-rules/verification-log.csv');

export const COVERAGE_HEADER = 'batch,scryfall_id,name,status';
export const STATUSES = ['pending', 'audited', 'implemented', 'verified'];
export const BATCH_SIZE = 100;
export const UUID_PATTERN = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ROW_RE = new RegExp(`^(\\d+),(${UUID_PATTERN}),"(.*)",(pending|audited|implemented|verified)$`, 'i');

// ---------------------------------------------------------------- coverage.csv

/**
 * Parse the ledger while retaining the raw lines so callers can rewrite one
 * status without reformatting the rest of the file.
 */
export function parseCoverage(source) {
    const eol = source.includes('\r\n') ? '\r\n' : '\n';
    const lines = source.split(/\r?\n/);
    if (lines[0] !== COVERAGE_HEADER) throw new Error(`Expected coverage header "${COVERAGE_HEADER}".`);

    const rows = [];
    const seen = new Set();
    for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
        const raw = lines[lineIndex];
        if (raw === '') continue;
        const match = ROW_RE.exec(raw);
        if (!match) throw new Error(`Invalid coverage row at line ${lineIndex + 1}.`);
        const [, rawBatch, rawId, rawName, rawStatus] = match;
        const scryfall_id = rawId.toLowerCase();
        if (seen.has(scryfall_id)) throw new Error(`Duplicate card ID: ${scryfall_id}.`);
        seen.add(scryfall_id);
        rows.push({
            lineIndex,
            raw,
            batch: Number(rawBatch),
            scryfall_id,
            name: rawName.replace(/""/g, '"'),
            status: rawStatus.toLowerCase(),
        });
    }
    return { eol, lines, rows };
}

export function readCoverage(coveragePath = COVERAGE_PATH) {
    return parseCoverage(readFileSync(coveragePath, 'utf8'));
}

/** Rewrite the trailing status field of one row; the rest of the line is untouched. */
export function replaceRowStatus(lines, row, status) {
    if (!STATUSES.includes(status)) throw new Error(`Unknown status: ${status}.`);
    lines[row.lineIndex] = row.raw.replace(/,(?:pending|audited|implemented|verified)$/i, `,${status}`);
}

export function writeCoverage(coveragePath, coverage) {
    writeFileSync(coveragePath, coverage.lines.join(coverage.eol), 'utf8');
}

// -------------------------------------------------------------------- catalog

/**
 * Open the catalog read-only. Node's sqlite module is stable enough for this
 * local tooling path; the same module backs the other card-rules scripts.
 */
export function openCatalog(dbPath = DEFAULT_DB_PATH) {
    if (!existsSync(dbPath)) {
        throw new Error(`Catalog database not found at ${dbPath}. Run \`laravel cards:sync\` or pass --db=<path>.`);
    }
    let db;
    try {
        db = new DatabaseSync(dbPath, { readOnly: true });
    } catch (error) {
        throw new Error(`Cannot open catalog ${dbPath}: ${error.message}`);
    }
    let hasCards = false;
    try {
        hasCards = db.prepare("select count(*) as count from sqlite_master where type = 'table' and name = 'cards'").get().count > 0;
    } catch (error) {
        db.close();
        throw new Error(`Cannot inspect catalog ${dbPath}: ${error.message}`);
    }
    if (!hasCards) {
        db.close();
        throw new Error(`Catalog ${dbPath} has no cards table. Run \`laravel cards:sync\` first.`);
    }
    return db;
}

/**
 * Load every printing into a Map keyed by lowercase scryfall_id. `oracle_id` is
 * read when the schema carries it; the current catalog does not persist it, so
 * callers fall back to a derived rules identity.
 */
export function loadCatalog(db) {
    const columns = new Set(db.prepare('PRAGMA table_info(cards)').all().map((column) => column.name));
    const value = (row, column) => (columns.has(column) ? (row[column] ?? '') : '');
    const cards = new Map();
    for (const row of db.prepare('select * from cards').all()) {
        const scryfall_id = String(row.scryfall_id ?? '').toLowerCase();
        if (!scryfall_id) continue;
        cards.set(scryfall_id, {
            scryfall_id,
            name: value(row, 'name'),
            mana_cost: value(row, 'mana_cost'),
            cmc: columns.has('cmc') ? (row.cmc ?? null) : null,
            type_line: value(row, 'type_line'),
            oracle_text: value(row, 'oracle_text'),
            keywords: value(row, 'keywords'),
            power: value(row, 'power'),
            toughness: value(row, 'toughness'),
            loyalty: value(row, 'loyalty'),
            oracle_id: columns.has('oracle_id') ? (row.oracle_id ? String(row.oracle_id).toLowerCase() : null) : null,
        });
    }
    return cards;
}

export function readCatalog(dbPath = DEFAULT_DB_PATH) {
    const db = openCatalog(dbPath);
    try {
        return loadCatalog(db);
    } finally {
        db.close();
    }
}

// ------------------------------------------------------------------- identity

export function normalizeWhitespace(value) {
    return String(value ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

/**
 * Rules identity for one catalog card.
 *
 * Scryfall's `oracle_id` is authoritative when the catalog stores it. The local
 * schema does not, so we derive a stable key from the fields that determine the
 * rules object: name, type line, mana cost and Oracle text. Including cost keeps
 * Un-set letter variants and same-named but different cards apart.
 */
export function identityFor(card) {
    const signature = [card.name, card.type_line, card.mana_cost, card.oracle_text]
        .map(normalizeWhitespace)
        .join('\u0001');
    if (card.oracle_id) {
        return { id: String(card.oracle_id).toLowerCase(), source: 'catalog', signature: null };
    }
    return {
        id: `derived-${createHash('sha1').update(signature).digest('hex').slice(0, 16)}`,
        source: 'derived',
        signature,
    };
}

/**
 * Group ledger rows by rules identity. Rows missing from the catalog stay in
 * their own single-printing group so nothing is silently merged.
 */
export function groupPrintings(coverageRows, catalog) {
    const groups = new Map();
    for (const row of coverageRows) {
        const card = catalog.get(row.scryfall_id) ?? null;
        const identity = card ? identityFor(card) : { id: `printing:${row.scryfall_id}`, source: 'printing', signature: null };
        let group = groups.get(identity.id);
        if (!group) {
            group = { identity, name: card?.name || row.name, card, printings: [] };
            groups.set(identity.id, group);
        }
        group.printings.push({ ...row, card });
    }
    for (const group of groups.values()) {
        group.printings.sort((a, b) => a.lineIndex - b.lineIndex);
    }
    return groups;
}

// -------------------------------------------------------------------- library

/** Every UUID literal in the card-type files, lowercased. */
export function loadLibraryIds(libraryDir = LIBRARY_DIR) {
    const ids = new Set();
    if (!existsSync(libraryDir)) return ids;
    for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && name !== 'mod.rs')) {
        const text = readFileSync(join(libraryDir, file), 'utf8');
        for (const match of text.matchAll(new RegExp(`["'](${UUID_PATTERN})["']`, 'gi'))) {
            ids.add(match[1].toLowerCase());
        }
    }
    return ids;
}

/**
 * Return the `CardDef::…(...)` expression that contains the given rules id,
 * with its source file and starting line. Parentheses inside string literals are
 * ignored so names like "B.F.M. (Big Furry Monster)" do not truncate the block.
 */
export function extractLibraryDefinition(libraryDir, rulesId) {
    if (!existsSync(libraryDir)) return null;
    const needle = rulesId.toLowerCase();
    for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && name !== 'mod.rs')) {
        const text = readFileSync(join(libraryDir, file), 'utf8');
        const index = text.toLowerCase().indexOf(needle);
        if (index === -1) continue;

        const start = text.lastIndexOf('CardDef::', index);
        const from = start === -1 ? text.lastIndexOf('\n', index) + 1 : start;
        let depth = 0;
        let inString = false;
        let escaped = false;
        let end = -1;
        for (let cursor = from; cursor < text.length; cursor += 1) {
            const character = text[cursor];
            if (inString) {
                if (escaped) escaped = false;
                else if (character === '\\') escaped = true;
                else if (character === '"') inString = false;
                continue;
            }
            if (character === '"') {
                inString = true;
            } else if (character === '(') {
                depth += 1;
            } else if (character === ')') {
                depth -= 1;
                if (depth === 0) {
                    end = cursor + 1;
                    break;
                }
            }
        }
        if (end === -1) end = Math.min(text.length, index + 400);
        return {
            file: join(libraryDir, file),
            line: text.slice(0, from).split(/\r?\n/).length,
            snippet: text.slice(from, end),
        };
    }
    return null;
}

// --------------------------------------------------------------------- search

function* walkFiles(directory, skip = new Set(['.git', 'node_modules', 'target', 'storage'])) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (skip.has(entry.name)) continue;
        const path = join(directory, entry.name);
        if (entry.isDirectory()) yield* walkFiles(path, skip);
        else if (entry.isFile()) yield path;
    }
}

/** Candidate files for evidence and id searches. */
export function findTextOccurrences(directories, needle, extensions = ['.rs', '.mjs', '.js', '.ts', '.tsx']) {
    const lowerNeedle = needle.toLowerCase();
    const hits = [];
    for (const directory of directories) {
        if (!existsSync(directory) || !statSync(directory).isDirectory()) continue;
        for (const file of walkFiles(directory)) {
            if (!extensions.some((extension) => file.endsWith(extension))) continue;
            const text = readFileSync(file, 'utf8');
            if (!text.toLowerCase().includes(lowerNeedle)) continue;
            text.split(/\r?\n/).forEach((line, index) => {
                if (line.toLowerCase().includes(lowerNeedle)) hits.push({ file, line: index + 1, text: line.trim() });
            });
        }
    }
    return hits;
}

// ----------------------------------------------------------------------- csv

export function csvEscape(value) {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function appendCsvRow(path, header, values) {
    mkdirSync(dirname(path), { recursive: true });
    let prefix = '';
    if (!existsSync(path) || statSync(path).size === 0) {
        prefix = `${header}\n`;
    } else {
        const existing = readFileSync(path, 'utf8');
        if (!existing.endsWith('\n')) prefix = '\n';
    }
    appendFileSync(path, `${prefix}${values.map(csvEscape).join(',')}\n`, 'utf8');
}

// ---------------------------------------------------------------------- paths

/** Parse `i/n` (1-based) into a shard descriptor. */
export function buildShard(value) {
    const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(String(value).trim());
    if (!match) throw new Error(`Invalid shard "${value}"; expected i/n.`);
    const index = Number(match[1]);
    const count = Number(match[2]);
    if (index > count) throw new Error(`Invalid shard "${value}"; i must be <= n.`);
    return { index, count };
}
