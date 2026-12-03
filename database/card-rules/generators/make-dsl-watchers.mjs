import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_138.rs']);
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
    Shroud: 'Shroud', Hexproof: 'Hexproof',
};
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function effectOf(text) {
    let match = /^you gain (\d+) life\.$/i.exec(text);
    if (match) return `Effect::GainLife(${match[1]})`;
    match = /^you lose (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LoseLife(${match[1]})`;
    if (/^draw a card\.$/i.test(text)) return 'Effect::Draw(1)';
    match = /^each opponent loses (\d+) life\.$/i.exec(text);
    if (match) return `Effect::EachOpponentLoses(${match[1]})`;
    if (/^create a 1\/1 [^.]+ creature token\.$/i.test(text)) return 'Effect::CreateToken { power: 1, toughness: 1, count: 1, keywords: &[] }';
    if (/^create a Treasure token\.$/i.test(text)) return 'Effect::CreateTreasure { count: 1, tapped: false }';
    if (/^put a \+1\/\+1 counter on this creature\.$/i.test(text)) return 'Effect::AddCounterSelf(1)';
    if (/^put a \+1\/\+1 counter on it\.$/i.test(text)) return 'Effect::AddCounterSelf(1)';
    match = /^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::PumpSelf { power: ${match[1]}, toughness: ${match[2]} }`;
    return null;
}

function keywordList(raw) {
    const list = String(raw ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    const mapped = [];
    for (const keyword of list) {
        if (keyword === 'Enchant' || keyword === 'Landfall' || keyword === 'Treasure') continue;
        if (!keywordMap[keyword]) return null;
        mapped.push(`Keyword::${keywordMap[keyword]}`);
    }
    return mapped;
}

const triggers = [
    [/^whenever another creature you control enters, (.+)$/i, 'AnotherCreatureEnters'],
    [/^whenever another creature you control dies, (.+)$/i, 'AnotherCreatureDies'],
    [/^whenever another creature enters, (.+)$/i, null],
];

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
    const name = String(row.name ?? '');
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .filter((line) => !keywordMap[line])
        .map((line) =>
            line
                .replace(/^Landfall — /i, '')
                .replace(new RegExp(`^when ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} enters`, 'i'), 'when <name> enters'),
        );
    if (lines.length !== 1) continue;
    for (const [regex, when] of triggers) {
        const match = regex.exec(lines[0]);
        if (!match) continue;
        if (!when) break;
        const effect = effectOf(match[1]);
        if (effect) {
            cards.push(
                `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[Ability::Triggered { when: Trigger::${when}, effect: &[${effect}] }]),`,
            );
        }
        break;
    }
}

const imports = ['Ability', 'CardDef', 'Effect', 'Trigger'];
if (cards.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
const body = `//! Creatures that watch another creature you control enter or die.\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${cards.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_138.rs`, body);
console.log(`wave_138.rs: ${cards.length}`);
