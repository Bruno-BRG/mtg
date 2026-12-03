import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = 'C:/dev/pessoal/mtg';
const libraryDir = `${root}/src/game/cards/library`;
const generatedFiles = new Set(['wave_116.rs', 'wave_117.rs']);
const known = new Set();
for (const file of readdirSync(libraryDir).filter((name) => name.endsWith('.rs') && !generatedFiles.has(name))) {
    const text = readFileSync(`${libraryDir}/${file}`, 'utf8');
    for (const match of text.matchAll(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi)) known.add(match[1].toLowerCase());
}

const db = new DatabaseSync(`${root}/storage/app/database.sqlite`, { readOnly: true });
const rows = db.prepare('SELECT scryfall_id, name, mana_cost, type_line, oracle_text FROM cards ORDER BY id').all();

const costPattern = /^(?:\{\d+\}|\{[WUBRG]\})+$/;
const escape = (value) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const cap = (word) => word[0].toUpperCase() + word.slice(1).toLowerCase();
const keywordMap = {
    Flying: 'Flying', Trample: 'Trample', 'First strike': 'FirstStrike', 'Double strike': 'DoubleStrike',
    Vigilance: 'Vigilance', Haste: 'Haste', Deathtouch: 'Deathtouch', Lifelink: 'Lifelink',
    Reach: 'Reach', Menace: 'Menace', Defender: 'Defender', Indestructible: 'Indestructible',
    Shroud: 'Shroud', Hexproof: 'Hexproof',
};
const keywordName = (raw) => Object.keys(keywordMap).find((name) => name.toLowerCase() === String(raw).trim().toLowerCase());

function lineEffect(text) {
    let match = /^(?:<name>|this spell) deals (\d+) damage to (any target|target creature or player|target creature|target player|target opponent|target artifact|target enchantment|target permanent)\.$/i.exec(text);
    if (match) {
        const kind = { 'any target': 'Any', 'creature or player': 'Any', creature: 'Creature', player: 'Player', opponent: 'Player', artifact: 'Artifact', enchantment: 'Enchantment', permanent: 'Permanent' }[match[2].replace(/^target /i, '').toLowerCase()];
        return kind ? `Effect::Damage { amount: ${match[1]}, target: TargetKind::${kind} }` : null;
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
    match = /^return target (creature|artifact|enchantment|permanent) to its owner's hand\.$/i.exec(text);
    if (match) return `Effect::Bounce { target: TargetKind::${cap(match[1])} }`;
    match = /^tap target (creature|artifact|permanent)\.$/i.exec(text);
    if (match) return `Effect::Tap { target: TargetKind::${cap(match[1])} }`;
    match = /^untap target (creature|artifact|permanent)\.$/i.exec(text);
    if (match) return `Effect::Untap { target: TargetKind::${cap(match[1])} }`;
    match = /^target creature gets ([+-]?\d+)\/([+-]?\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::Pump { power: ${Number(match[1])}, toughness: ${Number(match[2])}, target: TargetKind::Creature }`;
    if (/^target creature can't block this turn\.$/i.test(text)) return 'Effect::CantBlock { target: TargetKind::Creature }';
    if (/^target creature can't be blocked this turn\.$/i.test(text)) return 'Effect::CantBeBlocked { target: TargetKind::Creature }';
    match = /^draw (a|one|two|three) cards?, then discard (a|one|two) cards?\.$/i.exec(text);
    if (match) {
        const numbers = { a: 1, one: 1, two: 2, three: 3 };
        return `Effect::DrawThenDiscard { draw: ${numbers[match[1].toLowerCase()]}, discard: ${numbers[match[2].toLowerCase()]} }`;
    }
    if (/^return target instant or sorcery card from your graveyard to your hand\.$/i.test(text)) {
        return 'Effect::ReturnFromGraveyard { target: TargetKind::GraveyardInstantOrSorceryCard }';
    }
    match = /^target creature gains ([A-Za-z ]+) until end of turn\.$/i.exec(text);
    if (match && keywordName(match[1])) return `Effect::GrantKeyword { keyword: Keyword::${keywordMap[keywordName(match[1])]}, target: TargetKind::Creature }`;
    match = /^(?:all )?creatures you control get ([+-]?\d+)\/([+-]?\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::PumpAll { power: ${Number(match[1])}, toughness: ${Number(match[2])}, controller_only: true }`;
    match = /^all creatures get ([+-]?\d+)\/([+-]?\d+) until end of turn\.$/i.exec(text);
    if (match) return `Effect::PumpAll { power: ${Number(match[1])}, toughness: ${Number(match[2])}, controller_only: false }`;
    match = /^target player gains (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LifeToTarget { amount: ${match[1]}, gain: true }`;
    match = /^target (?:player|opponent) loses (\d+) life\.$/i.exec(text);
    if (match) return `Effect::LifeToTarget { amount: ${match[1]}, gain: false }`;
    match = /^target player draws (a|one|two|three|four) cards?\.$/i.exec(text);
    if (match) return `Effect::DrawToTarget(${{ a: 1, one: 1, two: 2, three: 3, four: 4 }[match[1].toLowerCase()]})`;
    match = /^you gain (\d+) life\.$/i.exec(text);
    if (match) return `Effect::GainLife(${match[1]})`;
    match = /^draw a card\.$/i.exec(text);
    if (match) return 'Effect::Draw(1)';
    match = /^draw (\d+) cards\.$/i.exec(text);
    if (match) return `Effect::Draw(${match[1]})`;
    return null;
}

const single = [];
const modal = [];

for (const row of rows) {
    const id = String(row.scryfall_id).toLowerCase();
    if (known.has(id)) continue;
    const type = String(row.type_line ?? '');
    const cost = String(row.mana_cost ?? '');
    if (!/^(Instant|Sorcery)\b/.test(type) || !costPattern.test(cost)) continue;
    const lines = String(row.oracle_text ?? '')
        .replace(/\r/g, '')
        .replace(/\([^)]*\)/g, '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    const kind = /^Instant\b/.test(type) ? 'Instant' : 'Sorcery';
    if (/^choose one\s*[—-]/i.test(lines[0] ?? '')) {
        if (!lines.slice(1).every((line) => /^[•-]\s*/.test(line))) continue;
        const modes = lines.slice(1).map((line) => lineEffect(line.replace(/^[•-]\s*/, '').trim()));
        if (modes.length < 2 || modes.some((mode) => !mode)) continue;
        modal.push(
            `CardDef::spell("${id}", "${escape(row.name ?? '')}", "${escape(cost)}", Kind::${kind}, &[Ability::Modal { modes: &[${modes.map((mode) => `&[${mode}]`).join(', ')}] }]),`,
        );
        continue;
    }
    if (lines.length !== 1) continue;
    const effect = lineEffect(lines[0]);
    if (!effect) continue;
    single.push(
        `CardDef::spell("${id}", "${escape(row.name ?? '')}", "${escape(cost)}", Kind::${kind}, &[Ability::Spell { effect: &[${effect}] }]),`,
    );
}

const write = (file, doc, entries) => {
    const imports = ['Ability', 'CardDef', 'Effect', 'Kind', 'TargetKind'];
    if (entries.some((entry) => entry.includes('Keyword::'))) imports.push('Keyword');
    const body = `//! ${doc}\n\nuse super::super::{${imports.join(', ')}};\n\npub static CARDS: &[CardDef] = &[\n${entries.join('\n')}\n];\n`;
    writeFileSync(`${libraryDir}/${file}`, body);
    console.log(`${file}: ${entries.length}`);
};

write('wave_116.rs', 'Single-effect spells with land, artifact-or-enchantment, and mass pump effects.', single);
write('wave_117.rs', 'Modal choose-one spells whose every mode is a supported effect.', modal);
