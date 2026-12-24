import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api, ApiError } from './api';
import type { User } from '../types/mtg';
import { t } from './i18n';
import { rememberNext } from './signIn';

interface SessionValue {
    user: User | null;
    /** True until the first GET /api/auth/me has answered. */
    loading: boolean;
    /** The server could not say who is here, so a missing user does not mean a missing account. */
    unreachable: boolean;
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
    const [unreachable, setUnreachable] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        try {
            const body = await api.get<{ user: User | null }>('/api/auth/me');
            setUser(body.user);
            setUnreachable(false);
            return body.user;
        } catch (failure) {
            const signedOut = failure instanceof ApiError && failure.status === 401;
            if (signedOut) setUser(null);
            setUnreachable(!signedOut);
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
        () => ({ user, loading, unreachable, setUser, refresh, logout, toast, showToast: setToast }),
        [user, loading, unreachable, refresh, logout, toast],
    );

    return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
    const session = useContext(SessionContext);
    if (!session) throw new Error('useSession must be used inside SessionProvider.');
    return session;
}

/** Sends someone without an account to sign in, which says why and then brings them back to this page. */
export function SendToSignIn() {
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    useEffect(() => {
        rememberNext(pathname + search);
        void navigate('/login', { replace: true });
    }, [pathname, search, navigate]);
    return null;
}

/** Shows the page only to a signed-in user; anyone else gets `guest`, or the sign-in page without one. */
export function RequireUser({ children, guest }: { children: ReactNode; guest?: ReactNode }) {
    const { user, loading, unreachable, refresh } = useSession();
    if (loading) return <p className="px-6 py-16 text-sm text-ink-muted">{t('Loading…')}</p>;
    if (user) return <>{children}</>;
    if (unreachable) {
        return (
            <div className="px-6 py-16">
                <p role="alert" className="text-sm text-danger">
                    {t('The server could not be reached. Check your connection.')}
                </p>
                <button type="button" onClick={() => void refresh()} className="sx-btn-s mt-4">
                    {t('Try again')}
                </button>
            </div>
        );
    }
    return <>{guest ?? <SendToSignIn />}</>;
}
