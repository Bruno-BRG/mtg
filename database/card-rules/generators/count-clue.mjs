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
const clue = /^(?:investigate|create (?:a|two|three) Clue tokens?)\.$/i;
const food = /^create (?:a|two|three) Food tokens?\.$/i;
const counts = { clueSpell: 0, clueTrigger: 0, foodSpell: 0, foodTrigger: 0 };
const samples = [];
for (const row of rows) {
  const id = String(row.scryfall_id).toLowerCase();
  if (known.has(id)) continue;
  const type = String(row.type_line ?? '');
  const mana = String(row.mana_cost ?? '');
  const lines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (/^(Instant|Sorcery)\b/.test(type) && costPattern.test(mana) && lines.length === 1 && clue.test(lines[0])) {
    counts.clueSpell += 1;
    if (samples.length < 5) samples.push('CS: ' + row.name + ' :: ' + lines[0]);
  }
  if (/^(Instant|Sorcery)\b/.test(type) && costPattern.test(mana) && lines.length === 1 && food.test(lines[0])) counts.foodSpell += 1;
  if (/\bCreature\b/.test(type) && costPattern.test(mana) && lines.length === 1) {
    const m = /^(?:when this creature enters|when [^,]+ enters|when this creature dies|whenever this creature attacks), (.+)$/i.exec(lines[0]);
    if (m && clue.test(m[1])) {
      counts.clueTrigger += 1;
      if (samples.length < 10) samples.push('CT: ' + row.name + ' :: ' + lines[0]);
    }
    if (m && food.test(m[1])) counts.foodTrigger += 1;
  }
}
console.log(counts);
console.log(samples.join('\n'));
