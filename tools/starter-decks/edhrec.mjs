// Writes Commander starter decklists from EDHREC's average decks, and names them in the EDHREC block of BotDecks.java.
//
//   node tools/starter-decks/edhrec.mjs             (from the repository root; needs network access)
//
// For each commander in COMMANDERS, the average deck is read from json.edhrec.com. Its cards are checked against Forge's
// own card names, so a name Forge does not know is dropped and reported. The list is then made up to 100 cards: extra
// cards are trimmed from the end, and missing ones are filled with basic lands in the commander's colour identity, which
// comes from Scryfall. The engine's StarterDecksTest checks each list is legal, and the BotDecks block is rewritten so the
// bots can sit down with them. Nothing here is a tuning pass: the decks are EDHREC's own averages, with only the land fill
// and the name check applied.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const cardsfolder = path.join(root, 'forge', 'forge-gui', 'res', 'cardsfolder');
const outDir = path.join(root, 'backend', 'src', 'main', 'resources', 'starter-decks');
const botDecksFile = path.join(root, 'backend', 'src', 'main', 'java', 'com', 'manaforge', 'decks', 'BotDecks.java');

const BEGIN = '// BEGIN EDHREC starters (tools/starter-decks/edhrec.mjs)';
const END = '// END EDHREC starters';
const DECK_SIZE = 99;
const BASIC_OF = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };
const BASICS = new Set(['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Wastes']);
const HEADERS = { 'User-Agent': 'ManaForge-starter-decks/1.0', Accept: 'application/json' };

/**
 * EDHREC slugs of the commanders to write, spread across colour pairs and archetypes. Commanders that already have a
 * hand-written starter (Edgar Markov, The Ur-Dragon, Krenko, Kaalia, Kenrith, Isshin, Yuriko, Korvold, Talrand, ...) are
 * left out so each commander is shown once.
 */
const COMMANDERS = [
    'yshtola-nights-blessed',
    'teval-the-balanced-scale',
    'sauron-the-dark-lord',
    'fire-lord-azula',
    'pantlaza-sun-favored',
    'ms-bumbleflower',
    'toph-the-first-metalbender',
    'hearthhull-the-worldseed',
    'the-wise-mothman',
    'jodah-the-unifier',
    'kefka-court-mage',
    'sephiroth-fabled-soldier',
    'nekusar-the-mindrazer',
    'baylen-the-haymaker',
    'ashling-the-limitless',
    'valgavoth-harrower-of-souls',
    'miirym-sentinel-wyrm',
    'chatterfang-squirrel-general',
    'ulalek-fused-atrocity',
    'bello-bard-of-the-brambles',
    'esika-god-of-the-tree',
    'hakbal-of-the-surging-soul',
    'maralen-fae-ascendant',
    'urza-lord-high-artificer',
    'gishath-suns-avatar',
    'aragorn-the-uniter',
    'queen-marchesa',
    'oloro-ageless-ascetic',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const res = await fetch(url, { headers: HEADERS });
        if (res.status === 429) {
            await sleep(3000 * (attempt + 1));
            continue;
        }
        if (!res.ok) {
            throw new Error(`${url} answered ${res.status}`);
        }
        return res.json();
    }
    throw new Error(`${url} kept answering 429`);
}

function walk(dir, found = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, found);
        else if (entry.name.endsWith('.txt')) found.push(full);
    }
    return found;
}

/** Every card name Forge knows, as printed on the card script's Name line. */
function forgeNames() {
    const names = new Set();
    for (const file of walk(cardsfolder)) {
        const match = /^Name:(.+)$/m.exec(fs.readFileSync(file, 'utf8'));
        if (match) names.add(match[1].trim());
    }
    return names;
}

/** The colour identity letters (WUBRG) of a commander, from Scryfall. */
async function colourIdentity(name) {
    const url = `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}`;
    const card = await getJson(url);
    await sleep(120);
    return card.color_identity ?? [];
}

/** Splits `count` basics over the colours, in proportion to the basics the average deck already runs. */
function basicFill(count, identity, existing) {
    const names = identity.length ? identity.map((c) => BASIC_OF[c]) : ['Wastes'];
    let weights = names.map((n) => existing.get(n) ?? 0);
    if (weights.reduce((a, b) => a + b, 0) === 0) weights = names.map(() => 1);
    const total = weights.reduce((a, b) => a + b, 0);
    const shares = names.map((n, i) => ({ name: n, count: Math.floor((count * weights[i]) / total) }));
    let left = count - shares.reduce((a, s) => a + s.count, 0);
    for (let i = 0; left > 0; i = (i + 1) % shares.length, left--) {
        shares[i].count++;
    }
    return shares.filter((s) => s.count > 0);
}

/**
 * The 99 cards of a commander's list. Non-basic cards are singletons in EDHREC's order; basics are summed. The list is
 * cut to DECK_SIZE by dropping the least popular non-basic cards, then the largest basic piles, and filled back up with
 * basics in the colour identity.
 */
function buildDeck(json, names, identity) {
    const commander = json.deck.commander[0];
    const seen = new Set([commander]);
    const cards = [];
    const basics = new Map();
    const dropped = [];
    for (const rows of Object.values(json.deck.cards)) {
        for (const [name, count] of rows) {
            if (BASICS.has(name)) {
                basics.set(name, (basics.get(name) ?? 0) + count);
                continue;
            }
            if (seen.has(name)) continue;
            if (!names.has(name)) {
                dropped.push(name);
                continue;
            }
            seen.add(name);
            cards.push(name);
        }
    }

    const basicTotal = () => [...basics.values()].reduce((a, b) => a + b, 0);
    while (cards.length + basicTotal() > DECK_SIZE && cards.length > 0) {
        cards.pop();
    }
    while (cards.length + basicTotal() > DECK_SIZE) {
        const [largest] = [...basics.entries()].sort((a, b) => b[1] - a[1]);
        basics.set(largest[0], largest[1] - 1);
    }
    const missing = DECK_SIZE - cards.length - basicTotal();
    for (const basic of basicFill(Math.max(0, missing), identity, basics)) {
        basics.set(basic.name, (basics.get(basic.name) ?? 0) + basic.count);
    }

    const deck = [
        ...cards.map((name) => ({ name, count: 1 })),
        ...[...basics].filter(([, count]) => count > 0).map(([name, count]) => ({ name, count })),
    ];
    return { commander, deck, dropped, filledBasics: Math.max(0, missing) };
}

function decklist({ commander, deck }) {
    const lines = ['Commander', `1 ${commander}`, '', 'Deck'];
    for (const card of deck) lines.push(`${card.count} ${card.name}`);
    return lines.join('\n') + '\n';
}

function fileNameFor(slug) {
    return `commander-edhrec-${slug}.txt`;
}

function starterNameFor(commander) {
    return `Commander ${commander} (EDHREC average)`;
}

function rewriteBotDecks(entries) {
    const eol = fs.readFileSync(botDecksFile, 'utf8').includes('\r\n') ? '\r\n' : '\n';
    const lines = fs.readFileSync(botDecksFile, 'utf8').split(/\r?\n/);
    const begin = lines.findIndex((l) => l.trim() === BEGIN);
    const end = lines.findIndex((l) => l.trim() === END);
    if (begin < 0 || end < 0 || end < begin) {
        throw new Error(`BotDecks.java needs the markers "${BEGIN}" and "${END}" inside its STARTERS list`);
    }
    const indent = lines[begin].slice(0, lines[begin].indexOf('//'));
    const block = entries.map((e) => `${indent}new Starter("${e.name}", "commander", "${e.file}"),`);
    lines.splice(begin + 1, end - begin - 1, ...block);
    fs.writeFileSync(botDecksFile, lines.join(eol));
}

async function main() {
    const names = forgeNames();
    console.error(`Forge knows ${names.size} card names.`);

    const written = [];
    for (const slug of COMMANDERS) {
        const json = await getJson(`https://json.edhrec.com/pages/average-decks/${slug}.json`);
        await sleep(150);
        const commander = json.deck?.commander ?? [];
        if (commander.length !== 1 || commander[0].includes(' // ')) {
            console.error(`${slug}: skipped (needs one commander without a face split; found ${commander.length})`);
            continue;
        }
        if (!names.has(commander[0])) {
            console.error(`${slug}: skipped (Forge does not know ${JSON.stringify(commander[0])})`);
            continue;
        }
        const identity = await colourIdentity(commander[0]);
        const built = buildDeck(json, names, identity);
        const file = fileNameFor(slug);
        fs.writeFileSync(path.join(outDir, file), decklist(built));
        written.push({ name: starterNameFor(built.commander), file });
        const droppedNote = built.dropped.length ? ` dropped ${built.dropped.length}: ${built.dropped.join(', ')}` : '';
        console.error(
            `${file}: identity ${identity.join('') || 'C'}, filled ${built.filledBasics} basics.${droppedNote}`,
        );
    }

    rewriteBotDecks(written);
    console.error(`Wrote ${written.length} decks and updated the EDHREC block in BotDecks.java.`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
