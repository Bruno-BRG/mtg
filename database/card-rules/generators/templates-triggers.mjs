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
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text, keywords, power, toughness FROM cards ORDER BY id').all();
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const enforce = { Flying:1, Trample:1, 'First strike':1, 'Double strike':1, Vigilance:1, Haste:1, Deathtouch:1, Lifelink:1, Reach:1, Menace:1, Defender:1, Indestructible:1, Shroud:1, Hexproof:1 };
const trigger = /^(?:when this creature enters|when [^,]+ enters|when this creature dies|whenever this creature attacks|at the beginning of your upkeep|whenever this creature deals combat damage to a player), (.+)$/i;
const templates = new Map();
for (const row of rows) {
  const id = String(row.scryfall_id).toLowerCase();
  if (known.has(id)) continue;
  const type = String(row.type_line ?? '');
  const mana = String(row.mana_cost ?? '');
  if (!/\bCreature\b/.test(type) || !costPattern.test(mana)) continue;
  if (!Number.isInteger(Number(row.power)) || !Number.isInteger(Number(row.toughness))) continue;
  const kws = String(row.keywords ?? '').split(',').map((k) => k.trim()).filter(Boolean).filter((k) => k !== 'Landfall' && k !== 'Enchant' && k !== 'Treasure');
  if (!kws.every((k) => enforce[k])) continue;
  const lines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => !Object.keys(enforce).includes(l));
  if (lines.length !== 1) continue;
  const m = trigger.exec(lines[0]);
  if (!m) continue;
  const template = m[1]
    .replace(new RegExp(String(row.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '<name>')
    .replace(/this creature/gi, '<this>')
    .replace(/\d+/g, 'N');
  templates.set(template, (templates.get(template) ?? 0) + 1);
}
const sorted = [...templates.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40);
for (const [template, count] of sorted) console.log(String(count).padStart(4), template);
