import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const known = new Set();
for (const file of readdirSync(libraryDir).filter((n) => n.endsWith('.rs'))) {
  const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
  for (const m of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(m[1].toLowerCase());
}
const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text, keywords FROM cards ORDER BY id').all();
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const mill = /^(?:target (?:player|opponent) mills? (\d+|a) cards?|each player mills? (\d+|a) cards?|you mill (\d+|a) cards?|mill (\d+|a) cards?)\.$/i;
const counts = { spells: 0, triggers: 0 };
const samples = [];
for (const row of rows) {
  const id = String(row.scryfall_id).toLowerCase();
  if (known.has(id)) continue;
  const type = String(row.type_line ?? '');
  const mana = String(row.mana_cost ?? '');
  const lines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (/^(Instant|Sorcery)\b/.test(type) && costPattern.test(mana) && lines.length === 1 && mill.test(lines[0])) {
    counts.spells += 1;
    if (samples.length < 6) samples.push('S: ' + row.name + ' :: ' + lines[0]);
  }
  if (/\bCreature\b/.test(type) && costPattern.test(mana) && lines.length === 1) {
    const m = /^(?:when this creature enters|when [^,]+ enters|when this creature dies|whenever this creature attacks|at the beginning of your upkeep), (.+)$/i.exec(lines[0]);
    if (m && mill.test(m[1])) {
      counts.triggers += 1;
      if (samples.length < 10) samples.push('T: ' + row.name + ' :: ' + lines[0]);
    }
  }
}
console.log(counts);
console.log(samples.join('\n'));
