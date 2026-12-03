import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_132.rs']);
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
    card: 'GraveyardCard',
    'creature card': 'GraveyardCreatureCard',
    'permanent card': 'GraveyardPermanentCard',
    'artifact card': 'GraveyardArtifactCard',
};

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
    const match = /^return target (card|creature card|permanent card|artifact card) from your graveyard to your hand\.$/i.exec(lines[0]);
    if (!match) continue;
    const kind = kinds[match[1].toLowerCase()];
    if (!kind) continue;
    const typeKind = /^Instant\b/.test(type) ? 'Instant' : 'Sorcery';
    spells.push(
        `CardDef::spell("${id}", "${escape(row.name ?? '')}", "${escape(cost)}", Kind::${typeKind}, &[Ability::Spell { effect: &[Effect::ReturnFromGraveyard { target: TargetKind::${kind} }] }]),`,
    );
}

const body = `//! Spells that return a card from your graveyard to your hand.\n\nuse super::super::{Ability, CardDef, Effect, Kind, TargetKind};\n\npub static CARDS: &[CardDef] = &[\n${spells.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_132.rs`, body);
console.log(`wave_132.rs: ${spells.length}`);
