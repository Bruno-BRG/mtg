import { t } from './i18n';

const NEXT_KEY = 'manaforge.after_sign_in';

/** What the person wanted when the page asked them to sign in: a page's path, or the tutorial. */
export const LEARN_TO_PLAY = 'tutorial';

/** Kept for the tab, not in the router: Google sign-in leaves the site and comes back to the lobby. */
export function rememberNext(next: string): void {
    try {
        sessionStorage.setItem(NEXT_KEY, next);
    } catch {
        // Without storage the person lands in the lobby after signing in.
    }
}

export function readNext(): string | null {
    try {
        return sessionStorage.getItem(NEXT_KEY);
    } catch {
        return null;
    }
}

export function forgetNext(): void {
    try {
        sessionStorage.removeItem(NEXT_KEY);
    } catch {
        // Nothing was kept.
    }
}

/** Why the sign-in page opened, or null when the person came to it by themselves. */
export function signInReason(): string | null {
    const next = readNext();
    if (next === null) return null;
    if (next === LEARN_TO_PLAY)
        return t('The lesson is a match of your own, so it needs a free account. It starts as soon as you sign in.');
    if (next.startsWith('/tables/')) return t('You need an account to sit at a table. You go to it after you sign in.');
    return t('This page needs an account. You go back to it after you sign in.');
}
