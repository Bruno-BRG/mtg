// Parse Oracle text into CardDef entries for the executable forms of the engine.
//
// A card is emitted only when every line and sentence matches a template below. Anything else
// fails closed: the card is skipped and each unmatched shape is counted in the gap report, so
// the list of missing engine primitives is generated from the catalog rather than guessed.
//
// Usage:
//   node database/card-rules/generators/oracle-parse.mjs                 # report only
//   node database/card-rules/generators/oracle-parse.mjs --apply         # merge into the library
//   node database/card-rules/generators/oracle-parse.mjs --gaps=<csv>    # gap report path
//
// Gate every apply with `cargo test --test cards_library`, then drop-failing.mjs for runtime
// failures and mark-implemented.mjs for the ledger.

import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { COVERAGE_PATH, DEFAULT_DB_PATH, LIBRARY_DIR, REPO_ROOT } from './lib.mjs';
import { mergeLibraryText } from './merge-library.mjs';

const KEYWORDS = new Map([
    ['flying', 'Keyword::Flying'],
    ['trample', 'Keyword::Trample'],
    ['first strike', 'Keyword::FirstStrike'],
    ['double strike', 'Keyword::DoubleStrike'],
    ['vigilance', 'Keyword::Vigilance'],
    ['haste', 'Keyword::Haste'],
    ['deathtouch', 'Keyword::Deathtouch'],
    ['lifelink', 'Keyword::Lifelink'],
    ['reach', 'Keyword::Reach'],
    ['menace', 'Keyword::Menace'],
    ['defender', 'Keyword::Defender'],
    ['indestructible', 'Keyword::Indestructible'],
    ['hexproof', 'Keyword::Hexproof'],
    ['shroud', 'Keyword::Shroud'],
    ['flash', 'Keyword::Flash'],
    ['protection from artifacts', 'Keyword::Protection(ProtectionFrom::Artifacts)'],
    ['protection from creatures', 'Keyword::Protection(ProtectionFrom::Creatures)'],
    ['protection from white', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::White))'],
    ['protection from blue', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Blue))'],
    ['protection from black', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Black))'],
    ['protection from red', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Red))'],
    ['protection from green', 'Keyword::Protection(ProtectionFrom::Color(ManaColor::Green))'],
]);

const COLOR = { W: 'ManaColor::White', U: 'ManaColor::Blue', B: 'ManaColor::Black', R: 'ManaColor::Red', G: 'ManaColor::Green', C: 'ManaColor::Colorless' };
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const TARGETS = new Map([
    ['any target', 'TargetKind::Any'],
    ['target creature', 'TargetKind::Creature'],
    ['target player', 'TargetKind::Player'],
    ['target artifact', 'TargetKind::Artifact'],
    ['target enchantment', 'TargetKind::Enchantment'],
    ['target land', 'TargetKind::Land'],
    ['target permanent', 'TargetKind::Permanent'],
    ['target nonland permanent', 'TargetKind::NonlandPermanent'],
    ['target creature or planeswalker', 'TargetKind::CreatureOrPlaneswalker'],
    ['target artifact or enchantment', 'TargetKind::ArtifactOrEnchantment'],
]);

const COST = /^(\{(\d+|[WUBRGC]|[WUBRG]\/[WUBRG]|2\/[WUBRG]|[WUBRG]\/P)\})*$/;
const CYCLING = /^cycling ((?:\{[^}]+\})+)$/i;
const FLASHBACK = /^flashback ((?:\{[^}]+\})+)$/i;
const CREW = /^crew (\d+)$/i;
const TRIGGER = /^when (?:this (?:creature|land|vehicle|artifact)|CARDNAME) (enters|dies), (.+)$/i;
const LAND_TAPPED = /^this land enters tapped$/i;
const MANA_ADD = /^\{t\}: add (.+)$/i;
const VEHICLE_MANA = /^\{t\}: add one mana of any color$/i;
const ENTERS_TAPPED_LINE = /^this (?:creature|artifact|vehicle) enters tapped$/i;
const ENCHANT_CREATURE = /^enchant creature$/i;
const AURA_PUMP = /^enchanted creature gets ([+-]?\d+)\/([+-]?\d+)$/i;
const AURA_HAS = /^enchanted creature has (.+)$/i;
const AURA_PUMP_HAS = /^enchanted creature gets ([+-]?\d+)\/([+-]?\d+) and has (.+)$/i;
const OTHER_TRIGGERS = [
    [/^whenever (?:this (?:creature|vehicle)|CARDNAME) attacks, (.+)$/i, 'Attacks'],
    [/^whenever (?:this creature|CARDNAME) deals combat damage to a player, (.+)$/i, 'CombatDamage'],
    [/^at the beginning of your upkeep, (.+)$/i, 'AtUpkeep'],
    [/^at the beginning of your end step, (.+)$/i, 'AtEndStep'],
];
const CANT_BLOCK = /^this creature can't block$/i;
const CANT_BE_BLOCKED = /^this creature can't be blocked$/i;
const PROWESS = /^prowess$/i;
const ENTERS_WITH_COUNTERS = /^this creature enters with (\S+) \+1\/\+1 counters? on it$/i;
// Prowess is the printed keyword's exact rules text: "Whenever you cast a noncreature spell, this
// creature gets +1/+1 until end of turn." The engine's noncreature-cast trigger and self-pump express it.
const PROWESS_RUST = 'Ability::Triggered { when: Trigger::NoncreatureSpellCast, effect: &[Effect::PumpSelf { power: 1, toughness: 1 }] }';

class Gap extends Error {
    constructor(shape) {
        super(shape);
        this.shape = shape;
    }
}
const fail = (shape) => {
    throw new Gap(shape);
};

/** Shape of a line or sentence with numbers and number words replaced, used as the gap key. */
export function shapeOf(text) {
    return text
        .replace(/\d+/g, 'N')
        .replace(/\b(an?|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, 'N')
        .replace(/\+N\/\+N|[+-]N\/[+-]N/g, 'P/T');
}

const numberOf = (text) => (/^\d+$/.test(text) ? Number(text) : (WORDS[text.toLowerCase()] ?? null));

/** Rust keyword expressions for a keyword-only line, or null when the line is not keywords. */
export function keywordsOf(line) {
    const found = [];
    for (const part of line.split(',')) {
        const key = part.trim().toLowerCase();
        const ward = key.match(/^ward \{(\d)\}$/);
        if (ward) {
            found.push(`Keyword::Ward(${ward[1]})`);
            continue;
        }
        const rust = KEYWORDS.get(key);
        if (!rust) return null;
        found.push(rust);
    }
    return found;
}

/** Effects for one sentence (no trailing period), or null when no template matches. */
export function effectsOf(sentence) {
    let m;
    if ((m = sentence.match(/^you gain (\S+) life$/i)) && numberOf(m[1]) !== null) return [`Effect::GainLife(${numberOf(m[1])})`];
    if ((m = sentence.match(/^draw (\S+) cards?$/i)) && numberOf(m[1]) !== null) return [`Effect::Draw(${numberOf(m[1])})`];
    if ((m = sentence.match(/^scry (\d+)$/i))) return [`Effect::Scry(${m[1]})`];
    if ((m = sentence.match(/^surveil (\d+)$/i))) return [`Effect::Surveil(${m[1]})`];
    if (/^(investigate|create a clue token)$/i.test(sentence)) return ['Effect::CreateClue(1)'];
    if (/^create a treasure token$/i.test(sentence)) return ['Effect::CreateTreasure { count: 1, tapped: false }'];
    if ((m = sentence.match(/^create (\S+) (\d+)\/(\d+) ((?:[a-z]+ )*?)creature tokens?$/i)) && numberOf(m[1]) !== null) {
        return [`Effect::CreateToken { power: ${m[2]}, toughness: ${m[3]}, count: ${numberOf(m[1])}, keywords: &[] }`];
    }
    if ((m = sentence.match(/^each opponent loses (\S+) life and you gain (\S+) life$/i)) && numberOf(m[1]) !== null && numberOf(m[2]) !== null) {
        return [`Effect::EachOpponentLoses(${numberOf(m[1])})`, `Effect::GainLife(${numberOf(m[2])})`];
    }
    if (/^put a \+1\/\+1 counter on (?:it|this creature|this artifact|this vehicle)$/i.test(sentence)) return ['Effect::AddCounterSelf(1)'];
    if ((m = sentence.match(/^(?:CARDNAME|this creature) deals (\S+) damage to (any target|target creature|target player|target creature or planeswalker)$/i)) && numberOf(m[1]) !== null) {
        return [`Effect::Damage { amount: ${numberOf(m[1])}, target: ${TARGETS.get(m[2].toLowerCase())} }`];
    }
    if ((m = sentence.match(/^destroy (target [a-z ]+)$/i)) && TARGETS.has(m[1].toLowerCase())) {
        return [`Effect::Destroy { target: ${TARGETS.get(m[1].toLowerCase())} }`];
    }
    // Oracle writes signs as "+2" or "-3"; Rust literals take "2" and "-3", so values go through Number.
    if ((m = sentence.match(/^target creature gets ([+-]?\d+)\/([+-]?\d+) and gains ([a-z ]+) until end of turn$/i))) {
        const keyword = KEYWORDS.get(m[3].toLowerCase());
        if (!keyword) return null;
        return [
            `Effect::Pump { power: ${Number(m[1])}, toughness: ${Number(m[2])}, target: TargetKind::Creature }`,
            `Effect::GrantKeyword { keyword: ${keyword}, target: TargetKind::Creature }`,
        ];
    }
    if ((m = sentence.match(/^target creature gets ([+-]?\d+)\/([+-]?\d+) until end of turn$/i))) {
        return [`Effect::Pump { power: ${Number(m[1])}, toughness: ${Number(m[2])}, target: TargetKind::Creature }`];
    }
    if ((m = sentence.match(/^target creature gains ([a-z ]+) until end of turn$/i)) && KEYWORDS.has(m[1].toLowerCase())) {
        return [`Effect::GrantKeyword { keyword: ${KEYWORDS.get(m[1].toLowerCase())}, target: TargetKind::Creature }`];
    }
    if ((m = sentence.match(/^creatures you control get ([+-]?\d+)\/([+-]?\d+) until end of turn$/i))) {
        return [`Effect::PumpAll { power: ${Number(m[1])}, toughness: ${Number(m[2])}, controller_only: true }`];
    }
    if ((m = sentence.match(/^return (target [a-z ]+) to its owner's hand$/i)) && TARGETS.has(m[1].toLowerCase())) {
        return [`Effect::Bounce { target: ${TARGETS.get(m[1].toLowerCase())} }`];
    }
    if ((m = sentence.match(/^exile (target [a-z ]+)$/i)) && TARGETS.has(m[1].toLowerCase())) {
        return [`Effect::Exile { target: ${TARGETS.get(m[1].toLowerCase())} }`];
    }
    if ((m = sentence.match(/^tap (target [a-z ]+)$/i)) && TARGETS.has(m[1].toLowerCase())) {
        return [`Effect::Tap { target: ${TARGETS.get(m[1].toLowerCase())} }`];
    }
    if ((m = sentence.match(/^untap (target [a-z ]+)$/i)) && TARGETS.has(m[1].toLowerCase())) {
        return [`Effect::Untap { target: ${TARGETS.get(m[1].toLowerCase())} }`];
    }
    if ((m = sentence.match(/^target player mills (\S+) cards?$/i)) && numberOf(m[1]) !== null) {
        return [`Effect::Mill { count: ${numberOf(m[1])}, scope: MillScope::TargetPlayer }`];
    }
    if ((m = sentence.match(/^mill (\S+) cards?$/i)) && numberOf(m[1]) !== null) {
        return [`Effect::Mill { count: ${numberOf(m[1])}, scope: MillScope::Controller }`];
    }
    if ((m = sentence.match(/^create (\S+) (\d+)\/(\d+) ((?:[a-z]+ )*?)creature tokens? with (.+)$/i)) && numberOf(m[1]) !== null) {
        const keywords = keywordsOf(m[5]);
        if (keywords) {
            return [`Effect::CreateToken { power: ${m[2]}, toughness: ${m[3]}, count: ${numberOf(m[1])}, keywords: &[${keywords.join(', ')}] }`];
        }
    }
    if ((m = sentence.match(/^gain control of target creature$/i))) return [`Effect::GainControl { target: TargetKind::Creature }`];
    if ((m = sentence.match(/^gain control of target creature until end of turn$/i))) return [`Effect::GainControlUntilEot { target: TargetKind::Creature }`];
    if ((m = sentence.match(/^each opponent loses (\S+) life$/i)) && numberOf(m[1]) !== null) return [`Effect::EachOpponentLoses(${numberOf(m[1])})`];
    return null;
}

/** Split a sentence run on ". " boundaries and drop the final period of each sentence. */
function sentencesOf(text) {
    return text.split(/(?<=\.)\s+/).map((s) => s.replace(/\.$/, '').trim()).filter(Boolean);
}

function effectsOfText(text) {
    const effects = [];
    for (const sentence of sentencesOf(text)) {
        const found = effectsOf(sentence);
        if (!found) fail(shapeOf(sentence));
        effects.push(...found);
    }
    return effects;
}

/** Trigger parsed from a "When this ... enters/dies, ..." line, or null. */
function triggerOf(line) {
    const m = line.match(TRIGGER);
    if (m) return { when: m[1].toLowerCase() === 'enters' ? 'EntersBattlefield' : 'Dies', effects: effectsOfText(m[2]) };
    for (const [pattern, when] of OTHER_TRIGGERS) {
        const other = line.match(pattern);
        if (other) return { when, effects: effectsOfText(other[1]) };
    }
    return null;
}

const triggerRust = (trigger) => `Ability::Triggered { when: Trigger::${trigger.when}, effect: &[${trigger.effects.join(', ')}] }`;

function colorsOf(text) {
    const symbols = [...text.matchAll(/\{([WUBRGC])\}/g)].map((m) => m[1]);
    const rest = text.replace(/\{[WUBRGC]\}/g, '').replace(/,|\bor\b|\band\b|\s/g, '');
    if (rest !== '' || symbols.length === 0 || new Set(symbols).size !== symbols.length) return null;
    return symbols.map((symbol) => COLOR[symbol]);
}

function powerToughness(row) {
    if (!/^-?\d+$/.test(row.power ?? '') || !/^-?\d+$/.test(row.toughness ?? '')) fail('power/toughness');
    return [row.power, row.toughness];
}

/** Classify a type line into the engine's card categories, or null when out of scope. */
export function categoryOf(typeLine) {
    if (/\bVehicle\b/.test(typeLine)) return 'vehicle';
    if (/\bCreature\b/.test(typeLine)) return 'creature';
    if (typeLine === 'Artifact') return 'artifact';
    if (/\bAura\b/.test(typeLine)) return 'aura';
    if (typeLine === 'Instant' || typeLine === 'Sorcery') return 'spell';
    if (/\bLand\b/.test(typeLine)) return 'land';
    return null;
}

function buildCreature(row, lines) {
    const [p, t] = powerToughness(row);
    const keywords = [];
    const abilities = [];
    for (const line of lines) {
        if (ENTERS_TAPPED_LINE.test(line)) {
            keywords.push('Keyword::EntersTapped');
            continue;
        }
        if (CANT_BLOCK.test(line)) {
            keywords.push('Keyword::CantBlock');
            continue;
        }
        if (CANT_BE_BLOCKED.test(line)) {
            keywords.push('Keyword::CantBeBlocked');
            continue;
        }
        if (PROWESS.test(line)) {
            abilities.push(PROWESS_RUST);
            continue;
        }
        const counters = line.match(ENTERS_WITH_COUNTERS);
        if (counters && numberOf(counters[1]) !== null) {
            abilities.push(`Ability::EntersWithCounters(${numberOf(counters[1])})`);
            continue;
        }
        const keys = keywordsOf(line);
        if (keys) {
            keywords.push(...keys);
            continue;
        }
        const cycling = line.match(CYCLING);
        if (cycling) {
            keywords.push('Keyword::Cycling');
            abilities.push(`Ability::Cycling { cost: "${cycling[1]}" }`);
            continue;
        }
        const trigger = triggerOf(line);
        if (trigger) {
            abilities.push(triggerRust(trigger));
            continue;
        }
        fail(shapeOf(line));
    }
    return { file: 'creatures.rs', entry: `CardDef::creature("${row.scryfall_id}", "${row.name}", "${row.mana_cost}", ${p}, ${t}, &[${keywords.join(', ')}], &[${abilities.join(', ')}]),` };
}

const MODAL_HEADER = /^choose one\s*—\s*/i;

/** "Choose one — • mode • mode": each mode is one or more supported sentences with its own targets. */
function buildModalSpell(row, lines) {
    const text = lines.join(' ').replace(MODAL_HEADER, '');
    const modes = text.split('•').map((mode) => mode.trim()).filter(Boolean);
    if (modes.length < 2) fail('modal shape');
    const rendered = modes.map((mode) => {
        const effects = effectsOfText(mode);
        if (effects.length === 0) fail(shapeOf(mode));
        return `&[${effects.join(', ')}]`;
    });
    return { file: 'spells.rs', entry: `CardDef::spell("${row.scryfall_id}", "${row.name}", "${row.mana_cost}", Kind::${row.type_line}, &[Ability::Modal { modes: &[${rendered.join(', ')}] }]),` };
}

function buildSpell(row, lines) {
    if (lines.some((line) => MODAL_HEADER.test(line))) return buildModalSpell(row, lines);
    const kind = row.type_line;
    const effects = [];
    const abilities = [];
    for (const line of lines) {
        const flashback = line.match(FLASHBACK);
        if (flashback) {
            abilities.push(`Ability::Flashback { cost: "${flashback[1]}" }`);
            continue;
        }
        effects.push(...effectsOfText(line));
    }
    if (effects.length === 0) fail('no effect');
    abilities.unshift(`Ability::Spell { effect: &[${effects.join(', ')}] }`);
    return { file: 'spells.rs', entry: `CardDef::spell("${row.scryfall_id}", "${row.name}", "${row.mana_cost}", Kind::${kind}, &[${abilities.join(', ')}]),` };
}

function buildLand(row, lines) {
    let entersTapped = false;
    let colors = null;
    const keywords = [];
    const abilities = [];
    for (const line of lines) {
        if (LAND_TAPPED.test(line)) {
            entersTapped = true;
            continue;
        }
        const mana = line.match(MANA_ADD);
        if (mana) {
            colors = colorsOf(mana[1]);
            if (!colors) fail(shapeOf(line));
            continue;
        }
        const cycling = line.match(CYCLING);
        if (cycling) {
            keywords.push('Keyword::Cycling');
            abilities.push(`Ability::Cycling { cost: "${cycling[1]}" }`);
            continue;
        }
        const trigger = triggerOf(line);
        if (trigger) {
            abilities.push(triggerRust(trigger));
            continue;
        }
        fail(shapeOf(line));
    }
    if (!colors) fail('no mana ability');
    abilities.unshift(`Ability::LandMana { colors: &[${colors.join(', ')}], enters_tapped: ${entersTapped} }`);
    return { file: 'lands.rs', entry: `CardDef { rules_id: "${row.scryfall_id}", name: "${row.name}", cost: "", kind: Kind::Land, keywords: &[${keywords.join(', ')}], abilities: &[${abilities.join(', ')}] },` };
}

/** Effect for a mana-only artifact's "Add ..." text, or null when the text is a color choice. */
function artifactManaRust(text) {
    if (/^one mana of any color$/i.test(text)) return 'Effect::AddMana { amount: 1, color: None }';
    const symbols = [...text.matchAll(/\{([WUBRGC])\}/g)].map((m) => m[1]);
    if (text.replace(/\{[WUBRGC]\}/g, '') !== '' || symbols.length === 0 || new Set(symbols).size !== 1) return null;
    return `Effect::AddMana { amount: ${symbols.length}, color: Some(${COLOR[symbols[0]]}) }`;
}

function buildAura(row, lines) {
    if (!lines.some((line) => ENCHANT_CREATURE.test(line))) fail('aura host');
    let pump = null;
    let grants = [];
    let cycling = null;
    for (const line of lines) {
        if (ENCHANT_CREATURE.test(line)) continue;
        let m;
        if ((m = line.match(AURA_PUMP_HAS))) {
            pump = [Number(m[1]), Number(m[2])];
            grants = keywordsOf(m[3]);
        } else if ((m = line.match(AURA_PUMP))) {
            pump = [Number(m[1]), Number(m[2])];
        } else if ((m = line.match(AURA_HAS))) {
            grants = keywordsOf(m[1]);
        } else if ((m = line.match(CYCLING))) {
            cycling = m[1];
            continue;
        } else {
            fail(shapeOf(line));
        }
        if (!grants) fail(shapeOf(line));
    }
    if (!pump && grants.length === 0) fail('aura effect');
    const [power, toughness] = pump ?? [0, 0];
    const abilities = [`Ability::Aura { pump_power: ${power}, pump_toughness: ${toughness}, keywords: &[${grants.join(', ')}] }`];
    const keywords = [];
    if (cycling) {
        keywords.push('Keyword::Cycling');
        abilities.push(`Ability::Cycling { cost: "${cycling}" }`);
    }
    return { file: 'auras.rs', entry: `CardDef { rules_id: "${row.scryfall_id}", name: "${row.name}", cost: "${row.mana_cost}", kind: Kind::Enchantment, keywords: &[${keywords.join(', ')}], abilities: &[${abilities.join(', ')}] },` };
}

function buildArtifact(row, lines) {
    const abilities = [];
    const keywords = [];
    for (const line of lines) {
        if (ENTERS_TAPPED_LINE.test(line)) {
            keywords.push('Keyword::EntersTapped');
            continue;
        }
        const mana = line.match(MANA_ADD);
        const effect = mana && artifactManaRust(mana[1]);
        if (!effect) fail(shapeOf(line));
        abilities.push(`Ability::Activated { tap: true, mana: "", effect: &[${effect}] }`);
    }
    if (abilities.length === 0) fail('no ability');
    return { file: 'artifacts.rs', entry: `CardDef { rules_id: "${row.scryfall_id}", name: "${row.name}", cost: "${row.mana_cost}", kind: Kind::Artifact, keywords: &[${keywords.join(', ')}], abilities: &[${abilities.join(', ')}] },` };
}

function buildVehicle(row, lines) {
    const [p, t] = powerToughness(row);
    const keywords = [];
    const abilities = [];
    for (const line of lines) {
        const keys = keywordsOf(line);
        if (keys) {
            keywords.push(...keys);
            continue;
        }
        const crew = line.match(CREW);
        if (crew) {
            abilities.push(`Ability::Crew { n: ${crew[1]} }`);
            continue;
        }
        if (VEHICLE_MANA.test(line)) {
            abilities.push('Ability::Activated { tap: true, mana: "", effect: &[Effect::AddMana { amount: 1, color: None }] }');
            continue;
        }
        const trigger = triggerOf(line);
        if (trigger) {
            abilities.push(triggerRust(trigger));
            continue;
        }
        fail(shapeOf(line));
    }
    if (!abilities.some((ability) => ability.startsWith('Ability::Crew'))) fail('no crew');
    return { file: 'artifacts.rs', entry: `CardDef { rules_id: "${row.scryfall_id}", name: "${row.name}", cost: "${row.mana_cost}", kind: Kind::Vehicle { power: ${p}, toughness: ${t} }, keywords: &[${keywords.join(', ')}], abilities: &[${abilities.join(', ')}] },` };
}

/** Normalized Oracle lines: reminder text removed, the card's own name replaced by CARDNAME. */
function linesOf(row) {
    const escaped = row.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return (row.oracle_text ?? '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim().replace(/\.$/, ''))
        .filter(Boolean)
        .map((line) => line.replace(new RegExp(escaped, 'g'), 'CARDNAME'));
}

/**
 * Parse one catalog row. Returns { entry, file } on success, { skip } for out-of-scope printings,
 * or { gap } naming the first Oracle shape the engine cannot express.
 */
export function parseCard(row) {
    if (!row.name || /"|\\/.test(row.name)) return { skip: 'name' };
    if (row.type_line.includes(' // ') || (row.oracle_text ?? '').includes('//')) return { skip: 'multiface' };
    if (/\b(Basic|Snow)\b/.test(row.type_line)) return { skip: 'basic or snow' };
    const category = categoryOf(row.type_line);
    if (!category) return { skip: 'type' };
    const cost = row.mana_cost ?? '';
    if (category !== 'land' && !COST.test(cost)) return { skip: 'cost' };
    try {
        const lines = linesOf(row);
        const built = {
            creature: () => buildCreature(row, lines),
            spell: () => buildSpell(row, lines),
            land: () => buildLand(row, lines),
            vehicle: () => buildVehicle(row, lines),
            artifact: () => buildArtifact(row, lines),
            aura: () => buildAura(row, lines),
        }[category]();
        return built;
    } catch (error) {
        if (error instanceof Gap) return { gap: error.shape };
        throw error;
    }
}

function ledgerStatuses() {
    const statuses = new Map();
    for (const line of readFileSync(COVERAGE_PATH, 'utf8').split(/\r?\n/).slice(1)) {
        if (!line) continue;
        const first = line.indexOf(',');
        const second = line.indexOf(',', first + 1);
        statuses.set(line.slice(first + 1, second), line.slice(line.lastIndexOf(',') + 1).trim());
    }
    return statuses;
}

function libraryIds() {
    const ids = new Set();
    for (const file of readdirSync(LIBRARY_DIR)) {
        if (!file.endsWith('.rs') || file === 'mod.rs') continue;
        for (const match of readFileSync(join(LIBRARY_DIR, file), 'utf8').matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/g)) ids.add(match[1]);
    }
    return ids;
}

/** Open catalog rows: ledger status pending or audited, and not already in the library. */
export function openRows() {
    const statuses = ledgerStatuses();
    const inLibrary = libraryIds();
    const rows = new DatabaseSync(DEFAULT_DB_PATH, { readOnly: true })
        .prepare('select scryfall_id, name, mana_cost, type_line, oracle_text, power, toughness from cards')
        .all();
    // Printings whose parsed entry the harness rejects at runtime(). Kept out so each run does not
    // re-emit them; they stay pending until the engine can execute their shape.
    const RUNTIME_REJECTED = new Set([
        '600e3bc1-9777-4057-a11e-4f61582636c6', // Dream Beavers
        '5d188d9b-7a12-4eaf-855b-af4f0204dc5a', // Into the Maw of Hell
        'e54b4fa6-65a0-48fe-97ac-2d9e6b5e206d', // Big Play
        '87b40df5-5c0a-41f5-a09c-a04f17066a91', // Charge the Sanctum
        '96fcae3a-d58c-4832-8280-3f65b5dfd853', // Moss Diamond
        'f0475c79-bc7f-4de8-a020-226bc658d303', // Charcoal Diamond
        'd47abfb2-9bcf-485c-9bd4-2c09b714eb32', // Sky Diamond
        '0930f71c-c3c8-4bdd-8468-6a61349cc8ca', // Marble Diamond
        '5a561484-438b-4ce9-911e-97078ac5b0fa', // Fire Diamond
        'ace686ad-9e3f-41b3-b8eb-d1b6d45eb4e1', // Worn Powerstone
        '2dcafdac-a293-4adc-a540-3b3f469cf6f3', // Watcher of the Wayside
        '042b0148-5821-4105-9cda-a0e405eb8bee', // Archon of Justice
        'da13b352-47a4-4c38-9893-e6f2b2fa2ac5', // Deal Gone Bad
    ]);
    return rows.filter((row) => {
        if (RUNTIME_REJECTED.has(row.scryfall_id)) return false;
        const status = statuses.get(row.scryfall_id);
        return (status === 'pending' || status === 'audited') && !inLibrary.has(row.scryfall_id);
    });
}

function run() {
    const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
        const [key, value] = arg.replace(/^--/, '').split('=');
        return [key, value ?? true];
    }));
    const rows = openRows();
    const byFile = new Map();
    const skips = new Map();
    const gaps = new Map();
    let parsed = 0;
    for (const row of rows) {
        const result = parseCard(row);
        if (result.skip) {
            skips.set(result.skip, (skips.get(result.skip) ?? 0) + 1);
            continue;
        }
        if (result.gap) {
            const entry = gaps.get(result.gap) ?? { count: 0, example: row.name, text: (row.oracle_text ?? '').replace(/\s+/g, ' ').slice(0, 140) };
            entry.count += 1;
            gaps.set(result.gap, entry);
            continue;
        }
        parsed += 1;
        byFile.set(result.file, [...(byFile.get(result.file) ?? []), result.entry]);
    }
    const gapPath = typeof args.gaps === 'string' ? args.gaps : join(REPO_ROOT, 'database/card-rules/engine-gaps.csv');
    const sorted = [...gaps.entries()].sort((a, b) => b[1].count - a[1].count);
    const csv = (value) => `"${String(value).replace(/"/g, '""')}"`;
    writeFileSync(gapPath, ['shape,open_printings,example_card,example_text', ...sorted.map(([shape, e]) => [csv(shape), e.count, csv(e.example), csv(e.text)].join(','))].join('\n') + '\n');
    console.log(JSON.stringify({ open: rows.length, parsed, skipped: Object.fromEntries(skips), gapShapes: gaps.size, gapCardsTotal: [...gaps.values()].reduce((n, e) => n + e.count, 0), perFile: Object.fromEntries([...byFile].map(([f, list]) => [f, list.length])) }, null, 2));
    if (args.apply) {
        for (const [file, entries] of byFile) {
            const path = join(LIBRARY_DIR, file);
            const target = readFileSync(path, 'utf8');
            // Splice the new entries in front of the array's closing "];" and let merge-library keep existing ids.
            const close = target.indexOf('\n];', target.indexOf('pub static CARDS'));
            const source = `${target.slice(0, close)}\n${entries.map((entry) => `    ${entry}`).join('\n')}${target.slice(close)}`;
            const result = mergeLibraryText(target, source);
            writeFileSync(path, result.text);
            console.log(`${file}: added ${result.added}, skipped ${result.skipped}`);
        }
    }
}

if (process.argv[1]?.endsWith('oracle-parse.mjs')) run();
