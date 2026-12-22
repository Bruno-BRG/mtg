import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { GameTable } from '../types/mtg';
import { api, errorMessage } from './api';
import { t } from './i18n';
import { useSession } from './session';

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

/** Starts the tutorial's match and goes to its table. Someone without an account signs in first. */
export function useTutorial(): { start: () => void; starting: boolean } {
    const navigate = useNavigate();
    const { user, showToast } = useSession();
    const [starting, setStarting] = useState(false);
    const start = () => {
        if (!user) {
            void navigate('/login');
            return;
        }
        setStarting(true);
        api.post<{ table: GameTable }>('/api/tutorial')
            .then(({ table }) => navigate(`/tables/${table.code}`))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The tutorial could not be started.'))))
            .finally(() => setStarting(false));
    };
    return { start, starting };
}
