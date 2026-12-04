// Build editable card pools from the coverage ledger and the SQLite catalog.
//
// One entry per rules identity (oracle_id when the catalog stores it, otherwise
// a derived name/type/cost/Oracle-text key). Each entry is tagged with the engine
// primitives its Oracle text needs, so workers can take a disjoint shard of one
// class instead of rediscovering the same work.
//
// Usage:
//   node database/card-rules/generators/pool.mjs
//   node database/card-rules/generators/pool.mjs --status=audited --class=flash
//   node database/card-rules/generators/pool.mjs --class=draw --limit=25 --shard=2/4
//   node database/card-rules/generators/pool.mjs --out=.card-pools --json

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    COVERAGE_PATH,
    DEFAULT_DB_PATH,
    LIBRARY_DIR,
    REPO_ROOT,
    STATUSES,
    buildShard,
    readCoverage,
    readCatalog,
    groupPrintings,
    loadLibraryIds,
} from './lib.mjs';

/**
 * The primitive taxonomy. Add a class by adding one object here; the pool
 * generator picks it up automatically.
 *
 * `patterns` are tested against the card's keywords plus Oracle text. `match`
 * receives the catalog row for checks that need the cost or type line. Keep the
 * expressions case-insensitive and stateless (no `g` flag).
 */
export const PRIMITIVE_CLASSES = [
    { name: 'flash', description: 'Cast at instant speed', patterns: [/\bflash\b/i] },
    { name: 'cycling', description: 'Cycling or typecycling', patterns: [/\b(?:[a-z]+ )?cycling\b/i, /\bcycle\b/i] },
    { name: 'ward', description: 'Ward cost or ward trigger', patterns: [/\bward\b/i] },
    { name: 'protection', description: 'Protection from a quality', patterns: [/\bprotection from\b/i] },
    { name: 'crew', description: 'Crew / vehicles', patterns: [/\bcrew\s+\d+/i, /\bcrewed\b/i] },
    { name: 'scry-surveil', description: 'Scry or surveil', patterns: [/\b(?:scry|surveil)\b/i] },
    { name: 'for-each', description: 'Scales on a counted quantity', patterns: [/\bfor each\b/i] },
    {
        name: 'x-spell',
        description: 'X in the cost or rules text',
        patterns: [/\bwhere x is\b/i],
        match: (card, text) => /\{[xX]\}/.test(card.mana_cost ?? '') || /\bX\b/.test(text),
    },
    { name: 'exile', description: 'Moves cards to exile', patterns: [/\bexile\b/i] },
    { name: 'target-creature-gets', description: 'Pump or grants to target creature(s)', patterns: [/\btarget creature(?:s)? gets?\b/i] },
    { name: 'draw', description: 'Draws cards', patterns: [/\bdraw(?:s|n)? (?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+|that many|x) cards?\b/i, /\bdraws? a card\b/i, /\bdraw cards?\b/i] },
    { name: 'damage', description: 'Deals damage', patterns: [/\bdeals? \d+ damage\b/i, /\bdeals? damage\b/i] },
    { name: 'destroy', description: 'Destroys permanents', patterns: [/\bdestroy\b/i] },
    { name: 'counter-spell', description: 'Counters a spell or ability', patterns: [/\bcounter target (?:spell|ability)\b/i] },
    { name: 'counter-trigger', description: 'Uses typed counters', patterns: [/\b[a-z+/-]+ counters?\b/i, /\+1\/\+1 counter/i, /-1\/-1 counter/i] },
    { name: 'token', description: 'Creates tokens', patterns: [/\bcreate\b[^.;]*\btokens?\b/i] },
    { name: 'pump', description: 'Changes power/toughness', patterns: [/\bgets? [+-]\d+\/[+-]\d+/i, /\bgets? \+x\/\+x\b/i] },
    { name: 'keyword-grant', description: 'Grants a keyword', patterns: [/\b(?:gains?|have|has|with) (?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance|ward)\b/i] },
    { name: 'life-gain', description: 'Gains life', patterns: [/\bgains? (?:\d+|x|that much) life\b/i, /\byou gain (?:\d+|x) life\b/i] },
    { name: 'life-loss', description: 'Loses life', patterns: [/\bloses? (?:\d+|x|that much) life\b/i, /\byou lose (?:\d+|x) life\b/i] },
    { name: 'mana', description: 'Mana production or mana payment', patterns: [/\badd \{[^}]+\}/i, /\badd (?:one|two|three|\d+) mana\b/i, /\badd mana\b/i] },
    { name: 'sacrifice', description: 'Sacrifices permanents', patterns: [/\bsacrifice\b/i] },
    { name: 'discard', description: 'Discards cards', patterns: [/\bdiscard\b/i] },
    { name: 'mill', description: 'Mills cards', patterns: [/\bmill\b/i] },
    { name: 'search-library', description: 'Tutors from the library', patterns: [/\bsearch your library\b/i] },
    { name: 'shuffle', description: 'Shuffles a library', patterns: [/\bshuffle\b/i] },
    { name: 'untap', description: 'Untaps permanents', patterns: [/\buntap\b/i] },
    { name: 'bounce', description: 'Returns permanents to hand or library', patterns: [/\breturn target\b/i, /\breturn (?:that|those|it|them|all)\b/i] },
    { name: 'enters-tapped', description: 'Enters the battlefield tapped', patterns: [/\benters (?:the battlefield )?tapped\b/i] },
    { name: 'etb-trigger', description: 'Enters-the-battlefield trigger', patterns: [/\bwhen (?:this|[^,.]+) enters\b/i] },
    { name: 'dies-trigger', description: 'Dies trigger', patterns: [/\bwhen(?:ever)? [^,.]* dies\b/i] },
    { name: 'attack-trigger', description: 'Attacks or attack trigger', patterns: [/\bwhenever [^,.]* attacks\b/i, /\bwhen [^,.]* attacks\b/i] },
    { name: 'upkeep-trigger', description: 'Upkeep trigger', patterns: [/\bat the beginning of (?:your |each )?upkeep\b/i] },
    { name: 'cast-trigger', description: 'Cast trigger', patterns: [/\bwhenever you cast\b/i, /\bwhen you cast\b/i] },
    { name: 'landfall', description: 'Landfall-style land trigger', patterns: [/\blandfall\b/i, /\bwhenever a land enters\b/i] },
    { name: 'modal', description: 'Choose-one or modal spell', patterns: [/\bchoose one or more\b/i, /\bchoose one\b/i, /\bchoose two\b/i, /\bchoose up to\b/i] },
    { name: 'cost-modifier', description: 'Alternative or modified cast cost', patterns: [/\bcosts? \{[^}]+\} less\b/i, /\bcosts? (?:\d+|x) less\b/i, /\bcosts? (?:\d+|x) more\b/i, /\brather than pay\b/i] },
    { name: 'additional-land', description: 'Extra land plays', patterns: [/\bplay an additional land\b/i, /\bplay two additional lands\b/i] },
    { name: 'copy-control', description: 'Copy effects or control changes', patterns: [/\bcreate a token that's a copy\b/i, /\bcopy target\b/i, /\bgain control of\b/i, /\bcontrol of target\b/i] },
    { name: 'multi-face', description: 'Split, adventure, transform or MDFC', patterns: [/\btransform\b/i, /\b\/\/\s*\w/, /\bmelds?\b/i], match: (card) => String(card.name ?? '').includes('//') || String(card.type_line ?? '').includes('//') },
    { name: 'planeswalker', description: 'Planeswalker card or loyalty abilities', patterns: [/\bloyalty\b/i], match: (card) => /\bplaneswalker\b/i.test(card.type_line ?? '') },
    { name: 'replacement', description: 'Replacement or prevention effect', patterns: [/\bif [^,.]* would\b/i, /\bprevent (?:all|the next|\d+)\b/i, /\binstead\b/i] },
];

export const SPECIAL_CLASSES = ['duplicate-of-implemented', 'unclassified'];
export const CLASS_NAMES = [...PRIMITIVE_CLASSES.map((entry) => entry.name), ...SPECIAL_CLASSES];

/** Classify one catalog row. Returns at least `['unclassified']`. */
export function classifyCard(card, classTable = PRIMITIVE_CLASSES) {
    const text = `${card?.keywords ?? ''}\n${card?.oracle_text ?? ''}`;
    const classes = [];
    for (const entry of classTable) {
        if (entry.patterns?.some((pattern) => pattern.test(text)) || entry.match?.(card ?? {}, text)) {
            classes.push(entry.name);
        }
    }
    return classes.length > 0 ? classes : ['unclassified'];
}

function chooseRepresentative(candidates) {
    const rank = { audited: 0, pending: 1 };
    return [...candidates].sort(
        (a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || a.lineIndex - b.lineIndex,
    )[0];
}

/**
 * Turn rules-identity groups into pool entries. A group whose sibling is already
 * implemented is reported as `duplicate-of-implemented` and is not offered as
 * primitive work: the engine implementation already exists, so the only action
 * is an id alias plus a ledger promotion.
 */
export function buildEntries(groups, { statuses = ['pending', 'audited'], classTable = PRIMITIVE_CLASSES, libraryIds = new Set() } = {}) {
    const entries = [];
    for (const group of groups.values()) {
        const implemented = group.printings.filter((printing) => printing.status === 'implemented' || printing.status === 'verified');
        const candidates = group.printings.filter((printing) => statuses.includes(printing.status));
        if (candidates.length === 0) continue;

        const representative = chooseRepresentative(candidates);
        const entry = {
            oracle_id: group.identity.id,
            identity_source: group.identity.source,
            name: group.name,
            scryfall_id: representative.scryfall_id,
            status: representative.status,
            batch: representative.batch,
            mana_cost: group.card?.mana_cost ?? '',
            cmc: group.card?.cmc ?? null,
            type_line: group.card?.type_line ?? '',
            oracle_text: group.card?.oracle_text ?? '',
            keywords: group.card?.keywords ?? '',
            printings: group.printings.map((printing) => ({
                scryfall_id: printing.scryfall_id,
                status: printing.status,
                batch: printing.batch,
                library_id_present: libraryIds.has(printing.scryfall_id),
            })),
        };

        if (implemented.length > 0) {
            entry.classes = ['duplicate-of-implemented'];
            entry.duplicate_of = implemented.map((printing) => printing.scryfall_id);
        } else {
            entry.classes = classifyCard(group.card ?? { name: group.name }, classTable);
        }
        entries.push(entry);
    }
    entries.sort((a, b) => a.batch - b.batch || (a.scryfall_id < b.scryfall_id ? -1 : 1));
    return entries;
}

/** Keep the first `size` entries of shard `index` (1-based). */
export function shardEntries(entries, shard) {
    if (!shard) return entries;
    const size = Math.ceil(entries.length / shard.count);
    return entries.slice((shard.index - 1) * size, shard.index * size);
}

export function selectEntries(entries, { classes, limit = 0, shard = null } = {}) {
    let selected = entries;
    if (classes?.length) selected = selected.filter((entry) => entry.classes.some((name) => classes.includes(name)));
    selected = shardEntries(selected, shard);
    return limit > 0 ? selected.slice(0, limit) : selected;
}

function safeFileName(name) {
    return name.replace(/[^a-z0-9._-]+/gi, '-');
}

/** Write one JSON array per class plus an index; return the per-class counts. */
export function writePools(entries, outDir, { classes = null } = {}) {
    mkdirSync(outDir, { recursive: true });
    const classNames = classes?.length ? classes : [...new Set(entries.flatMap((entry) => entry.classes))].sort();
    const counts = {};
    for (const name of classNames) {
        const members = entries.filter((entry) => entry.classes.includes(name));
        counts[name] = members.length;
        writeFileSync(join(outDir, `${safeFileName(name)}.json`), `${JSON.stringify(members, null, 2)}\n`, 'utf8');
    }
    writeFileSync(join(outDir, '_index.json'), `${JSON.stringify({ entries: entries.length, classes: counts }, null, 2)}\n`, 'utf8');
    return counts;
}

export function parseArgs(argv) {
    const options = {
        statuses: ['pending', 'audited'],
        classes: null,
        limit: 0,
        shard: null,
        out: join(REPO_ROOT, 'database/card-rules/pools'),
        db: DEFAULT_DB_PATH,
        library: LIBRARY_DIR,
        coverage: COVERAGE_PATH,
        json: false,
        help: false,
    };

    for (const argument of argv) {
        if (argument === '--json') {
            options.json = true;
            continue;
        }
        if (argument === '--help' || argument === '-h') {
            options.help = true;
            continue;
        }
        const match = /^--([a-z-]+)=(.*)$/.exec(argument);
        if (!match) throw new Error(`Unknown argument: ${argument}`);
        const [, key, value] = match;
        if (key === 'status') {
            options.statuses = value.split(',').map((status) => status.trim().toLowerCase()).filter(Boolean);
            for (const status of options.statuses) {
                if (!STATUSES.includes(status)) throw new Error(`Unknown status: ${status}.`);
            }
        } else if (key === 'class') {
            options.classes = value.split(',').map((name) => name.trim()).filter(Boolean);
            for (const name of options.classes) {
                if (!CLASS_NAMES.includes(name)) throw new Error(`Unknown class: ${name}. Known classes: ${CLASS_NAMES.join(', ')}.`);
            }
        } else if (key === 'limit') {
            options.limit = Number.parseInt(value, 10);
            if (!Number.isFinite(options.limit) || options.limit < 0) throw new Error(`Invalid --limit: ${value}.`);
        } else if (key === 'shard') {
            options.shard = buildShard(value);
        } else if (key === 'out') {
            options.out = value;
        } else if (key === 'db') {
            options.db = value;
        } else if (key === 'library') {
            options.library = value;
        } else if (key === 'coverage') {
            options.coverage = value;
        } else {
            throw new Error(`Unknown option: --${key}`);
        }
    }
    return options;
}

export function runPool(options) {
    const coverage = readCoverage(options.coverage);
    const catalog = readCatalog(options.db);
    const groups = groupPrintings(coverage.rows, catalog);
    const libraryIds = loadLibraryIds(options.library);
    const allEntries = buildEntries(groups, { statuses: options.statuses, libraryIds });
    const selected = selectEntries(allEntries, options);
    const counts = writePools(selected, options.out, { classes: options.classes });
    return {
        rows: coverage.rows.length,
        groups: groups.size,
        entries: allEntries.length,
        selected: selected.length,
        counts,
        options,
    };
}

export function formatSummary(result) {
    const lines = [];
    lines.push(`Ledger rows: ${result.rows}`);
    lines.push(`Rules-identity groups: ${result.groups}`);
    lines.push(`Pool entries (statuses ${result.options.statuses.join(', ')}): ${result.entries}`);
    lines.push(`Selected: ${result.selected}`);
    if (result.options.shard) lines.push(`Shard: ${result.options.shard.index}/${result.options.shard.count}`);
    if (result.options.limit > 0) lines.push(`Limit: ${result.options.limit}`);
    lines.push('Class counts:');
    const names = Object.keys(result.counts).sort();
    if (names.length === 0) lines.push('  (none)');
    for (const name of names) lines.push(`  ${name}: ${result.counts[name]}`);
    lines.push(`Wrote pools to ${result.options.out}`);
    return lines.join('\n');
}

const USAGE = `Usage: node pool.mjs [options]

Options:
  --status=<a,b>     Ledger statuses to include (default: pending,audited)
  --class=<a,b>      Only emit these classes (default: every class present)
  --limit=N          Keep at most N entries after sharding
  --shard=i/n        Keep the i-th contiguous 1-based shard of n
  --out=<dir>        Output directory (default: database/card-rules/pools)
  --db=<path>        Catalog SQLite path (default: storage/app/database.sqlite)
  --coverage=<path>  Ledger path (default: database/card-rules/coverage.csv)
  --library=<dir>    Library directory used for id presence hints
  --json             Print the machine-readable summary only
  --help             Show this help`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const options = parseArgs(process.argv.slice(2));
        if (options.help) {
            console.log(USAGE);
        } else {
            const result = runPool(options);
            if (options.json) {
                console.log(JSON.stringify({ rows: result.rows, groups: result.groups, entries: result.entries, selected: result.selected, counts: result.counts }, null, 2));
            } else {
                console.log(formatSummary(result));
            }
        }
    } catch (error) {
        console.error(`pool: ${error.message}`);
        process.exitCode = 1;
    }
}
