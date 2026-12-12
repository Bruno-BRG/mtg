// Writes the bot starter decklists that are not hand-written, from Forge's own card data and format rules.
//
//   node tools/starter-decks/generate.mjs            (from the repository root)
//
// Every list is built from SPECS below with a seed taken from its name, so a run always writes the same decks. Cards come
// from forge/forge-gui/res: cardsfolder (the rules text), editions (which set prints which name) and formats (which sets
// and cards each format allows). The engine's StarterDecksTest then checks every list is legal in its format, and the
// generated block in BotDecks.java is rewritten to name them, so the bots can sit down with them.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const res = path.join(root, 'forge', 'forge-gui', 'res');
const outDir = path.join(root, 'backend', 'src', 'main', 'resources', 'starter-decks');
const botDecksFile = path.join(root, 'backend', 'src', 'main', 'java', 'com', 'manaforge', 'decks', 'BotDecks.java');

const COLORS = 'WUBRG';
const BASICS = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest' };
/** Printings that are not part of the game's card pool: tokens, promos, funny sets, and the Un-sets. */
const SKIP_SET_TYPES = new Set([
    'Funny',
    'Promo',
    'Token',
    'Memorabilia',
    'Vanguard',
    'Planechase',
    'Archenemy',
    'Alchemy',
    'Oversized',
    'Box',
]);
const SKIP_SET_CODES = new Set(['UGL', 'UNH', 'UST', 'UND', 'UNF', 'SUNF', 'UNK', 'PUNK', 'ULST', 'PCEL']);
const SKIP_TYPES =
    /\b(token|emblem|scheme|plane|phenomenon|conspiracy|dungeon|vanguard|ante|sticker|attraction|contraption)\b/;
const SYMBOL = /\{([^}]+)\}/g;

const REMOVAL =
    /destroy target|exile target|deals? (\d+|x) damage to (any target|target|each)|return target .* to its owner's hand|gets? -\d+\/-\d+|gain control of target/i;
const DRAW = /draw (a|one|two|three|four|five|x|\d+) cards?|draw cards/i;
const RAMP = /\{T\}: Add|Add \{|add \{|add one mana|add two mana|add three mana/i;
const COUNTER = /counter target (spell|creature|noncreature)/i;

// ---------------------------------------------------------------------------------------------------------------------
// Card data

function walk(dir, found = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, found);
        else if (entry.name.endsWith('.txt')) found.push(full);
    }
    return found;
}

/**
 * The fields of a card script: the first value of each key on the first face wins. Every face's mana cost and rules text
 * is kept too, because the engine's colour identity counts all of them: an adventure or a split card has two.
 */
function scriptFields(file) {
    const out = {};
    const costs = [];
    const oracles = [];
    let face = 0;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        if (line.startsWith('ALTERNATE')) {
            face += 1;
            continue;
        }
        const at = line.indexOf(':');
        if (at <= 0) continue;
        const key = line.slice(0, at);
        const value = line.slice(at + 1);
        if (key === 'ManaCost') costs.push(value);
        if (key === 'Oracle') oracles.push(value);
        if (face === 0 && !(key in out)) out[key] = value;
    }
    out.costs = costs;
    out.oracles = oracles;
    return out;
}

const cards = new Map();
for (const file of walk(path.join(res, 'cardsfolder'))) {
    const f = scriptFields(file);
    if (!f.Name || cards.has(f.Name)) continue;
    const types = (f.Types ?? '').toLowerCase();
    if (SKIP_TYPES.test(types)) continue;
    cards.set(f.Name, {
        name: f.Name,
        costs: f.costs.length > 0 ? f.costs : ['no cost'],
        types,
        oracle: f.oracles.join(' ').replace(/\\n/g, ' '),
    });
}

const symbols = (text) => [...text.matchAll(SYMBOL)].map((m) => m[1]);

/** The symbols of the mana cost. Forge writes it as "2 B G" or "W/U", without braces. */
const costSymbols = (card) =>
    card.costs.flatMap((cost) => (cost === 'no cost' ? [] : cost.split(/\s+/).filter(Boolean)));

/** The colours in the mana cost, hybrid symbols counted for both halves. */
function costColors(card) {
    // Forge writes a hybrid as "RW" or "W/U" and a Phyrexian symbol as "GP": every colour letter in the token counts.
    const set = new Set();
    for (const symbol of costSymbols(card)) {
        for (const letter of symbol) if (COLORS.includes(letter)) set.add(letter);
    }
    return set;
}

/** The colour identity: the mana cost and every coloured symbol in the rules text. */
function identity(card) {
    const set = costColors(card);
    for (const symbol of symbols(card.oracle)) {
        for (const part of symbol.split('/')) if (part.length === 1 && COLORS.includes(part)) set.add(part);
    }
    return set;
}

// ---------------------------------------------------------------------------------------------------------------------
// Sets and formats

/** Set code -> { type, names: Map(name -> Set(rarity)) } for every printing set the pool may draw from. */
const sets = new Map();
const editionsDir = path.join(res, 'editions');
for (const file of fs.readdirSync(editionsDir)) {
    if (!file.endsWith('.txt')) continue;
    let code = null;
    let type = '';
    let inCards = false;
    const names = new Map();
    for (const line of fs.readFileSync(path.join(editionsDir, file), 'utf8').split(/\r?\n/)) {
        if (line.startsWith('[cards]')) {
            inCards = true;
            continue;
        }
        if (!inCards) {
            if (line.startsWith('Code=')) code = line.slice(5).trim();
            else if (line.startsWith('Type=')) type = line.slice(5).trim();
            continue;
        }
        const m = /^\d+\s+(\S+)\s+(.+?)(?:\s+@.*)?$/.exec(line);
        if (!m) continue;
        const [, rarity, name] = m;
        if (!names.has(name)) names.set(name, new Set());
        names.get(name).add(rarity);
    }
    if (!code || SKIP_SET_TYPES.has(type) || SKIP_SET_CODES.has(code)) continue;
    sets.set(code, { type, names });
}

function readRules(file) {
    const values = {};
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const at = line.indexOf(':');
        if (at <= 0) continue;
        const key = line.slice(0, at);
        if (key === 'Sets' || key === 'Banned' || key === 'Rarities') values[key] = line.slice(at + 1);
    }
    const list = (text, sep) =>
        text
            ? text
                  .split(sep)
                  .map((s) => s.trim())
                  .filter(Boolean)
            : null;
    return {
        sets: list(values.Sets, ','),
        banned: new Set(list(values.Banned, ';') ?? []),
        rarities: values.Rarities ? new Set(list(values.Rarities, ',')) : null,
    };
}

const sanctioned = (name) => path.join(res, 'formats', 'Sanctioned', `${name}.txt`);
const RULES = {
    standard: readRules(sanctioned('Standard')),
    pioneer: readRules(sanctioned('Pioneer')),
    modern: readRules(sanctioned('Modern')),
    pauper: readRules(sanctioned('Pauper')),
    commander: readRules(path.join(res, 'formats', 'Casual', 'Commander.txt')),
    casual: { sets: null, banned: new Set(), rarities: null },
};

/** Every card name the format's sets print (within onlySets when given), at a rarity the format allows. */
function poolNames(format, onlySets) {
    const rules = RULES[format];
    const names = new Set();
    for (const [code, info] of sets) {
        if (rules.sets && !rules.sets.includes(code)) continue;
        if (onlySets && !onlySets.includes(code)) continue;
        for (const [name, rarities] of info.names) {
            if (rules.rarities && ![...rarities].some((r) => rules.rarities.has(r))) continue;
            names.add(name);
        }
    }
    return names;
}

// ---------------------------------------------------------------------------------------------------------------------
// Themes: a theme is a weight and a test a card either passes or not.

const hasType = (card, word) => card.types.split(/\s+/).includes(word.toLowerCase());
const isCreature = (card) => hasType(card, 'creature');
const isLand = (card) => hasType(card, 'land');
const tribe = (word, w = 3) => ({ w, test: (c) => isCreature(c) && hasType(c, word) });
const text = (re, w = 2) => ({ w, test: (c) => re.test(c.oracle) });
const keyword = (word, w = 2) => text(new RegExp(`\\b${word}\\b`, 'i'), w);

// ---------------------------------------------------------------------------------------------------------------------
// The deck specs. colors: the constructed colours (commander decks take their colours from the commander). themes:
// what the deck is about. ramp, removal, draw: how many cards of each kind. creatures: the least number of creatures.
// lands: basic lands. combo: names to include first. sets: only printings from these sets. commanderMatch: the commander
// is the first legendary creature whose name matches.

const S = (name, format, colors, options = {}) => ({ name, format, colors, ...options });

const SPECS = [
    // ----- Commander (new: themes from the Star Trek, Hobbit, Marvel and Ninja Turtles sets, and tribal and value builds)
    S('Commander Star Trek Federation', 'commander', '', {
        commanderMatch: /Picard/,
        sets: ['TRC', 'TRK'],
        themes: [text(/Starfleet|Federation|crew|ship/i), keyword('Vehicle', 1)],
        ramp: 6,
        removal: 5,
        draw: 6,
    }),
    S('Commander Star Trek Borg', 'commander', '', {
        commanderMatch: /Borg Queen/,
        sets: ['TRC', 'TRK'],
        themes: [tribe('Borg'), text(/proliferate|counter/i)],
        ramp: 4,
        removal: 4,
        draw: 3,
    }),
    S('Commander Star Trek Klingons', 'commander', '', {
        commanderMatch: /Worf/,
        sets: ['TRC', 'TRK'],
        themes: [tribe('Warrior'), tribe('Klingon'), text(/attacks/i)],
        removal: 6,
        draw: 2,
    }),
    S('Commander Star Trek Science', 'commander', '', {
        commanderMatch: /Spock/,
        sets: ['TRC', 'TRK'],
        themes: [text(/draw|scry|investigate/i), tribe('Human')],
        ramp: 4,
        draw: 8,
        removal: 3,
    }),
    S('Commander Hobbit Shire', 'commander', '', {
        commanderMatch: /Samwise|Frodo|Bilbo/,
        sets: ['HOB', 'LTR'],
        themes: [tribe('Hobbit'), text(/Food|Ring/i)],
        ramp: 5,
        removal: 3,
        draw: 3,
    }),
    S('Commander Hobbit Erebor Dwarves', 'commander', '', {
        commanderMatch: /Thorin|Dain|Dwarf/,
        sets: ['HOB', 'LTR'],
        themes: [tribe('Dwarf'), text(/treasure|artifact/i)],
        removal: 4,
        draw: 2,
    }),
    S('Commander Hobbit Wizards', 'commander', '', {
        commanderMatch: /Gandalf|Radagast/,
        sets: ['HOB', 'LTR'],
        themes: [tribe('Wizard'), text(/instant|sorcery/i)],
        draw: 6,
        removal: 4,
        ramp: 2,
    }),
    S('Commander Super Hero Avengers', 'commander', '', {
        commanderMatch: /Captain America|Iron Man|Thor|Avenger/,
        sets: ['MSH'],
        themes: [text(/hero|Avenger/i), keyword('Flying', 1)],
        removal: 5,
        draw: 3,
        ramp: 4,
    }),
    S('Commander Super Hero X-Men', 'commander', '', {
        commanderMatch: /Wolverine|Cyclops|Storm|X-Men/,
        themes: [text(/mutant|X-Men/i), keyword('Trample', 1)],
        removal: 4,
        creatures: 30,
    }),
    S('Commander Spider-Man Web', 'commander', '', {
        commanderMatch: /Spider-Man/,
        sets: ['MSH', 'SPM'],
        themes: [text(/web|Spider/i), keyword('Reach', 2)],
        removal: 4,
        draw: 3,
    }),
    S('Commander Ninja Turtles', 'commander', '', {
        commanderMatch: /Shredder|Splinter|Leonardo|Donatello|Michelangelo|Raphael/,
        sets: ['TMT'],
        themes: [text(/Ninja|Turtle|Mutant/i), tribe('Ninja')],
        removal: 4,
        draw: 2,
    }),
    S('Commander Avatar Benders', 'commander', '', {
        commanderMatch: /Aang|Katara|Zuko|Toph/,
        sets: ['TLA'],
        themes: [text(/bend/i), tribe('Human')],
        removal: 5,
        draw: 3,
        ramp: 3,
    }),

    // ----- Standard
    S('Standard Boros Aggro', 'standard', 'RW', {
        themes: [keyword('Haste'), text(/attacks?/i)],
        removal: 4,
        draw: 0,
        creatures: 16,
    }),
    S('Standard Dimir Control', 'standard', 'UB', {
        themes: [text(COUNTER), text(/discard/i)],
        removal: 5,
        draw: 6,
        creatures: 8,
    }),
    S('Standard Selesnya Tokens', 'standard', 'GW', {
        themes: [text(/create .*token/i, 4)],
        removal: 2,
        draw: 1,
        creatures: 10,
    }),
    S('Standard Simic Ramp', 'standard', 'GU', {
        themes: [text(/enters the battlefield/i)],
        ramp: 7,
        lands: 22,
        removal: 2,
        draw: 2,
    }),
    S('Standard Rakdos Sacrifice', 'standard', 'BR', { themes: [text(/sacrifice/i, 3)], removal: 5, creatures: 14 }),
    S('Standard Naya Midrange', 'standard', 'RGW', {
        themes: [keyword('Trample')],
        removal: 5,
        draw: 2,
        creatures: 16,
    }),
    S('Standard Orzhov Lifegain', 'standard', 'WB', {
        themes: [text(/gains? \d+ life|gain life/i, 3)],
        removal: 4,
        draw: 2,
    }),
    S('Standard Abzan Auras', 'standard', 'WBG', { themes: [text(/Aura/)], removal: 2, creatures: 12 }),
    S('Standard Mono-White Equipment', 'standard', 'W', { themes: [text(/equip/i, 3)], removal: 2, creatures: 14 }),
    S('Standard Mono-Blue Tempo', 'standard', 'U', {
        themes: [keyword('Flying'), text(COUNTER)],
        removal: 3,
        creatures: 14,
    }),
    S('Standard Mono-Black Removal', 'standard', 'B', { removal: 8, draw: 3, creatures: 12 }),
    S('Standard Mono-Green Stompy', 'standard', 'G', {
        themes: [keyword('Trample'), text(/\+1\/\+1 counter/i)],
        ramp: 3,
        creatures: 18,
    }),
    S('Standard Temur Energy', 'standard', 'GUR', { themes: [text(/energy/i, 3)], removal: 4, creatures: 14 }),
    S('Standard Jund Graveyard', 'standard', 'BRG', { themes: [text(/graveyard/i, 3)], removal: 4, creatures: 12 }),
    S('Standard Star Trek Federation', 'standard', 'WU', {
        sets: ['TRK'],
        themes: [text(/Starfleet|Federation|crew|ship/i)],
        removal: 3,
        draw: 3,
    }),
    S('Standard Hobbit Company', 'standard', 'GW', {
        sets: ['HOB'],
        themes: [tribe('Hobbit'), text(/Food|Ring/i)],
        removal: 2,
        creatures: 16,
    }),
    S('Standard Marvel Heroes', 'standard', 'RU', {
        sets: ['MSH'],
        themes: [text(/hero|Avenger|X-Men|Spider/i)],
        removal: 3,
        draw: 2,
    }),
    S('Standard Izzet Prowess', 'standard', 'UR', {
        themes: [keyword('Prowess'), text(/instant|sorcery/i)],
        removal: 4,
        draw: 4,
        creatures: 10,
    }),

    // ----- Pioneer
    S('Pioneer Mono-Red Prowess', 'pioneer', 'R', { themes: [keyword('Prowess')], removal: 3, creatures: 16 }),
    S('Pioneer Esper Control', 'pioneer', 'WUB', { themes: [text(COUNTER, 3)], removal: 5, draw: 4, creatures: 8 }),
    S('Pioneer Golgari Value', 'pioneer', 'BG', { themes: [text(/from your graveyard/i)], removal: 3, creatures: 14 }),
    S('Pioneer Simic Flash', 'pioneer', 'GU', { themes: [keyword('Flash')], removal: 2, creatures: 12 }),
    S('Pioneer Boros Tokens', 'pioneer', 'RW', { themes: [text(/create .*token/i, 4)], removal: 3 }),
    S('Pioneer Rakdos Lifegain', 'pioneer', 'BR', { themes: [text(/life/i)], removal: 4 }),
    S('Pioneer Orzhov Auras', 'pioneer', 'WB', { themes: [text(/Aura/)], removal: 3, creatures: 12 }),
    S('Pioneer Dimir Mill', 'pioneer', 'UB', { themes: [text(/mill|library/i, 3)], removal: 3, draw: 3 }),
    S('Pioneer Mono-Green Ramp', 'pioneer', 'G', { ramp: 6, creatures: 18 }),
    S('Pioneer Selesnya Enchantments', 'pioneer', 'GW', { themes: [text(/enchantment/i, 3)], creatures: 12 }),
    S('Pioneer Mono-Blue Flyers', 'pioneer', 'U', { themes: [keyword('Flying')], creatures: 16 }),
    S('Pioneer Naya Midrange', 'pioneer', 'RGW', { removal: 4, draw: 2, creatures: 16 }),
    S('Pioneer Jund Sacrifice', 'pioneer', 'BRG', { themes: [text(/sacrifice/i, 3)], removal: 4 }),
    S('Pioneer Star Trek Federation', 'pioneer', 'WU', {
        sets: ['TRK'],
        themes: [text(/Starfleet|Federation|crew|ship/i)],
        removal: 3,
        draw: 3,
    }),
    S('Pioneer Hobbit Company', 'pioneer', 'GW', {
        sets: ['HOB'],
        themes: [tribe('Hobbit'), text(/Food|Ring/i)],
        creatures: 16,
    }),
    S('Pioneer Marvel Heroes', 'pioneer', 'BG', {
        sets: ['MSH'],
        themes: [text(/hero|Avenger|X-Men|Spider/i)],
        removal: 3,
    }),
    S('Pioneer Azorius Fliers', 'pioneer', 'WU', { themes: [keyword('Flying')], creatures: 14 }),

    // ----- Modern
    S('Modern Izzet Prowess', 'modern', 'UR', {
        themes: [keyword('Prowess'), text(/instant|sorcery/i)],
        removal: 4,
        draw: 4,
        creatures: 10,
    }),
    S('Modern Jeskai Control', 'modern', 'URW', { themes: [text(COUNTER, 3)], removal: 5, draw: 4, creatures: 8 }),
    S('Modern Amulet Titan', 'modern', 'GU', { themes: [text(/land/i)], ramp: 4, removal: 2 }),
    S('Modern Infect', 'modern', 'GB', { themes: [keyword('Infect', 4)], creatures: 16, removal: 2 }),
    S('Modern Living End', 'modern', 'BR', { themes: [text(/cycl/i, 3)], creatures: 14, removal: 2 }),
    S('Modern Hardened Scales', 'modern', 'G', { themes: [text(/\+1\/\+1 counter/i, 3)], creatures: 16 }),
    S('Modern Dredge', 'modern', 'BG', { themes: [text(/graveyard/i, 3)], creatures: 14, removal: 2 }),
    S('Modern Tron', 'modern', 'GU', { themes: [text(/land/i)], ramp: 5, removal: 2 }),
    S('Modern Boros Heroic', 'modern', 'RW', {
        themes: [text(/whenever you cast|target creature/i)],
        creatures: 14,
        removal: 3,
    }),
    S('Modern Gruul Aggro', 'modern', 'RG', { themes: [keyword('Trample')], removal: 3, creatures: 16 }),
    S('Modern Golgari Midrange', 'modern', 'BG', { removal: 4, creatures: 14 }),
    S('Modern Azorius Control', 'modern', 'WU', { themes: [text(COUNTER, 3)], removal: 4, draw: 4, creatures: 8 }),
    S('Modern Rakdos Sacrifice', 'modern', 'BR', { themes: [text(/sacrifice/i, 3)], removal: 4 }),
    S('Modern Lord of the Rings Hobbit', 'modern', 'GW', {
        sets: ['LTR'],
        themes: [tribe('Hobbit'), text(/Ring|Food/i)],
        creatures: 16,
    }),
    S('Modern Mono-White Weenie', 'modern', 'W', { themes: [keyword('First strike')], creatures: 20 }),
    S('Modern Mono-Blue Delver', 'modern', 'U', { themes: [text(/instant|sorcery/i, 3)], creatures: 10, draw: 2 }),
    S('Modern Bant Ramp', 'modern', 'GWU', { ramp: 6, removal: 3, creatures: 14 }),

    // ----- Pauper (commons only)
    S('Pauper Mono-Black Control', 'pauper', 'B', { removal: 6, draw: 4, creatures: 10 }),
    S('Pauper Azorius Fliers', 'pauper', 'WU', { themes: [keyword('Flying')], creatures: 16 }),
    S('Pauper Izzet Spells', 'pauper', 'UR', {
        themes: [text(/instant|sorcery/i, 3)],
        removal: 4,
        draw: 4,
        creatures: 8,
    }),
    S('Pauper Boros Aggro', 'pauper', 'RW', { themes: [keyword('Prowess'), keyword('Haste')], creatures: 16 }),
    S('Pauper Mono-Green Stompy', 'pauper', 'G', { themes: [text(/\+1\/\+1 counter/i, 3)], creatures: 18 }),
    S('Pauper Orzhov Auras', 'pauper', 'WB', { themes: [text(/Aura/)], removal: 3, creatures: 12 }),
    S('Pauper Simic Madness', 'pauper', 'GU', { themes: [text(/draw/i)], removal: 2, creatures: 12 }),
    S('Pauper Dimir Rogues', 'pauper', 'UB', { themes: [tribe('Rogue')], creatures: 16 }),
    S('Pauper Selesnya Tokens', 'pauper', 'GW', { themes: [text(/create .*token/i, 4)], creatures: 10 }),
    S('Pauper Gruul Ramp', 'pauper', 'RG', { ramp: 6, creatures: 14 }),
    S('Pauper Elves', 'pauper', 'G', { themes: [tribe('Elf')], creatures: 18 }),
    S('Pauper Goblins', 'pauper', 'R', { themes: [tribe('Goblin')], creatures: 16, removal: 3 }),
    S('Pauper Zombies', 'pauper', 'B', { themes: [tribe('Zombie')], creatures: 16 }),
    S('Pauper Vampires', 'pauper', 'WB', { themes: [tribe('Vampire')], creatures: 16 }),
    S('Pauper Spirits', 'pauper', 'WU', { themes: [tribe('Spirit'), keyword('Flying')], creatures: 16 }),
    S('Pauper Wizards', 'pauper', 'UR', { themes: [tribe('Wizard'), text(/instant|sorcery/i)], creatures: 12 }),
    S('Pauper Knights', 'pauper', 'W', { themes: [tribe('Knight'), keyword('First strike')], creatures: 16 }),

    // ----- Casual (any printing, so the themes can use whole universes)
    S('Casual Star Trek Federation', 'casual', 'WU', {
        sets: ['TRK', 'TRC'],
        themes: [text(/Starfleet|Federation|crew|ship/i)],
        removal: 4,
        draw: 4,
    }),
    S('Casual Star Trek Borg', 'casual', 'UB', {
        sets: ['TRK', 'TRC'],
        themes: [tribe('Borg'), text(/proliferate|counter/i)],
        removal: 4,
    }),
    S('Casual Star Trek Klingons', 'casual', 'RB', {
        sets: ['TRK', 'TRC'],
        themes: [tribe('Klingon'), tribe('Warrior')],
        removal: 4,
    }),
    S('Casual Super Hero Avengers', 'casual', 'RGW', {
        sets: ['MSH'],
        themes: [text(/hero|Avenger/i)],
        removal: 4,
        draw: 2,
    }),
    S('Casual Super Hero X-Men', 'casual', 'RU', { sets: ['MSH'], themes: [text(/mutant|X-Men/i)], removal: 4 }),
    S('Casual Spider-Man Web', 'casual', 'RG', {
        sets: ['MSH', 'SPM'],
        themes: [text(/Spider|web/i)],
        removal: 3,
        creatures: 16,
    }),
    S('Casual Hobbit Shire', 'casual', 'GW', {
        sets: ['HOB', 'LTR'],
        themes: [tribe('Hobbit'), text(/Food|Ring/i)],
        creatures: 18,
    }),
    S('Casual Hobbit Erebor', 'casual', 'RG', {
        sets: ['HOB', 'LTR'],
        themes: [tribe('Dwarf'), text(/treasure/i)],
        removal: 4,
    }),
    S('Casual Hobbit Wizards', 'casual', 'UR', {
        sets: ['HOB', 'LTR'],
        themes: [tribe('Wizard'), text(/instant|sorcery/i)],
        draw: 4,
    }),
    S('Casual Ninja Turtles', 'casual', 'GU', { sets: ['TMT'], themes: [text(/Ninja|Turtle|Mutant/i)], removal: 3 }),
    S('Casual Avatar Benders', 'casual', 'GWU', { sets: ['TLA'], themes: [text(/bend/i)], removal: 3, draw: 2 }),
    S('Casual Mono-Blue Tempo', 'casual', 'U', { themes: [keyword('Flying'), text(COUNTER)], creatures: 14 }),
    S('Casual Mono-Red Burn', 'casual', 'R', { removal: 10, creatures: 8 }),
    S('Casual Mono-Green Ramp', 'casual', 'G', { ramp: 8, creatures: 18 }),
    S('Casual Mono-Black Sacrifice', 'casual', 'B', { themes: [text(/sacrifice/i, 3)], removal: 4 }),
    S('Casual White Weenie', 'casual', 'W', { themes: [keyword('First strike')], creatures: 20 }),
    S('Casual Storm Combo', 'casual', 'UR', { themes: [text(/copy|storm/i, 4)], draw: 6, creatures: 6 }),
    S('Casual Tokens', 'casual', 'RG', { themes: [text(/create .*token/i, 4)], removal: 3 }),
];

// ---------------------------------------------------------------------------------------------------------------------
// Building

function mulberry32(seed) {
    let a = seed;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const hash = (text) => [...text].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);

function pickWeighted(items, weightOf, rng) {
    const weights = items.map((item) => Math.max(0, weightOf(item)));
    const total = weights.reduce((sum, w) => sum + w, 0);
    if (total <= 0) return null;
    let roll = rng() * total;
    for (let i = 0; i < items.length; i++) {
        roll -= weights[i];
        if (roll <= 0) return items[i];
    }
    return items[items.length - 1];
}

/** The cards a format allows that fit the colours, not counting the commander and anything banned. */
function candidates(spec, colours) {
    const rules = RULES[spec.format];
    const names = poolNames(spec.format, spec.sets);
    const out = [];
    for (const name of names) {
        const card = cards.get(name);
        if (!card || rules.banned.has(name) || isLand(card)) continue;
        const need = spec.format === 'commander' ? identity(card) : costColors(card);
        if ([...need].every((c) => colours.has(c))) out.push(card);
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}

function chooseCommander(spec, rng) {
    const rules = RULES.commander;
    const matches = [...poolNames('commander', spec.sets)]
        .map((name) => cards.get(name))
        .filter((card) => card && hasType(card, 'legendary') && isCreature(card) && !rules.banned.has(card.name))
        .filter((card) => spec.commanderMatch.test(card.name))
        .sort((a, b) => a.name.localeCompare(b.name));
    if (matches.length === 0)
        throw new Error(`no legendary creature matches ${spec.commanderMatch} in ${spec.sets ?? 'any set'}`);
    return matches[Math.floor(rng() * matches.length)];
}

/** Copies for each card, in priority order: the first of them run four, the middle ones two or three, the rest one. */
function copies(ordered, total) {
    const n = ordered.length;
    const qty = ordered.map((_, rank) => (rank < n * 0.3 ? 4 : rank < n * 0.6 ? 2 : 1));
    let sum = qty.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n && sum < total; i++) {
        const add = Math.min(4 - qty[i], total - sum);
        qty[i] += add;
        sum += add;
    }
    for (let i = n - 1; i >= 0 && sum > total; i--) {
        const cut = Math.min(qty[i] - 1, sum - total);
        qty[i] -= cut;
        sum -= cut;
    }
    if (sum !== total) throw new Error(`cannot place ${total} copies of ${n} cards`);
    return qty;
}

/** Basic lands by the colour pips of the spells, every colour of the deck at least once. */
function basics(colours, spells, count) {
    const weight = Object.fromEntries([...colours].map((c) => [c, 1]));
    for (const card of spells) {
        for (const letter of costSymbols(card).join('')) {
            if (weight[letter] !== undefined) weight[letter] += 1;
        }
    }
    const total = Object.values(weight).reduce((a, b) => a + b, 0);
    const exact = Object.entries(weight).map(([c, w]) => [c, (w * count) / total]);
    const out = Object.fromEntries(exact.map(([c, x]) => [c, Math.floor(x)]));
    let left = count - Object.values(out).reduce((a, b) => a + b, 0);
    for (const [c] of exact.sort((a, b) => b[1] - Math.floor(b[1]) - (a[1] - Math.floor(a[1])))) {
        if (left <= 0) break;
        out[c] += 1;
        left -= 1;
    }
    return Object.entries(out)
        .filter(([, n]) => n > 0)
        .map(([c, n]) => [BASICS[c], n]);
}

function build(spec) {
    const rng = mulberry32(hash(spec.name));
    const commander = spec.format === 'commander' ? chooseCommander(spec, rng) : null;
    const colours = commander ? identity(commander) : new Set(spec.colors);
    const deckSize = spec.format === 'commander' ? 100 : 60;
    const lands = spec.lands ?? (commander ? 36 : 24);
    const nonlands = deckSize - lands - (commander ? 1 : 0);
    const distinct = commander ? nonlands : Math.round(nonlands * 0.6);

    const pool = candidates(spec, colours).filter((card) => card !== commander);
    if (pool.length < distinct) throw new Error(`pool has ${pool.length} cards, needs ${distinct}`);
    const score = (card) => (spec.themes ?? []).reduce((sum, theme) => sum + (theme.test(card) ? theme.w : 0), 0);
    const chosen = new Map();
    const take = (card) => {
        if (card && !chosen.has(card.name) && chosen.size < distinct) chosen.set(card.name, card);
    };
    const fill = (test, count) => {
        for (let added = 0, guard = 0; added < count && chosen.size < distinct && guard < 4000; guard++) {
            const next = pickWeighted(
                pool.filter((card) => !chosen.has(card.name) && test(card)),
                (card) => 1 + 3 * score(card),
                rng,
            );
            if (!next) break;
            take(next);
            added += 1;
        }
    };
    for (const name of spec.combo ?? []) take(pool.find((card) => card.name === name));
    fill((card) => RAMP.test(card.oracle), spec.ramp ?? 0);
    fill((card) => REMOVAL.test(card.oracle), spec.removal ?? 3);
    fill((card) => DRAW.test(card.oracle), spec.draw ?? 0);
    const creatureTarget = spec.creatures ?? (commander ? 28 : 14);
    fill(isCreature, creatureTarget - [...chosen.values()].filter(isCreature).length);
    fill(() => true, distinct - chosen.size);
    if (chosen.size !== distinct) throw new Error(`filled ${chosen.size} of ${distinct} spells`);

    const spells = [...chosen.values()];
    const ordered = [...spells].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
    const qty = commander ? spells.map(() => 1) : copies(ordered, nonlands);
    const counts = new Map(ordered.map((card, i) => [card.name, commander ? 1 : qty[i]]));
    const lines = [];
    if (commander) lines.push('Commander', `1 ${commander.name}`, '');
    lines.push('Deck');
    for (const [name, n] of basics(colours, spells, lands)) lines.push(`${n} ${name}`);
    for (const card of spells.sort((a, b) => a.name.localeCompare(b.name)))
        lines.push(`${counts.get(card.name)} ${card.name}`);
    const total = [...counts.values()].reduce((a, b) => a + b, 0) + lands + (commander ? 1 : 0);
    if (total !== deckSize) throw new Error(`deck has ${total} cards, needs ${deckSize}`);
    return {
        text: `${lines.join('\n')}\n`,
        commander: commander?.name ?? null,
        spells: spells.length,
        pool: pool.length,
    };
}

// ---------------------------------------------------------------------------------------------------------------------
// Output

const slug = (name) =>
    name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
const failures = [];
const written = [];
const names = new Set();
for (const spec of SPECS) {
    if (names.has(spec.name)) throw new Error(`two specs are named ${spec.name}`);
    names.add(spec.name);
    try {
        const deck = build(spec);
        // "Standard Boros Aggro" is written to standard-boros-aggro.txt, the same as the hand-written lists.
        const fileName = `${spec.format}-${slug(spec.name.slice(spec.format.length + 1))}.txt`;
        fs.writeFileSync(path.join(outDir, fileName), deck.text);
        written.push({
            name: spec.name,
            format: spec.format,
            file: fileName,
            pool: deck.pool,
            spells: deck.spells,
            commander: deck.commander,
        });
    } catch (error) {
        failures.push(`${spec.name}: ${error.message}`);
    }
}

const java = fs.readFileSync(botDecksFile, 'utf8');
const eol = java.includes('\r\n') ? '\r\n' : '\n';
const BEGIN = '            // generated: tools/starter-decks/generate.mjs writes these; do not edit by hand';
const END = '            // end of the generated starters';
const block = [
    BEGIN,
    ...written.map((w) => `            new Starter("${w.name}", "${w.format}", "${w.file}"),`),
    END,
].join(eol);

const begin = java.indexOf(BEGIN);
const end = java.indexOf(END);
const anchor = `STARTERS = List.of(${eol}`;
if (begin >= 0 && end >= 0) {
    fs.writeFileSync(botDecksFile, java.slice(0, begin) + block + java.slice(end + END.length));
} else {
    const at = java.indexOf(anchor);
    if (at < 0) throw new Error('BotDecks.java has no STARTERS list');
    fs.writeFileSync(botDecksFile, java.slice(0, at + anchor.length) + block + eol + java.slice(at + anchor.length));
}

console.log(`wrote ${written.length} decklists to ${path.relative(root, outDir)}`);
for (const w of written) console.log(`  ${w.format.padEnd(10)} ${w.name}${w.commander ? ` (${w.commander})` : ''}`);
if (failures.length > 0) {
    console.error(`${failures.length} specs failed:`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exitCode = 1;
}
