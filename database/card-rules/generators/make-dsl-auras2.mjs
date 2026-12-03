import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_124.rs']);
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

const auras = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    if (!/\bAura\b/.test(type) || !costPattern.test(cost)) continue;
    const text = String(row.oracle_text ?? '').replace(/\r/g, '');
    const match = /^Enchant creature\r?\nEnchanted creature (?:gets \+(\d+)\/\+(\d+)(?: and has ([a-z ]+))?|has ([a-z ]+))\.$/i.exec(text);
    if (!match) continue;
    const gained = (match[3] ?? match[4] ?? '').trim();
    const keywords = gained ? keywordNames(gained) : [];
    if (keywords === null) continue;
    auras.push(
        `CardDef { rules_id: "${id}", name: "${escape(row.name ?? '')}", cost: "${escape(cost)}", kind: Kind::Enchantment, keywords: &[], abilities: &[Ability::Aura { pump_power: ${match[1] ?? 0}, pump_toughness: ${match[2] ?? 0}, keywords: &[${keywords.join(', ')}] }] },`,
    );
}

const body = `//! Auras with a supported static pump or keyword line, including multiple keywords.\n\nuse super::super::{Ability, CardDef, Keyword, Kind};\n\npub static CARDS: &[CardDef] = &[\n${auras.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_124.rs`, body);
console.log(`wave_124.rs: ${auras.length}`);
