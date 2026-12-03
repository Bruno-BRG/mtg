import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_118.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text, keywords, power, toughness FROM cards ORDER BY id').all();

const keywordMap = {
    Flying: 'Flying', Trample: 'Trample', 'First strike': 'FirstStrike', 'Double strike': 'DoubleStrike',
    Vigilance: 'Vigilance', Haste: 'Haste', Deathtouch: 'Deathtouch', Lifelink: 'Lifelink',
    Reach: 'Reach', Menace: 'Menace', Defender: 'Defender', Indestructible: 'Indestructible',
    Shroud: 'Shroud', Hexproof: 'Hexproof',
};
const colors = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' };
const keywordName = (raw) => Object.keys(keywordMap).find((name) => name.toLowerCase() === String(raw).trim().toLowerCase());

function keywordEffects(raw, self) {
    const keys = String(raw).split(/ and |, /).map((word) => keywordName(word.trim()));
    if (keys.some((key) => !key)) return null;
    return keys.map((key) =>
        self
            ? `Effect::GrantKeywordSelf(Keyword::${keywordMap[key]})`
            : `Effect::GrantKeyword { keyword: Keyword::${keywordMap[key]}, target: TargetKind::Creature }`,
    );
}
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function keywordList(raw) {
    const list = String(raw ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    const mapped = [];
    for (const keyword of list) {
        if (keyword === 'Enchant' || keyword === 'Landfall') continue;
        if (!keywordMap[keyword]) return null;
        mapped.push(`Keyword::${keywordMap[keyword]}`);
    }
    return mapped;
}

function normalizeLines(text) {
    return String(text ?? '')
        .replace(/\r/g, '')
        .split('\n')
        .map((line) => line.replace(/\([^)]*\)/g, '').trim())
        .filter(Boolean)
        .filter((line) => !keywordMap[line]);
}

function parseCost(raw) {
    let tap = false;
    let sacrifice = false;
    let mana = '';
    for (const part of raw.split(',').map((value) => value.trim())) {
        if (/^\{T\}$/i.test(part)) {
            tap = true;
        } else if (/^sacrifice this (?:creature|artifact|permanent)$/i.test(part)) {
            sacrifice = true;
        } else if (costPattern.test(part)) {
            mana += part;
        } else {
            return null;
        }
    }
    return { tap, sacrifice, mana };
}

function manaEffect(symbol) {
    const color = colors[symbol.toUpperCase()];
    return color ? `Effect::AddMana { amount: 1, color: Some(ManaColor::${color}) }` : null;
}

function activatedEffect(text) {
    if (/^add one mana of any color\.$/i.test(text)) return ['Effect::AddMana { amount: 1, color: None }'];
    let match = /^add ((?:\{[WUBRGC]\})+)$/i.exec(text);
    if (match) {
        const effects = [...match[1].matchAll(/\{([WUBRGC])\}/gi)].map((m) => manaEffect(m[1]));
        return effects.every(Boolean) ? effects : null;
    }
    match = /^you gain (\d+) life\.$/i.exec(text);
    if (match) return [`Effect::GainLife(${match[1]})`];
    if (/^draw a card\.$/i.test(text)) return ['Effect::Draw(1)'];
    match = /^this creature gets \+(\d+)\/\+(\d+) and gains ([A-Za-z ,]+) until end of turn\.$/i.exec(text);
    if (match) {
        const grants = keywordEffects(match[3], true);
        if (grants) return [`Effect::PumpSelf { power: ${match[1]}, toughness: ${match[2]} }`, ...grants];
    }
    match = /^target creature gets \+(\d+)\/\+(\d+) and gains ([A-Za-z ,]+) until end of turn\.$/i.exec(text);
    if (match) {
        const grants = keywordEffects(match[3], false);
        if (grants) return [`Effect::Pump { power: ${match[1]}, toughness: ${match[2]}, target: TargetKind::Creature }`, ...grants];
    }
    match = /^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (match) return [`Effect::PumpSelf { power: ${match[1]}, toughness: ${match[2]} }`];
    match = /^target creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (match) return [`Effect::Pump { power: ${match[1]}, toughness: ${match[2]}, target: TargetKind::Creature }`];
    match = /^this creature gains ([A-Za-z ,]+) until end of turn\.$/i.exec(text);
    if (match) return keywordEffects(match[1], true);
    match = /^target creature gains ([A-Za-z ,]+) until end of turn\.$/i.exec(text);
    if (match) return keywordEffects(match[1], false);
    if (/^put a \+1\/\+1 counter on this creature\.$/i.test(text)) return ['Effect::AddCounterSelf(1)'];
    match = /^(?:it|this creature|this artifact) deals (\d+) damage to (target creature|any target|target player)\.$/i.exec(text);
    if (match) {
        const kind = { 'target creature': 'Creature', 'any target': 'Any', 'target player': 'Player' }[match[2].toLowerCase()];
        return [`Effect::Damage { amount: ${match[1]}, target: TargetKind::${kind} }`];
    }
    if (/^create a 1\/1 [^.]+ creature token\.$/i.test(text)) return ['Effect::CreateToken { power: 1, toughness: 1, count: 1, keywords: &[] }'];
    if (/^target creature can't block this turn\.$/i.test(text)) return ['Effect::CantBlock { target: TargetKind::Creature }'];
    if (/^target creature can't be blocked this turn\.$/i.test(text)) return ['Effect::CantBeBlocked { target: TargetKind::Creature }'];
    match = /^(tap|untap) target (creature|artifact|permanent)\.$/i.exec(text);    if (match) {
        const effect = match[1].toLowerCase() === 'tap' ? 'Tap' : 'Untap';
        return [`Effect::${effect} { target: TargetKind::${match[2][0].toUpperCase()}${match[2].slice(1).toLowerCase()} }`];
    }
    match = /^destroy target (artifact|creature|enchantment|permanent)\.$/i.exec(text);
    if (match) return [`Effect::Destroy { target: TargetKind::${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()} }`];
    match = /^return target (creature|permanent) to its owner's hand\.$/i.exec(text);
    if (match) return [`Effect::Bounce { target: TargetKind::${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()} }`];
    match = /^target creature gains ([A-Za-z ]+) until end of turn\.$/i.exec(text);
    if (match && keywordName(match[1])) return [`Effect::GrantKeyword { keyword: Keyword::${keywordMap[keywordName(match[1])]}, target: TargetKind::Creature }`];
    return null;
}

const activated = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const name = String(row.name ?? '');
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    const keywords = keywordList(row.keywords);
    if (keywords === null) continue;
    const power = Number(row.power);
    const toughness = Number(row.toughness);
    const isCreature = /\bCreature\b/.test(type);
    if (isCreature && (!Number.isInteger(power) || !Number.isInteger(toughness) || !costPattern.test(cost))) continue;
    if (!isCreature && !/\bArtifact\b/.test(type)) continue;
    if (isCreature && !costPattern.test(cost)) continue;
    const normalized = normalizeLines(row.oracle_text);
    if (normalized.length === 0 || normalized.length > 4) continue;
    const abilities = [];
    let ok = true;
    for (const line of normalized) {
        const match = /^(.+?): (.+)$/.exec(line);
        if (!match) {
            ok = false;
            break;
        }
        const parsed = parseCost(match[1]);
        const effects = parsed ? activatedEffect(match[2]) : null;
        if (!parsed || !effects) {
            ok = false;
            break;
        }
        const effectsArg = effects.length === 1 ? `&[${effects[0]}]` : `&[${effects.join(', ')}]`;
        const ability = parsed.sacrifice ? 'SacrificeActivated' : 'Activated';
        abilities.push(`Ability::${ability} { tap: ${parsed.tap}, mana: "${parsed.mana}", effect: ${effectsArg} }`);
    }
    if (!ok || abilities.length === 0) continue;
    const keywordArg = `&[${keywords.join(', ')}]`;
    if (isCreature) {
        activated.push(
            `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, ${keywordArg}, &[${abilities.join(', ')}]),`,
        );
    } else {
        activated.push(`CardDef::artifact("${id}", "${escape(name)}", "${escape(cost)}", &[${abilities.join(', ')}]),`);
    }
}

const imports = ['Ability', 'CardDef', 'Effect'];
if (activated.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
if (activated.some((entry) => entry.includes('ManaColor::'))) imports.push('ManaColor');
if (activated.some((entry) => entry.includes('TargetKind::'))) imports.push('TargetKind');
const body = `//! Activated mana, counter, sacrifice, and utility abilities.\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${activated.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_118.rs`, body);
console.log(`wave_118.rs: ${activated.length}`);
