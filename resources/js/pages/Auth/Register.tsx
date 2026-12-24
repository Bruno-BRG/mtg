import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { api } from '../../lib/api';
import { AvatarMark } from '../../components/AvatarMark';
import { AVATAR_COLORS, AVATAR_OPTIONS } from '../../lib/cosmetics';
import { useSession } from '../../lib/session';
import { signInReason } from '../../lib/signIn';
import { useForm } from '../../lib/useForm';
import { usePageTitle } from '../../lib/useApi';
import type { User } from '../../types/mtg';
import { t } from '../../lib/i18n';

const DEFAULT_AVATAR_ICON = 'dragon';
const DEFAULT_AVATAR_COLOR = '#d9b26a';

export default function Register() {
    usePageTitle(t('Create an account — ManaForge'));
    const navigate = useNavigate();
    const { setUser } = useSession();
    const [reason] = useState(signInReason);

    const form = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        avatar_icon: DEFAULT_AVATAR_ICON,
        avatar_color: DEFAULT_AVATAR_COLOR,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const { name, email, password, password_confirmation, avatar_icon, avatar_color } = form.data;
        const avatarChosen = avatar_icon !== DEFAULT_AVATAR_ICON || avatar_color !== DEFAULT_AVATAR_COLOR;

        void form.post<{ user: User }>('/api/auth/register', {
            body: { name, email, password, password_confirmation },
            onSuccess: (body) => {
                setUser(body.user);
                if (!avatarChosen) {
                    void navigate('/');
                    return;
                }
                // The register endpoint takes no avatar, so the chosen avatar is saved as a profile update.
                api.patch<{ user: User }>('/api/profile', { avatar_icon, avatar_color })
                    .then((updated) => setUser(updated.user))
                    .catch(() => undefined)
                    .finally(() => navigate('/'));
            },
        });
    };

    return (
        <AppLayout>
            <div className="mx-auto max-w-md py-16">
                <div>
                    <div className="mb-6">
                        <h1 className="text-3xl text-ink">{t('Create an account')}</h1>
                        <p className="mt-1 text-sm text-ink-muted">
                            {reason ?? t('Save your decks and pick your sleeves.')}
                        </p>
                    </div>

                    <a
                        href="/oauth2/authorization/google"
                        className="btn-secondary mb-5 flex w-full items-center justify-center gap-2.5 rounded-md px-4 py-2.5 text-sm font-medium text-ink"
                    >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                            <path
                                fill="#EA4335"
                                d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                            />
                        </svg>
                        {t('Continue with Google')}
                    </a>

                    <div className="mb-5 flex items-center gap-3 text-xs text-ink-faint">
                        <span className="h-px flex-1 bg-line" />
                        <span>{t('or with email')}</span>
                        <span className="h-px flex-1 bg-line" />
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <p className="mb-2 text-sm font-medium text-ink-muted">{t('Avatar')}</p>
                            <div className="flex flex-wrap gap-2">
                                {AVATAR_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => form.setData('avatar_icon', opt.id)}
                                        title={opt.label}
                                        className={`flex h-10 w-10 items-center justify-center rounded-md text-lg transition ${
                                            form.data.avatar_icon === opt.id
                                                ? 'border-2 border-gold bg-surface-1'
                                                : 'border border-line bg-void hover:bg-surface-1'
                                        }`}
                                    >
                                        <AvatarMark id={opt.id} className="h-5 w-5" />
                                    </button>
                                ))}
                            </div>
                            <div className="mt-3 flex items-center gap-2">
                                {AVATAR_COLORS.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => form.setData('avatar_color', hex)}
                                        className={`h-6 w-6 rounded-full transition ${
                                            form.data.avatar_color === hex
                                                ? 'scale-115 ring-2 ring-ink ring-offset-2 ring-offset-void'
                                                : 'opacity-75 hover:opacity-100'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                    />
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-ink-muted">{t('Name')}</label>
                            <input
                                type="text"
                                required
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                            />
                            {form.errors.name && <p className="mt-1 text-xs text-danger">{form.errors.name}</p>}
                        </div>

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

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">
                                    {t('Password')}
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    placeholder={t('At least 8 characters')}
                                    className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                />
                                {form.errors.password && (
                                    <p className="mt-1 text-xs text-danger">{form.errors.password}</p>
                                )}
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">
                                    {t('Confirm password')}
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={form.data.password_confirmation}
                                    onChange={(e) => form.setData('password_confirmation', e.target.value)}
                                    placeholder={t('Repeat password')}
                                    className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                />
                            </div>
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
                            {form.processing ? t('Creating account…') : t('Create account')}
                        </button>
                    </form>

                    <p className="mt-6 text-sm text-ink-muted">
                        {`${t('Already have an account?')} `}
                        <Link to="/login" className="font-medium text-ink underline underline-offset-4 hover:text-gold">
                            {t('Sign in')}
                        </Link>
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
