import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_120.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text FROM cards ORDER BY id').all();

const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const keywordMap = {
    Flying: 'Flying', Trample: 'Trample', 'First strike': 'FirstStrike', 'Double strike': 'DoubleStrike',
    Vigilance: 'Vigilance', Haste: 'Haste', Deathtouch: 'Deathtouch', Lifelink: 'Lifelink',
    Reach: 'Reach', Menace: 'Menace', Defender: 'Defender', Indestructible: 'Indestructible',
    Shroud: 'Shroud', Hexproof: 'Hexproof',
};

function damageKind(raw) {
    return { 'any target': 'Any', creature: 'Creature', player: 'Player', opponent: 'Player', artifact: 'Artifact', enchantment: 'Enchantment', permanent: 'Permanent' }[
        raw.replace(/^target /i, '').toLowerCase()
    ];
}

function keywordsIn(text) {
    const words = text.split(/ and |, /).map((word) => word.trim()).filter(Boolean);
    const mapped = [];
    for (const word of words) {
        const key = Object.keys(keywordMap).find((name) => name.toLowerCase() === word.toLowerCase());
        if (!key) return null;
        mapped.push(keywordMap[key]);
    }
    return mapped.length > 0 ? mapped : null;
}

const spells = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    if (!/^(Instant|Sorcery)\b/.test(type) || !costPattern.test(cost)) continue;
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    if (lines.length !== 1) continue;
    const line = lines[0];
    const name = String(row.name ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const kind = /^Instant\b/.test(type) ? 'Instant' : 'Sorcery';

    let effect = null;
    let match = new RegExp(`^(?:${name}|this spell) deals (\\d+) damage to (any target|target creature|target player|target opponent|target artifact|target enchantment|target permanent) and you gain (\\d+) life\\.$`, 'i').exec(line);
    if (match) {
        effect = `Effect::Damage { amount: ${match[1]}, target: TargetKind::${damageKind(match[2])} }, Effect::GainLife(${match[3]})`;
    }
    if (!effect) {
        match = new RegExp(`^(?:${name}|this spell) deals (\\d+) damage to (any target|target creature|target player|target opponent|target artifact|target enchantment|target permanent)\\.$`, 'i').exec(line);
        if (match) effect = `Effect::Damage { amount: ${match[1]}, target: TargetKind::${damageKind(match[2])} }`;
    }
    if (!effect) {
        match = /^target creature gets ([+-]?\d+)\/([+-]?\d+) and gains (.+) until end of turn\.$/i.exec(line);
        if (match) {
            const keywords = keywordsIn(match[3]);
            if (keywords) {
                const grants = keywords.map((keyword) => `Effect::GrantKeyword { keyword: Keyword::${keyword}, target: TargetKind::Creature }`);
                effect = `Effect::Pump { power: ${Number(match[1])}, toughness: ${Number(match[2])}, target: TargetKind::Creature }, ${grants.join(', ')}`;
            }
        }
    }
    if (!effect) continue;
    spells.push(
        `CardDef::spell("${id}", "${escape(row.name ?? '')}", "${escape(cost)}", Kind::${kind}, &[Ability::Spell { effect: &[${effect}] }]),`,
    );
}

const imports = ['Ability', 'CardDef', 'Effect', 'Kind', 'TargetKind'];
if (spells.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
const body = `//! Spells with named-damage, drain, and pump-plus-keyword effects.\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${spells.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_120.rs`, body);
console.log(`wave_120.rs: ${spells.length}`);
