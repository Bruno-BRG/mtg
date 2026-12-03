import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_127.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text FROM cards ORDER BY id').all();

const keywordMap = {
    Flying: 'Flying', Trample: 'Trample', 'First strike': 'FirstStrike', 'Double strike': 'DoubleStrike',
    Vigilance: 'Vigilance', Haste: 'Haste', Deathtouch: 'Deathtouch', Lifelink: 'Lifelink',
    Reach: 'Reach', Menace: 'Menace', Defender: 'Defender', Indestructible: 'Indestructible',
    Shroud: 'Shroud', Hexproof: 'Hexproof',
};
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function keywordNames(raw) {
    const words = raw.split(/ and |, /).map((word) => word.trim()).filter(Boolean);
    const mapped = [];
    for (const word of words) {
        const key = Object.keys(keywordMap).find((name) => name.toLowerCase() === word.toLowerCase());
        if (!key) return null;
        mapped.push(`Keyword::${keywordMap[key]}`);
    }
    return mapped;
}

const cards = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    if (!/Equipment/.test(type) || !/\bArtifact\b/.test(type) || !costPattern.test(cost)) continue;
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    if (lines.length !== 2) continue;
    const [staticLine, equipLine] = lines;
    const equip = /^Equip (\{[^}]+\}(?:\{[^}]+\})*?)\.?$/i.exec(equipLine);
    if (!equip) continue;
    let power = 0;
    let toughness = 0;
    let keywords = [];
    let match = /^Equipped creature gets ([+-]?\d+)\/([+-]?\d+)\.$/i.exec(staticLine);
    if (match) {
        power = Number(match[1]);
        toughness = Number(match[2]);
    } else if ((match = /^Equipped creature has (.+)\.$/i.exec(staticLine))) {
        keywords = keywordNames(match[1]);
        if (keywords === null) continue;
    } else if ((match = /^Equipped creature gets ([+-]?\d+)\/([+-]?\d+) and has (.+)\.$/i.exec(staticLine))) {
        power = Number(match[1]);
        toughness = Number(match[2]);
        keywords = keywordNames(match[3]);
        if (keywords === null) continue;
    } else {
        continue;
    }
    cards.push(
        `CardDef { rules_id: "${id}", name: "${escape(row.name ?? '')}", cost: "${escape(cost)}", kind: Kind::Artifact, keywords: &[], abilities: &[Ability::Equipment { pump_power: ${power}, pump_toughness: ${toughness}, keywords: &[${keywords.join(', ')}], equip: "${equip[1]}" }] },`,
    );
}

const imports = ['Ability', 'CardDef', 'Kind'];
if (cards.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
const body = `//! Equipment with a static pump or keyword line and an equip cost.\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${cards.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_127.rs`, body);
console.log(`wave_127.rs: ${cards.length}`);
