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
const effectOk = (s) => [
  /^put a \+1\/\+1 counter on this creature\.$/i,
  /^put a \+1\/\+1 counter on it\.$/i,
  /^draw a card\.$/i,
  /^you gain \d+ life\.$/i,
  /^each opponent loses \d+ life\.$/i,
  /^create a 1\/1 [^.]+ creature token\.$/i,
  /^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i,
].some((r) => r.test(s));
let n = 0;
const samples = [];
for (const row of rows) {
  const id = String(row.scryfall_id).toLowerCase();
  if (known.has(id)) continue;
  const type = String(row.type_line ?? '');
  const mana = String(row.mana_cost ?? '');
  if (!/\bCreature\b/.test(type) || !costPattern.test(mana)) continue;
  if (!Number.isInteger(Number(row.power)) || !Number.isInteger(Number(row.toughness))) continue;
  const kws = String(row.keywords ?? '').split(',').map((k) => k.trim()).filter(Boolean).filter((k) => k !== 'Landfall' && k !== 'Enchant' && k !== 'Treasure');
  if (!kws.every((k) => enforce[k])) continue;
  const lines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => !enforce[l]);
  if (lines.length !== 1) continue;
  const m = /^whenever you gain life, (.+)$/i.exec(lines[0]);
  if (m && effectOk(m[1])) {
    n += 1;
    if (samples.length < 12) samples.push(`${row.name} :: ${lines[0]}`);
  }
}
console.log({ youGainLife: n });
console.log(samples.join('\n'));
