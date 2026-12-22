import { t } from './i18n';

/** The table's quick emotes, as the server accepts them (POST /match/emotes), with the text each one shows. */
export const EMOTES = [
    { id: 'hello', text: t('Hello!') },
    { id: 'nice', text: t('Nice!') },
    { id: 'thinking', text: t('Thinking…') },
    { id: 'oops', text: t('Oops') },
    { id: 'good_game', text: t('Good game') },
] as const;

export type EmoteId = (typeof EMOTES)[number]['id'];

/** An emote a seat sent, as the match stream brings it. */
export interface SeatEmote {
    seat: number;
    emote: EmoteId;
}

export function emoteText(id: string): string | null {
    return EMOTES.find((emote) => emote.id === id)?.text ?? null;
}

const HIDE_KEY = 'manaforge.hideOpponentEmotes';

/** Whether the opponents' emotes are hidden on this device. */
export function readHideOpponentEmotes(): boolean {
    try {
        return localStorage.getItem(HIDE_KEY) === '1';
    } catch {
        return false;
    }
}

export function setHideOpponentEmotes(hide: boolean): void {
    try {
        if (hide) localStorage.setItem(HIDE_KEY, '1');
        else localStorage.removeItem(HIDE_KEY);
    } catch {
        // Private browsing may refuse storage; the choice then lasts for this page only.
    }
}
