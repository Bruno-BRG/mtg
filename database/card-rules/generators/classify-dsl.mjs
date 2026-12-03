import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const scratch = 'C:/Users/Chari/AppData/Local/Temp/claude/s/513224218476/scratchpad';
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs'))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}
for (const file of readdirSync(scratch).filter((name) => /^batch-\d+\.json$/.test(name))) {
    const data = JSON.parse(readFileSync(`${scratch}/${file}`, 'utf8'));
    for (const card of data.cards ?? []) known.add(card.id.toLowerCase());
}

const lines = readFileSync(`${root}/database/card-rules/definitions/inventory.csv`, 'utf8').trimEnd().split(/\r?\n/);
lines.shift();
const rowPattern = /^(\d+),([a-f0-9-]{36}),(?:"((?:[^"]|"")*)"|([^,]+)),([a-z-]+),(.*),(.*)$/i;
const audited = [];
for (const line of lines) {
    const match = rowPattern.exec(line);
    if (!match) continue;
    const id = match[2].toLowerCase();
    if (known.has(id)) continue;
    audited.push({ id, name: (match[3] ?? match[4]).replace(/""/g, '"') });
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const lookup = db.prepare('SELECT type_line, oracle_text, keywords, power, toughness, mana_cost FROM cards WHERE scryfall_id = ?');

const enforceable = new Set(['Flying', 'Trample', 'First strike', 'Double strike', 'Vigilance', 'Haste', 'Deathtouch', 'Lifelink', 'Reach', 'Menace', 'Defender', 'Indestructible']);

function normalize(text) {
    return text
        .replace(/\r/g, '')
        .split('\n')
        .map((line) => line.replace(/\([^)]*\)/g, '').trim())
        .filter((line) => line.length > 0)
        .filter((line) => !enforceable.has(line));
}

const effects = [
    [/^you gain (\d+) life\.$/i, (m) => `GainLife(${m[1]})`],
    [/^draw a card\.$/i, () => 'Draw(1)'],
    [/^draw (\d+) cards\.$/i, (m) => `Draw(${m[1]})`],
    [/^put a \+1\/\+1 counter on it\.$/i, () => 'AddCounterSelf(1)'],
    [/^put a \+1\/\+1 counter on this creature\.$/i, () => 'AddCounterSelf(1)'],
    [/^it gets \+(\d+)\/\+(\d+) until end of turn\.$/i, (m) => `PumpSelf { power: ${m[1]}, toughness: ${m[2]} }`],
    [/^it gains (\w[\w ]*) until end of turn\.$/i, (m) => `GrantKeywordSelf(${m[1]})`],
    [/^create a 1\/1 [^.]+ creature token\.$/i, () => 'CreateToken { power: 1, toughness: 1, count: 1, keywords: &[] }'],
    [/^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i, (m) => `PumpSelf { power: ${m[1]}, toughness: ${m[2]} }`],
    [/^this creature gains (\w[\w ]*) until end of turn\.$/i, (m) => `GrantKeywordSelf(${m[1]})`],
    [/^target creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i, (m) => `Pump { power: ${m[1]}, toughness: ${m[2]}, target: TargetKind::Creature }`],
    [/^target creature gains (\w[\w ]*) until end of turn\.$/i, (m) => `GrantKeyword { keyword: ${m[1]}, target: TargetKind::Creature }`],
];

function matchEffect(sentence) {
    for (const [regex, build] of effects) {
        const match = regex.exec(sentence);
        if (match) return build(match);
    }
    return null;
}

const found = [];
for (const card of audited) {
    const row = lookup.get(card.id);
    if (!row) continue;
    const type = row.type_line ?? '';
    const text = (row.oracle_text ?? '').replace(/\r/g, '');
    const normalized = normalize(text);
    if (normalized.length === 0) continue;
    const keywords = (row.keywords ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    if (keywords.some((keyword) => !enforceable.has(keyword))) continue;
    const power = Number(row.power);
    const toughness = Number(row.toughness);
    const isCreature = /^Creature\b/.test(type) || /\bCreature\b/.test(type);

    let form = null;
    let effect = null;
    if (normalized.length === 1) {
        const only = normalized[0];
        effect = matchEffect(only);
        if (effect) {
            if (isCreature && Number.isInteger(power) && Number.isInteger(toughness)) {
                form = 'creature-static-effect';
            } else if (/^Instant\b|^Sorcery\b/.test(type)) {
                form = 'spell';
            }
        }
        let match = /^when(?:ever)? this creature (enters|dies|attacks),? (.+)$/i.exec(only);
        if (!match) match = /^at the beginning of your upkeep,? (.+)$/i.exec(only);
        if (match && isCreature && Number.isInteger(power) && Number.isInteger(toughness)) {
            const when = /enters/i.test(match[1]) ? 'EntersBattlefield' : /dies/i.test(match[1]) ? 'Dies' : /attacks/i.test(match[1]) ? 'Attacks' : 'Upkeep';
            const inner = matchEffect(match[2]);
            if (inner) {
                form = `trigger:${when}`;
                effect = inner;
            }
        }
        let land = /^(?:this land enters tapped\.\n?)?\{T\}: add \{([wubrg])\}(?: or \{([wubrg])\})?\.$/i.exec(text.replace(/\r/g, ''));
        if (!land && /^Land\b/.test(type)) {
            const single = /^(?:This land enters tapped\.\r?\n)?\{T\}: Add \{([WUBRG]|C)\}\.$/.exec(text);
            const dual = /^(?:This land enters tapped\.\r?\n)?\{T\}: Add \{([WUBRG])\} or \{([WUBRG])\}\.$/.exec(text);
            if (single || dual) form = 'land';
        }
    }
    if (form) found.push({ ...card, form, effect, type, oracle: text, keywords });
}

const counts = {};
for (const item of found) counts[item.form] = (counts[item.form] ?? 0) + 1;
console.log(JSON.stringify({ unattempted: audited.length, matched: found.length, counts }, null, 2));
writeFileSync(`${scratch}/dsl-candidates.json`, JSON.stringify(found, null, 2));
console.log(`candidates written: ${scratch}/dsl-candidates.json`);
