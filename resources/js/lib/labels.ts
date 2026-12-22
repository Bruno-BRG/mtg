import { t } from './i18n';

/** A format as it is written for people: "standard" becomes "Standard". Format names are the same in every language. */
export function formatName(format: string): string {
    return format.charAt(0).toUpperCase() + format.slice(1);
}

/** A word the server sends as a code (a table's status, a card's rarity, a finish), in the page's language. */
export function codeName(code: string): string {
    const words = code.replaceAll('_', ' ');
    return t(words.charAt(0).toUpperCase() + words.slice(1));
}
