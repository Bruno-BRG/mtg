import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_109.rs', 'wave_110.rs', 'wave_111.rs']);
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
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

function keywordList(raw) {
    const list = String(raw ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    const mapped = [];
    for (const keyword of list) {
        if (keyword === 'Enchant') continue;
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
    let mana = '';
    for (const part of raw.split(',').map((value) => value.trim())) {
        if (/^\{T\}$/i.test(part)) {
            tap = true;
        } else if (costPattern.test(part)) {
            mana += part;
        } else {
            return null;
        }
    }
    return { tap, mana };
}

function manaEffect(symbol) {
    const color = colors[symbol.toUpperCase()];
    return color ? `Effect::AddMana { amount: 1, color: Some(ManaColor::${color}) }` : null;
}

function activatedEffect(text) {
    const anyColor = /^add one mana of any color\.$/i.exec(text);
    if (anyColor) return ['Effect::AddMana { amount: 1, color: None }'];
    const mana = /^add ((?:\{[WUBRG]\})+)$/i.exec(text);
    if (mana) {
        const effects = [...mana[1].matchAll(/\{([WUBRG])\}/gi)].map((m) => manaEffect(m[1]));
        return effects.every(Boolean) ? effects : null;
    }
    const life = /^you gain (\d+) life\.$/i.exec(text);
    if (life) return [`Effect::GainLife(${life[1]})`];
    if (/^draw a card\.$/i.test(text)) return ['Effect::Draw(1)'];
    const pumpSelf = /^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (pumpSelf) return [`Effect::PumpSelf { power: ${pumpSelf[1]}, toughness: ${pumpSelf[2]} }`];
    const pumpTarget = /^target creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (pumpTarget) return [`Effect::Pump { power: ${pumpTarget[1]}, toughness: ${pumpTarget[2]}, target: TargetKind::Creature }`];
    const grantSelf = /^this creature gains ([A-Za-z ]+) until end of turn\.$/i.exec(text);
    if (grantSelf && keywordName(grantSelf[1])) return [`Effect::GrantKeywordSelf(Keyword::${keywordMap[keywordName(grantSelf[1])]})`];
    const grantTarget = /^target creature gains ([A-Za-z ]+) until end of turn\.$/i.exec(text);
    if (grantTarget && keywordName(grantTarget[1])) return [`Effect::GrantKeyword { keyword: Keyword::${keywordMap[keywordName(grantTarget[1])]}, target: TargetKind::Creature }`];
    return null;
}

function staticAbility(text) {
    const anthem = /^(other )?creatures you control get \+(\d+)\/\+(\d+)\.$/i.exec(text);
    if (anthem) {
        return `Ability::Static { anthem: Some((${anthem[2]}, ${anthem[3]})), keywords: &[], include_self: ${anthem[1] ? 'false' : 'true'} }`;
    }
    const grant = /^(other )?creatures you control have ([A-Za-z ]+)\.$/i.exec(text);
    if (grant && keywordName(grant[2])) {
        return `Ability::Static { anthem: None, keywords: &[Keyword::${keywordMap[keywordName(grant[2])]}], include_self: ${grant[1] ? 'false' : 'true'} }`;
    }
    return null;
}

function spellMode(text) {
    const damage = /^(?:<name>|this spell) deals (\d+) damage to (any target|target creature|target player)\.$/i.exec(text);
    if (damage) {
        const kind = damage[2].toLowerCase() === 'any target' ? 'Any' : damage[2].toLowerCase() === 'target creature' ? 'Creature' : 'Player';
        return `Effect::Damage { amount: ${damage[1]}, target: TargetKind::${kind} }`;
    }
    if (/^destroy target creature\.$/i.test(text)) return 'Effect::Destroy { target: TargetKind::Creature }';
    if (/^draw a card\.$/i.test(text)) return 'Effect::Draw(1)';
    const life = /^you gain (\d+) life\.$/i.exec(text);
    if (life) return `Effect::GainLife(${life[1]})`;
    const pump = /^target creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i.exec(text);
    if (pump) return `Effect::Pump { power: ${pump[1]}, toughness: ${pump[2]}, target: TargetKind::Creature }`;
    return null;
}

const activated = [];
const statics = [];
const modal = [];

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
    if (isCreature && (!Number.isInteger(power) || !Number.isInteger(toughness) || !costPattern.test(cost))) continue;
    if (!isCreature && !/\bArtifact\b/.test(type) && !/^Instant\b|^Sorcery\b/.test(type)) continue;
    const normalized = normalizeLines(row.oracle_text);

    if ((isCreature || /\bArtifact\b/.test(type)) && normalized.length > 0 && normalized.length <= 4) {
        const abilities = [];
        let ok = true;
        for (const line of normalized) {
            const match = /^(.+?): (.+)$/.exec(line);
            if (!match) { ok = false; break; }
            const parsed = parseCost(match[1]);
            const effects = parsed ? activatedEffect(match[2]) : null;
            if (!parsed || !effects) { ok = false; break; }
            const effectsArg = effects.length === 1 ? `&[${effects[0]}]` : `&[${effects.join(', ')}]`;
            abilities.push(`Ability::Activated { tap: ${parsed.tap}, mana: "${parsed.mana}", effect: ${effectsArg} }`);
        }
        if (ok && abilities.length > 0) {
            const ctor = isCreature ? 'creature' : 'artifact';
            const args = isCreature
                ? `"${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, ${keywordArg}, &[${abilities.join(', ')}]`
                : `"${id}", "${escape(name)}", "${escape(cost)}", &[${abilities.join(', ')}]`;
            activated.push(`CardDef::${ctor}(${args}),`);
            continue;
        }
    }

    if (isCreature && normalized.length === 1) {
        const ability = staticAbility(normalized[0]);
        if (ability) {
            statics.push(`CardDef::creature("${id}", "${escape(name)}", "${escape(cost)}", ${power}, ${toughness}, ${keywordArg}, &[${ability}]),`);
            continue;
        }
    }

    if ((/^Instant\b|^Sorcery\b/.test(type)) && !costPattern.test(cost)) continue;
    if (/^Instant\b|^Sorcery\b/.test(type)) {
        const rawLines = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
        if (!/^choose one\s*[—-]/i.test(rawLines[0] ?? '')) continue;
        const modes = rawLines.slice(1).map((line) => line.replace(/^[•-]\s*/, '').trim());
        if (modes.length < 2) continue;
        const built = modes.map((mode) => spellMode(mode));
        if (built.every(Boolean)) {
            modal.push(`CardDef::spell("${id}", "${escape(name)}", "${escape(cost)}", Kind::Instant, &[Ability::Modal { modes: &[${built.map((effect) => `&[${effect}]`).join(', ')}] }]),`);
        }
    }
}

const write = (file, doc, imports, entries) => {
    const body = `//! ${doc}\n\nuse super::super::${imports};\n\npub static CARDS: &[CardDef] = &[\n${entries.join('\n')}\n];\n`;
    writeFileSync(`${libraryDir}/${file}`, body);
    console.log(`${file}: ${entries.length}`);
};

write('wave_109.rs', 'Activated mana/utility abilities from the full catalog.', '{Ability, CardDef, Effect, Keyword, ManaColor, TargetKind}', activated);
write('wave_110.rs', 'Static anthems and keyword grants from the full catalog.', '{Ability, CardDef, Keyword}', statics);
write('wave_111.rs', 'Modal choose-one spells from the full catalog.', '{Ability, CardDef, Effect, Kind, TargetKind}', modal);
