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
const counts = { triggerMultiGrant: 0, triggerPumpGrant: 0, activatedPumpGrant: 0, activatedMultiGrant: 0 };
const samples = [];
const kwList = (s) => s.split(/ and |, /).map((w) => w.trim()).filter(Boolean);
for (const row of rows) {
  const id = String(row.scryfall_id).toLowerCase();
  if (known.has(id)) continue;
  const type = String(row.type_line ?? '');
  const mana = String(row.mana_cost ?? '');
  const lines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean).filter((l) => !Object.keys(enforce).includes(l));
  if (/\bCreature\b/.test(type) && costPattern.test(mana) && lines.length === 1) {
    let m = /^(?:when this creature enters|when [^,]+ enters|when this creature dies|whenever this creature attacks|at the beginning of your upkeep), it gains ([a-z ,and]+) until end of turn\.$/i.exec(lines[0]);
    if (m && kwList(m[1]).length > 1 && kwList(m[1]).every((w) => enforce[Object.keys(enforce).find((k) => k.toLowerCase() === w)])) {
      counts.triggerMultiGrant += 1;
      if (samples.length < 6) samples.push('TMG: ' + row.name + ' :: ' + lines[0]);
    }
    m = /^(?:when this creature enters|when [^,]+ enters|when this creature dies|whenever this creature attacks), target creature gets ([+-]?\d+)\/([+-]?\d+) and gains ([a-z ,and]+) until end of turn\.$/i.exec(lines[0]);
    if (m) {
      counts.triggerPumpGrant += 1;
      if (samples.length < 12) samples.push('TPG: ' + row.name + ' :: ' + lines[0]);
    }
  }
  if ((/\bCreature\b/.test(type) || /\bArtifact\b/.test(type)) && lines.length >= 1 && lines.length <= 4 && lines.every((l) => /: /.test(l))) {
    for (const line of lines) {
      const body = line.split(': ').slice(1).join(': ');
      if (/^this creature gets [+-]?\d+\/[+-]?\d+ and gains [a-z ,and]+ until end of turn\.$/i.test(body)) counts.activatedPumpGrant += 1;
      const m = /^this creature gains ([a-z ,and]+) until end of turn\.$/i.exec(body);
      if (m && kwList(m[1]).length > 1) counts.activatedMultiGrant += 1;
      const t = /^target creature gains ([a-z ,and]+) until end of turn\.$/i.exec(body);
      if (t && kwList(t[1]).length > 1) counts.activatedMultiGrant += 1;
    }
  }
}
console.log(counts);
console.log(samples.join('\n'));
