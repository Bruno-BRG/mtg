import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_121.rs', 'wave_122.rs', 'wave_123.rs']);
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
const keywordName = (raw) => Object.keys(keywordMap).find((name) => name.toLowerCase() === String(raw).trim().toLowerCase());
const counts = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };

function tokenEffect(text) {
    const match = /^create (a|an|one|two|three|four) (\d+)\/(\d+) [^.]+ creature tokens?(?: with ([a-z]+(?: (?:and|,) [a-z]+)*))?\.$/i.exec(text);
    if (!match) return null;
    let keywords = [];
    if (match[4]) {
        keywords = match[4].split(/ and |, /).map((word) => word.trim());
        if (keywords.some((word) => !keywordName(word))) return null;
        keywords = keywords.map((word) => `Keyword::${keywordMap[keywordName(word)]}`);
    }
    const count = counts[match[1].toLowerCase()];
    return `Effect::CreateToken { power: ${match[2]}, toughness: ${match[3]}, count: ${count}, keywords: &[${keywords.join(', ')}] }`;
}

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

const triggers = [
    [/^(?:when this creature enters|when [^,]+ enters), (.+)$/i, 'EntersBattlefield'],
    [/^when this creature dies, (.+)$/i, 'Dies'],
    [/^whenever this creature attacks, (.+)$/i, 'Attacks'],
    [/^at the beginning of your upkeep, (.+)$/i, 'Upkeep'],
    [/^whenever a land you control enters, (.+)$/i, 'Landfall'],
    [/^whenever this creature deals combat damage to a player, (.+)$/i, 'CombatDamage'],
];

const spells = [];
const triggered = [];
const activated = [];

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
        const effect = tokenEffect(lines[0]);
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
            .map((line) => line.replace(/^Landfall — /i, '')
                .replace(new RegExp(`^when ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} enters`, 'i'), 'when <name> enters'));
        if (normalized.length === 1) {
            for (const [regex, when] of triggers) {
                const match = regex.exec(normalized[0]);
                if (!match) continue;
                const effect = tokenEffect(match[1]);
                if (effect) {
                    triggered.push(
                        `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[Ability::Triggered { when: Trigger::${when}, effect: &[${effect}] }]),`,
                    );
                }
                break;
            }
        }
    }

    if ((/\bCreature\b/.test(type) || /\bArtifact\b/.test(type)) && lines.length >= 1 && lines.length <= 4) {
        if (!lines.every((line) => /: /.test(line))) continue;
        const abilities = [];
        let ok = true;
        for (const line of lines) {
            const separator = line.indexOf(': ');
            const costText = line.slice(0, separator);
            const effectText = line.slice(separator + 2);
            const nonMana = costText.split(',').map((part) => part.trim()).filter((part) => !/^\{[^}]*\}$/.test(part) && !/^\{T\}$/i.test(part));
            if (nonMana.length > 0) {
                ok = false;
                break;
            }
            const effect = tokenEffect(effectText);
            if (!effect) {
                ok = false;
                break;
            }
            const tap = /\{T\}/i.test(costText);
            const mana = (costText.match(/\{[^}]*\}/g) ?? []).filter((part) => !/^\{T\}$/i.test(part)).join('');
            abilities.push(`Ability::Activated { tap: ${tap}, mana: "${mana}", effect: &[${effect}] }`);
        }
        if (!ok || abilities.length === 0) continue;
        const keywordArg = `&[${(keywordList(row.keywords) ?? []).join(', ')}]`;
        if (/\bCreature\b/.test(type)) {
            const power = Number(row.power);
            const toughness = Number(row.toughness);
            if (!Number.isInteger(power) || !Number.isInteger(toughness) || !costPattern.test(cost)) continue;
            activated.push(
                `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, ${keywordArg}, &[${abilities.join(', ')}]),`,
            );
        } else {
            activated.push(`CardDef::artifact("${id}", "${escape(name)}", "${escape(cost)}", &[${abilities.join(', ')}]),`);
        }
    }
}

const write = (file, doc, entries, extra) => {
    const imports = ['Ability', 'CardDef', 'Effect', ...extra];
    if (entries.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
    const body = `//! ${doc}\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${entries.join('\n')}\n];\n`;
    writeFileSync(`${libraryDir}/${file}`, body);
    console.log(`${file}: ${entries.length}`);
};

write('wave_121.rs', 'Token-making instants and sorceries.', spells, ['Kind']);
write('wave_122.rs', 'Creatures with one token-making trigger.', triggered, ['Trigger']);
write('wave_123.rs', 'Activated token-making abilities.', activated, []);
