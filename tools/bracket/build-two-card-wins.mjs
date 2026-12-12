// Builds backend/src/main/resources/bracket/two-card-wins.txt from a Commander Spellbook dump, for the bracket estimate.
// Keeps two-card combos whose result wins or loses the game outright (or drains lethal damage), one line per pair:
// "Card A | Card B | results".
//
//   node tools/bracket/build-two-card-wins.mjs <spellbook-2card.json> backend/src/main/resources/bracket/two-card-wins.txt
//
import fs from 'node:fs';

const [, , inputPath, outputPath] = process.argv;
if (!inputPath || !outputPath) {
    console.error('usage: node build-combos.mjs <spellbook-2card.json> <out.txt>');
    process.exit(1);
}

const WIN = /win the game|loses? the game|(?<!near-)infinite (damage|lifeloss)|near-infinite damage/i;

const variants = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const pairs = new Map();
for (const v of variants) {
    if (v.status !== 'OK' || v.cards.length !== 2) continue;
    const results = [...new Set(v.produces)];
    if (!results.some((r) => WIN.test(r))) continue;
    const [a, b] = [...v.cards].sort((x, y) => x.localeCompare(y));
    if (a === b) continue;
    const key = `${a} | ${b}`;
    const entry = pairs.get(key) ?? { a, b, results: new Set() };
    results.forEach((r) => entry.results.add(r));
    pairs.set(key, entry);
}

const lines = [...pairs.values()]
    .sort((x, y) => `${x.a}${x.b}`.localeCompare(`${y.a}${y.b}`))
    .map((e) => `${e.a} | ${e.b} | ${[...e.results].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)).join('; ')}`);

fs.mkdirSync(require_dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, lines.join('\n') + '\n');
console.log('pairs', lines.length);

function require_dirname(p) {
    return p.replace(/[\\/][^\\/]*$/, '');
}
