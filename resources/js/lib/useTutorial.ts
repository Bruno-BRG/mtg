import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { GameTable } from '../types/mtg';
import { api, errorMessage } from './api';
import { t } from './i18n';
import { useSession } from './session';
import { forgetNext, LEARN_TO_PLAY, readNext, rememberNext } from './signIn';

const HIDDEN_KEY = 'manaforge.tutorial.hidden';

/** Whether the lobby still offers the tutorial. */
export function tutorialOffered(): boolean {
    try {
        return localStorage.getItem(HIDDEN_KEY) === null;
    } catch {
        return true;
    }
}

export function dismissTutorial(): void {
    try {
        localStorage.setItem(HIDDEN_KEY, '1');
    } catch {
        // Without storage the offer comes back on the next visit.
    }
}

/** Starts the tutorial's match and goes to its table. Someone without an account signs in first, and is told why. */
export function useTutorial(): { start: () => void; starting: boolean } {
    const navigate = useNavigate();
    const { user, showToast } = useSession();
    const [starting, setStarting] = useState(false);
    const start = useCallback(() => {
        if (!user) {
            rememberNext(LEARN_TO_PLAY);
            void navigate('/login');
            return;
        }
        setStarting(true);
        api.post<{ table: GameTable }>('/api/tutorial')
            .then(({ table }) => navigate(`/tables/${table.code}`))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The tutorial could not be started.'))))
            .finally(() => setStarting(false));
    }, [user, navigate, showToast]);
    return { start, starting };
}

/** After a sign-in, takes the person to what they asked for before it: the page they came from, or the tutorial. */
export function useAfterSignIn(startTutorial: () => void): void {
    const navigate = useNavigate();
    useEffect(() => {
        const next = readNext();
        forgetNext();
        if (next === LEARN_TO_PLAY) startTutorial();
        else if (next !== null) void navigate(next, { replace: true });
    }, [navigate, startTutorial]);
}
