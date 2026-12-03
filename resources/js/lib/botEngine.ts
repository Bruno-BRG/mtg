import type { Card, CardFinish } from '../types/mtg';
import { activateFixedMana } from './cardRules/fixed-mana';
import { getChosenManaOptions } from './cardRules/chosen-mana';
import { activateMana, getManaActivationAbilities, isManaActivationCard } from './cardRules/mana-activation';
import { entersTappedInfo, getManaCostTotal, parseManaCostDetailed, spendMana, type ParsedManaCost } from './mtgRules';
import type { ManaColor, ManaPool } from '../components/tabletop/ManaPoolBar';

/*
 * Deterministic bot opponents. Each bot owns a real shuffled library, hand,
 * graveyard, exile, command zone and battlefield. Cards are stored by name
 * (`key`) and resolved through a static catalog so the persisted table state
 * stays small.
 */

export type PhaseId = 'untap' | 'upkeep' | 'draw' | 'main1' | 'combat' | 'main2' | 'end';

export const YOU_ID = 'you';

export interface BotCardRef {
    uid: string;
    key: string;
}

export interface BotPermanent extends BotCardRef {
    tapped: boolean;
    sick: boolean;
    counters: number;
}

export interface OpponentState {
    id: string;
    name: string;
    avatarIcon: string;
    avatarColor: string;
    sleeveId: string;
    life: number;
    poison: number;
    commanderKey: string | null;
    commanderFinish: CardFinish;
    commanderCasts: number;
    /** Combat damage received from each commander, keyed by its controller's seat id. */
    commanderDamage: Record<string, number>;
    library: BotCardRef[];
    hand: BotCardRef[];
    graveyard: BotCardRef[];
    exile: BotCardRef[];
    command: BotCardRef[];
    battlefield: BotPermanent[];
    landPlayed: boolean;
    floatingMana?: ManaPool;
    lastAction?: string;
    eliminated?: boolean;
}

/** What the engine needs to know about the human seat. */
export interface HumanView {
    name: string;
    life: number;
    alive: boolean;
    creatures: Array<{ uid: string; card: Card; tapped: boolean; counters: number }>;
}

export type BotEvent =
    | { kind: 'damage_you'; amount: number; sourceId: string; commander: boolean }
    | { kind: 'remove_your_permanent'; uid: string; mode: 'destroy' | 'exile' };

export interface BotRules {
    commanderTaxStep: number;
    commanderDamageLethal: number;
}

export interface BotStepResult {
    opponents: OpponentState[];
    events: BotEvent[];
    logs: string[];
    next: PhaseId | 'pass';
}

type SpellEffect =
    | { kind: 'draw'; n: number }
    | { kind: 'ramp'; n: number }
    | { kind: 'removal'; mode: 'destroy' | 'exile' }
    | { kind: 'burn'; n: number };

function card(
    name: string,
    mana_cost: string,
    cmc: number,
    type_line: string,
    oracle_text: string,
    colors: string,
    rarity: string,
    scryfall_id = '',
    power: string | null = null,
    toughness: string | null = null,
): Card {
    return {
        id: 0,
        scryfall_id,
        name,
        mana_cost,
        cmc,
        type_line,
        oracle_text,
        flavor_text: null,
        colors,
        color_identity: colors,
        power,
        toughness,
        loyalty: null,
        rarity,
        set_code: 'BOT',
        set_name: 'ManaForge Arena Bot',
        collector_number: '',
        artist: '',
        keywords: '',
    };
}

const LANDS = {
    tower: card(
        'Command Tower',
        '',
        0,
        'Land',
        '{T}: Add one mana of any color in your commander’s color identity.',
        '',
        'common',
        '14019383-0327-404b-ab4d-c65c3fa8c50d',
    ),
    island: card(
        'Island',
        '',
        0,
        'Basic Land — Island',
        '({T}: Add {U}.)',
        '',
        'common',
        '17e2b637-72b1-4457-aaba-66d51107be4c',
    ),
    mountain: card(
        'Mountain',
        '',
        0,
        'Basic Land — Mountain',
        '({T}: Add {R}.)',
        '',
        'common',
        '279df7e2-2a3b-464a-a7df-e91da28e3a8c',
    ),
    forest: card(
        'Forest',
        '',
        0,
        'Basic Land — Forest',
        '({T}: Add {G}.)',
        '',
        'common',
        'b69adddd-3626-45ad-931e-d5500c06150b',
    ),
    swamp: card(
        'Swamp',
        '',
        0,
        'Basic Land — Swamp',
        '({T}: Add {B}.)',
        '',
        'common',
        '319bc1f0-ee42-44e5-b08b-735613ded2ba',
    ),
    plains: card(
        'Plains',
        '',
        0,
        'Basic Land — Plains',
        '({T}: Add {W}.)',
        '',
        'common',
        '4ef17ed4-a9b5-4b8e-b4cb-2ecb7e5898c3',
    ),
    steamVents: card(
        'Steam Vents',
        '',
        0,
        'Land — Island Mountain',
        '({T}: Add {U} or {R}.)\nAs this land enters, you may pay 2 life. If you don’t, it enters tapped.',
        '',
        'rare',
        'b8ebe3cf-7143-453a-b0ef-2f5bdaac3185',
    ),
    bloodCrypt: card(
        'Blood Crypt',
        '',
        0,
        'Land — Swamp Mountain',
        '({T}: Add {B} or {R}.)\nAs this land enters, you may pay 2 life. If you don’t, it enters tapped.',
        '',
        'rare',
        '5faba6c8-3463-47c1-ba01-09eb87fcb2d5',
    ),
    godless: card(
        'Godless Shrine',
        '',
        0,
        'Land — Plains Swamp',
        '({T}: Add {W} or {B}.)\nAs this land enters, you may pay 2 life. If you don’t, it enters tapped.',
        '',
        'rare',
        'c0dc04ff-7cd0-49f1-8247-0a7122284e73',
    ),
};

const ROCKS = {
    solRing: card(
        'Sol Ring',
        '{1}',
        1,
        'Artifact',
        '{T}: Add {C}{C}.',
        '',
        'uncommon',
        '46ca0b66-a000-4483-b916-f5b89e710244',
    ),
    signet: card(
        'Arcane Signet',
        '{2}',
        2,
        'Artifact',
        '{T}: Add one mana of any color in your commander’s color identity.',
        '',
        'common',
        '0539b83c-4459-41b5-a001-6ee5a11c959b',
    ),
    gruulSignet: card('Gruul Signet', '{2}', 2, 'Artifact', '{1}, {T}: Add {R}{G}.', '', 'common'),
    talismanOfImpulse: card(
        'Talisman of Impulse',
        '{2}',
        2,
        'Artifact',
        '{T}: Add {C}.\n{T}: Add {R} or {G}. This artifact deals 1 damage to you.',
        '',
        'uncommon',
    ),
};

interface SpellDef {
    card: Card;
    effect: SpellEffect;
}

const SPELLS: Record<string, SpellDef> = {
    Brainstorm: {
        card: card(
            'Brainstorm',
            '{U}',
            1,
            'Instant',
            'Draw three cards, then put two cards from your hand on top of your library.',
            'U',
            'common',
        ),
        effect: { kind: 'draw', n: 1 },
    },
    'Expressive Iteration': {
        card: card(
            'Expressive Iteration',
            '{U}{R}',
            2,
            'Sorcery',
            'Look at the top three cards of your library. Put one into your hand.',
            'U,R',
            'uncommon',
        ),
        effect: { kind: 'draw', n: 1 },
    },
    'Lightning Bolt': {
        card: card(
            'Lightning Bolt',
            '{R}',
            1,
            'Instant',
            'Lightning Bolt deals 3 damage to any target.',
            'R',
            'common',
        ),
        effect: { kind: 'burn', n: 3 },
    },
    'Chaos Warp': {
        card: card(
            'Chaos Warp',
            '{2}{R}',
            3,
            'Instant',
            'The owner of target permanent shuffles it into their library.',
            'R',
            'rare',
        ),
        effect: { kind: 'removal', mode: 'exile' },
    },
    Cultivate: {
        card: card(
            'Cultivate',
            '{2}{G}',
            3,
            'Sorcery',
            'Search your library for a basic land card and put it onto the battlefield tapped.',
            'G',
            'common',
        ),
        effect: { kind: 'ramp', n: 1 },
    },
    'Kodama’s Reach': {
        card: card(
            'Kodama’s Reach',
            '{2}{G}',
            3,
            'Sorcery',
            'Search your library for a basic land card and put it onto the battlefield tapped.',
            'G',
            'common',
        ),
        effect: { kind: 'ramp', n: 1 },
    },
    Harmonize: {
        card: card('Harmonize', '{2}{G}{G}', 4, 'Sorcery', 'Draw three cards.', 'G', 'uncommon'),
        effect: { kind: 'draw', n: 3 },
    },
    'Beast Within': {
        card: card('Beast Within', '{2}{G}', 3, 'Instant', 'Destroy target permanent.', 'G', 'uncommon'),
        effect: { kind: 'removal', mode: 'destroy' },
    },
    'Swords to Plowshares': {
        card: card('Swords to Plowshares', '{W}', 1, 'Instant', 'Exile target creature.', 'W', 'uncommon'),
        effect: { kind: 'removal', mode: 'exile' },
    },
    'Demonic Tutor': {
        card: card(
            'Demonic Tutor',
            '{1}{B}',
            2,
            'Sorcery',
            'Search your library for a card and put it into your hand.',
            'B',
            'uncommon',
        ),
        effect: { kind: 'draw', n: 1 },
    },
    'Anguished Unmaking': {
        card: card(
            'Anguished Unmaking',
            '{1}{W}{B}',
            3,
            'Instant',
            'Exile target nonland permanent. You lose 3 life.',
            'W,B',
            'rare',
        ),
        effect: { kind: 'removal', mode: 'exile' },
    },
    'Night’s Whisper': {
        card: card('Night’s Whisper', '{1}{B}', 2, 'Sorcery', 'You draw two cards and you lose 2 life.', 'B', 'common'),
        effect: { kind: 'draw', n: 2 },
    },
};

interface Blueprint {
    id: string;
    name: string;
    avatarIcon: string;
    avatarColor: string;
    sleeveId: string;
    commander: Card;
    commanderFinish: CardFinish;
    lands: Card[];
    creatures: Card[];
    spells: string[];
}

const BLUEPRINTS: Blueprint[] = [
    {
        id: 'bot-lyra',
        name: 'Lyra Izzet (Bot)',
        avatarIcon: 'bolt',
        avatarColor: '#a98543',
        sleeveId: 'nebula-aurora',
        commanderFinish: 'nebula',
        commander: card(
            'Niv-Mizzet, Parun',
            '{U}{U}{U}{R}{R}{R}',
            6,
            'Legendary Creature — Dragon Wizard',
            'Flying\nWhenever you draw a card, Niv-Mizzet, Parun deals 1 damage to any target.',
            'U,R',
            'rare',
            '86a5c13c-aae0-4271-9549-189d8b41c783',
            '5',
            '5',
        ),
        lands: [LANDS.island, LANDS.mountain, LANDS.steamVents, LANDS.tower],
        creatures: [
            card(
                'Goblin Electromancer',
                '{U}{R}',
                2,
                'Creature — Goblin Wizard',
                'Instant and sorcery spells you cast cost {1} less to cast.',
                'U,R',
                'common',
                'b3d8dd05-5d0b-406f-a59a-9066079fed26',
                '2',
                '2',
            ),
            card(
                'Guttersnipe',
                '{2}{R}',
                3,
                'Creature — Goblin Shaman',
                'Whenever you cast an instant or sorcery spell, Guttersnipe deals 2 damage to each opponent.',
                'R',
                'uncommon',
                '90907737-ad75-48f6-a350-87d4021d89f8',
                '2',
                '2',
            ),
            card(
                'Crackling Drake',
                '{U}{U}{R}{R}',
                4,
                'Creature — Drake',
                'Flying\nWhen Crackling Drake enters the battlefield, draw a card.',
                'U,R',
                'uncommon',
                '73957e3b-504d-4ac7-a69c-0b81cb9af402',
                '3',
                '4',
            ),
            card(
                'Archmage Emeritus',
                '{2}{U}{U}',
                4,
                'Creature — Human Wizard',
                'Magecraft — Whenever you cast or copy an instant or sorcery spell, draw a card.',
                'U',
                'rare',
                'c3dbdc3b-4855-48aa-b06d-a31166161eab',
                '2',
                '2',
            ),
        ],
        spells: ['Brainstorm', 'Expressive Iteration', 'Lightning Bolt', 'Chaos Warp'],
    },
    {
        id: 'bot-kaelen',
        name: 'Kaelen Verdant (Bot)',
        avatarIcon: 'leaf',
        avatarColor: '#6cc08f',
        sleeveId: 'emerald-runes',
        commanderFinish: 'foil',
        commander: card(
            'Selvala, Heart of the Wilds',
            '{1}{G}{G}',
            3,
            'Legendary Creature — Elf Scout',
            '{G}, {T}: Add X mana in any combination of colors, where X is the greatest power among creatures you control.',
            'G',
            'mythic',
            '7d711cb2-4f34-4792-90d7-2be5d329a347',
            '2',
            '3',
        ),
        lands: [LANDS.forest, LANDS.forest, LANDS.tower],
        creatures: [
            card(
                'Llanowar Elves',
                '{G}',
                1,
                'Creature — Elf Druid',
                '{T}: Add {G}.',
                'G',
                'common',
                '6a0b230b-d391-4998-a3f7-7b158a0ec2cd',
                '1',
                '1',
            ),
            card(
                'Eternal Witness',
                '{1}{G}{G}',
                3,
                'Creature — Human Shaman',
                'When Eternal Witness enters the battlefield, you may return target card from your graveyard to your hand.',
                'G',
                'uncommon',
                '39704000-65d3-4d39-849e-a3b617376bbc',
                '2',
                '1',
            ),
            card(
                'Beast Whisperer',
                '{2}{G}{G}',
                4,
                'Creature — Elf Druid',
                'Whenever you cast a creature spell, draw a card.',
                'G',
                'rare',
                'daf428bc-ce9b-4236-a9b9-5d067c338620',
                '2',
                '3',
            ),
            card(
                'Craterhoof Behemoth',
                '{5}{G}{G}{G}',
                8,
                'Creature — Beast',
                'Haste\nWhen Craterhoof Behemoth enters the battlefield, creatures you control gain trample and get +X/+X until end of turn.',
                'G',
                'mythic',
                'e8f4435a-8604-45b5-a537-dfdfcb922e16',
                '5',
                '5',
            ),
        ],
        spells: ['Cultivate', 'Kodama’s Reach', 'Harmonize', 'Beast Within'],
    },
    {
        id: 'bot-morgath',
        name: 'Morgath Crimson (Bot)',
        avatarIcon: 'skull',
        avatarColor: '#ef7b86',
        sleeveId: 'crimson-velvet',
        commanderFinish: 'gilded',
        commander: card(
            'Edgar Markov',
            '{3}{R}{W}{B}',
            6,
            'Legendary Creature — Vampire Knight',
            'First strike, haste\nWhenever Edgar Markov attacks, put a +1/+1 counter on each Vampire you control.',
            'W,B,R',
            'mythic',
            '8d94b8ec-ecda-43c8-a60e-1ba33e6a54a4',
            '4',
            '4',
        ),
        lands: [LANDS.swamp, LANDS.plains, LANDS.bloodCrypt, LANDS.godless, LANDS.tower],
        creatures: [
            card(
                'Blood Artist',
                '{1}{B}',
                2,
                'Creature — Vampire',
                'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.',
                'B',
                'uncommon',
                'b7f1c2fa-69f1-427a-9851-f2bb5349e906',
                '0',
                '1',
            ),
            card(
                'Vampire Nighthawk',
                '{1}{B}{B}',
                3,
                'Creature — Vampire Shaman',
                'Flying, deathtouch, lifelink',
                'B',
                'uncommon',
                '301ff69c-2590-45af-893b-7ac0285e450b',
                '2',
                '3',
            ),
            card(
                'Captivating Vampire',
                '{1}{B}{B}',
                3,
                'Creature — Vampire',
                'Other Vampire creatures you control get +1/+1.',
                'B',
                'rare',
                '1b825bd1-9cbc-45a8-bfbe-fc3e8fdc575e',
                '2',
                '2',
            ),
            card(
                'Vito, Thorn of the Dusk Rose',
                '{2}{B}',
                3,
                'Legendary Creature — Vampire Cleric',
                'Whenever you gain life, target opponent loses that much life.',
                'B',
                'rare',
                '0fe79ee4-c3f3-4a6b-a967-203ca3b70ee5',
                '1',
                '3',
            ),
        ],
        spells: ['Swords to Plowshares', 'Night’s Whisper', 'Demonic Tutor', 'Anguished Unmaking'],
    },
];

const CATALOG = new Map<string, Card>();
for (const c of [...Object.values(LANDS), ...Object.values(ROCKS)]) CATALOG.set(c.name, c);
for (const s of Object.values(SPELLS)) CATALOG.set(s.card.name, s.card);
for (const bp of BLUEPRINTS) {
    CATALOG.set(bp.commander.name, bp.commander);
    for (const c of bp.creatures) CATALOG.set(c.name, c);
}

const UNKNOWN_CARD = card('Unknown card', '', 0, 'Card', '', '', 'common');

export function botCard(key: string): Card {
    return CATALOG.get(key) ?? { ...UNKNOWN_CARD, name: key };
}

const isLand = (key: string) => botCard(key).type_line.toLowerCase().includes('land');
const isCreature = (key: string) => botCard(key).type_line.toLowerCase().includes('creature');
const hasKeyword = (key: string, kw: string) => botCard(key).oracle_text.toLowerCase().includes(kw.toLowerCase());

function statOf(value: string | null | undefined): number {
    const n = Number.parseInt(value ?? '', 10);
    return Number.isFinite(n) ? n : 0;
}

export function botPower(p: BotPermanent): number {
    return Math.max(0, statOf(botCard(p.key).power) + p.counters);
}

export function botToughness(p: BotPermanent): number {
    return statOf(botCard(p.key).toughness) + p.counters;
}

function seededRandom(seed: string): () => number {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return () => {
        h = (h + 0x6d2b79f5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function buildLibrary(bp: Blueprint, size: number, seed: string): BotCardRef[] {
    const keys: string[] = [ROCKS.solRing.name, ROCKS.signet.name];
    const landCount = Math.round(size * 0.38);
    for (let i = 0; i < landCount; i++) keys.push(bp.lands[i % bp.lands.length].name);
    let i = 0;
    while (keys.length < size) {
        keys.push(i % 5 < 3 ? bp.creatures[i % bp.creatures.length].name : bp.spells[i % bp.spells.length]);
        i++;
    }

    const rand = seededRandom(seed);
    for (let j = keys.length - 1; j > 0; j--) {
        const k = Math.floor(rand() * (j + 1));
        [keys[j], keys[k]] = [keys[k], keys[j]];
    }
    return keys.map((key, idx) => ({ uid: `${bp.id}-${idx}`, key }));
}

export function createInitialOpponents(format: string, startingLife: number, seed: string): OpponentState[] {
    const isCommander = ['commander', 'edh'].includes(format.toLowerCase());
    const count = isCommander ? 3 : 1;
    const deckSize = isCommander ? 99 : 60;

    return BLUEPRINTS.slice(0, count).map((bp) => {
        const library = buildLibrary(bp, deckSize, `${seed}:${bp.id}`);
        return {
            id: bp.id,
            name: bp.name,
            avatarIcon: bp.avatarIcon,
            avatarColor: bp.avatarColor,
            sleeveId: bp.sleeveId,
            life: startingLife,
            poison: 0,
            commanderKey: isCommander ? bp.commander.name : null,
            commanderFinish: bp.commanderFinish,
            commanderCasts: 0,
            commanderDamage: {},
            library: library.slice(7),
            hand: library.slice(0, 7),
            graveyard: [],
            exile: [],
            command: isCommander ? [{ uid: `${bp.id}-cmd`, key: bp.commander.name }] : [],
            battlefield: [],
            landPlayed: false,
            lastAction: 'Kept opening hand.',
        };
    });
}

/** Older saved tables stored a simplified opponent shape; those get a fresh bot pod. */
export function isEngineOpponent(value: unknown): value is OpponentState {
    const v = value as Partial<OpponentState> | null;
    return Boolean(v && Array.isArray(v.library) && Array.isArray(v.battlefield) && Array.isArray(v.hand));
}

export function isOut(opp: OpponentState, rules: BotRules): boolean {
    if (opp.life <= 0 || opp.poison >= 10) return true;
    if (rules.commanderDamageLethal > 0) {
        return Object.values(opp.commanderDamage).some((d) => d >= rules.commanderDamageLethal);
    }
    return false;
}

const MANA_COLORS: readonly ManaColor[] = ['W', 'U', 'B', 'R', 'G', 'C'];
const EMPTY_POOL: ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

function commanderIdentity(opp: OpponentState): string {
    return opp.commanderKey ? botCard(opp.commanderKey).color_identity : '';
}
export function getBotLandManaColors(key: string, opp: OpponentState): ManaColor[] {
    if (!isLand(key)) return [];
    if (key === LANDS.tower.name)
        return MANA_COLORS.filter((color) => color !== 'C' && commanderIdentity(opp).includes(color));
    const colors = botCard(key).oracle_text.match(/{T}: Add ((?:{[WUBRGC]})(?: or {[WUBRGC]})*)/i)?.[1];
    return MANA_COLORS.filter((color) => colors?.includes(`{${color}}`));
}
function productionOptions(p: BotPermanent, opp: OpponentState): Partial<ManaPool>[] {
    if (p.tapped) return [];
    const card = botCard(p.key);
    const fixed = activateFixedMana(card, { tapped: p.tapped, enteredTurn: p.sick ? 1 : 0, currentTurn: 1 });
    if (fixed.ok) return [fixed.mana];
    if (isLand(p.key)) return getBotLandManaColors(p.key, opp).map((color) => ({ [color]: 1 }));
    if (p.sick) return [];
    return getChosenManaOptions(card, { commanderColorIdentity: commanderIdentity(opp) }).map((color) => ({
        [color]: 1,
    }));
}

const totalMana = (mana: Partial<ManaPool>) => MANA_COLORS.reduce((sum, color) => sum + (mana[color] ?? 0), 0);
const addMana = (pool: ManaPool, added: Partial<ManaPool>): ManaPool => {
    const next = { ...pool };
    for (const color of MANA_COLORS) next[color] += added[color] ?? 0;
    return next;
};

function currentPool(opp: OpponentState): ManaPool {
    // Older saves stored a scalar; its color can't be recovered safely.
    return typeof opp.floatingMana === 'object' && opp.floatingMana ? opp.floatingMana : EMPTY_POOL;
}

export function availableMana(opp: OpponentState): number {
    return opp.battlefield.reduce(
        (sum, p) =>
            sum +
            (!p.tapped && isManaActivationCard(botCard(p.key))
                ? 1
                : Math.max(0, ...productionOptions(p, opp).map(totalMana))),
        totalMana(currentPool(opp)),
    );
}

function payMana(
    opp: OpponentState,
    cost: ParsedManaCost,
): Pick<OpponentState, 'battlefield' | 'floatingMana' | 'life'> | null {
    const requiredColors = new Set<ManaColor>(MANA_COLORS.filter((color) => cost.colored[color] > 0));
    for (const pair of cost.hybrid) for (const color of pair) requiredColors.add(color);
    const contributesColor = (option: Partial<ManaPool>) =>
        [...requiredColors].some((color) => (option[color] ?? 0) > 0);
    // Generic costs and costed sources (Gruul Signet) can use mana of any color, so colorless sources matter too.
    const needsFuel =
        cost.generic > 0 ||
        opp.battlefield.some(
            (p) => !p.tapped && getManaActivationAbilities(botCard(p.key)).some((a) => a.genericCost > 0),
        );
    const sources = opp.battlefield
        .map((p, index) => {
            const card = botCard(p.key);
            const filtered = !p.tapped && isManaActivationCard(card) ? card : null;
            return { index, filtered, options: filtered ? filteredBound(card) : productionOptions(p, opp) };
        })
        .filter(
            ({ options, filtered }) => options.length > 0 && (needsFuel || filtered || options.some(contributesColor)),
        )
        .sort(
            (a, b) =>
                Number(Boolean(a.filtered)) - Number(Boolean(b.filtered)) ||
                Number(b.options.some(contributesColor)) - Number(a.options.some(contributesColor)) ||
                a.options.length - b.options.length,
        );
    const suffix = Array.from({ length: sources.length + 1 }, () => ({ ...EMPTY_POOL }));
    const suffixTotal = Array<number>(sources.length + 1).fill(0);
    for (let i = sources.length - 1; i >= 0; i--) {
        const { options } = sources[i];
        suffixTotal[i] = suffixTotal[i + 1] + Math.max(...options.map(totalMana));
        suffix[i] = { ...suffix[i + 1] };
        for (const color of MANA_COLORS) suffix[i][color] += Math.max(...options.map((option) => option[color] ?? 0));
    }
    const required = getManaCostTotal(cost);
    const failed = new Set<string>();
    const tapped = new Set<number>();
    let life = 0;
    const search = (i: number, pool: ManaPool): ManaPool | null => {
        if (totalMana(pool) + suffixTotal[i] < required || !spendMana(addMana(pool, suffix[i]), cost)) return null;
        const payment = spendMana(pool, cost);
        if (payment) return payment;
        if (i === sources.length) return null;
        const key = [i, life, ...MANA_COLORS.map((color) => pool[color])].join(',');
        if (failed.has(key)) return null;
        const source = sources[i];
        tapped.add(source.index);
        if (source.filtered) {
            for (const activation of filteredActivations(source.filtered, pool)) {
                if (opp.life - life - activation.life < 2) continue;
                life += activation.life;
                const next = search(i + 1, activation.pool);
                if (next) return next;
                life -= activation.life;
            }
        } else {
            for (const option of source.options) {
                const next = search(i + 1, addMana(pool, option));
                if (next) return next;
            }
        }
        tapped.delete(source.index);
        const next = search(i + 1, pool);
        if (next) return next;
        failed.add(key);
        return null;
    };
    const floatingMana = search(0, currentPool(opp));
    if (!floatingMana) return null;
    return {
        battlefield: opp.battlefield.map((p, index) => (tapped.has(index) ? { ...p, tapped: true } : p)),
        floatingMana,
        life: opp.life - life,
    };
}

/** Upper bound on what a filtered source adds, ignoring its cost; real payment goes through `filteredActivations`. */
function filteredBound(card: Card): Partial<ManaPool>[] {
    return getManaActivationAbilities(card).flatMap((ability) => {
        const fixed = Object.fromEntries(ability.fixedMana.map((color) => [color, 1])) as Partial<ManaPool>;
        return ability.choiceMana.length > 0
            ? ability.choiceMana.map((color) => ({ ...fixed, [color]: (fixed[color] ?? 0) + 1 }))
            : [fixed];
    });
}

function filteredActivations(card: Card, pool: ManaPool): { pool: ManaPool; life: number }[] {
    return getManaActivationAbilities(card).flatMap((ability) =>
        (ability.choiceMana.length > 0 ? ability.choiceMana : [undefined]).flatMap((choice) => {
            const result = activateMana(card, { abilityId: ability.id, choice }, { tapped: false, manaPool: pool });
            if (!result.ok) return [];
            const lost = result.effects.find((effect) => effect.kind === 'lose-life');
            return [{ pool: result.nextState.manaPool, life: lost?.kind === 'lose-life' ? lost.amount : 0 }];
        }),
    );
}

function drawCards(opp: OpponentState, n: number): OpponentState {
    const drawn = opp.library.slice(0, n);
    return { ...opp, library: opp.library.slice(n), hand: [...opp.hand, ...drawn] };
}

/** Puts a creature that left the battlefield where it belongs: commanders return to the command zone. */
function sendFromBattlefield(opp: OpponentState, uid: string, mode: 'destroy' | 'exile'): OpponentState {
    const perm = opp.battlefield.find((p) => p.uid === uid);
    if (!perm) return opp;
    const ref = { uid: perm.uid, key: perm.key };
    const battlefield = opp.battlefield.filter((p) => p.uid !== uid);
    if (perm.key === opp.commanderKey) return { ...opp, battlefield, command: [...opp.command, ref] };
    return mode === 'exile'
        ? { ...opp, battlefield, exile: [ref, ...opp.exile] }
        : { ...opp, battlefield, graveyard: [ref, ...opp.graveyard] };
}

interface CastOption {
    ref: BotCardRef;
    cost: number;
    fromCommand: boolean;
}

interface Threat {
    seat: string;
    uid: string;
    power: number;
    name: string;
}

function threatsFor(selfId: string, opps: OpponentState[], human: HumanView): Threat[] {
    const threats: Threat[] = [];
    if (human.alive) {
        for (const c of human.creatures) {
            threats.push({
                seat: YOU_ID,
                uid: c.uid,
                power: Math.max(0, statOf(c.card.power) + c.counters),
                name: c.card.name,
            });
        }
    }
    for (const o of opps) {
        if (o.id === selfId || o.eliminated) continue;
        for (const p of o.battlefield) {
            if (isCreature(p.key)) threats.push({ seat: o.id, uid: p.uid, power: botPower(p), name: p.key });
        }
    }
    return threats.sort((a, b) => b.power - a.power);
}

function lowestLifeTarget(
    selfId: string,
    opps: OpponentState[],
    human: HumanView,
): { id: string; name: string; life: number } | null {
    const seats = [
        ...(human.alive ? [{ id: YOU_ID, name: human.name, life: human.life }] : []),
        ...opps.filter((o) => o.id !== selfId && !o.eliminated).map((o) => ({ id: o.id, name: o.name, life: o.life })),
    ];
    if (seats.length === 0) return null;
    return seats.reduce((best, s) => (s.life < best.life ? s : best));
}

function castOptions(opp: OpponentState, rules: BotRules): CastOption[] {
    const fromHand = opp.hand
        .filter((ref) => !isLand(ref.key))
        .map((ref) => ({ ref, cost: botCard(ref.key).cmc, fromCommand: false }));
    const fromCommand = opp.command.map((ref) => ({
        ref,
        cost: botCard(ref.key).cmc + opp.commanderCasts * rules.commanderTaxStep,
        fromCommand: true,
    }));
    return [...fromHand, ...fromCommand].sort((a, b) => a.cost - b.cost);
}

function replaceSeat(opps: OpponentState[], next: OpponentState): OpponentState[] {
    return opps.map((o) => (o.id === next.id ? next : o));
}

function tryMainAction(
    opps: OpponentState[],
    idx: number,
    human: HumanView,
    rules: BotRules,
    turn: number,
): { opponents: OpponentState[]; events: BotEvent[]; logs: string[] } | null {
    let me = opps[idx];

    if (!me.landPlayed) {
        const land = me.hand.find((ref) => isLand(ref.key));
        if (land) {
            const { entersTapped } = entersTappedInfo(botCard(land.key));
            me = {
                ...me,
                landPlayed: true,
                hand: me.hand.filter((r) => r.uid !== land.uid),
                battlefield: [...me.battlefield, { ...land, tapped: entersTapped, sick: false, counters: 0 }],
                lastAction: `Played ${land.key}${entersTapped ? ' tapped' : ''}.`,
            };
            return {
                opponents: replaceSeat(opps, me),
                events: [],
                logs: [`${me.name} played ${land.key}${entersTapped ? ' tapped' : ''}.`],
            };
        }
    }

    const mana = availableMana(me);
    const threats = threatsFor(me.id, opps, human);

    for (const option of castOptions(me, rules)) {
        if (option.cost > mana) break;
        const spell = SPELLS[option.ref.key];
        if (spell?.effect.kind === 'removal' && threats.length === 0) continue;
        if (spell?.effect.kind === 'ramp' && !me.library.some((r) => isLand(r.key))) continue;

        const manaCost = botCard(option.ref.key).mana_cost;
        if (!manaCost) continue;
        const payment = payMana(
            me,
            parseManaCostDetailed(manaCost, option.fromCommand ? me.commanderCasts * rules.commanderTaxStep : 0),
        );
        if (!payment) continue;
        const events: BotEvent[] = [];
        const logs: string[] = [];
        let others = opps;
        me = {
            ...me,
            ...payment,
            hand: option.fromCommand ? me.hand : me.hand.filter((r) => r.uid !== option.ref.uid),
            command: option.fromCommand ? me.command.filter((r) => r.uid !== option.ref.uid) : me.command,
            commanderCasts: option.fromCommand ? me.commanderCasts + 1 : me.commanderCasts,
        };

        if (!spell) {
            const sick = isCreature(option.ref.key) && !hasKeyword(option.ref.key, 'haste');
            me = { ...me, battlefield: [...me.battlefield, { ...option.ref, tapped: false, sick, counters: 0 }] };
            const label = option.fromCommand ? `cast their commander ${option.ref.key}` : `cast ${option.ref.key}`;
            logs.push(`${me.name} ${label} (${option.cost} mana).`);
            me.lastAction = `${label.charAt(0).toUpperCase()}${label.slice(1)}.`;

            if (option.ref.key === 'Crackling Drake') me = drawCards(me, 1);
            if (option.ref.key === 'Eternal Witness') {
                const back = me.graveyard.find((r) => !isLand(r.key));
                if (back) {
                    me = { ...me, graveyard: me.graveyard.filter((r) => r.uid !== back.uid), hand: [...me.hand, back] };
                    logs.push(`${me.name} returned ${back.key} to hand.`);
                }
            }
            return { opponents: replaceSeat(others, me), events, logs };
        }

        const ref = option.ref;
        me = { ...me, graveyard: [ref, ...me.graveyard], lastAction: `Cast ${ref.key}.` };
        const effect = spell.effect;
        if (effect.kind === 'draw') {
            me = drawCards(me, effect.n);
            if (ref.key === 'Night’s Whisper') me = { ...me, life: me.life - 2 };
            logs.push(`${me.name} cast ${ref.key} and drew ${effect.n}.`);
        } else if (effect.kind === 'ramp') {
            const land = me.library.find((r) => isLand(r.key));
            if (land) {
                me = {
                    ...me,
                    library: me.library.filter((r) => r.uid !== land.uid),
                    battlefield: [...me.battlefield, { ...land, tapped: true, sick: false, counters: 0 }],
                };
            }
            logs.push(`${me.name} cast ${ref.key}, fetching ${land?.key ?? 'nothing'}.`);
        } else if (effect.kind === 'burn') {
            const target = lowestLifeTarget(me.id, others, human);
            if (target?.id === YOU_ID) {
                events.push({ kind: 'damage_you', amount: effect.n, sourceId: me.id, commander: false });
            } else if (target) {
                others = others.map((o) => (o.id === target.id ? { ...o, life: o.life - effect.n } : o));
            }
            logs.push(`${me.name} cast ${ref.key} for ${effect.n} at ${target?.name ?? 'nobody'}.`);
        } else {
            const target = threats[0];
            if (target.seat === YOU_ID) {
                events.push({ kind: 'remove_your_permanent', uid: target.uid, mode: effect.mode });
            } else {
                others = others.map((o) =>
                    o.id === target.seat ? sendFromBattlefield(o, target.uid, effect.mode) : o,
                );
            }
            if (ref.key === 'Anguished Unmaking') me = { ...me, life: me.life - 3 };
            logs.push(`${me.name} cast ${ref.key} on ${target.name}${target.seat === YOU_ID ? ' (yours)' : ''}.`);
        }
        void turn;
        return { opponents: replaceSeat(others, me), events, logs };
    }

    return null;
}

/** Blocks the bot makes against a set of attackers: only blocks it survives, or chumps when the hit is lethal. */
export interface IncomingAttacker {
    uid: string;
    name: string;
    power: number;
    toughness: number;
    commander: boolean;
    lifelink: boolean;
}

export interface DefenseResult {
    defender: OpponentState;
    deadAttackers: string[];
    damageDealt: number;
    lifelinkGain: number;
    logs: string[];
}

export function defendAgainst(
    defender: OpponentState,
    attackers: IncomingAttacker[],
    attackerSeatId: string,
    rules: BotRules,
): DefenseResult {
    const logs: string[] = [];
    const deadAttackers: string[] = [];
    const usedBlockers = new Set<string>();
    let next = defender;
    let damageDealt = 0;
    let lifelinkGain = 0;
    const totalIncoming = attackers.reduce((s, a) => s + a.power, 0);

    for (const atk of [...attackers].sort((a, b) => b.power - a.power)) {
        const candidates = next.battlefield.filter((p) => isCreature(p.key) && !p.tapped && !usedBlockers.has(p.uid));
        const safe = candidates.filter((p) => botToughness(p) > atk.power).sort((a, b) => botPower(b) - botPower(a))[0];
        const chump = totalIncoming >= next.life ? candidates.sort((a, b) => botPower(a) - botPower(b))[0] : undefined;
        const blocker = safe ?? chump;

        if (!blocker) {
            damageDealt += atk.power;
            if (atk.lifelink) lifelinkGain += atk.power;
            next = { ...next, life: next.life - atk.power };
            if (atk.commander && atk.power > 0) {
                next = {
                    ...next,
                    commanderDamage: {
                        ...next.commanderDamage,
                        [attackerSeatId]: (next.commanderDamage[attackerSeatId] ?? 0) + atk.power,
                    },
                };
            }
            continue;
        }

        usedBlockers.add(blocker.uid);
        const blockerDies = atk.power >= botToughness(blocker);
        const attackerDies = botPower(blocker) >= atk.toughness || hasKeyword(blocker.key, 'deathtouch');
        if (atk.lifelink) lifelinkGain += atk.power;
        if (blockerDies) next = sendFromBattlefield(next, blocker.uid, 'destroy');
        if (attackerDies) deadAttackers.push(atk.uid);
        logs.push(
            `${defender.name} blocked ${atk.name} with ${blocker.key}${blockerDies ? ' (blocker died)' : ''}${attackerDies ? ` — ${atk.name} died` : ''}.`,
        );
    }

    if (isOut(next, rules)) next = { ...next, eliminated: true };
    return { defender: next, deadAttackers, damageDealt, lifelinkGain, logs };
}

function runCombat(opps: OpponentState[], idx: number, human: HumanView, rules: BotRules) {
    let me = opps[idx];
    const target = lowestLifeTarget(me.id, opps, human);
    const events: BotEvent[] = [];
    const logs: string[] = [];
    if (!target) return { opponents: opps, events, logs };

    const defenderBlockers =
        target.id === YOU_ID
            ? human.creatures.filter((c) => !c.tapped).map((c) => statOf(c.card.power) + c.counters)
            : (opps.find((o) => o.id === target.id)?.battlefield ?? [])
                  .filter((p) => isCreature(p.key) && !p.tapped)
                  .map(botPower);
    const biggestBlocker = defenderBlockers.length > 0 ? Math.max(...defenderBlockers) : 0;

    const attackers = me.battlefield.filter(
        (p) =>
            isCreature(p.key) &&
            !p.tapped &&
            !p.sick &&
            botPower(p) > 0 &&
            (defenderBlockers.length === 0 || botToughness(p) > biggestBlocker || hasKeyword(p.key, 'flying')),
    );

    if (attackers.length === 0) {
        logs.push(`${me.name} doesn't attack.`);
        return { opponents: opps, events, logs };
    }

    const attackerUids = new Set(attackers.map((a) => a.uid));
    me = { ...me, battlefield: me.battlefield.map((p) => (attackerUids.has(p.uid) ? { ...p, tapped: true } : p)) };

    const incoming: IncomingAttacker[] = attackers.map((p) => ({
        uid: p.uid,
        name: p.key,
        power: botPower(p),
        toughness: botToughness(p),
        commander: p.key === me.commanderKey,
        lifelink: hasKeyword(p.key, 'lifelink'),
    }));
    const names = incoming.map((a) => `${a.name} (${a.power})`).join(', ');

    let others = opps;
    if (target.id === YOU_ID) {
        let total = 0;
        let lifelink = 0;
        for (const a of incoming) {
            total += a.power;
            if (a.lifelink) lifelink += a.power;
            events.push({ kind: 'damage_you', amount: a.power, sourceId: me.id, commander: a.commander });
        }
        me = { ...me, life: me.life + lifelink };
        logs.push(`${me.name} attacks you with ${names} — ${total} damage.`);
    } else {
        const defender = opps.find((o) => o.id === target.id)!;
        const res = defendAgainst(defender, incoming, me.id, rules);
        others = replaceSeat(others, res.defender);
        for (const uid of res.deadAttackers) me = sendFromBattlefield(me, uid, 'destroy');
        me = { ...me, life: me.life + res.lifelinkGain };
        logs.push(`${me.name} attacks ${defender.name} with ${names} — ${res.damageDealt} damage.`, ...res.logs);
    }

    me = { ...me, lastAction: `Attacked ${target.name}.` };
    return { opponents: replaceSeat(others, me), events, logs };
}

/** Runs one visible step of a bot's turn. Call repeatedly with the returned phase until it says 'pass'. */
export function runBotStep(
    opponents: OpponentState[],
    botId: string,
    phase: PhaseId,
    human: HumanView,
    rules: BotRules,
    turn: number,
): BotStepResult {
    const idx = opponents.findIndex((o) => o.id === botId);
    const me = idx >= 0 ? opponents[idx] : null;
    if (!me || me.eliminated) return { opponents, events: [], logs: [], next: 'pass' };

    const update = (next: OpponentState, logs: string[], nextPhase: PhaseId | 'pass'): BotStepResult => ({
        opponents: replaceSeat(opponents, next),
        events: [],
        logs,
        next: nextPhase,
    });

    switch (phase) {
        case 'untap':
            return update(
                {
                    ...me,
                    landPlayed: false,
                    floatingMana: EMPTY_POOL,
                    battlefield: me.battlefield.map((p) => ({ ...p, tapped: false, sick: false })),
                },
                [],
                'upkeep',
            );
        case 'upkeep':
            return update(me, [], 'draw');
        case 'draw': {
            if (me.library.length === 0) {
                return update(
                    { ...me, eliminated: true, lastAction: 'Drew from an empty library.' },
                    [`${me.name} can't draw and loses.`],
                    'pass',
                );
            }
            return update(drawCards(me, 1), [], 'main1');
        }
        case 'main1':
        case 'main2': {
            const action = tryMainAction(opponents, idx, human, rules, turn);
            if (action) return { ...action, opponents: markEliminations(action.opponents, rules), next: phase };
            return update({ ...me, floatingMana: EMPTY_POOL }, [], phase === 'main1' ? 'combat' : 'end');
        }
        case 'combat': {
            const res = runCombat(opponents, idx, human, rules);
            return { ...res, opponents: markEliminations(res.opponents, rules), next: 'main2' };
        }
        case 'end': {
            let next = me;
            const logs: string[] = [];
            if (next.hand.length > 7) {
                const sorted = [...next.hand].sort((a, b) => botCard(b.key).cmc - botCard(a.key).cmc);
                const discard = sorted.slice(0, next.hand.length - 7);
                const ids = new Set(discard.map((d) => d.uid));
                next = {
                    ...next,
                    hand: next.hand.filter((r) => !ids.has(r.uid)),
                    graveyard: [...discard, ...next.graveyard],
                };
                logs.push(`${me.name} discarded ${discard.length} card(s) to hand size.`);
            }
            logs.push(`${me.name} passes the turn.`);
            return update(next, logs, 'pass');
        }
    }
}

function markEliminations(opps: OpponentState[], rules: BotRules): OpponentState[] {
    return opps.map((o) =>
        !o.eliminated && isOut(o, rules) ? { ...o, eliminated: true, lastAction: 'Eliminated.' } : o,
    );
}

export function eliminateIfOut(opps: OpponentState[], rules: BotRules): OpponentState[] {
    return markEliminations(opps, rules);
}

export { sendFromBattlefield };
