import type { Card } from '../../types/mtg';

/**
 * Land-search effects, first batch:
 *
 *   Sakura-Tribe Elder — Creature — Snake Shaman (Oracle):
 *     "Sacrifice this creature: Search your library for a basic land card, put
 *      that card onto the battlefield tapped, then shuffle."
 *   Wood Elves — Creature — Elf Scout (Oracle):
 *     "When this creature enters, search your library for a Forest card, put
 *      that card onto the battlefield, then shuffle."
 *
 * Every function is pure: given a catalog card view and the minimal state the
 * caller already tracks, it reports legality and the exact search constraints.
 * Human and bot callers share the same functions.
 *
 * Integration contract:
 *   - `findLandSearchSpec(card)` identifies a supported card from its catalog
 *     `name`, front-face `type_line`, and Oracle text. A matching name with
 *     different Oracle text is unsupported, never guessed at.
 *   - Sakura-Tribe Elder: call `activateLandSearch(card, sourceState)` when the
 *     player activates the ability. On success the caller must move the source
 *     to the graveyard using the returned `nextState`; the input state is not
 *     mutated. Then resolve the search with `resolveLandSearch`.
 *   - Wood Elves: call `getEnterLandSearchSpec(card)` from the enters-the-
 *     battlefield trigger, then `resolveLandSearch` once for that trigger.
 *   - `resolveLandSearch(spec, library, selectedIndex)` is index-based so
 *     duplicate card names stay distinguishable. `null` means "fail to find".
 *     On success the caller puts the returned card onto the battlefield (tapped
 *     when `entersTapped` is true) and shuffles the remaining library. This
 *     module never mutates the library array and never performs the shuffle.
 *   - `legalLandSearchChoices(spec, library)` gives the filtered list a human
 *     UI or bot policy may choose from; indexes refer to the original library.
 *
 * Not modelled (unsupported on purpose): randomness or the actual shuffle,
 * searching another player's library or a hidden zone other than the
 * controller's library, timing/priority/the stack (Wood Elves must be fired
 * once by the caller on entry; Sakura may be activated at any time the caller
 * allows), paying costs other than the sacrifice, replacement effects that
 * change where or how the land enters, landfall or other enters triggers,
 * sacrifice/dies triggers, copies, and cards outside the supported batch.
 * "Forest card" is evaluated as a land card with the Forest subtype (so a
 * nonbasic Forest land such as Tropical Island qualifies); it is not a name
 * match. Split/MDFC cards are judged by their front face only.
 */

export type LandSearchKey = 'sakura-tribe-elder' | 'wood-elves';

export type LandSearchTrigger = 'activated' | 'enters_battlefield';

/** The two distinct library criteria printed on this batch. */
export type LandSearchTarget = 'basic_land' | 'forest_card';

/** The four catalog fields needed to identify a supported effect. */
export type LandSearchCard = Pick<Card, 'name' | 'oracle_text' | 'type_line'>;

/** The minimum a caller must expose about one card in its library. */
export interface LandSearchCandidate {
    name: string;
    type_line: string;
}

export interface LandSearchSpec {
    key: LandSearchKey;
    name: string;
    trigger: LandSearchTrigger;
    target: LandSearchTarget;
    destination: 'battlefield';
    /** Sakura-Tribe Elder enters tapped; Wood Elves does not. */
    entersTapped: boolean;
    /** Both effects shuffle after the search, even when nothing is found. */
    shuffle: true;
    /** Sakura-Tribe Elder sacrifices the source; Wood Elves has no cost here. */
    cost: { sacrifice: true } | null;
}

export const SUPPORTED_LAND_SEARCH_NAMES: readonly string[] = ['Sakura-Tribe Elder', 'Wood Elves'];

interface RuleDefinition {
    key: LandSearchKey;
    name: string;
    trigger: LandSearchTrigger;
    target: LandSearchTarget;
    entersTapped: boolean;
    cost: { sacrifice: true } | null;
    oracle: RegExp;
}

const RULES: readonly RuleDefinition[] = [
    {
        key: 'sakura-tribe-elder',
        name: 'Sakura-Tribe Elder',
        trigger: 'activated',
        target: 'basic_land',
        entersTapped: true,
        cost: { sacrifice: true },
        oracle: /sacrifice (?:this creature|sakura-tribe elder):\s*search your library for a basic land card,\s*(?:reveal it,\s*)?put (?:that card|it) onto the battlefield tapped,\s*then shuffle\./i,
    },
    {
        key: 'wood-elves',
        name: 'Wood Elves',
        trigger: 'enters_battlefield',
        target: 'forest_card',
        entersTapped: false,
        cost: null,
        oracle: /when (?:this creature|wood elves) enters(?: the battlefield)?,\s*search your library for a forest card,\s*(?:reveal it,\s*)?put (?:that card|it) onto the battlefield,\s*then shuffle\./i,
    },
];

function normalizeName(name: string | null | undefined): string {
    return (name ?? '').trim().toLowerCase();
}

/** Front face only, so a back-face Forest cannot satisfy a search. */
function frontFace(typeLine: string | null | undefined): string {
    return (typeLine ?? '').split('//')[0] ?? '';
}

interface TypeLineParts {
    types: string;
    subtypes: string;
}

function splitTypeLine(typeLine: string | null | undefined): TypeLineParts {
    const [types = '', subtypes = ''] = frontFace(typeLine).split(/[—–]/);
    return { types, subtypes };
}

function words(text: string): string[] {
    return text
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((word) => word.length > 0);
}

function isCreatureCard(card: LandSearchCard): boolean {
    const { types } = splitTypeLine(card.type_line);
    return words(types).includes('creature');
}

/** True for a card whose front face has the land card type. */
export function isLandCard(card: LandSearchCandidate): boolean {
    const { types } = splitTypeLine(card.type_line);
    return words(types).includes('land');
}

/** True for a basic land, including Wastes and snow basics. */
export function isBasicLandCard(card: LandSearchCandidate): boolean {
    const { types } = splitTypeLine(card.type_line);
    return words(types).includes('land') && words(types).includes('basic');
}

/** True for any land card with the Forest subtype, basic or not. */
export function isForestCard(card: LandSearchCandidate): boolean {
    if (!isLandCard(card)) return false;
    const { subtypes } = splitTypeLine(card.type_line);
    return words(subtypes).includes('forest');
}

/**
 * Returns the supported rule for a card, or null when the card is outside the
 * batch. Name, creature type, and the exact printed Oracle wording must all
 * agree; a supported name with rewritten wording is rejected, not guessed.
 */
export function findLandSearchSpec(card: LandSearchCard): LandSearchSpec | null {
    const name = normalizeName(card.name);
    const rule = RULES.find((candidate) => normalizeName(candidate.name) === name);
    if (!rule) return null;
    if (!isCreatureCard(card)) return null;
    if (!rule.oracle.test(card.oracle_text ?? '')) return null;

    return {
        key: rule.key,
        name: rule.name,
        trigger: rule.trigger,
        target: rule.target,
        destination: 'battlefield',
        entersTapped: rule.entersTapped,
        shuffle: true,
        cost: rule.cost ? { ...rule.cost } : null,
    };
}

/** The enters-the-battlefield spec, or null when the card has no such trigger. */
export function getEnterLandSearchSpec(card: LandSearchCard): LandSearchSpec | null {
    const spec = findLandSearchSpec(card);
    return spec && spec.trigger === 'enters_battlefield' ? spec : null;
}

/** The activated spec, or null when the card has no such ability. */
export function getActivatedLandSearchSpec(card: LandSearchCard): LandSearchSpec | null {
    const spec = findLandSearchSpec(card);
    return spec && spec.trigger === 'activated' ? spec : null;
}

export type LandSearchTargetDenial = 'not_a_land' | 'not_basic_land' | 'not_a_forest_card';

export interface LandSearchTargetLegality {
    legal: boolean;
    reason?: LandSearchTargetDenial;
}

/** Checks one library card against the spec's criteria. */
export function checkLandSearchTarget(
    target: LandSearchTarget,
    candidate: LandSearchCandidate,
): LandSearchTargetLegality {
    if (!isLandCard(candidate)) return { legal: false, reason: 'not_a_land' };

    if (target === 'basic_land') {
        return isBasicLandCard(candidate) ? { legal: true } : { legal: false, reason: 'not_basic_land' };
    }

    return isForestCard(candidate) ? { legal: true } : { legal: false, reason: 'not_a_forest_card' };
}

export type LandSearchZone = 'battlefield' | 'graveyard' | 'exile' | 'hand' | 'library' | 'command';

export interface LandSearchSourceState {
    zone: LandSearchZone;
    /** False when the source is controlled by another player. */
    controlledByActivator: boolean;
}

export type LandSearchActivationDenial =
    | 'unsupported_card'
    | 'not_activated_ability'
    | 'not_on_battlefield'
    | 'not_controlled_by_activator';

export const LAND_SEARCH_ACTIVATION_DENIAL_TEXT: Record<LandSearchActivationDenial, string> = {
    unsupported_card: 'This card is not part of the supported land-search batch.',
    not_activated_ability: 'This card has no sacrifice land-search ability to activate.',
    not_on_battlefield: 'The source must be on the battlefield to activate its ability.',
    not_controlled_by_activator: 'Only the controller of the source may activate its ability.',
};

export interface LandSearchActivationLegality {
    legal: boolean;
    reason?: LandSearchActivationDenial;
}

type ActivationEvaluation = { spec: LandSearchSpec } | { reason: LandSearchActivationDenial };

function evaluateActivation(card: LandSearchCard, state: LandSearchSourceState): ActivationEvaluation {
    const spec = findLandSearchSpec(card);
    if (!spec) return { reason: 'unsupported_card' };
    if (spec.trigger !== 'activated') return { reason: 'not_activated_ability' };
    if (state.zone !== 'battlefield') return { reason: 'not_on_battlefield' };
    if (!state.controlledByActivator) return { reason: 'not_controlled_by_activator' };
    return { spec };
}

export function getLandSearchActivationLegality(
    card: LandSearchCard,
    state: LandSearchSourceState,
): LandSearchActivationLegality {
    const evaluation = evaluateActivation(card, state);
    return 'reason' in evaluation ? { legal: false, reason: evaluation.reason } : { legal: true };
}

export interface LandSearchSacrifice {
    /** State the caller must persist for the sacrificed source. */
    nextState: LandSearchSourceState;
}

export type LandSearchActivation =
    | { ok: true; spec: LandSearchSpec; sacrifice: LandSearchSacrifice }
    | { ok: false; reason: LandSearchActivationDenial };

/**
 * Pure sacrifice activation: on success returns the spec plus the graveyard
 * state the caller must persist. The ability also produces the search, whose
 * resolution is a separate player choice handled by `resolveLandSearch`.
 */
export function activateLandSearch(card: LandSearchCard, state: LandSearchSourceState): LandSearchActivation {
    const evaluation = evaluateActivation(card, state);
    if ('reason' in evaluation) return { ok: false, reason: evaluation.reason };

    return {
        ok: true,
        spec: evaluation.spec,
        sacrifice: {
            nextState: { ...state, zone: 'graveyard', controlledByActivator: false },
        },
    };
}

export type LandSearchSelectionDenial = 'invalid_selection' | 'illegal_target';

export interface LandSearchFound {
    ok: true;
    found: true;
    card: LandSearchCandidate;
    entersTapped: boolean;
    remainingLibrary: LandSearchCandidate[];
    shuffled: true;
}

export interface LandSearchNotFound {
    ok: true;
    found: false;
    entersTapped: false;
    remainingLibrary: LandSearchCandidate[];
    shuffled: true;
}

export interface LandSearchRejected {
    ok: false;
    reason: LandSearchSelectionDenial;
}

export type LandSearchResolution = LandSearchFound | LandSearchNotFound | LandSearchRejected;

export interface LandSearchChoice {
    /** Index in the original library array, so duplicates stay distinct. */
    index: number;
    card: LandSearchCandidate;
}

/** Legal choices, in library order, with original indexes. */
export function legalLandSearchChoices(
    spec: LandSearchSpec,
    library: readonly LandSearchCandidate[],
): LandSearchChoice[] {
    const choices: LandSearchChoice[] = [];

    library.forEach((card, index) => {
        if (checkLandSearchTarget(spec.target, card).legal) {
            choices.push({ index, card });
        }
    });

    return choices;
}

/**
 * Pure resolution of the search. `selectedIndex === null` is a legal "fail to
 * find" (the controller still shuffles). A found card is removed from the
 * returned library and the caller puts it onto the battlefield.
 */
export function resolveLandSearch(
    spec: LandSearchSpec,
    library: readonly LandSearchCandidate[],
    selectedIndex: number | null,
): LandSearchResolution {
    if (selectedIndex === null) {
        return {
            ok: true,
            found: false,
            entersTapped: false,
            remainingLibrary: [...library],
            shuffled: true,
        };
    }

    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= library.length) {
        return { ok: false, reason: 'invalid_selection' };
    }

    const card = library[selectedIndex];
    if (!checkLandSearchTarget(spec.target, card).legal) {
        return { ok: false, reason: 'illegal_target' };
    }

    return {
        ok: true,
        found: true,
        card,
        entersTapped: spec.entersTapped,
        remainingLibrary: library.filter((_, index) => index !== selectedIndex),
        shuffled: true,
    };
}
