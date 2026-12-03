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
  cantBeBlocked: /^target creature can't be blocked this turn\.$/i,
  graveyardSpell: /^return target instant or sorcery card from your graveyard to your hand\.$/i,
  drawThenDiscard: /^draw (a|one|two|three) cards?, then discard (a|one|two) cards?\.$/i,
  drawAndLose: /^draw (a|one|two) cards? and you lose (\d+) life\.$/i,
  counterEachOther: /^put a \+1\/\+1 counter on each other creature you control\.$/i,
};
const counts = {};
for (const row of rows) {
  const id = String(row.scryfall_id).toLowerCase();
  if (known.has(id)) continue;
  const type = String(row.type_line ?? '');
  const mana = String(row.mana_cost ?? '');
  const lines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const candidates = [];
  if (/^(Instant|Sorcery)\b/.test(type) && costPattern.test(mana) && lines.length === 1) candidates.push(['S', lines[0]]);
  if (/\bCreature\b/.test(type) && costPattern.test(mana) && lines.length === 1) {
    const m = /^(?:when this creature enters|when [^,]+ enters|when this creature dies|whenever this creature attacks|at the beginning of your upkeep), (.+)$/i.exec(lines[0]);
    if (m) candidates.push(['T', m[1]]);
  }
  for (const [kind, text] of candidates) {
    for (const [name, regex] of Object.entries(patterns)) {
      if (regex.test(text)) counts[name + kind] = (counts[name + kind] ?? 0) + 1;
    }
  }
}
console.log(counts);
