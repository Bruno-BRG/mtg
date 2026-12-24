import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { useSession } from '../../lib/session';
import { signInReason } from '../../lib/signIn';
import { useForm } from '../../lib/useForm';
import { usePageTitle } from '../../lib/useApi';
import type { User } from '../../types/mtg';
import { t } from '../../lib/i18n';

/** What the server's redirect after a failed Google sign-in (?error=) means for the person. */
const GOOGLE_ERRORS: Record<string, string> = {
    google_failed: t('Google sign-in did not finish. Try again.'),
    google_email: t('Google did not share an email address for this account.'),
};

export default function Login() {
    usePageTitle(t('Sign in — ManaForge'));
    const navigate = useNavigate();
    const { setUser } = useSession();
    const [reason] = useState(signInReason);
    const [params] = useSearchParams();
    const googleError = GOOGLE_ERRORS[params.get('error') ?? ''] ?? null;

    const form = useForm({
        email: '',
        password: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        void form.post<{ user: User }>('/api/auth/login', {
            onSuccess: (body) => {
                setUser(body.user);
                void navigate('/');
            },
        });
    };

    return (
        <AppLayout>
            <div className="mx-auto max-w-sm py-16">
                <div>
                    <div className="mb-6">
                        <h1 className="text-3xl text-ink">{t('Sign in')}</h1>
                        <p className="mt-1 text-sm text-ink-muted">{reason ?? t('Welcome back.')}</p>
                    </div>

                    {googleError && (
                        <p role="alert" className="mb-4 text-xs text-danger">
                            {googleError}
                        </p>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-ink-muted">{t('Email')}</label>
                            <input
                                type="email"
                                required
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                placeholder={t('you@example.com')}
                                className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                            />
                            {form.errors.email && <p className="mt-1 text-xs text-danger">{form.errors.email}</p>}
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-ink-muted">{t('Password')}</label>
                            <input
                                type="password"
                                required
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                                placeholder="••••••••"
                                className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                            />
                            {form.errors.password && <p className="mt-1 text-xs text-danger">{form.errors.password}</p>}
                        </div>

                        {form.errors._form && (
                            <p role="alert" className="text-xs text-danger">
                                {form.errors._form}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="btn-primary w-full rounded-md px-4 py-2.5 text-sm font-semibold"
                        >
                            {form.processing ? t('Signing in…') : t('Sign in')}
                        </button>
                    </form>

                    <div className="my-5 flex items-center gap-3 text-xs text-ink-faint">
                        <span className="h-px flex-1 bg-line" />
                        <span>{t('or')}</span>
                        <span className="h-px flex-1 bg-line" />
                    </div>

                    <a
                        href="/oauth2/authorization/google"
                        className="btn-secondary flex w-full items-center justify-center gap-2.5 rounded-md px-4 py-2.5 text-sm font-medium text-ink"
                    >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                            <path
                                fill="#EA4335"
                                d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                            />
                        </svg>
                        {t('Continue with Google')}
                    </a>

                    <p className="mt-6 text-sm text-ink-muted">
                        {`${t("Don't have an account yet?")} `}
                        <Link
                            to="/register"
                            className="font-medium text-ink underline underline-offset-4 hover:text-gold"
                        >
                            {t('Create account')}
                        </Link>
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
