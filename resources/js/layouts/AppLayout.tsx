import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { LogOut, Palette } from 'lucide-react';
import { ArcaneBackdrop } from '../components/ArcaneBackdrop';
import { AvatarMark } from '../components/AvatarMark';
import { getAvatar } from '../lib/cosmetics';
import { errorMessage } from '../lib/api';
import { useSession } from '../lib/session';
import { applyTheme, COMMANDER_THEMES, getSavedThemeId } from '../lib/themes';

interface AppLayoutProps {
    children: React.ReactNode;
    fullWidth?: boolean;
    /** Card art blurred behind the whole page, so the page takes its colour from the art. */
    backdropArt?: string | null;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children, fullWidth = false, backdropArt = null }) => {
    const { user, toast, logout, showToast } = useSession();
    const navigate = useNavigate();
    const currentPath = useLocation().pathname;
    const [themeId, setThemeId] = useState<string>(() => getSavedThemeId());
    const [themeOpen, setThemeOpen] = useState(false);

    useEffect(() => {
        applyTheme(themeId);
    }, [themeId]);

    const navItems = [
        { href: '/', label: 'Play', active: currentPath === '/' || currentPath.startsWith('/tables') },
        { href: '/decks', label: 'Decks', active: currentPath.startsWith('/decks') },
        { href: '/brawl', label: 'Brawl', active: currentPath.startsWith('/brawl') },
        { href: '/cards', label: 'Cards', active: currentPath.startsWith('/cards') },
    ];

    const signOut = () => {
        logout()
            .then(() => navigate('/'))
            .catch((failure: unknown) => showToast(errorMessage(failure, 'Sign out failed.')));
    };

    const avatar = getAvatar(user?.avatar_icon);

    return (
        <div className="relative min-h-screen bg-void text-ink">
            {backdropArt && (
                <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
                    <img
                        src={backdropArt}
                        alt=""
                        className="h-full w-full scale-110 transform-gpu object-cover opacity-20 blur-3xl"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-void/50 via-void/75 to-void" />
                </div>
            )}
            <ArcaneBackdrop />

            <header className="sticky top-0 z-40 border-b border-line/70 bg-void/95 pointer-fine:bg-void/80 pointer-fine:backdrop-blur-md">
                <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-3 sm:gap-8 sm:px-8">
                    <Link to="/" className="flex items-center gap-2.5">
                        <span className="flex items-center gap-0.5" aria-hidden="true" title="ManaForge">
                            <span className="h-2 w-2 rounded-full bg-[#f5e6c8] ring-1 ring-black/40" />
                            <span className="h-2 w-2 rounded-full bg-[#4fa3d1] ring-1 ring-black/40" />
                            <span className="h-2 w-2 rounded-full bg-[#7c6f8a] ring-1 ring-black/40" />
                            <span className="h-2 w-2 rounded-full bg-[#d45d48] ring-1 ring-black/40" />
                            <span className="h-2 w-2 rounded-full bg-[#4fa36b] ring-1 ring-black/40" />
                        </span>
                        <span className="hidden font-display text-[17px] font-semibold uppercase tracking-[0.18em] text-ink sm:inline">
                            ManaForge
                        </span>
                    </Link>

                    <nav className="flex h-full items-center gap-1">
                        {navItems.map((item) => (
                            <Link
                                key={item.href}
                                to={item.href}
                                className={`relative flex h-full items-center px-2 text-[13px] font-medium transition-colors sm:px-3 sm:text-sm ${
                                    item.active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                                }`}
                            >
                                {item.label}
                                {item.active && (
                                    <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-gold" />
                                )}
                            </Link>
                        ))}
                    </nav>

                    <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setThemeOpen((o) => !o)}
                                title="Choose Commander theme"
                                aria-label="Choose Commander theme"
                                className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-1/80 text-gold transition-colors hover:border-gold/60 hover:bg-surface-2"
                            >
                                <Palette className="h-4 w-4" />
                            </button>
                            {themeOpen && (
                                <div className="absolute right-0 mt-2 w-60 rounded-lg border border-line-strong bg-surface-1 p-2 shadow-2xl">
                                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                                        Commander Theme
                                    </p>
                                    <div className="mt-1 flex flex-col gap-1">
                                        {COMMANDER_THEMES.map((t) => (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => {
                                                    setThemeId(t.id);
                                                    setThemeOpen(false);
                                                }}
                                                className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition ${
                                                    themeId === t.id
                                                        ? 'bg-gold-dim text-gold-soft ring-1 ring-gold/50'
                                                        : 'text-ink hover:bg-surface-2'
                                                }`}
                                            >
                                                <span
                                                    className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                                                    style={{
                                                        background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})`,
                                                    }}
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-xs font-semibold">{t.name}</span>
                                                    <span className="block truncate text-[10px] text-ink-faint">
                                                        {t.subtitle}
                                                    </span>
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        {user ? (
                            <>
                                <Link
                                    to="/profile"
                                    className="flex items-center gap-2.5 rounded-full border border-line bg-surface-1/80 py-1 pl-1 pr-1 transition-colors hover:border-line-strong sm:pr-3.5"
                                >
                                    <span
                                        className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-3 text-sm"
                                        style={{ boxShadow: `inset 0 0 0 1.5px ${user.avatar_color}` }}
                                    >
                                        <AvatarMark id={avatar.id} className="h-4 w-4" />
                                    </span>
                                    <span className="hidden leading-tight sm:block">
                                        <span className="block text-[13px] font-medium text-ink">{user.name}</span>
                                        <span className="block text-[11px] text-ink-faint">{user.title}</span>
                                    </span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={signOut}
                                    title="Sign out"
                                    aria-label="Sign out"
                                    className="flex h-9 w-9 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-surface-2 hover:text-danger"
                                >
                                    <LogOut className="h-4 w-4" strokeWidth={1.75} />
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className="px-3 py-1.5 text-sm font-medium text-ink-muted hover:text-ink"
                                >
                                    Sign in
                                </Link>
                                <Link to="/register" className="btn-primary rounded px-4 py-1.5 text-sm font-semibold">
                                    Create account
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            {typeof toast === 'string' && toast.length > 0 && (
                <div className="fixed bottom-5 right-5 z-50 rounded-md border border-line-strong bg-surface-3 px-4 py-3 text-sm text-ink shadow-lg">
                    {toast}
                </div>
            )}

            <main className={`relative ${fullWidth ? '' : 'mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-8'}`}>
                {children}
            </main>
        </div>
    );
};
