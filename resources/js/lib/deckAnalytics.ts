import { useEffect, useSyncExternalStore } from 'react';
import type { Card, DeckCardWithCard } from '../types/mtg';
import { isLandType } from './cardType';
import { t } from './i18n';

export type ManaColor = 'W' | 'U' | 'B' | 'R' | 'G' | 'C';

export type DeckRole = 'lands' | 'ramp' | 'draw' | 'removal' | 'wipes' | 'tutors' | 'counters';

export type HealthSeverity = 'ok' | 'warn' | 'critical';

export type BracketNumber = 1 | 2 | 3 | 4 | 5;
export type BracketRoman = 'I' | 'II' | 'III' | 'IV' | 'V';

export interface ComboDefinition {
    name: string;
    cards: string[];
    description: string;
}

export interface DetectedCombo {
    combo: ComboDefinition;
    presentCards: string[];
    missingCards: string[];
}

export interface RoleGauge {
    role: DeckRole;
    label: string;
    count: number;
    minTarget: number;
    maxTarget: number;
    status: HealthSeverity;
    description: string;
}

export interface TuningTip {
    severity: HealthSeverity;
    title: string;
    detail: string;
}

export interface OpeningHandStats {
    librarySize: number;
    landCount: number;
    earlyPlayCount: number;
    prob2PlusLands: number;
    prob3PlusLands: number;
    probEarlyPlayT2: number;
}

export interface DeckAnalyticsResult {
    totalCards: number;
    libraryCards: number;
    isCommanderFormat: boolean;
    averageCmc: number;
    bracket: BracketNumber;
    bracketRoman: BracketRoman;
    bracketLabel: string;
    playsLike: string;
    score: number;
    reasons: string[];
    gameChangers: string[];
    fastMana: string[];
    massLandDenial: string[];
    extraTurns: string[];
    roleCounts: Record<DeckRole, number>;
    roleGauges: RoleGauge[];
    cardRoles: Record<number, DeckRole[]>;
    pipCounts: Record<ManaColor, number>;
    totalPips: number;
    openingHand: OpeningHandStats;
    completeCombos: DetectedCombo[];
    nearCombos: DetectedCombo[];
    tuningTips: TuningTip[];
}

/** Wizards’ official Game Changers (the Scryfall is:game-changer tag). Mirrored in DeckPower.java. */
export const GAME_CHANGERS: readonly string[] = [
    'Ad Nauseam',
    'Ancient Tomb',
    'Aura Shards',
    'Biorhythm',
    "Bolas's Citadel",
    'Braids, Cabal Minion',
    'Chrome Mox',
    'Coalition Victory',
    'Consecrated Sphinx',
    'Crop Rotation',
    'Cyclonic Rift',
    'Demonic Tutor',
    'Drannith Magistrate',
    'Enlightened Tutor',
    'Farewell',
    'Field of the Dead',
    'Fierce Guardianship',
    'Force of Will',
    "Gaea's Cradle",
    'Gamble',
    'Gifts Ungiven',
    'Glacial Chasm',
    'Grand Arbiter Augustin IV',
    'Grim Monolith',
    'Humility',
    'Imperial Seal',
    'Intuition',
    "Jeska's Will",
    "Lion's Eye Diamond",
    'Mana Vault',
    "Mishra's Workshop",
    'Mox Diamond',
    'Mystical Tutor',
    'Narset, Parter of Veils',
    'Natural Order',
    'Necropotence',
    'Notion Thief',
    'Opposition Agent',
    'Orcish Bowmasters',
    'Panoptic Mirror',
    'Rhystic Study',
    'Seedborn Muse',
    "Serra's Sanctum",
    'Smothering Tithe',
    'Survival of the Fittest',
    "Teferi's Protection",
    'Tergrid, God of Fright',
    "Thassa's Oracle",
    'The One Ring',
    'The Tabernacle at Pendrell Vale',
    'Underworld Breach',
    'Vampiric Tutor',
    'Worldly Tutor',
];

export const FAST_MANA: readonly string[] = [
    'Sol Ring',
    'Mana Vault',
    'Chrome Mox',
    'Mox Diamond',
    'Grim Monolith',
    'Lotus Petal',
    'Ancient Tomb',
    'Dark Ritual',
    'Cabal Ritual',
    "Jeska's Will",
    'Simian Spirit Guide',
    'Elvish Spirit Guide',
    "Gaea's Cradle",
];

const MASS_LAND_DENIAL_NAMES: readonly string[] = [
    'Armageddon',
    'Ravages of War',
    'Winter Orb',
    'Static Orb',
    'Stasis',
    'Blood Moon',
    'Ruination',
    'Obliterate',
    'Jokulhaups',
    'Sunder',
    'Cataclysm',
    'Destructive Force',
];

const EXTRA_TURN_NAMES: readonly string[] = [
    'Expropriate',
    'Time Warp',
    'Time Stretch',
    'Temporal Manipulation',
    'Capture of Jingzhou',
    'Nexus of Fate',
    'Temporal Trespass',
    "Alrund's Epiphany",
    'Walk the Aeons',
    'Karn’s Temporal Sundering',
    "Karn's Temporal Sundering",
];

/**
 * Two-card combos that win or lose the game outright. The list (98 KB, shared with the backend through
 * backend/src/main/resources/bracket/two-card-wins.txt) is fetched on first use, in its own chunk, so a page that
 * never looks at combos does not carry it.
 */
let knownCombos: readonly ComboDefinition[] = [];
let comboLoad: Promise<void> | null = null;
const comboListeners = new Set<() => void>();

export function loadCombos(): Promise<void> {
    comboLoad ??= import('./twoCardWins').then(({ parseTwoCardWins }) => {
        knownCombos = parseTwoCardWins();
        comboListeners.forEach((listener) => listener());
    });
    return comboLoad;
}

function subscribeCombos(listener: () => void): () => void {
    comboListeners.add(listener);
    return () => {
        comboListeners.delete(listener);
    };
}

/** The combos once their chunk has loaded; the caller re-renders when it arrives. */
export function useKnownCombos(): readonly ComboDefinition[] {
    const combos = useSyncExternalStore(
        subscribeCombos,
        () => knownCombos,
        () => knownCombos,
    );
    useEffect(() => {
        void loadCombos();
    }, []);
    return combos;
}

const GAME_CHANGER_SET = new Set(GAME_CHANGERS.map((n) => normalizeName(n)));
const FAST_MANA_SET = new Set(FAST_MANA.map((n) => normalizeName(n)));
const MLD_SET = new Set(MASS_LAND_DENIAL_NAMES.map((n) => normalizeName(n)));
const EXTRA_TURN_SET = new Set(EXTRA_TURN_NAMES.map((n) => normalizeName(n)));

function normalizeName(name: string): string {
    return name.trim().toLowerCase();
}

function getCardBaseNames(name: string): string[] {
    const trimmed = name.trim();
    const parts = trimmed.split('//').map((p) => normalizeName(p));
    return [normalizeName(trimmed), ...parts];
}

function matchesNameSet(name: string, set: Set<string>): boolean {
    return getCardBaseNames(name).some((n) => set.has(n));
}

export function classifyCardRoles(card: Card): DeckRole[] {
    const roles: DeckRole[] = [];
    const typeLine = (card.type_line || '').toLowerCase();
    const oracle = (card.oracle_text || '').toLowerCase();
    const isLand = isLandType(typeLine);

    if (isLand) {
        roles.push('lands');
    }

    const isWipe =
        !isLand &&
        /(destroy all (?!lands)|exile all (?!cards|graveyards)|destroy each (?!land)|each creature gets -|all creatures get -|creatures your opponents control get -|damage to each creature|each player sacrifices (all|a|two|half)|return all [^.]*?to their owners'? hands?)/i.test(
            oracle,
        );

    if (isWipe) {
        roles.push('wipes');
    }

    const isCounter = !isLand && /counter target\b/i.test(oracle);
    if (isCounter) {
        roles.push('counters');
    }

    // Read per sentence, so "exile target card from a graveyard" (graveyard hate) or a burn spell aimed only at a
    // player does not count as an answer to a permanent.
    const isTargetedRemoval =
        !isLand &&
        !isWipe &&
        oracle
            .split(/[.\n]/)
            .some(
                (sentence) =>
                    (/(destroy|exile) (?:another |up to (?:one|two|three|x) )?target (?!card|player|land)/.test(
                        sentence,
                    ) &&
                        !sentence.includes('graveyard')) ||
                    /damage[^.]*? to (?:any target|(?:another |up to (?:one|two|three|x) |each )?(?:other )?target (?:creature|planeswalker|attacking|blocking|nonland|permanent|artifact|tapped|flying|battle))/.test(
                        sentence,
                    ) ||
                    /\bfights? (?:up to one |another )?(?:other )?target/.test(sentence) ||
                    /target creature (?:an opponent controls )?gets -/.test(sentence) ||
                    (/return (?:up to (?:one|two) )?(?:another )?target [^.]*?to its owner's hand/.test(sentence) &&
                        !sentence.includes('you control') &&
                        !sentence.includes('graveyard')) ||
                    /(?:target|each) (?:opponent|player) sacrifices/.test(sentence) ||
                    /gain control of target/.test(sentence),
            );

    if (isTargetedRemoval) {
        roles.push('removal');
    }

    const searchesBasicLandOnly =
        /search your library for (?:up to (?:one|two|three|\d+) )?(?:a |an )?(?:basic )?(?:land|plains|island|swamp|mountain|forest)/i.test(
            oracle,
        );
    const searchesAnyCard = /search your library for (?:a |an |up to )/i.test(oracle) && !searchesBasicLandOnly;

    if (!isLand && searchesAnyCard) {
        roles.push('tutors');
    }

    const addsMana = /add (?:\{[wubrgc]\}|one mana|two mana|three mana|mana of any)/i.test(oracle);
    const rampsLands =
        /search your library for .*?(?:land|plains|island|swamp|mountain|forest).*?onto the battlefield/i.test(oracle);
    const makesTreasureEarly = card.cmc <= 4 && /create (?:a|two|three|x) treasure token/i.test(oracle);

    if (!isLand && (addsMana || rampsLands || makesTreasureEarly || matchesNameSet(card.name, FAST_MANA_SET))) {
        roles.push('ramp');
    }

    // An opponent's draw (punisher cards) and a replaced draw ("if you would draw") give you no cards.
    const ownDraws = oracle.replace(/(?:an )?opponents? draws?[^.]*|would draw[^.]*|can't draw[^.]*/g, ' ');
    const drawsCards =
        /draw (?:a|an|two|three|four|x|\d+) cards?|draws? (?:a|two|three|x) cards?|whenever .*? draw a card|look at the top .*? put .*? into your hand|exile the top .*? you may play|\binvestigate\b/i.test(
            ownDraws,
        );

    if (!isLand && drawsCards) {
        roles.push('draw');
    }

    return roles;
}

function combinations(n: number, k: number): number {
    if (k < 0 || k > n) return 0;
    if (k === 0 || k === n) return 1;
    const effectiveK = Math.min(k, n - k);
    let result = 1n;
    const bigN = BigInt(n);
    for (let i = 1n; i <= BigInt(effectiveK); i++) {
        result = (result * (bigN - BigInt(effectiveK) + i)) / i;
    }
    return Number(result);
}

function hypergeometricAtLeast(
    population: number,
    successesInPop: number,
    sampleSize: number,
    minSuccesses: number,
): number {
    if (population <= 0 || sampleSize <= 0) return 0;
    const draw = Math.min(sampleSize, population);
    if (successesInPop < minSuccesses) return 0;
    const totalWays = combinations(population, draw);
    if (totalWays <= 0) return 0;

    let favorableWays = 0;
    const maxK = Math.min(draw, successesInPop);
    for (let k = minSuccesses; k <= maxK; k++) {
        const ways = combinations(successesInPop, k) * combinations(population - successesInPop, draw - k);
        favorableWays += ways;
    }
    return Math.min(1, Math.max(0, favorableWays / totalWays));
}

function calculateOpeningHand(librarySize: number, landCount: number, earlyPlayCount: number): OpeningHandStats {
    if (librarySize < 7) {
        return {
            librarySize,
            landCount,
            earlyPlayCount,
            prob2PlusLands: hypergeometricAtLeast(librarySize, landCount, librarySize, 2) * 100,
            prob3PlusLands: hypergeometricAtLeast(librarySize, landCount, librarySize, 3) * 100,
            probEarlyPlayT2: 0,
        };
    }

    const prob2PlusLands = hypergeometricAtLeast(librarySize, landCount, 7, 2) * 100;
    const prob3PlusLands = hypergeometricAtLeast(librarySize, landCount, 7, 3) * 100;

    const totalWays = combinations(librarySize, 7);
    const waysZeroLands = combinations(Math.max(0, librarySize - landCount), 7);
    const waysZeroEarly = combinations(Math.max(0, librarySize - earlyPlayCount), 7);
    const neitherCount = Math.max(0, librarySize - landCount - earlyPlayCount);
    const waysNeither = combinations(neitherCount, 7);

    const probEarlyPlayT2 =
        totalWays > 0 && landCount > 0 && earlyPlayCount > 0
            ? Math.min(1, Math.max(0, 1 - (waysZeroLands + waysZeroEarly - waysNeither) / totalWays)) * 100
            : 0;

    return {
        librarySize,
        landCount,
        earlyPlayCount,
        prob2PlusLands,
        prob3PlusLands,
        probEarlyPlayT2,
    };
}

function evaluateGaugeStatus(
    count: number,
    minTarget: number,
    maxTarget: number,
    criticalLow: number,
    criticalHigh: number | null = null,
): HealthSeverity {
    if (count < criticalLow) return 'critical';
    if (criticalHigh !== null && count > criticalHigh) return 'critical';
    if (count < minTarget || count > maxTarget) return 'warn';
    return 'ok';
}

const BRACKET_META: Record<BracketNumber, { roman: BracketRoman; label: string; playsLike: string }> = {
    1: {
        roman: 'I',
        label: t('Exhibition'),
        playsLike: t('Theme- and lore-driven table focused on casual fun without competitive pressure.'),
    },
    2: {
        roman: 'II',
        label: t('Core'),
        playsLike: t('Comparable to a modern, well-structured Commander Precon.'),
    },
    3: {
        roman: 'III',
        label: t('Upgraded'),
        playsLike: t('Focused deck with strong synergies, efficient interaction, and a few Game Changers.'),
    },
    4: {
        roman: 'IV',
        label: t('Optimized'),
        playsLike: t('High-power build featuring tutors, fast mana, and explosive win conditions.'),
    },
    5: {
        roman: 'V',
        label: 'cEDH',
        playsLike: t('Tuned for the competitive meta: maximum speed, compact combos, and free interaction.'),
    },
};

/**
 * The bracket for a deck, as DeckPower.bracketFor in the backend. The cards set a floor (Game Changers, mass land
 * denial, extra turns, two-card wins); the power score sets the intent band; the higher one wins. Tutors and fast
 * mana count toward the score only.
 */
export function bracketFor(
    score: number,
    gameChangers: number,
    massLandDenial: number,
    extraTurns: number,
    combos: number,
): BracketNumber {
    let floor = 1;
    if (gameChangers > 3) {
        floor = 4;
    } else if (gameChangers > 0) {
        floor = 3;
    }
    if (massLandDenial > 0) {
        floor = Math.max(floor, 4);
    }
    if (extraTurns >= 2) {
        floor = Math.max(floor, 4);
    } else if (extraTurns === 1) {
        floor = Math.max(floor, 2);
    }
    if (combos >= 2) {
        floor = Math.max(floor, 4);
    } else if (combos === 1) {
        floor = Math.max(floor, 3);
    }

    let intent: number;
    if (score >= 88) {
        intent = gameChangers >= 4 || combos >= 1 ? 5 : 4;
    } else if (score >= 68) {
        intent = 4;
    } else if (score >= 48) {
        intent = 3;
    } else if (score >= 24) {
        intent = 2;
    } else {
        intent = 1;
    }
    return Math.max(floor, intent) as BracketNumber;
}

export function analyzeDeck(cards: DeckCardWithCard[], format: string): DeckAnalyticsResult {
    const playableItems = cards.filter((item) => item.zone !== 'sideboard' && item.zone !== 'maybeboard');

    const totalCards = playableItems.reduce((sum, item) => sum + item.quantity, 0);
    const commanderCards = playableItems
        .filter((item) => item.zone === 'commander')
        .reduce((sum, item) => sum + item.quantity, 0);
    const libraryCards = Math.max(0, totalCards - commanderCards);

    const normalizedFormat = (format || '').toLowerCase();
    const isCommanderFormat =
        normalizedFormat === 'commander' ||
        normalizedFormat === 'edh' ||
        normalizedFormat === 'brawl' ||
        commanderCards > 0 ||
        totalCards > 65;

    const roleCounts: Record<DeckRole, number> = {
        lands: 0,
        ramp: 0,
        draw: 0,
        removal: 0,
        wipes: 0,
        tutors: 0,
        counters: 0,
    };

    const cardRoles: Record<number, DeckRole[]> = {};
    const pipCounts: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

    const gameChangersSet = new Set<string>();
    const fastManaSet = new Set<string>();
    const mldSet = new Set<string>();
    const extraTurnsSet = new Set<string>();
    const presentNameSet = new Set<string>();

    let nonLandCmcSum = 0;
    let nonLandCount = 0;
    let libraryLandCount = 0;
    let earlyPlayCount = 0;

    for (const item of playableItems) {
        const { card, quantity, zone } = item;
        const roles = classifyCardRoles(card);
        cardRoles[card.id] = roles;

        for (const role of roles) {
            roleCounts[role] += quantity;
        }

        const isLand = roles.includes('lands');
        if (!isLand) {
            nonLandCmcSum += (card.cmc || 0) * quantity;
            nonLandCount += quantity;
            if (zone !== 'commander' && card.cmc <= 2) {
                earlyPlayCount += quantity;
            }
        } else if (zone !== 'commander') {
            libraryLandCount += quantity;
        }

        for (const baseName of getCardBaseNames(card.name)) {
            presentNameSet.add(baseName);
        }

        if (matchesNameSet(card.name, GAME_CHANGER_SET)) {
            gameChangersSet.add(card.name);
        }
        if (matchesNameSet(card.name, FAST_MANA_SET)) {
            fastManaSet.add(card.name);
        }

        const oracle = (card.oracle_text || '').toLowerCase();
        if (
            matchesNameSet(card.name, MLD_SET) ||
            /destroy all lands|lands don't untap|players skip their untap/i.test(oracle)
        ) {
            mldSet.add(card.name);
        }

        if (matchesNameSet(card.name, EXTRA_TURN_SET) || /take an extra turn/i.test(oracle)) {
            extraTurnsSet.add(card.name);
        }

        const symbols = (card.mana_cost || '').match(/\{[^}]+\}/g) ?? [];
        for (const rawSym of symbols) {
            const inner = rawSym.slice(1, -1).toUpperCase();
            const parts = inner.split('/');
            for (const part of parts) {
                if (part === 'W' || part === 'U' || part === 'B' || part === 'R' || part === 'G' || part === 'C') {
                    pipCounts[part] += quantity;
                }
            }
        }
    }

    const totalPips = Object.values(pipCounts).reduce((a, b) => a + b, 0);
    const averageCmc = nonLandCount > 0 ? nonLandCmcSum / nonLandCount : 0;

    const completeCombos: DetectedCombo[] = [];
    const nearCombos: DetectedCombo[] = [];

    // Any deck that reaches this point needs combos, so make sure the chunk is on its way.
    void loadCombos();
    for (const combo of knownCombos) {
        const presentCards: string[] = [];
        const missingCards: string[] = [];
        for (const reqCard of combo.cards) {
            if (presentNameSet.has(normalizeName(reqCard))) {
                presentCards.push(reqCard);
            } else {
                missingCards.push(reqCard);
            }
        }
        if (missingCards.length === 0) {
            completeCombos.push({ combo, presentCards, missingCards });
        } else if (missingCards.length === 1) {
            nearCombos.push({ combo, presentCards, missingCards });
        }
    }

    const gameChangers = Array.from(gameChangersSet);
    const fastMana = Array.from(fastManaSet);
    const massLandDenial = Array.from(mldSet);
    const extraTurns = Array.from(extraTurnsSet);

    // Calculate power score (0-100) and Bracket (I-V)
    let score = 18;
    score += Math.min(36, gameChangers.length * 8);
    score += Math.min(18, fastMana.length * 4);
    score += Math.min(15, roleCounts.tutors * 3.5);
    score += Math.min(20, completeCombos.length * 14);
    score += Math.min(6, nearCombos.length * 2);
    score += Math.min(10, massLandDenial.length * 6);
    score += Math.min(8, extraTurns.length * 4);

    if (nonLandCount > 0) {
        if (averageCmc <= 2.1) score += 12;
        else if (averageCmc <= 2.6) score += 7;
        else if (averageCmc <= 3.1) score += 3;
        else if (averageCmc >= 3.9) score -= 6;
    }

    if (totalCards === 0) {
        score = 0;
    } else {
        score = Math.max(5, Math.min(100, Math.round(score)));
    }

    const bracket = bracketFor(
        score,
        gameChangers.length,
        massLandDenial.length,
        extraTurns.length,
        completeCombos.length,
    );

    const reasons: string[] = [];
    if (gameChangers.length > 0) {
        reasons.push(
            gameChangers.length > 1
                ? t('{count} Game Changers detected', { count: gameChangers.length })
                : t('{count} Game Changer detected', { count: gameChangers.length }),
        );
    } else {
        reasons.push(t('No listed Game Changers'));
    }
    if (completeCombos.length > 0) {
        reasons.push(
            completeCombos.length > 1
                ? t('{count} complete 2-card combos', { count: completeCombos.length })
                : t('{count} complete 2-card combo', { count: completeCombos.length }),
        );
    }
    if (fastMana.length > 0) {
        reasons.push(
            fastMana.length > 1
                ? t('{count} fast mana pieces', { count: fastMana.length })
                : t('{count} fast mana piece', { count: fastMana.length }),
        );
    }
    if (roleCounts.tutors > 0) {
        reasons.push(`${roleCounts.tutors} non-land tutor${roleCounts.tutors > 1 ? 's' : ''}`);
    }
    if (massLandDenial.length > 0) {
        reasons.push(
            massLandDenial.length > 1
                ? t('{count} mass land denial (MLD) effects', { count: massLandDenial.length })
                : t('{count} mass land denial (MLD) effect', { count: massLandDenial.length }),
        );
    }
    if (extraTurns.length > 0) {
        reasons.push(
            extraTurns.length > 1
                ? t('{count} extra turn spells', { count: extraTurns.length })
                : t('{count} extra turn spell', { count: extraTurns.length }),
        );
    }
    if (nonLandCount > 0) {
        reasons.push(t('Average CMC of {averageCmc}', { averageCmc: averageCmc.toFixed(2) }));
    }

    // A drafted deck has 40 cards, 23 of them spells.
    const limited = normalizedFormat === 'limited';
    const [landMin, landMax, drawMin, drawMax, removalMin, removalMax] = limited
        ? [16, 18, 1, 5, 3, 8]
        : [21, 25, 4, 8, 6, 10];
    const roleGauges: RoleGauge[] = isCommanderFormat
        ? [
              {
                  role: 'lands',
                  label: t('Lands'),
                  count: roleCounts.lands,
                  minTarget: 35,
                  maxTarget: 38,
                  status: evaluateGaugeStatus(roleCounts.lands, 35, 38, 32, 42),
                  description: t('Recommended mana base: 35–38 lands for a 100-card deck.'),
              },
              {
                  role: 'ramp',
                  label: t('Ramp'),
                  count: roleCounts.ramp,
                  minTarget: 10,
                  maxTarget: 13,
                  status: evaluateGaugeStatus(roleCounts.ramp, 10, 13, 7),
                  description: t('Mana acceleration (rocks, dorks, rituals, and land ramp).'),
              },
              {
                  role: 'draw',
                  label: t('Card Draw'),
                  count: roleCounts.draw,
                  minTarget: 9,
                  maxTarget: 12,
                  status: evaluateGaugeStatus(roleCounts.draw, 9, 12, 6),
                  description: t('Draw engines and card advantage to keep your hand full.'),
              },
              {
                  role: 'removal',
                  label: t('Targeted Removal'),
                  count: roleCounts.removal,
                  minTarget: 7,
                  maxTarget: 10,
                  status: evaluateGaugeStatus(roleCounts.removal, 7, 10, 4),
                  description: t('Direct answers to threats and combo pieces.'),
              },
              {
                  role: 'wipes',
                  label: t('Board Wipes'),
                  count: roleCounts.wipes,
                  minTarget: 2,
                  maxTarget: 4,
                  status: evaluateGaugeStatus(roleCounts.wipes, 2, 4, 1, 6),
                  description: t('Mass removal to reset unfavorable boards.'),
              },
              {
                  role: 'tutors',
                  label: t('Tutors'),
                  count: roleCounts.tutors,
                  minTarget: bracket >= 4 ? 4 : bracket === 3 ? 1 : 0,
                  maxTarget: bracket >= 4 ? 10 : bracket === 3 ? 3 : 1,
                  status:
                      bracket <= 2 && roleCounts.tutors > 1
                          ? 'warn'
                          : bracket >= 4 && roleCounts.tutors < 3
                            ? 'warn'
                            : 'ok',
                  description: t('Reduces variance; high impact on Bracket placement.'),
              },
          ]
        : [
              {
                  role: 'lands',
                  label: t('Lands'),
                  count: roleCounts.lands,
                  minTarget: landMin,
                  maxTarget: landMax,
                  status: evaluateGaugeStatus(roleCounts.lands, landMin, landMax, landMin - 3, landMax + 3),
                  description: limited
                      ? t('Most 40-card decks play 17 lands.')
                      : t('Recommended base of 21–25 lands for 60-card formats.'),
              },
              {
                  role: 'ramp',
                  label: t('Ramp'),
                  count: roleCounts.ramp,
                  minTarget: 0,
                  maxTarget: 8,
                  status: roleCounts.ramp > 10 ? 'warn' : 'ok',
                  description: limited
                      ? t('Optional in 40-card decks; helps to play a third color.')
                      : t('Optional in 60-card decks; mainly for Big Mana archetypes.'),
              },
              {
                  role: 'draw',
                  label: t('Card Draw'),
                  count: roleCounts.draw,
                  minTarget: drawMin,
                  maxTarget: drawMax,
                  status: evaluateGaugeStatus(roleCounts.draw, drawMin, drawMax, Math.floor(drawMin / 2)),
                  description: t('Cantrips and card advantage for consistency.'),
              },
              {
                  role: 'removal',
                  label: t('Targeted Removal'),
                  count: roleCounts.removal,
                  minTarget: removalMin,
                  maxTarget: removalMax,
                  status: evaluateGaugeStatus(roleCounts.removal, removalMin, removalMax, Math.floor(removalMin / 2)),
                  description: t('Cheap interaction to answer early threats.'),
              },
              {
                  role: 'wipes',
                  label: t('Board Wipes'),
                  count: roleCounts.wipes,
                  minTarget: 0,
                  maxTarget: 3,
                  status: roleCounts.wipes > 4 ? 'warn' : 'ok',
                  description: t('Sweepers tailored to Control or Midrange game plans.'),
              },
              {
                  role: 'tutors',
                  label: t('Tutors'),
                  count: roleCounts.tutors,
                  minTarget: 0,
                  maxTarget: 4,
                  status: 'ok',
                  description: t('Targeted search effects for key pieces.'),
              },
          ];

    const openingHand = calculateOpeningHand(libraryCards, libraryLandCount, earlyPlayCount);
    const tuningTips: TuningTip[] = [];

    if (totalCards === 0) {
        tuningTips.push({
            severity: 'warn',
            title: t('Empty deck'),
            detail: t('Add cards to the Mainboard to calculate Bracket, mana curve, and tuning recommendations.'),
        });
    } else {
        // Land and hand probability tips
        const landGauge = roleGauges.find((g) => g.role === 'lands');
        if (landGauge && landGauge.status !== 'ok') {
            if (landGauge.count < landGauge.minTarget) {
                tuningTips.push({
                    severity: landGauge.status,
                    title: t('Low land count ({count}/{minTarget})', {
                        count: landGauge.count,
                        minTarget: landGauge.minTarget,
                    }),
                    detail: t('Your odds of opening 2+ lands are {value}%. Add {value2} lands to avoid mana screw.', {
                        value: openingHand.prob2PlusLands.toFixed(1),
                        value2: landGauge.minTarget - landGauge.count,
                    }),
                });
            } else {
                tuningTips.push({
                    severity: landGauge.status,
                    title: t('High land count ({count}/{maxTarget})', {
                        count: landGauge.count,
                        maxTarget: landGauge.maxTarget,
                    }),
                    detail: t('You can trim {value} lands for higher-impact spells or card draw.', {
                        value: landGauge.count - landGauge.maxTarget,
                    }),
                });
            }
        }

        const rampGauge = roleGauges.find((g) => g.role === 'ramp');
        if (rampGauge && rampGauge.status !== 'ok' && rampGauge.count < rampGauge.minTarget) {
            tuningTips.push({
                severity: rampGauge.status,
                title: t('Low mana acceleration ({count}/{minTarget})', {
                    count: rampGauge.count,
                    minTarget: rampGauge.minTarget,
                }),
                detail: t('Add {value} more mana rocks (Arcane Signet, Signets/Talismans) or 2-mana ramp.', {
                    value: rampGauge.minTarget - rampGauge.count,
                }),
            });
        }

        const drawGauge = roleGauges.find((g) => g.role === 'draw');
        if (drawGauge && drawGauge.status !== 'ok' && drawGauge.count < drawGauge.minTarget) {
            tuningTips.push({
                severity: drawGauge.status,
                title: t('Low card draw ({count}/{minTarget})', {
                    count: drawGauge.count,
                    minTarget: drawGauge.minTarget,
                }),
                detail: t('Include {value} more recurring draw sources so you do not run out of gas mid-game.', {
                    value: drawGauge.minTarget - drawGauge.count,
                }),
            });
        }

        const removalGauge = roleGauges.find((g) => g.role === 'removal');
        if (removalGauge && removalGauge.status !== 'ok' && removalGauge.count < removalGauge.minTarget) {
            tuningTips.push({
                severity: removalGauge.status,
                title: t('Light targeted interaction ({count}/{minTarget})', {
                    count: removalGauge.count,
                    minTarget: removalGauge.minTarget,
                }),
                detail: t('Modern tables punish low interaction. Add {value} cheap instant-speed removal spells.', {
                    value: removalGauge.minTarget - removalGauge.count,
                }),
            });
        }

        const wipeGauge = roleGauges.find((g) => g.role === 'wipes');
        if (wipeGauge && isCommanderFormat && wipeGauge.count === 0) {
            tuningTips.push({
                severity: 'critical',
                title: t('No Board Wipes in Commander'),
                detail: t('Add 2–3 mass removal spells to answer wide or developed boards.'),
            });
        }

        if (nearCombos.length > 0) {
            const firstNear = nearCombos[0];
            tuningTips.push({
                severity: 'warn',
                title: t('1 card away from combo ({name})', { name: firstNear.combo.name }),
                detail: t(
                    'You already run {value}. Add {value2} to raise your ceiling — or omit it to keep the deck more casual.',
                    { value: firstNear.presentCards.join(', '), value2: firstNear.missingCards.join(', ') },
                ),
            });
        }

        if (bracket <= 2) {
            tuningTips.push({
                severity: 'ok',
                title: t('Moving up to Bracket III (Upgraded)'),
                detail: t(
                    'Include 1 to 3 Game Changers, trim tapped lands for faster mana, and bring average CMC below 3.0.',
                ),
            });
        } else if (bracket === 3) {
            tuningTips.push({
                severity: 'ok',
                title: t('Bracket Tuning (II ↔ IV)'),
                detail:
                    gameChangers.length > 0
                        ? t(
                              'To step down to Bracket II (Core): cut {value}. To push to Bracket IV: add 2-card combos and 1–2 mana tutors.',
                              { value: gameChangers.slice(0, 3).join(', ') },
                          )
                        : t('To push to Bracket IV: add efficient tutors, fast mana, and a compact 2-card combo.'),
            });
        } else if (bracket === 4) {
            tuningTips.push({
                severity: 'ok',
                title: t('Bracket Tuning (III ↔ V)'),
                detail:
                    gameChangers.length > 3
                        ? t(
                              'To drop to Bracket III: cap Game Changers at 3 (currently {count}) and cut MLD. For cEDH (V): lower average CMC to ≤ 2.2 with free interaction.',
                              { count: gameChangers.length },
                          )
                        : t(
                              'To compete in cEDH (Bracket V): maximize fast mana, free counterspells, and tutors to threaten a turn 3–4 win.',
                          ),
            });
        } else {
            tuningTips.push({
                severity: 'ok',
                title: t('cEDH-ready build (Bracket V)'),
                detail: t(
                    'Highly competitive list. To play at Bracket III–IV tables, cut 2-card combos, fast mana, and some free interaction.',
                ),
            });
        }
    }

    const meta = BRACKET_META[bracket];

    return {
        totalCards,
        libraryCards,
        isCommanderFormat,
        averageCmc,
        bracket,
        bracketRoman: meta.roman,
        bracketLabel: meta.label,
        playsLike: meta.playsLike,
        score,
        reasons,
        gameChangers,
        fastMana,
        massLandDenial,
        extraTurns,
        roleCounts,
        roleGauges,
        cardRoles,
        pipCounts,
        totalPips,
        openingHand,
        completeCombos,
        nearCombos,
        tuningTips,
    };
}
