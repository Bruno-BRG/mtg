import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_125.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text, keywords, power, toughness FROM cards ORDER BY id').all();

const keywordMap = {
    Flying: 'Flying', Trample: 'Trample', 'First strike': 'FirstStrike', 'Double strike': 'DoubleStrike',
    Vigilance: 'Vigilance', Haste: 'Haste', Deathtouch: 'Deathtouch', Lifelink: 'Lifelink',
    Reach: 'Reach', Menace: 'Menace', Defender: 'Defender', Indestructible: 'Indestructible',
};
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const counts = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

function keywordList(raw) {
    const list = String(raw ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    const mapped = [];
    for (const keyword of list) {
        if (keyword === 'Enchant' || keyword === 'Landfall') continue;
        if (!keywordMap[keyword]) return null;
        mapped.push(`Keyword::${keywordMap[keyword]}`);
    }
    return mapped;
}

const cards = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    if (!/\bCreature\b/.test(type) || !costPattern.test(cost)) continue;
    const power = Number(row.power);
    const toughness = Number(row.toughness);
    if (!Number.isInteger(power) || !Number.isInteger(toughness)) continue;
    const keywords = keywordList(row.keywords);
    if (keywords === null) continue;
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .filter((line) => !keywordMap[line])
        .map((line) => line.replace(/^Landfall — /i, '')
            .replace(new RegExp(`^(?:this creature|${String(row.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}) enters`, 'i'), 'This creature enters'));
    if (lines.length !== 1) continue;
    const match = /^This creature enters (?:the battlefield )?with (a|an|one|two|three|four|five|six) \+1\/\+1 counters? on it\.$/i.exec(lines[0]);
    if (!match) continue;
    const count = counts[match[1].toLowerCase()];
    cards.push(
        `CardDef::creature("${id}", "${escape(row.name ?? '')}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[Ability::EntersWithCounters(${count})]),`,
    );
}

const imports = ['Ability', 'CardDef'];
if (cards.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
const body = `//! Creatures that enter the battlefield with +1/+1 counters.\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${cards.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_125.rs`, body);
console.log(`wave_125.rs: ${cards.length}`);
