import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_128.rs', 'wave_129.rs', 'wave_130.rs']);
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
};
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const counts = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };

function treasureEffect(text) {
    const match = /^create (a|an|one|two|three|four|five) (tapped )?Treasure tokens?\.$/i.exec(text);
    if (!match) return null;
    return { count: counts[match[1].toLowerCase()], tapped: Boolean(match[2]) };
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
    [/^whenever a land you control enters, (.+)$/i, 'Landfall'],
    [/^whenever this creature deals combat damage to a player, (.+)$/i, 'CombatDamage'],
];

function effectText({ count, tapped }) {
    return `Effect::CreateTreasure { count: ${count}, tapped: ${tapped} }`;
}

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
        const effect = treasureEffect(lines[0]);
        if (effect) {
            const kind = /^Instant\b/.test(type) ? 'Instant' : 'Sorcery';
            spells.push(
                `CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::${kind}, &[Ability::Spell { effect: &[${effectText(effect)}] }]),`,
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
        if (normalized.length === 1) {
            for (const [regex, when] of triggers) {
                const match = regex.exec(normalized[0]);
                if (!match) continue;
                const effect = treasureEffect(match[1]);
                if (effect) {
                    triggered.push(
                        `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[Ability::Triggered { when: Trigger::${when}, effect: &[${effectText(effect)}] }]),`,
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
            const effect = treasureEffect(line.slice(separator + 2));
            if (!effect) {
                ok = false;
                break;
            }
            let tap = false;
            let sacrifice = false;
            let mana = '';
            for (const part of costText.split(',').map((value) => value.trim())) {
                if (/^\{T\}$/i.test(part)) tap = true;
                else if (/^sacrifice this (?:creature|artifact|permanent)$/i.test(part)) sacrifice = true;
                else if (costPattern.test(part)) mana += part;
                else {
                    ok = false;
                    break;
                }
            }
            if (!ok) break;
            const ability = sacrifice ? 'SacrificeActivated' : 'Activated';
            abilities.push(`Ability::${ability} { tap: ${tap}, mana: "${mana}", effect: &[${effectText(effect)}] }`);
        }
        if (!ok || abilities.length === 0) continue;
        const keywords = keywordList(row.keywords) ?? [];
        if (/\bCreature\b/.test(type)) {
            const power = Number(row.power);
            const toughness = Number(row.toughness);
            if (!Number.isInteger(power) || !Number.isInteger(toughness) || !costPattern.test(cost)) continue;
            activated.push(
                `CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, &[${keywords.join(', ')}], &[${abilities.join(', ')}]),`,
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

write('wave_128.rs', 'Treasure-making instants and sorceries.', spells, ['Kind']);
write('wave_129.rs', 'Creatures with one Treasure-making trigger.', triggered, ['Trigger']);
write('wave_130.rs', 'Activated Treasure-making abilities.', activated, []);
