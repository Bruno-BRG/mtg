import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs'))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text, keywords, power, toughness FROM cards ORDER BY id').all();

const enforce = {
    Flying: 'Flying', Trample: 'Trample', 'First strike': 'FirstStrike', 'Double strike': 'DoubleStrike',
    Vigilance: 'Vigilance', Haste: 'Haste', Deathtouch: 'Deathtouch', Lifelink: 'Lifelink',
    Reach: 'Reach', Menace: 'Menace', Defender: 'Defender', Indestructible: 'Indestructible',
};
const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;

function normalize(text) {
    return String(text ?? '')
        .replace(/\r/g, '')
        .split('\n')
        .map((line) => line.replace(/\([^)]*\)/g, '').trim())
        .filter(Boolean)
        .filter((line) => !enforce[line]);
}

function effectMatch(sentence) {
    const s = sentence.replace(/^Landfall — /i, '');
    return [
        /^you gain (\d+) life\.$/i,
        /^draw a card\.$/i,
        /^draw (\d+) cards\.$/i,
        /^put a \+1\/\+1 counter on it\.$/i,
        /^it gets \+(\d+)\/\+(\d+) until end of turn\.$/i,
        /^this creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i,
        /^it gains (\w[\w ]*) until end of turn\.$/i,
        /^create a 1\/1 [^.]+ creature token\.$/i,
    ].some((regex) => regex.test(s));
}

function triggerMatch(text) {
    const s = text.replace(/^Landfall — /i, '');
    const patterns = [
        /^(?:when this creature enters|when <name> enters), (.+)$/i,
        /^when this creature dies, (.+)$/i,
        /^whenever this creature attacks, (.+)$/i,
        /^at the beginning of your upkeep, (.+)$/i,
        /^whenever a land you control enters, (.+)$/i,
        /^whenever this creature deals combat damage to a player, (.+)$/i,
    ];
    for (const pattern of patterns) {
        const match = pattern.exec(s);
        if (match && effectMatch(match[1])) return true;
    }
    return false;
}

function spellModeExtended(text) {
    const patterns = [
        /^(?:<name>|this spell) deals (\d+) damage to (any target|target creature|target player|target opponent|target artifact|target enchantment|target permanent)\.$/i,
        /^destroy target (creature|artifact|enchantment|permanent)\.$/i,
        /^return target (creature|artifact|enchantment|permanent) to its owner's hand\.$/i,
        /^tap target (creature|artifact|permanent)\.$/i,
        /^untap target (creature|artifact|permanent)\.$/i,
        /^target player draws (a|one|two|three|four) cards?\.$/i,
        /^target (?:player|opponent) loses (\d+) life\.$/i,
        /^target player gains (\d+) life\.$/i,
        /^draw a card\.$/i,
        /^you gain (\d+) life\.$/i,
        /^target creature gets \+(\d+)\/\+(\d+) until end of turn\.$/i,
    ];
    return patterns.some((regex) => regex.test(text));
}

const counts = { modal: 0, twoTriggers: 0, combatDamage: 0, colorlessLand: 0, twoEffectSpell: 0, triggerOne: 0 };

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    const normalized = normalize(row.oracle_text);
    const isCreature = /\bCreature\b/.test(type);

    if (isCreature && costPattern.test(cost)) {
        if (normalized.length === 2 && normalized.every(triggerMatch)) counts.twoTriggers += 1;
        if (normalized.length === 1 && /deals combat damage to a player/i.test(normalized[0]) && triggerMatch(normalized[0])) counts.combatDamage += 1;
        if (normalized.length === 1 && triggerMatch(normalized[0])) counts.triggerOne += 1;
    }

    if (/^(Instant|Sorcery)\b/.test(type) && costPattern.test(cost)) {
        const raw = String(row.oracle_text ?? '').replace(/\r/g, '').replace(/\([^)]*\)/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
        if (/^choose one\s*[—-]/i.test(raw[0] ?? '')) {
            const modes = raw.slice(1).map((line) => line.replace(/^[•-]\s*/, '').trim());
            if (modes.length >= 2 && modes.every(spellModeExtended)) counts.modal += 1;
        } else if (normalized.length === 2 && normalized.every(spellModeExtended)) {
            counts.twoEffectSpell += 1;
        }
    }
}
console.log(counts);
