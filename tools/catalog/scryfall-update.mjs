// Adds the cards the local catalog lacks, from Scryfall's Oracle bulk file, to import/database.sqlite.
//
//   node tools/catalog/scryfall-update.mjs                 (from the repository root; lists what it would add)
//   node tools/catalog/scryfall-update.mjs --write         (adds them, after copying the catalog to database.sqlite.bak)
//   node tools/catalog/scryfall-update.mjs --file=<path>   (reads a downloaded oracle-cards .jsonl instead of fetching it)
//
// A card is added when no catalog row has its name, Forge has a script for it, and it is a paper or online card rather
// than a token, an Alchemy rebalance, an art card or another object that cannot sit in a deck. Rows that exist are never
// changed. The backend copies the catalog into its cards table at startup when MANAFORGE_CATALOG_IMPORT_SQLITE points at
// the file (see README.md), and that import is idempotent, so rerun it after --write.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const catalog = path.join(root, 'import', 'database.sqlite');
const cardsfolder = path.join(root, 'forge', 'forge-gui', 'res', 'cardsfolder');
const HEADERS = { 'User-Agent': 'ManaForge-catalog/1.0', Accept: 'application/json' };

/** Layouts and set types that are not cards a deck can hold. */
const SKIP_LAYOUTS = new Set(['token', 'double_faced_token', 'emblem', 'art_series', 'vanguard', 'scheme', 'planar']);
const SKIP_SET_TYPES = new Set(['alchemy', 'memorabilia', 'token', 'minigame']);

const args = process.argv.slice(2);
const write = args.includes('--write');
const fileArg = args.find((arg) => arg.startsWith('--file='))?.slice('--file='.length);

async function oracleCards() {
    if (fileArg) return parseJsonl(fs.readFileSync(fileArg, 'utf8'));
    const index = await (await fetch('https://api.scryfall.com/bulk-data/oracle-cards', { headers: HEADERS })).json();
    const response = await fetch(index.jsonl_download_uri ?? index.download_uri, { headers: HEADERS });
    const bytes = Buffer.from(await response.arrayBuffer());
    const text = (index.jsonl_download_uri ?? '').endsWith('.gz')
        ? zlib.gunzipSync(bytes).toString('utf8')
        : bytes.toString('utf8');
    return text.trimStart().startsWith('[') ? JSON.parse(text) : parseJsonl(text);
}

function parseJsonl(text) {
    return text
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line));
}

/** Every card name Forge has a script for, both faces joined as the catalog writes them, lower-cased. */
function forgeNames() {
    const names = new Set();
    for (const letter of fs.readdirSync(cardsfolder)) {
        const dir = path.join(cardsfolder, letter);
        if (!fs.statSync(dir).isDirectory()) continue;
        for (const file of fs.readdirSync(dir)) {
            const faces = [...fs.readFileSync(path.join(dir, file), 'utf8').matchAll(/^Name:(.*)$/gm)].map((m) =>
                m[1].trim(),
            );
            if (faces.length === 0) continue;
            names.add(faces[0].toLowerCase());
            if (faces.length > 1) names.add(faces.join(' // ').toLowerCase());
        }
    }
    return names;
}

/** One catalog row, in the shape the old Laravel import wrote: the front face speaks for a two-faced card. */
function row(card, now) {
    const faces = card.card_faces ?? [];
    const front = faces[0] ?? {};
    const images = card.image_uris ?? front.image_uris ?? {};
    const oracle = card.oracle_text ?? faces.map((face) => face.oracle_text ?? '').join('\n—\n');
    const twoFaced = !card.image_uris && faces.length > 1;
    return {
        scryfall_id: card.id,
        name: card.name,
        mana_cost: (twoFaced ? front.mana_cost : card.mana_cost) ?? '',
        cmc: card.cmc ?? 0,
        type_line: card.type_line ?? front.type_line ?? '',
        oracle_text: oracle,
        flavor_text: card.flavor_text ?? front.flavor_text ?? null,
        colors: (card.colors ?? front.colors ?? []).join(','),
        color_identity: (card.color_identity ?? []).join(','),
        power: card.power ?? front.power ?? null,
        toughness: card.toughness ?? front.toughness ?? null,
        loyalty: card.loyalty ?? front.loyalty ?? null,
        rarity: card.rarity ?? 'common',
        set_code: (card.set ?? '').toUpperCase(),
        set_name: card.set_name ?? '',
        collector_number: card.collector_number ?? '',
        artist: card.artist ?? front.artist ?? '',
        keywords: (card.keywords ?? []).join(','),
        created_at: now,
        updated_at: now,
        image_art_crop: images.art_crop ?? '',
        image_normal: images.normal ?? '',
    };
}

const cards = await oracleCards();
const db = new DatabaseSync(catalog);
const have = new Set(
    db
        .prepare('SELECT name FROM cards')
        .all()
        .map((r) => r.name.toLowerCase()),
);
const forge = forgeNames();
const forgeHas = (name) => forge.has(name.toLowerCase()) || forge.has(name.split(' // ')[0].toLowerCase());

const missing = cards.filter(
    (card) =>
        !SKIP_LAYOUTS.has(card.layout) &&
        !SKIP_SET_TYPES.has(card.set_type) &&
        !card.name.startsWith('A-') &&
        !(card.type_line ?? '').startsWith('Card') &&
        !have.has(card.name.toLowerCase()),
);
const addable = missing.filter((card) => forgeHas(card.name));
const noScript = missing.filter((card) => !forgeHas(card.name));

const bySet = {};
for (const card of addable)
    bySet[`${card.set_name} (${card.set})`] = (bySet[`${card.set_name} (${card.set})`] ?? 0) + 1;
console.log(`Scryfall cards: ${cards.length}. Catalog names: ${have.size}. Missing: ${missing.length}.`);
console.log(`To add (Forge has a script): ${addable.length}`);
for (const [set, count] of Object.entries(bySet).sort((a, b) => b[1] - a[1])) console.log(`  ${count}\t${set}`);
if (noScript.length > 0) {
    console.log(`Skipped, no Forge script (${noScript.length}): ${noScript.map((card) => card.name).join(', ')}`);
}

if (!write) {
    console.log('Dry run. Pass --write to add them.');
} else if (addable.length > 0) {
    fs.copyFileSync(catalog, `${catalog}.bak`);
    const now = new Date().toISOString();
    const columns = Object.keys(row(addable[0], now));
    const insert = db.prepare(
        `INSERT INTO cards (${columns.join(', ')}) VALUES (${columns.map((column) => `:${column}`).join(', ')})`,
    );
    db.exec('BEGIN');
    for (const card of addable) insert.run(row(card, now));
    db.exec('COMMIT');
    console.log(`Added ${addable.length} cards. The previous catalog is at ${catalog}.bak.`);
}
db.close();
