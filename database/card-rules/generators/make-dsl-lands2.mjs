import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_126.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, type_line, oracle_text FROM cards ORDER BY id').all();

const colors = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function parseManaLine(line) {
    const match = /^\{T\}: Add (.+)\.$/.exec(line);
    if (!match) return null;
    const symbols = [...match[1].matchAll(/\{([WUBRG])\}/g)].map((m) => m[1]);
    if (symbols.length < 2) return null;
    const remainder = match[1].replace(/\{[WUBRG]\}/g, '').replace(/[, ]+/g, '').replace(/or/g, '');
    if (remainder !== '') return null;
    return symbols;
}

const lands = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    if (!/^Land\b/.test(type) || /^Basic Land\b/.test(type)) continue;
    const text = String(row.oracle_text ?? '').replace(/\r/g, '');
    const entersTapped = /^This land enters tapped\.\r?\n/i.test(text);
    const line = text.replace(/^This land enters tapped\.\r?\n/i, '');
    const symbols = parseManaLine(line);
    if (!symbols) continue;
    const colorArgs = symbols.map((symbol) => `ManaColor::${colors[symbol]}`);
    lands.push(
        `CardDef { rules_id: "${id}", name: "${escape(row.name ?? '')}", cost: "", kind: Kind::Land, keywords: &[], abilities: &[Ability::LandMana { colors: &[${colorArgs.join(', ')}], enters_tapped: ${entersTapped} }] },`,
    );
}

const body = `//! Lands that tap for three or more colors (choose one).\n\nuse super::super::{Ability, CardDef, Kind, ManaColor};\n\npub static CARDS: &[CardDef] = &[\n${lands.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_126.rs`, body);
console.log(`wave_126.rs: ${lands.length}`);
