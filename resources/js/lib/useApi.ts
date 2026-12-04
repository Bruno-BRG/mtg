import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

export interface ApiState<T> {
    data: T | null;
    error: Error | null;
    /** True only while the first load is pending; reloads keep the previous data on screen. */
    loading: boolean;
    reload: () => void;
    setData: (value: T | null) => void;
}

/** Loads GET `path` on mount and whenever `path` changes. Pass null to skip the request. */
export function useApi<T>(path: string | null): ApiState<T> {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<Error | null>(null);
    const [loading, setLoading] = useState(path !== null);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        if (path === null) {
            setLoading(false);
            return;
        }
        const controller = new AbortController();
        setLoading(true);
        api.get<T>(path, controller.signal)
            .then((result) => {
                setData(result);
                setError(null);
            })
            .catch((failure: unknown) => {
                if (controller.signal.aborted) return;
                setError(failure instanceof Error ? failure : new Error('Request failed.'));
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [path, version]);

    const reload = useCallback(() => setVersion((v) => v + 1), []);

    return { data, error, loading, reload, setData };
}

/** Sets the browser tab title for the page that is mounted. */
export function usePageTitle(title: string) {
    useEffect(() => {
        document.title = title;
    }, [title]);
}
