import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Gauge, LogOut, Palette } from 'lucide-react';
import { AvatarMark } from '../components/AvatarMark';
import { getAvatar } from '../lib/cosmetics';
import { errorMessage } from '../lib/api';
import { PERFORMANCE_MODES, setPerformanceMode, setShowFps, usePerformanceMode, useShowFps } from '../lib/performance';
import { useSession } from '../lib/session';
import { applyTheme, COMMANDER_THEMES, getSavedThemeId } from '../lib/themes';

interface AppLayoutProps {
    children: React.ReactNode;
}

const LOGO_DOTS = ['#f5e6c8', '#4fa3d1', '#7c6f8a', '#d45d48', '#4fa36b'];

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
    const { user, toast, logout, showToast } = useSession();
    const navigate = useNavigate();
    const currentPath = useLocation().pathname;
    const [themeId, setThemeId] = useState<string>(() => getSavedThemeId());
    const [themeOpen, setThemeOpen] = useState(false);
    const [performanceOpen, setPerformanceOpen] = useState(false);
    const performanceMode = usePerformanceMode();
    const showFps = useShowFps();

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
        <div className="sx-root">
            <header className="sx-top">
                <Link to="/" className="sx-logo" aria-hidden="true" title="ManaForge">
                    {LOGO_DOTS.map((color) => (
                        <i key={color} style={{ background: color }} />
                    ))}
                </Link>
                <Link to="/" className="sx-brand">
                    ManaForge
                </Link>

                <nav className="sx-nav">
                    {navItems.map((item) => (
                        <Link key={item.href} to={item.href} className={item.active ? 'on' : undefined}>
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="sx-right">
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setThemeOpen((o) => !o)}
                            title="Choose Commander theme"
                            aria-label="Choose Commander theme"
                            className="sx-iconbtn"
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
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setPerformanceOpen((o) => !o)}
                            title="Performance"
                            aria-label="Performance"
                            aria-expanded={performanceOpen}
                            className="sx-iconbtn"
                        >
                            <Gauge className="h-4 w-4" />
                        </button>
                        {performanceOpen && (
                            <div className="absolute right-0 mt-2 w-72 rounded-lg border border-line-strong bg-surface-1 p-2 shadow-2xl">
                                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                                    Performance
                                </p>
                                <div className="mt-1 flex flex-col gap-1">
                                    {PERFORMANCE_MODES.map((entry) => (
                                        <button
                                            key={entry.id}
                                            type="button"
                                            onClick={() => setPerformanceMode(entry.id)}
                                            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition ${
                                                performanceMode === entry.id
                                                    ? 'bg-gold-dim text-gold-soft ring-1 ring-gold/50'
                                                    : 'text-ink hover:bg-surface-2'
                                            }`}
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-xs font-semibold">
                                                    {entry.name}
                                                </span>
                                                <span className="block text-[10px] text-ink-faint">
                                                    {entry.description}
                                                </span>
                                            </span>
                                        </button>
                                    ))}
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-3 border-t border-line px-2.5 pt-2 pb-1">
                                    <span className="text-xs text-ink">Show frame rate on the table</span>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={showFps}
                                        aria-label="Show frame rate on the table"
                                        onClick={() => setShowFps(!showFps)}
                                        className={`sx-switch${showFps ? ' on' : ''}`}
                                    >
                                        <i />
                                    </button>
                                </div>
                                {user && (
                                    <Link
                                        to="/profile#performance"
                                        onClick={() => setPerformanceOpen(false)}
                                        className="block px-2.5 pt-1 pb-1.5 text-[11px] text-gold-soft hover:underline"
                                    >
                                        More in your profile
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                    {user ? (
                        <>
                            <Link to="/profile" className="sx-user">
                                <span className="sx-av" style={{ boxShadow: `0 0 0 2px ${user.avatar_color}` }}>
                                    <AvatarMark id={avatar.id} className="h-4 w-4" />
                                </span>
                                <span>
                                    <b>{user.name}</b>
                                    <small>{user.title}</small>
                                </span>
                            </Link>
                            <button
                                type="button"
                                onClick={signOut}
                                title="Sign out"
                                aria-label="Sign out"
                                className="sx-iconbtn"
                            >
                                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="sx-btn-s">
                                Sign in
                            </Link>
                            <Link to="/register" className="sx-btn-p">
                                Create account
                            </Link>
                        </>
                    )}
                </div>
            </header>

            {typeof toast === 'string' && toast.length > 0 && (
                <div className="fixed bottom-5 right-5 z-50 rounded-md border border-line-strong bg-surface-3 px-4 py-3 text-sm text-ink shadow-lg">
                    {toast}
                </div>
            )}

            <main className="sx-main">{children}</main>
        </div>
    );
};
