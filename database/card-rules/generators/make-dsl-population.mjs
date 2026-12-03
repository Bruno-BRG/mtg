import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const known = new Set();
const generated = new Set(['wave_104.rs', 'wave_105.rs', 'wave_106.rs', 'wave_107.rs', 'wave_108.rs']);
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generated.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text, keywords, power, toughness FROM cards ORDER BY id').all();

const enforceable = {
    Flying: 'Flying', Trample: 'Trample', 'First strike': 'FirstStrike', 'Double strike': 'DoubleStrike',
    Vigilance: 'Vigilance', Haste: 'Haste', Deathtouch: 'Deathtouch', Lifelink: 'Lifelink',
    Reach: 'Reach', Menace: 'Menace', Defender: 'Defender', Indestructible: 'Indestructible',
    Shroud: 'Shroud', Hexproof: 'Hexproof',
};
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const keywordFor = (word) => Object.keys(enforceable).find((key) => key.toLowerCase() === String(word).trim().toLowerCase());

function keywordList(raw) {
    const list = String(raw ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    const mapped = [];
    for (const keyword of list) {
        if (keyword === 'Enchant') continue;
        const key = keywordFor(keyword);
        if (!key) return null;
        mapped.push(`Keyword::${enforceable[key]}`);
    }
    return mapped;
}

function normalize(text) {
    return String(text ?? '')
        .replace(/\r/g, '')
        .split('\n')
        .map((line) => line.replace(/\([^)]*\)/g, '').trim())
        .filter(Boolean)
        .filter((line) => !keywordFor(line));
}

const effects = [
    [/^you gain (\d+) life\.$/i, (m) => `Effect::GainLife(${m[1]})`],
    [/^draw a card\.$/i, () => 'Effect::Draw(1)'],
    [/^draw (\d+) cards\.$/i, (m) => `Effect::Draw(${m[1]})`],
    [/^put a \+1\/\+1 counter on it\.$/i, () => 'Effect::AddCounterSelf(1)'],
    [/^it gets \+(\d+)\/\+(\d+) until end of turn\.$/i, (m) => `Effect::PumpSelf { power: ${m[1]}, toughness: ${m[2]} }`],
    [/^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i, (m) => `Effect::PumpSelf { power: ${m[1]}, toughness: ${m[2]} }`],
    [/^it gains (\w[\w ]*) until end of turn\.$/i, (m) => (keywordFor(m[1]) ? `Effect::GrantKeywordSelf(Keyword::${enforceable[keywordFor(m[1])]})` : null)],
    [/^create a 1\/1 [^.]+ creature token\.$/i, () => 'Effect::CreateToken { power: 1, toughness: 1, count: 1, keywords: &[] }'],
];

function matchEffect(sentence) {
    for (const [regex, build] of effects) {
        const match = regex.exec(sentence);
        if (match) return build(match);
    }
    return null;
}

const vanilla = [];
const triggered = [];
const spells = [];
const lands = [];
const auras = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const name = String(row.name ?? '');
    const type = String(row.type_line ?? '');
    const keywords = keywordList(row.keywords);
    if (keywords === null) continue;
    const keywordArg = `&[${keywords.join(', ')}]`;
    const cost = String(row.mana_cost ?? '');
    const power = Number(row.power);
    const toughness = Number(row.toughness);
    const isCreature = /\bCreature\b/.test(type);
    const normalized = normalize(row.oracle_text);

    if (isCreature && !costPattern.test(cost)) continue;

    if (isCreature && Number.isInteger(power) && Number.isInteger(toughness)) {
        if (normalized.length === 0) {
            vanilla.push(`CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, ${keywordArg}, &[]),`);
            continue;
        }
        if (normalized.length === 1) {
            const text = normalized[0].replace(/^Landfall — /i, '');
            let match = /^(?:when this creature enters|when <name> enters), (.+)$/i.exec(text);
            let when = 'EntersBattlefield';
            if (!match) {
                match = /^when this creature dies, (.+)$/i.exec(text);
                when = 'Dies';
            }
            if (!match) {
                match = /^whenever this creature attacks, (.+)$/i.exec(text);
                when = 'Attacks';
            }
            if (!match) {
                match = /^at the beginning of your upkeep, (.+)$/i.exec(text);
                when = 'Upkeep';
            }
            if (!match) {
                match = /^whenever a land you control enters, (.+)$/i.exec(text);
                when = 'Landfall';
            }
            if (match) {
                const effect = matchEffect(match[1]);
                if (effect) {
                    triggered.push(`CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, ${keywordArg}, &[Ability::Triggered { when: Trigger::${when}, effect: &[${effect}] }]),`);
                    continue;
                }
            }
        }
    }

    if ((/^Instant\b|^Sorcery\b/.test(type)) && !costPattern.test(cost)) continue;

    if (/^Instant\b|^Sorcery\b/.test(type) && normalized.length === 1) {
        const text = normalized[0];
        const damage = /^(?:<name>|this spell) deals (\d+) damage to (any target|target creature|target player)\.$/i.exec(text);
        if (damage) {
            const kind = damage[2].toLowerCase() === 'any target' ? 'Any' : damage[2].toLowerCase() === 'target creature' ? 'Creature' : 'Player';
            spells.push(`CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::Instant, &[Ability::Spell { effect: &[Effect::Damage { amount: ${damage[1]}, target: TargetKind::${kind} }] }]),`);
            continue;
        }
        if (/^destroy target creature\.$/i.test(text)) {
            spells.push(`CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::Instant, &[Ability::Spell { effect: &[Effect::Destroy { target: TargetKind::Creature }] }]),`);
            continue;
        }
        if (/^draw a card\.$/i.test(text)) {
            spells.push(`CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::Instant, &[Ability::Spell { effect: &[Effect::Draw(1)] }]),`);
            continue;
        }
        if (/^you gain (\d+) life\.$/i.test(text)) {
            spells.push(`CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::Instant, &[Ability::Spell { effect: &[Effect::GainLife(${RegExp.$1})] }]),`);
            continue;
        }
        const pump = /^target creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
        if (pump) {
            spells.push(`CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::Instant, &[Ability::Spell { effect: &[Effect::Pump { power: ${pump[1]}, toughness: ${pump[2]}, target: TargetKind::Creature }] }]),`);
        }
    }

    if (/^Land\b/.test(type) && !/^Basic Land\b/.test(type)) {
        const text = String(row.oracle_text ?? '').replace(/\r/g, '');
        const single = /^(?:This land enters tapped\.\r?\n)?\{T\}: Add \{([WUBRG])\}\.$/.exec(text);
        const dual = /^(?:This land enters tapped\.\r?\n)?\{T\}: Add \{([WUBRG])\} or \{([WUBRG])\}\.$/.exec(text);
        if (single || dual) {
            const tapped = /^This land enters tapped\./i.test(text);
            const colors = single ? [single[1]] : [dual[1], dual[2]];
            const colorArgs = colors.map((c) => `ManaColor::${({ W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' })[c]}`);
            lands.push(`CardDef { rules_id: "${id}", name: "${escape(name)}", cost: "", kind: Kind::Land, keywords: &[], abilities: &[Ability::LandMana { colors: &[${colorArgs.join(', ')}], enters_tapped: ${tapped} }] },`);
        }
    }

    if (/\bAura\b/.test(type)) {
        if (!costPattern.test(cost)) continue;
        const text = String(row.oracle_text ?? '').replace(/\r/g, '');
        const match = /^Enchant creature\r?\nEnchanted creature (?:gets \+(\d+)\/\+(\d+)(?: and has ([A-Za-z ]+))?|has ([A-Za-z ]+))\.$/i.exec(text);
        if (match) {
            const keyword = (match[3] ?? match[4] ?? '').trim();
            let keywordArg2 = '&[]';
            if (keyword) {
                const keys = keyword.split(/ and |, /).map((word) => keywordFor(word.trim()));
                if (keys.some((key) => !key)) continue;
                keywordArg2 = `&[${keys.map((key) => `Keyword::${enforceable[key]}`).join(', ')}]`;
            }
            auras.push(`CardDef { rules_id: "${id}", name: "${escape(name)}", cost: "${escape(cost)}", kind: Kind::Enchantment, keywords: &[], abilities: &[Ability::Aura { pump_power: ${match[1] ?? 0}, pump_toughness: ${match[2] ?? 0}, keywords: ${keywordArg2} }] },`);
        }
    }
}

const write = (file, doc, imports, entries) => {
    const body = `//! ${doc}\n\nuse super::super::${imports};\n\npub static CARDS: &[CardDef] = &[\n${entries.join('\n')}\n];\n`;
    writeFileSync(`${libraryDir}/${file}`, body);
    console.log(`${file}: ${entries.length}`);
};

write('wave_104.rs', 'French-vanilla and vanilla creatures from the full catalog.', '{CardDef, Keyword}', vanilla);
write('wave_105.rs', 'Creatures with one supported triggered ability.', '{Ability, CardDef, Effect, Keyword, TargetKind, Trigger}', triggered);
write('wave_106.rs', 'Simple instants and sorceries.', '{Ability, CardDef, Effect, Kind, TargetKind}', spells);
write('wave_107.rs', 'Nonbasic lands with a supported mana ability.', '{Ability, CardDef, Kind, ManaColor}', lands);
write('wave_108.rs', 'Auras with a supported static line.', '{Ability, CardDef, Kind, Keyword}', auras);
