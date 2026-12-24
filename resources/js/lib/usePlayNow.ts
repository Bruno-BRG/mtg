import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { GameTable } from '../types/mtg';
import { api, ApiError, errorMessage } from './api';
import { t } from './i18n';
import { useSession } from './session';

const RETRY_MS = 2000;
/** The cards take up to a minute to load after the server, or the app on a phone, has just started. */
const RETRIES = 30;

/**
 * Starts a match against a bot and goes to its table. The server picks the deck when none is given: the one used last,
 * or a ready one. While its cards still load, the start waits for them.
 */
export function usePlayNow(): { play: (deckId?: number) => void; starting: boolean } {
    const navigate = useNavigate();
    const { showToast } = useSession();
    const [starting, setStarting] = useState(false);
    const left = useRef(false);
    useEffect(() => {
        left.current = false;
        return () => {
            left.current = true;
        };
    }, []);

    const play = useCallback(
        (deckId?: number) => {
            setStarting(true);
            const attempt = (retries: number) => {
                if (left.current) return;
                api.post<{ table: GameTable }>('/api/play', deckId === undefined ? {} : { deck_id: deckId })
                    .then(({ table }) => {
                        if (!left.current) void navigate(`/tables/${table.code}`);
                    })
                    .catch((failure: unknown) => {
                        if (failure instanceof ApiError && failure.status === 503 && retries > 0) {
                            window.setTimeout(() => attempt(retries - 1), RETRY_MS);
                            return;
                        }
                        setStarting(false);
                        showToast(errorMessage(failure, t('The match could not be started.')));
                    });
            };
            attempt(RETRIES);
        },
        [navigate, showToast],
    );
    return { play, starting };
}
