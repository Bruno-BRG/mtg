import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_131.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, type_line, oracle_text FROM cards ORDER BY id').all();

const colors = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' };
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function manaColors(line) {
    const match = /^\{T\}: Add (.+)\.$/.exec(line);
    if (!match) return null;
    const symbols = [...match[1].matchAll(/\{([WUBRGC])\}/g)].map((m) => m[1]);
    if (symbols.length === 0) return null;
    const remainder = match[1].replace(/\{[WUBRGC]\}/g, '').replace(/[, ]+/g, '').replace(/or/g, '');
    if (remainder !== '') return null;
    return symbols;
}

function triggerEffect(line, name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(`^when (?:this land|${escaped}) enters, (.+)$`, 'i').exec(line);
    if (!match) return null;
    const effect = match[1];
    let found = /^you gain (\d+) life\.$/i.exec(effect);
    if (found) return `Effect::GainLife(${found[1]})`;
    if (/^draw a card\.$/i.test(effect)) return 'Effect::Draw(1)';
    found = /^create a 1\/1 [^.]+ creature token\.$/i.exec(effect);
    if (found) return 'Effect::CreateToken { power: 1, toughness: 1, count: 1, keywords: &[] }';
    return null;
}

const lands = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    if (!/^Land\b/.test(type) || /^Basic Land\b/.test(type)) continue;
    const name = String(row.name ?? '');
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    const entersTapped = lines.some((line) => /^This land enters tapped\.$/i.test(line));
    const manaLine = lines.find((line) => /^\{T\}: Add /.test(line));
    if (!manaLine) continue;
    const symbols = manaColors(manaLine);
    if (!symbols) continue;
    const triggerLine = lines.find((line) => /^when (?:this land|.+?) enters, /i.test(line));
    if (!triggerLine) continue;
    const effect = triggerEffect(triggerLine, name);
    if (!effect) continue;
    const allowed = lines.every(
        (line) =>
            line === manaLine ||
            line === triggerLine ||
            /^This land enters tapped\.$/i.test(line),
    );
    if (!allowed) continue;
    const colorArgs = symbols.map((symbol) => `ManaColor::${colors[symbol]}`);
    lands.push(
        `CardDef { rules_id: "${id}", name: "${escape(name)}", cost: "", kind: Kind::Land, keywords: &[], abilities: &[Ability::LandMana { colors: &[${colorArgs.join(', ')}], enters_tapped: ${entersTapped} }, Ability::Triggered { when: Trigger::EntersBattlefield, effect: &[${effect}] }] },`,
    );
}

const body = `//! Lands with a mana ability and one supported enter-the-battlefield trigger.\n\nuse super::super::{Ability, CardDef, Effect, Kind, ManaColor, Trigger};\n\npub static CARDS: &[CardDef] = &[\n${lands.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_131.rs`, body);
console.log(`wave_131.rs: ${lands.length}`);
