// Shared fixtures for the generator tests. This file has no tests of its own.

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const COVERAGE_HEADER = 'batch,scryfall_id,name,status';

export function tempDir(prefix = 'card-generators-') {
    return mkdtempSync(join(tmpdir(), prefix));
}

/** Write a valid coverage ledger; names are escaped like the real file. */
export function writeCoverage(path, rows) {
    const text = `${COVERAGE_HEADER}\n${rows
        .map((row) => `${row.batch ?? 1},${row.scryfall_id},"${String(row.name).replace(/"/g, '""')}",${row.status}`)
        .join('\n')}\n`;
    writeFileSync(path, text, 'utf8');
    return text;
}

/** Create a minimal catalog. Pass `oracleIdColumn: true` to model a future schema. */
export function writeCatalog(path, cards, { oracleIdColumn = false } = {}) {
    const catalog = new DatabaseSync(path);
    const oracleColumn = oracleIdColumn ? ', oracle_id TEXT' : '';
    catalog.exec(
        `CREATE TABLE cards (id INTEGER PRIMARY KEY, scryfall_id TEXT, name TEXT, mana_cost TEXT, cmc REAL, type_line TEXT, oracle_text TEXT, keywords TEXT, power TEXT, toughness TEXT, loyalty TEXT${oracleColumn})`,
    );
    const columns = 'scryfall_id,name,mana_cost,cmc,type_line,oracle_text,keywords,power,toughness,loyalty'
        + (oracleIdColumn ? ',oracle_id' : '');
    const placeholders = Array.from({ length: oracleIdColumn ? 11 : 10 }, () => '?').join(',');
    const insert = catalog.prepare(`INSERT INTO cards (${columns}) VALUES (${placeholders})`);
    for (const card of cards) {
        const values = [
            card.scryfall_id,
            card.name,
            card.mana_cost ?? '',
            card.cmc ?? 0,
            card.type_line ?? '',
            card.oracle_text ?? '',
            card.keywords ?? '',
            card.power ?? '',
            card.toughness ?? '',
            card.loyalty ?? '',
        ];
        if (oracleIdColumn) values.push(card.oracle_id ?? null);
        insert.run(...values);
    }
    catalog.close();
    return path;
}

/** Write one card-type file with a CardDef per id. */
export function writeLibrary(dir, cards) {
    mkdirSync(dir, { recursive: true });
    const entries = cards
        .map(
            (card) => `    CardDef::creature(
        "${card.id}",
        "${card.name ?? 'Test Card'}",
        "{1}{G}",
        1,
        1,
        &[],
        &[],
    ),`,
        )
        .join('\n');
    writeFileSync(join(dir, 'creatures.rs'), `pub static CARDS: &[CardDef] = &[\n${entries}\n];\n`, 'utf8');
    return dir;
}

export function writeFiles(dir, files) {
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text, 'utf8');
    return dir;
}
