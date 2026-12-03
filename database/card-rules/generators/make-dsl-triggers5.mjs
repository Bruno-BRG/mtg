import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_133.rs']);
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
    Shroud: 'Shroud', Hexproof: 'Hexproof',
};
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const cap = (word) => word[0].toUpperCase() + word.slice(1).toLowerCase();
const keywordName = (raw) => Object.keys(keywordMap).find((name) => name.toLowerCase() === String(raw).trim().toLowerCase());

function targetedEffect(text, name) {
    let sentence = text
        .replace(new RegExp(`^(?:${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|it|this creature) deals`, 'i'), 'deals')
        .replace(/^deals/, 'deals');
    let match = /^deals (\d+) damage to (any target|target creature|target player|target opponent)\.$/i.exec(sentence);
    if (match) {
        const kind = { 'any target': 'Any', 'target creature': 'Creature', 'target player': 'Player', 'target opponent': 'Player' }[match[2].toLowerCase()];
        return `Effect::Damage { amount: ${match[1]}, target: TargetKind::${kind} }`;
    }
    match = /^destroy target (creature|artifact|enchantment|permanent|land)\.$/i.exec(text);
    if (match) return `Effect::Destroy { target: TargetKind::${cap(match[1])} }`;
    match = /^destroy target creature with power (\d+) or greater\.$/i.exec(text);
    if (match) return `Effect::Destroy { target: TargetKind::CreaturePowerAtLeast(${match[1]}) }`;
    match = /^destroy target creature with flying\.$/i.exec(text);
    if (match) return 'Effect::Destroy { target: TargetKind::FlyingCreature }';
    match = /^destroy target tapped creature\.$/i.exec(text);
    if (match) return 'Effect::Destroy { target: TargetKind::TappedCreature }';
    match = /^destroy target artifact or enchantment\.$/i.exec(text);
    if (match) return 'Effect::Destroy { target: TargetKind::ArtifactOrEnchantment }';
    match = /^target creature gets ([+-]?\d+)\/([+-]?\d+) and gains ([A-Za-z ,]+) until end of turn\.$/i.exec(text);
    if (match) {
        const key = keywordName(match[3]);
        if (key) {
            return `Effect::Pump { power: ${Number(match[1])}, toughness: ${Number(match[2])}, target: TargetKind::Creature }, Effect::GrantKeyword { keyword: Keyword::${keywordMap[key]}, target: TargetKind::Creature }`;
        }
    }
    match = /^target creature gets ([+-]?\d+)\/([+-]?\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::Pump { power: ${Number(match[1])}, toughness: ${Number(match[2])}, target: TargetKind::Creature }`;
    match = /^target creature an opponent controls gets ([+-]?\d+)\/([+-]?\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::Pump { power: ${Number(match[1])}, toughness: ${Number(match[2])}, target: TargetKind::CreatureOpponentControls }`;
    match = /^put a \+1\/\+1 counter on target creature you control\.$/i.exec(text);
    if (match) return 'Effect::AddCounter { count: 1, target: TargetKind::CreatureYouControl }';
    match = /^put a \+1\/\+1 counter on target creature\.$/i.exec(text);
    if (match) return 'Effect::AddCounter { count: 1, target: TargetKind::Creature }';
    match = /^(?:another )?target creature you control gains ([A-Za-z ,]+) until end of turn\.$/i.exec(text);
    if (match && keywordName(match[1])) {
        return `Effect::GrantKeyword { keyword: Keyword::${keywordMap[keywordName(match[1])]}, target: TargetKind::CreatureYouControl }`;
    }
    match = /^return target creature an opponent controls to its owner's hand\.$/i.exec(text);
    if (match) return 'Effect::Bounce { target: TargetKind::CreatureOpponentControls }';
    match = /^target creature can't block this turn\.$/i.exec(text);
    if (match) return 'Effect::CantBlock { target: TargetKind::Creature }';
    if (/^you may tap target creature\.$/i.test(text)) return 'Effect::MayTapTarget';
    match = /^target creature can't be blocked this turn\.$/i.exec(text);
    if (match) return 'Effect::CantBeBlocked { target: TargetKind::Creature }';
    match = /^target creature gains ([A-Za-z ]+) until end of turn\.$/i.exec(text);
    if (match && keywordName(match[1])) return `Effect::GrantKeyword { keyword: Keyword::${keywordMap[keywordName(match[1])]}, target: TargetKind::Creature }`;
    match = /^tap target creature\.$/i.exec(text);
    if (match) return 'Effect::Tap { target: TargetKind::Creature }';
    match = /^untap target creature\.$/i.exec(text);
    if (match) return 'Effect::Untap { target: TargetKind::Creature }';
    match = /^return target creature to its owner's hand\.$/i.exec(text);
    if (match) return 'Effect::Bounce { target: TargetKind::Creature }';
    match = /^target player draws a card\.$/i.exec(text);
    if (match) return 'Effect::DrawToTarget(1)';
    match = /^target opponent loses (\d+) life and you gain (\d+) life\.$/i.exec(text);
    if (match) return `Effect::DrainTarget { loss: ${match[1]}, gain: ${match[2]} }`;
    match = /^target player loses (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LifeToTarget { amount: ${match[1]}, gain: false }`;
    match = /^return target (card|creature card|permanent card|artifact card) from your graveyard to your hand\.$/i.exec(text);
    if (match) {
        const kind = { card: 'GraveyardCard', 'creature card': 'GraveyardCreatureCard', 'permanent card': 'GraveyardPermanentCard', 'artifact card': 'GraveyardArtifactCard' }[match[1].toLowerCase()];
        return `Effect::ReturnFromGraveyard { target: TargetKind::${kind} }`;
    }
    if (/^return target instant or sorcery card from your graveyard to your hand\.$/i.test(text)) {
        return 'Effect::ReturnFromGraveyard { target: TargetKind::GraveyardInstantOrSorceryCard }';
    }
    return null;
}

function massEffect(text) {
    let match = /^creatures you control get \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::PumpAll { power: ${match[1]}, toughness: ${match[2]}, controller_only: true }`;
    match = /^each opponent loses (\d+) life and you gain (\d+) life\.$/i.exec(text);
    if (match) return `Effect::EachOpponentLoses(${match[1]}), Effect::GainLife(${match[2]})`;
    match = /^draw (a|one|two|three) cards?, then discard (a|one|two) cards?\.$/i.exec(text);
    if (match) {
        const counts = { a: 1, one: 1, two: 2, three: 3 };
        return `Effect::DrawThenDiscard { draw: ${counts[match[1].toLowerCase()]}, discard: ${counts[match[2].toLowerCase()]} }`;
    }
    if (/^put a \+1\/\+1 counter on each other creature you control\.$/i.test(text)) {
        return 'Effect::AddCounterEachOther(1)';
    }
    if (/^you may draw a card\.$/i.test(text)) return 'Effect::MayDraw(1)';
    if (/^you may search your library for a basic land card, reveal it, put it into your hand, then shuffle\.$/i.test(text)) {
        return 'Effect::MaySearchBasicLand';
    }
    match = /^draw (a|one|two|three) cards? and you lose (\d+) life\.$/i.exec(text);
    if (match) {
        const numbers = { a: 1, one: 1, two: 2, three: 3 };
        return `Effect::DrawAndLoseLife { draw: ${numbers[match[1].toLowerCase()]}, life: ${match[2]} }`;
    }
    return null;
}

const triggers = [
    [/^(?:when this creature enters|when [^,]+ enters), (.+)$/i, 'EntersBattlefield'],
    [/^when this creature dies, (.+)$/i, 'Dies'],
    [/^whenever this creature attacks, (.+)$/i, 'Attacks'],
    [/^at the beginning of your upkeep, (.+)$/i, 'Upkeep'],
    [/^whenever this creature deals combat damage to a player, (.+)$/i, 'CombatDamage'],
];

function keywordList(raw) {
    const list = String(raw ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    const mapped = [];
    for (const keyword of list) {
        if (keyword === 'Enchant' || keyword === 'Landfall' || keyword === 'Treasure') continue;
        if (!keywordMap[keyword]) return null;
        mapped.push(`Keyword::${keywordMap[keyword]}`);
    }
    return mapped;
}

const cards = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    if (!/\bCreature\b/.test(type) || !costPattern.test(cost)) continue;
    const power = Number(row.power);
    const toughness = Number(row.toughness);
    if (!Number.isInteger(power) || !Number.isInteger(toughness)) continue;
    const keywords = keywordList(row.keywords);
    if (keywords === null) continue;
    const name = String(row.name ?? '');
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .filter((line) => !keywordMap[line])
        .map((line) =>
            line
                .replace(/^Landfall — /i, '')
                .replace(new RegExp(`^when ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} enters`, 'i'), 'when <name> enters'),
        );
    if (lines.length !== 1) continue;
    let built = null;
    for (const [regex, when] of triggers) {
        const match = regex.exec(lines[0]);
        if (!match) continue;
        const effect = targetedEffect(match[1], name) ?? massEffect(match[1]);
        if (effect) {
            built = `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[Ability::Triggered { when: Trigger::${when}, effect: &[${effect}] }]),`;
        }
        break;
    }
    if (built) cards.push(built);
}

const imports = ['Ability', 'CardDef', 'Effect', 'Trigger'];
if (cards.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
if (cards.some((entry) => entry.includes('TargetKind::'))) imports.push('TargetKind');
const body = `//! Creatures with one triggered ability that targets.\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${cards.join('\n')}\n];\n`;
writeFileSync(`${libraryDir}/wave_133.rs`, body);
console.log(`wave_133.rs: ${cards.length}`);
