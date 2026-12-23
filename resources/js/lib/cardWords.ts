import { useEffect, useState } from 'react';
import { currentLanguage } from './i18n';

/** Scryfall's code of the language cards are shown in besides English, or null for English. */
export const cardLanguage = (): string | null => (currentLanguage() === 'pt-BR' ? 'pt' : null);

/** What a card search adds to also find the cards by their printed names. */
export const cardSearchLanguage = (): string => (cardLanguage() ? `&lang=${cardLanguage()}` : '');

/** English name to printed name and printed type line, of every card printed in the page's language. */
let printed = new Map<string, [string, string]>();

const LOAD_WAIT_MS = 2_500;

/**
 * Loads the printed names before the app draws. The browser keeps the file for a day, so only a first visit waits;
 * where it is slow, the app starts with English names and shows the others once they are here.
 */
export async function loadCardNames(): Promise<void> {
    const lang = cardLanguage();
    if (!lang) return;
    const load = fetch(`/api/cards/translations/names?lang=${lang}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((body: { names: Record<string, [string, string]> } | null) => {
            if (body) printed = new Map(Object.entries(body.names));
        })
        .catch(() => {});
    await Promise.race([load, new Promise((resolve) => setTimeout(resolve, LOAD_WAIT_MS))]);
}

/** A card's name as printed in the page's language, or its English name where it was never printed in it. */
export function cardName(name: string): string {
    return printed.get(name)?.[0] ?? name;
}

/** A search result's name: the one its printing carries and the card's own, "Pain Box (Darksteel Forge)". */
export function cardTitle(card: { name: string; flavor_name?: string }): string {
    return card.flavor_name ? `${card.flavor_name} (${cardName(card.name)})` : cardName(card.name);
}

/** A card's type line in the page's language. Compare types with card.type_line, which stays English. */
export function cardType(card: { name: string; type_line?: string | null }): string {
    return printed.get(card.name)?.[1] || (card.type_line ?? '');
}

/** English rules paragraph to the printed one, of the cards learned so far, and how many times that grew. */
const rules = new Map<string, string>();
let rulesVersion = 0;

/** A rules paragraph without its reminder text and the engine's notes, so two wordings of one ability meet. */
const plainRule = (text: string) =>
    text
        .replace(/\s*\((?:[^()]|\([^()]*\))*\)|\s*\[(?:[^[\]]|\[[^\]]*\])*\]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\.$/, '')
        .toLowerCase();

/** The printed paragraph for an ability the engine quotes in English, or null when no known card has it. */
export const printedRule = (text: string): string | null => rules.get(plainRule(text)) ?? null;
export const knownRules = (): number => rulesVersion;

/** Pairs a card's paragraphs with the printed ones. An older printing worded in other paragraphs pairs none. */
function learnRules(english: string, printedText: string): void {
    const from = english.split('\n').filter(Boolean);
    const to = printedText.split('\n').filter(Boolean);
    if (from.length !== to.length) return;
    from.forEach((paragraph, index) => {
        const key = plainRule(paragraph);
        if (key) rules.set(key, to[index]);
    });
    rulesVersion++;
}

const texts = new Map<string, string>();
let wanted = new Map<string, ((text: string) => void)[]>();
let asking: ReturnType<typeof setTimeout> | undefined;
const MAX_NAMES = 60;

function want(name: string, listener: (text: string) => void): void {
    wanted.set(name, [...(wanted.get(name) ?? []), listener]);
    asking ??= setTimeout(askForTexts, 20);
}

/** Asks for the texts wanted since the last time in one request, since a page mounts many cards at once. */
function askForTexts(): void {
    asking = undefined;
    const batch = [...wanted].slice(0, MAX_NAMES);
    wanted = new Map([...wanted].slice(MAX_NAMES));
    if (wanted.size > 0) asking = setTimeout(askForTexts, 0);
    const query = batch.map(([name]) => `name=${encodeURIComponent(name)}`).join('&');
    void fetch(`/api/cards/translations?lang=${cardLanguage()}&${query}`)
        .then((response) => (response.ok ? response.json() : { data: [] }))
        .then((body: { data: { name: string; oracle_text: string | null }[] }) => {
            const found = new Map(body.data.map((card) => [card.name, card.oracle_text ?? '']));
            for (const [name, listeners] of batch) {
                texts.set(name, found.get(name) ?? '');
                listeners.forEach((listener) => listener(texts.get(name)!));
            }
        })
        .catch(() => {});
}

/** A card's rules text in the page's language: the English text until the printed one arrives, or where none is. */
export function useCardText(card: { name: string; oracle_text?: string | null } | null, wantedNow = true): string {
    const name = card && wantedNow && printed.has(card.name) ? card.name : null;
    const [, redraw] = useState('');
    useEffect(() => {
        if (!name || texts.has(name)) return;
        let live = true;
        const listener = (text: string) => live && redraw(`${name}:${text}`);
        want(name, listener);
        return () => {
            live = false;
        };
    }, [name]);
    return (name && texts.get(name)) || (card?.oracle_text ?? '');
}

/**
 * Learns the printed rules of the cards a table shows, so that the engine's questions and log, which quote abilities in
 * English, read as the cards do. The caller draws again as they arrive.
 */
export function usePrintedRules(cards: ReadonlyMap<number, { name: string; oracle_text?: string | null }>): void {
    const [, redraw] = useState(0);
    useEffect(() => {
        if (!cardLanguage()) return;
        for (const { name, oracle_text: english } of cards.values()) {
            if (!english || learned.has(name) || !printed.has(name)) continue;
            learned.add(name);
            const learn = (text: string) => {
                learnRules(english, text);
                redraw(rulesVersion);
            };
            if (texts.has(name)) learn(texts.get(name)!);
            else want(name, learn);
        }
    }, [cards]);
}

const learned = new Set<string>();
