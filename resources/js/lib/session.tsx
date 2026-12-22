import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { api, ApiError } from './api';
import type { User } from '../types/mtg';
import { t } from './i18n';

interface SessionValue {
    user: User | null;
    /** True until the first GET /api/auth/me has answered. */
    loading: boolean;
    setUser: (user: User | null) => void;
    refresh: () => Promise<User | null>;
    logout: () => Promise<void>;
    toast: string | null;
    showToast: (message: string) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

const TOAST_MS = 3500;

export function SessionProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        try {
            const body = await api.get<{ user: User | null }>('/api/auth/me');
            setUser(body.user);
            return body.user;
        } catch (failure) {
            if (failure instanceof ApiError && failure.status === 401) setUser(null);
            return null;
        }
    }, []);

    useEffect(() => {
        void refresh().finally(() => setLoading(false));
    }, [refresh]);

    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(null), TOAST_MS);
        return () => window.clearTimeout(timer);
    }, [toast]);

    const logout = useCallback(async () => {
        await api.post('/api/auth/logout');
        setUser(null);
        // Logout clears the XSRF-TOKEN cookie; reading /me issues a fresh one for the next sign-in or sign-up.
        await refresh();
    }, [refresh]);

    const value = useMemo<SessionValue>(
        () => ({ user, loading, setUser, refresh, logout, toast, showToast: setToast }),
        [user, loading, refresh, logout, toast],
    );

    return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
    const session = useContext(SessionContext);
    if (!session) throw new Error('useSession must be used inside SessionProvider.');
    return session;
}

/** Shows the page only to a signed-in user; anyone else is sent to the sign-in page. */
export function RequireUser({ children }: { children: ReactNode }) {
    const { user, loading } = useSession();
    if (loading) return <p className="px-6 py-16 text-sm text-ink-muted">{t('Loading…')}</p>;
    if (!user) return <Navigate to="/login" replace />;
    return <>{children}</>;
}
