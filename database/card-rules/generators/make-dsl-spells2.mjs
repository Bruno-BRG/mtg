import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_112.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text FROM cards ORDER BY id').all();

const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const kinds = {
    creature: 'Creature',
    player: 'Player',
    opponent: 'Player',
    artifact: 'Artifact',
    enchantment: 'Enchantment',
    permanent: 'Permanent',
    'any target': 'Any',
};

const words = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };

function spellEffect(text) {
    let match = /^(?:<name>|this spell) deals (\d+) damage to (any target|target creature|target player|target opponent|target artifact|target enchantment|target permanent)\.$/i.exec(text);
    if (match) {
        const kind = kinds[match[2].replace(/^target /i, '').toLowerCase()];
        return kind ? `Effect::Damage { amount: ${match[1]}, target: TargetKind::${kind} }` : null;
    }
    match = /^destroy target (creature|artifact|enchantment|permanent)\.$/i.exec(text);
    if (match) {
        const kind = kinds[match[1].toLowerCase()];
        return kind ? `Effect::Destroy { target: TargetKind::${kind} }` : null;
    }
    match = /^return target (creature|artifact|enchantment|permanent) to its owner's hand\.$/i.exec(text);
    if (match) {
        const kind = kinds[match[1].toLowerCase()];
        return kind ? `Effect::Bounce { target: TargetKind::${kind} }` : null;
    }
    match = /^tap target (creature|artifact|permanent)\.$/i.exec(text);
    if (match) {
        const kind = kinds[match[1].toLowerCase()];
        return kind ? `Effect::Tap { target: TargetKind::${kind} }` : null;
    }
    match = /^untap target (creature|artifact|permanent)\.$/i.exec(text);
    if (match) {
        const kind = kinds[match[1].toLowerCase()];
        return kind ? `Effect::Untap { target: TargetKind::${kind} }` : null;
    }
    match = /^target player draws (a|one|two|three|four) cards?\.$/i.exec(text);
    if (match) return `Effect::DrawToTarget(${words[match[1].toLowerCase()]})`;
    match = /^target (?:player|opponent) loses (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LifeToTarget { amount: ${match[1]}, gain: false }`;
    match = /^target player gains (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LifeToTarget { amount: ${match[1]}, gain: true }`;
    return null;
}

const spells = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const name = String(row.name ?? '');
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
    const effect = spellEffect(lines[0]);
    if (!effect) continue;
    const kind = /^Instant\b/.test(type) ? 'Instant' : 'Sorcery';
    spells.push(
        `CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::${kind}, &[Ability::Spell { effect: &[${effect}] }]),`,
    );
}

const body = `//! Spells with a single supported targeted effect from the full catalog.\n\nuse super::super::{Ability, CardDef, Effect, Kind, TargetKind};\n\npub static CARDS: &[CardDef] = &[\n${spells.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_112.rs`, body);
console.log(`wave_112.rs: ${spells.length}`);
