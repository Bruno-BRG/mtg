import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_115.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text FROM cards ORDER BY id').all();

const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function lineEffect(text) {
    let match = /^(?:<name>|this spell) deals (\d+) damage to (any target|target creature|target player|target opponent|target artifact|target enchantment|target permanent)\.$/i.exec(text);
    if (match) {
        const kind = { 'any target': 'Any', creature: 'Creature', player: 'Player', opponent: 'Player', artifact: 'Artifact', enchantment: 'Enchantment', permanent: 'Permanent' }[match[2].replace(/^target /i, '').toLowerCase()];
        return kind ? `Effect::Damage { amount: ${match[1]}, target: TargetKind::${kind} }` : null;
    }
    match = /^destroy target (creature|artifact|enchantment|permanent)\.$/i.exec(text);
    if (match) return `Effect::Destroy { target: TargetKind::${{ creature: 'Creature', artifact: 'Artifact', enchantment: 'Enchantment', permanent: 'Permanent' }[match[1].toLowerCase()]} }`;
    match = /^return target (creature|artifact|enchantment|permanent) to its owner's hand\.$/i.exec(text);
    if (match) return `Effect::Bounce { target: TargetKind::${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()} }`;
    match = /^tap target (creature|artifact|permanent)\.$/i.exec(text);
    if (match) return `Effect::Tap { target: TargetKind::${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()} }`;
    match = /^untap target (creature|artifact|permanent)\.$/i.exec(text);
    if (match) return `Effect::Untap { target: TargetKind::${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()} }`;
    match = /^target creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::Pump { power: ${match[1]}, toughness: ${match[2]}, target: TargetKind::Creature }`;
    match = /^target player gains (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LifeToTarget { amount: ${match[1]}, gain: true }`;
    match = /^target (?:player|opponent) loses (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LifeToTarget { amount: ${match[1]}, gain: false }`;
    match = /^you gain (\d+) life\.$/i.exec(text);
    if (match) return `Effect::GainLife(${match[1]})`;
    match = /^draw a card\.$/i.exec(text);
    if (match) return 'Effect::Draw(1)';
    match = /^draw (\d+) cards\.$/i.exec(text);
    if (match) return `Effect::Draw(${match[1]})`;
    return null;
}

const targets = [
    /deals \d+ damage to/i,
    /^destroy target /i,
    /^return target /i,
    /^tap target /i,
    /^untap target /i,
    /^target creature gets /i,
    /^target player gains /i,
    /^target (?:player|opponent) loses /i,
];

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
    if (lines.length !== 2) continue;
    const effects = lines.map(lineEffect);
    if (effects.some((effect) => !effect)) continue;
    if (lines.filter((line) => targets.some((regex) => regex.test(line))).length > 1) continue;
    const kind = /^Instant\b/.test(type) ? 'Instant' : 'Sorcery';
    spells.push(
        `CardDef::spell("${id}", "${escape(row.name ?? '')}", "${escape(cost)}", Kind::${kind}, &[Ability::Spell { effect: &[${effects.join(', ')}] }]),`,
    );
}

const body = `//! Spells that resolve two effects, with at most one of them targeting.\n\nuse super::super::{Ability, CardDef, Effect, Kind, TargetKind};\n\npub static CARDS: &[CardDef] = &[\n${spells.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_115.rs`, body);
console.log(`wave_115.rs: ${spells.length}`);
