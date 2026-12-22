import { cardName, knownRules, printedRule } from './cardWords';

/** One text of the server and its translation; see locales/pt-BR-server.ts for the {parameters}. */
interface Pattern {
    match: RegExp;
    names: string[];
    translation: string;
}

const PARAMETER = /\{([#$]?)(\w+)\}/g;
/** Labels of an answer whose part after " · " is the card's rules text or mana cost, not a sentence of the app. */
const RULES_FOLLOW = /^(Cast|Activate|Play|Tap|Put|Undo) |: | - |\(/;
/** What a parameter takes, by its name: a player's name or a zone never runs over a sentence of rules text. */
const VALUES: Record<string, string> = {
    player: '((?!(?:Whenever|When|If|You may|Each|Target) )[^.:?()\\[\\]\\n]{1,40}?)',
    zone: '([\\w ]{1,20})',
    pile: '([a-z ]{1,20})',
    number: '(\\w+)',
    // One permanent or spell by its name, never "target creature" or "Equipped creature".
    named: '((?!(?:Target|Each|All|Another|Equipped|Enchanted|Creatures) )[A-Z][^.:]*?)',
};
/** The start of an ability, which is no card's name. */
const SENTENCE = /^(When|Whenever|If|At the|As long as) /;
const CACHE_LIMIT = 4000;

const exact = new Map<string, string>();
let patterns: Pattern[] = [];
const cache = new Map<string, string>();
let cachedRules = 0;

/** Called once, before the app loads, with the texts of the page's language. */
export function setServerTexts(texts: [string, string][]): void {
    exact.clear();
    cache.clear();
    patterns = [];
    for (const [english, translation] of texts) {
        if (!/\{[#$]?\w+\}/.test(english)) {
            if (!exact.has(english)) exact.set(english, translation);
            continue;
        }
        const names: string[] = [];
        let source = '';
        let from = 0;
        for (const parameter of english.matchAll(PARAMETER)) {
            source += escape(english.slice(from, parameter.index));
            source += parameter[1] === '#' ? '([\\d.,–-]+)' : (VALUES[parameter[2]] ?? '(.+?)');
            names.push(parameter[1] + parameter[2]);
            from = parameter.index + parameter[0].length;
        }
        source += escape(english.slice(from));
        patterns.push({ match: new RegExp(`^${source}$`, 's'), names, translation });
    }
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A text the server wrote (a question, an answer, a log line, a note, an error) in the page's language, with the
 * names of the cards in it. A text the page has no translation for is shown as it came.
 */
export function serverText(text: string): string {
    if (exact.size === 0 || !text) return text;
    if (cachedRules !== knownRules()) {
        cachedRules = knownRules();
        cache.clear();
    }
    const known = cache.get(text);
    if (known !== undefined) return known;
    // The log gathers the blocks of a combat in one entry, a line each.
    const translated = text.split('\n').map(translateParts).join('\n');
    if (cache.size >= CACHE_LIMIT) cache.clear();
    cache.set(text, translated);
    return translated;
}

function translateParts(text: string): string {
    const parts = text.trimEnd().split(' · ');
    if (parts.length === 1) return translate(parts[0], 0) ?? text;
    const rules = RULES_FOLLOW.test(parts[0]);
    return parts
        .map((part, index) =>
            index > 0 && rules ? (exact.get(part) ?? rule(part) ?? part) : (translate(part, 0) ?? part),
        )
        .join(' · ');
}

/** The translation, or null when nothing fits. A parameter that is a text itself is translated too, a few deep. */
function translate(text: string, depth: number): string | null {
    const whole = exact.get(text);
    if (whole !== undefined) return whole;
    const printed = rule(text);
    if (printed !== null) return printed;
    if (depth > 3) return null;
    for (const { match, names, translation } of patterns) {
        const found = match.exec(text);
        if (!found || names.some((name, index) => name === '$card' && SENTENCE.test(found[index + 1]))) continue;
        const values = new Map<string, string>();
        names.forEach((name, index) => {
            const value = found[index + 1];
            const said = name.startsWith('$') ? inner(value, depth + 1) : value;
            values.set(name, name === '$cards' ? said.replace(/ and (?!.* and )/, ' e ') : said);
        });
        return translation.replace(/\{([#$]?\w+)\}/g, (kept, name: string) => values.get(name) ?? kept);
    }
    return null;
}

/** An ability as the card prints it, with the targets the engine names after it. */
function rule(text: string): string | null {
    const printed = printedRule(text);
    if (printed === null) return null;
    const target = /\(Targeting: \[*(.+?)\]*\)/.exec(text)?.[1];
    return target && !target.startsWith(']')
        ? `${printed} (${exact.get('target') ?? 'target'}: ${inner(target, 1)})`
        : printed;
}

/** A card's name, a list of them, a text of its own, or what a spell did, a sentence each. */
function inner(value: string, depth: number): string {
    const whole = listOfCards(value) ?? translate(value, depth);
    if (whole !== null) return whole;
    const sentences = value.split(/(?<=\.) (?=[A-Z])/);
    return sentences.length === 1
        ? value
        : sentences.map((sentence) => translate(sentence, depth) ?? sentence).join(' ');
}

/**
 * "Krenko, Mob Boss, Forest and Opt" with each name translated, the longest names first, since a name may hold a
 * comma. Null when no part is a card with a translation.
 */
function listOfCards(value: string): string | null {
    const whole = named(value);
    if (whole !== null) return whole;
    const pieces = value.split(/(, | and )/);
    if (pieces.length === 1) return null;
    let out = '';
    let any = false;
    let at = 0;
    while (at < pieces.length) {
        let end = pieces.length;
        let name: string | null = null;
        for (; end > at; end -= 2) {
            name = named(pieces.slice(at, end).join(''));
            if (name !== null) break;
        }
        if (name === null) {
            name = pieces[at];
            end = at + 1;
        } else {
            any = true;
        }
        out += name;
        if (end < pieces.length) out += pieces[end] === ' and ' ? ' e ' : pieces[end];
        at = end + 1;
    }
    return any ? out : null;
}

function named(value: string): string | null {
    const [, name, id] = /^(.*?)( \(\d+\)| #\d+)?$/s.exec(value) ?? [];
    const translated = name ? cardName(name) : value;
    return translated === name ? null : `${translated}${id ?? ''}`;
}
