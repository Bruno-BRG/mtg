import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { readGet, writeGet } from './getCache';

export interface ApiState<T> {
    data: T | null;
    error: Error | null;
    /** True only while the first load is pending; reloads keep the previous data on screen. */
    loading: boolean;
    /** True while a reload is pending after the first load has settled. */
    refreshing: boolean;
    reload: () => void;
    setData: (value: T | null) => void;
}

/**
 * Reads `path`, sharing the request (and a 30 s result) with every other component that asks for the same path.
 * `fresh` skips the cache for a reload and updates it with the new answer.
 */
function sharedGet<T>(path: string, fresh: boolean): Promise<T> {
    if (!fresh) {
        const cached = readGet<T>(path);
        if (cached) return cached;
    }
    const promise = api.get<T>(path);
    writeGet(path, promise);
    return promise;
}

/** Loads GET `path` on mount and whenever `path` changes. Pass null to skip the request. */
export function useApi<T>(path: string | null): ApiState<T> {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<Error | null>(null);
    const [loading, setLoading] = useState(path !== null);
    const [refreshing, setRefreshing] = useState(false);
    const [version, setVersion] = useState(0);
    const loadedPath = useRef<string | null | undefined>(undefined);
    const bypass = useRef(false);

    useEffect(() => {
        if (path === null) {
            loadedPath.current = null;
            setLoading(false);
            setRefreshing(false);
            return;
        }
        let cancelled = false;
        const first = loadedPath.current !== path;
        const fresh = bypass.current;
        bypass.current = false;
        if (first) setLoading(true);
        else setRefreshing(true);

        sharedGet<T>(path, fresh)
            .then((result) => {
                if (cancelled) return;
                setData(result);
                setError(null);
            })
            .catch((failure: unknown) => {
                if (cancelled) return;
                setError(failure instanceof Error ? failure : new Error('Request failed.'));
            })
            .finally(() => {
                if (cancelled) return;
                loadedPath.current = path;
                setLoading(false);
                setRefreshing(false);
            });
        return () => {
            cancelled = true;
        };
    }, [path, version]);

    const reload = useCallback(() => {
        bypass.current = true;
        setVersion((v) => v + 1);
    }, []);

    return { data, error, loading, refreshing, reload, setData };
}

/** Sets the browser tab title for the page that is mounted. */
export function usePageTitle(title: string) {
    useEffect(() => {
        document.title = title;
    }, [title]);
}
