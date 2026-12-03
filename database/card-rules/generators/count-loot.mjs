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
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text FROM cards ORDER BY id').all();
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const patterns = {
  drawThenDiscard: /^draw (a|one|two|three) cards?, then discard (a|one|two) cards?\.$/i,
  discardThenDraw: /^discard (a|one|two) cards?, then draw (a|one|two|three) cards?\.$/i,
  targetDrawThenDiscard: /^target player draws? (a|one|two|three) cards?, then discards? (a|one|two) cards?\.$/i,
  youDiscard: /^discard (a|one|two|three) cards?\.$/i,
};
const counts = {};
const samples = [];
for (const row of rows) {
  const id = String(row.scryfall_id).toLowerCase();
  if (known.has(id)) continue;
  const type = String(row.type_line ?? '');
  const mana = String(row.mana_cost ?? '');
  if (!/^(Instant|Sorcery)\b/.test(type) || !costPattern.test(mana)) continue;
  const lines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length !== 1) continue;
  for (const [name, regex] of Object.entries(patterns)) {
    if (regex.test(lines[0])) {
      counts[name] = (counts[name] ?? 0) + 1;
      if (samples.length < 8) samples.push(`${name}: ${row.name} :: ${lines[0]}`);
    }
  }
}
console.log(counts);
console.log(samples.join('\n'));
