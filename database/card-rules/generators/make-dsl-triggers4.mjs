import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_119.rs']);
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
const ignoredKeywords = new Set(['Enchant', 'Landfall']);
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const keywordName = (raw) => Object.keys(keywordMap).find((name) => name.toLowerCase() === String(raw).trim().toLowerCase());

function keywordList(raw) {
    const list = String(raw ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    const mapped = [];
    for (const keyword of list) {
        if (ignoredKeywords.has(keyword)) continue;
        if (!keywordMap[keyword]) return null;
        mapped.push(`Keyword::${keywordMap[keyword]}`);
    }
    return mapped;
}

const effects = [
    [/^you gain (\d+) life\.$/i, (m) => `Effect::GainLife(${m[1]})`],
    [/^you lose (\d+) life\.$/i, (m) => `Effect::LoseLife(${m[1]})`],
    [/^draw a card\.$/i, () => 'Effect::Draw(1)'],
    [/^draw (\d+) cards\.$/i, (m) => `Effect::Draw(${m[1]})`],
    [/^put a \+1\/\+1 counter on it\.$/i, () => 'Effect::AddCounterSelf(1)'],
    [/^it gets \+(\d+)\/\+(\d+) until end of turn\.$/i, (m) => `Effect::PumpSelf { power: ${m[1]}, toughness: ${m[2]} }`],
    [/^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i, (m) => `Effect::PumpSelf { power: ${m[1]}, toughness: ${m[2]} }`],
    [/^it gains (\w[\w ]*) until end of turn\.$/i, (m) => (keywordName(m[1]) ? `Effect::GrantKeywordSelf(Keyword::${keywordMap[keywordName(m[1])]})` : null)],
    [/^create a 1\/1 [^.]+ creature token\.$/i, () => 'Effect::CreateToken { power: 1, toughness: 1, count: 1, keywords: &[] }'],
    [/^create two 1\/1 [^.]+ creature tokens\.$/i, () => 'Effect::CreateToken { power: 1, toughness: 1, count: 2, keywords: &[] }'],
];

const triggers = [
    [/^(?:when this creature enters|when <name> enters), (.+)$/i, 'EntersBattlefield'],
    [/^when this creature dies, (.+)$/i, 'Dies'],
    [/^whenever this creature attacks, (.+)$/i, 'Attacks'],
    [/^at the beginning of your upkeep, (.+)$/i, 'Upkeep'],
    [/^whenever a land you control enters, (.+)$/i, 'Landfall'],
    [/^whenever this creature deals combat damage to a player, (.+)$/i, 'CombatDamage'],
];

function matchEffect(sentence) {
    for (const [regex, build] of effects) {
        const match = regex.exec(sentence);
        if (match) return build(match);
    }
    return null;
}

const triggered = [];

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
        .split('\n')
        .map((line) => line.replace(/\([^)]*\)/g, '').trim())
        .filter(Boolean)
        .filter((line) => !keywordMap[line])
        .map((line) => line.replace(/^Landfall — /i, ''));
    if (lines.length !== 1) continue;
    let built = null;
    for (const [regex, when] of triggers) {
        const match = regex.exec(lines[0]);
        if (!match) continue;
        const effect = matchEffect(match[1]);
        if (effect) {
            built = `CardDef::creature("${id}", "${escape(row.name ?? '')}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[Ability::Triggered { when: Trigger::${when}, effect: &[${effect}] }]),`;
        }
        break;
    }
    if (built) triggered.push(built);
}

const body = `//! Creatures with one supported trigger: extra token counts and life loss.\n\nuse super::super::{Ability, CardDef, Effect, Keyword, Trigger};\n\npub static CARDS: &[CardDef] = &[\n${triggered.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_119.rs`, body);
console.log(`wave_119.rs: ${triggered.length}`);
