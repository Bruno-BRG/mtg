import React from 'react';
import { Link, useNavigate } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { usePageTitle } from '../../lib/useApi';
import type { User } from '../../types/mtg';

export default function Login() {
    usePageTitle('Sign in — ManaForge');
    const navigate = useNavigate();
    const { setUser } = useSession();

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
                        <h1 className="text-3xl text-ink">Sign in</h1>
                        <p className="mt-1 text-sm text-ink-muted">Welcome back.</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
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

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-ink-muted">Password</label>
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
                            {form.processing ? 'Signing in…' : 'Sign in'}
                        </button>
                    </form>

                    <p className="mt-6 text-sm text-ink-muted">
                        Don&apos;t have an account yet?{' '}
                        <Link
                            to="/register"
                            className="font-medium text-ink underline underline-offset-4 hover:text-gold"
                        >
                            Create account
                        </Link>
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
