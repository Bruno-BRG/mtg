import React from 'react';
import { Link, useNavigate } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { api } from '../../lib/api';
import { AvatarMark } from '../../components/AvatarMark';
import { AVATAR_COLORS, AVATAR_OPTIONS } from '../../lib/cosmetics';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { usePageTitle } from '../../lib/useApi';
import type { User } from '../../types/mtg';

const DEFAULT_AVATAR_ICON = 'dragon';
const DEFAULT_AVATAR_COLOR = '#d9b26a';

export default function Register() {
    usePageTitle('Create an account — ManaForge');
    const navigate = useNavigate();
    const { setUser } = useSession();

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
                        <h1 className="text-3xl text-ink">Create an account</h1>
                        <p className="mt-1 text-sm text-ink-muted">Save your decks and pick your sleeves.</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <p className="mb-2 text-sm font-medium text-ink-muted">Avatar</p>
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
                            <label className="mb-1.5 block text-sm font-medium text-ink-muted">Name</label>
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
                            <label className="mb-1.5 block text-sm font-medium text-ink-muted">Email</label>
                            <input
                                type="email"
                                required
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                placeholder="you@example.com"
                                className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                            />
                            {form.errors.email && <p className="mt-1 text-xs text-danger">{form.errors.email}</p>}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">Password</label>
                                <input
                                    type="password"
                                    required
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    placeholder="At least 8 characters"
                                    className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                />
                                {form.errors.password && (
                                    <p className="mt-1 text-xs text-danger">{form.errors.password}</p>
                                )}
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">
                                    Confirm password
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={form.data.password_confirmation}
                                    onChange={(e) => form.setData('password_confirmation', e.target.value)}
                                    placeholder="Repeat password"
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
                            {form.processing ? 'Creating account…' : 'Create account'}
                        </button>
                    </form>

                    <p className="mt-6 text-sm text-ink-muted">
                        Already have an account?{' '}
                        <Link to="/login" className="font-medium text-ink underline underline-offset-4 hover:text-gold">
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
