import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_136.rs', 'wave_137.rs']);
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
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const counts = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };

function discardEffect(text) {
    let match = /^target player discards? (a|an|one|two|three|four) cards?\.$/i.exec(text);
    if (match) return `Effect::Discard { count: ${counts[match[1].toLowerCase()]}, scope: DiscardScope::TargetPlayer }`;
    match = /^target opponent discards? (a|an|one|two|three|four) cards?\.$/i.exec(text);
    if (match) return `Effect::Discard { count: ${counts[match[1].toLowerCase()]}, scope: DiscardScope::TargetOpponent }`;
    match = /^each opponent discards? (a|an|one|two|three|four) cards?\.$/i.exec(text);
    if (match) return `Effect::Discard { count: ${counts[match[1].toLowerCase()]}, scope: DiscardScope::EachOpponent }`;
    match = /^each player discards? (a|an|one|two|three|four) cards?\.$/i.exec(text);
    if (match) return `Effect::Discard { count: ${counts[match[1].toLowerCase()]}, scope: DiscardScope::EachPlayer }`;
    return null;
}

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

const triggers = [
    [/^(?:when this creature enters|when [^,]+ enters), (.+)$/i, 'EntersBattlefield'],
    [/^when this creature dies, (.+)$/i, 'Dies'],
    [/^whenever this creature attacks, (.+)$/i, 'Attacks'],
    [/^at the beginning of your upkeep, (.+)$/i, 'Upkeep'],
];

const triggered = [];
const spells = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    const name = String(row.name ?? '');
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

    if (/^(Instant|Sorcery)\b/.test(type) && costPattern.test(cost) && lines.length === 1) {
        const effect = discardEffect(lines[0]);
        if (effect) {
            const kind = /^Instant\b/.test(type) ? 'Instant' : 'Sorcery';
            spells.push(
                `CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::${kind}, &[Ability::Spell { effect: &[${effect}] }]),`,
            );
        }
        continue;
    }

    if (/\bCreature\b/.test(type) && costPattern.test(cost)) {
        const power = Number(row.power);
        const toughness = Number(row.toughness);
        if (!Number.isInteger(power) || !Number.isInteger(toughness)) continue;
        const keywords = keywordList(row.keywords);
        if (keywords === null) continue;
        const normalized = lines
            .filter((line) => !keywordMap[line])
            .map((line) =>
                line
                    .replace(/^Landfall — /i, '')
                    .replace(new RegExp(`^when ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} enters`, 'i'), 'when <name> enters'),
            );
        if (normalized.length !== 1) continue;
        for (const [regex, when] of triggers) {
            const match = regex.exec(normalized[0]);
            if (!match) continue;
            const effect = discardEffect(match[1]);
            if (effect) {
                triggered.push(
                    `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[Ability::Triggered { when: Trigger::${when}, effect: &[${effect}] }]),`,
                );
            }
            break;
        }
    }
}

const write = (file, doc, entries, extra) => {
    const imports = ['Ability', 'CardDef', 'DiscardScope', 'Effect', ...extra];
    if (entries.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
    const body = `//! ${doc}\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${entries.join('\n')}\n];\n`;
    writeFileSync(`${libraryDir}/${file}`, body);
    console.log(`${file}: ${entries.length}`);
};

write('wave_136.rs', 'Creatures with one discard trigger.', triggered, ['Trigger']);
write('wave_137.rs', 'Spells that make a player discard.', spells, ['Kind']);
