/**
 * The page's language. The English text is the key: t('Play a land') answers it in the language chosen, and in English
 * where a translation is missing. The dictionary loads before the app does (see app.tsx), so a text read while a module
 * loads is translated too, and a change of language reloads the page.
 */
export type Language = 'en' | 'pt-BR';

export const LANGUAGES: { id: Language; label: string }[] = [
    { id: 'en', label: 'English' },
    { id: 'pt-BR', label: 'Português (Brasil)' },
];

const STORAGE_KEY = 'manaforge.language';

let language: Language = readLanguage();
let dictionary: Record<string, string> = {};

/** The language chosen on this device, or the browser's when nobody chose. */
function readLanguage(): Language {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (LANGUAGES.some((option) => option.id === saved)) return saved as Language;
    } catch {
        // Without storage the browser's language decides.
    }
    return navigator.language.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en';
}

export function currentLanguage(): Language {
    return language;
}

/** The locale of dates and numbers: the page's language, or the browser's own format in English. */
export function formatLocale(): string | undefined {
    return language === 'pt-BR' ? language : undefined;
}

/** Loads the dictionary of the page's language. A page that cannot load it shows English. */
export async function loadLanguage(): Promise<void> {
    if (language === 'pt-BR') {
        try {
            const [pages, server, { setServerTexts }] = await Promise.all([
                import('./locales/pt-BR'),
                import('./locales/pt-BR-server'),
                import('./serverText'),
                import('./cardWords').then(({ loadCardNames }) => loadCardNames()),
            ]);
            dictionary = pages.default;
            setServerTexts(server.default);
        } catch {
            language = 'en';
        }
    }
    document.documentElement.lang = language;
}

export function setLanguage(next: Language): void {
    if (next === language) return;
    try {
        localStorage.setItem(STORAGE_KEY, next);
    } catch {
        // Nothing keeps the choice, so a reload would not show it either.
        return;
    }
    window.location.reload();
}

/**
 * The text in the page's language, with each {name} in it replaced by its parameter. Where one English text has two
 * translations, the key ends in what it is about, which is not shown: t('Draw|step').
 */
export function t(text: string, params?: Record<string, string | number>): string {
    const translated = dictionary[text] ?? text.replace(/\|\w+$/, '');
    if (!params) return translated;
    return translated.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}
