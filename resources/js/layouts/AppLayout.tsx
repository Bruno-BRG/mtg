import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
    ChevronDown,
    Gauge,
    Languages,
    Layers,
    LogOut,
    Monitor,
    Palette,
    Settings,
    Smartphone,
    User as UserIcon,
} from 'lucide-react';
import { AvatarMark } from '../components/AvatarMark';
import { getAvatar } from '../lib/cosmetics';
import { errorMessage } from '../lib/api';
import { PERFORMANCE_MODES, setPerformanceMode, setShowFps, usePerformanceMode, useShowFps } from '../lib/performance';
import { ANDROID_APP, inPhoneApp } from '../lib/origin';
import { useSession } from '../lib/session';
import { forgetNext } from '../lib/signIn';
import { applyTheme, COMMANDER_THEMES, getSavedThemeId } from '../lib/themes';
import { currentLanguage, LANGUAGES, setLanguage, t } from '../lib/i18n';

interface AppLayoutProps {
    children: React.ReactNode;
    /** On a phone or tablet the page fills the screen below the header and only its .sx-scroll part scrolls. */
    fit?: boolean;
}

const LOGO_DOTS = ['#f5e6c8', '#4fa3d1', '#7c6f8a', '#d45d48', '#4fa36b'];

export const AppLayout: React.FC<AppLayoutProps> = ({ children, fit = false }) => {
    const { user, toast, logout, showToast } = useSession();
    const navigate = useNavigate();
    const currentPath = useLocation().pathname;
    const [themeId, setThemeId] = useState<string>(() => getSavedThemeId());
    const [themeOpen, setThemeOpen] = useState(false);
    const [languageOpen, setLanguageOpen] = useState(false);
    const [performanceOpen, setPerformanceOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const menusRef = useRef<HTMLDivElement>(null);
    const performanceMode = usePerformanceMode();
    const showFps = useShowFps();

    useEffect(() => {
        applyTheme(themeId);
    }, [themeId]);

    useEffect(() => {
        const onThemeChange = (e: Event) => {
            const detail = (e as CustomEvent<string>).detail;
            if (typeof detail === 'string') setThemeId(detail);
        };
        window.addEventListener('manaforge:theme-change', onThemeChange);
        return () => window.removeEventListener('manaforge:theme-change', onThemeChange);
    }, []);

    useEffect(() => {
        if (!themeOpen && !languageOpen && !performanceOpen && !userMenuOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (menusRef.current && !menusRef.current.contains(e.target as Node)) {
                setThemeOpen(false);
                setLanguageOpen(false);
                setPerformanceOpen(false);
                setUserMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setThemeOpen(false);
                setLanguageOpen(false);
                setPerformanceOpen(false);
                setUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [themeOpen, languageOpen, performanceOpen, userMenuOpen]);

    const navItems = [
        { href: '/', label: t('Play'), active: currentPath === '/' || currentPath.startsWith('/tables') },
        { href: '/decks', label: t('Decks'), active: currentPath.startsWith('/decks') },
        { href: '/drafts', label: t('Draft'), active: currentPath.startsWith('/drafts') },
        { href: '/brawl', label: t('Brawl'), active: currentPath.startsWith('/brawl') },
        { href: '/cards', label: t('Cards'), active: currentPath.startsWith('/cards') },
    ];

    const signOut = () => {
        logout()
            .then(() => {
                forgetNext();
                return navigate('/');
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, t('Sign out failed.'))));
    };

    const avatar = getAvatar(user?.avatar_icon);

    return (
        <div className="sx-root">
            <header className="sx-top">
                <Link to="/" className="sx-logo" aria-hidden="true" title={t('ManaForge')}>
                    {LOGO_DOTS.map((color) => (
                        <i key={color} style={{ background: color }} />
                    ))}
                </Link>
                <Link to="/" className="sx-brand">
                    {t('ManaForge')}
                </Link>

                <nav className="sx-nav">
                    {navItems.map((item) => (
                        <Link key={item.href} to={item.href} className={item.active ? 'on' : undefined}>
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="sx-right" ref={menusRef}>
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setThemeOpen((o) => !o);
                                setLanguageOpen(false);
                                setPerformanceOpen(false);
                                setUserMenuOpen(false);
                            }}
                            title={t('Choose Commander theme')}
                            aria-label={t('Choose Commander theme')}
                            className="sx-iconbtn"
                        >
                            <Palette className="h-4 w-4" />
                        </button>
                        {themeOpen && (
                            <div className="absolute right-0 mt-2 w-60 rounded-lg border border-line-strong bg-surface-1 p-2 shadow-2xl">
                                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                                    {t('Commander Theme')}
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
                            onClick={() => {
                                setLanguageOpen((o) => !o);
                                setThemeOpen(false);
                                setPerformanceOpen(false);
                                setUserMenuOpen(false);
                            }}
                            title={t('Language')}
                            aria-label={t('Language')}
                            aria-expanded={languageOpen}
                            className="sx-iconbtn"
                        >
                            <Languages className="h-4 w-4" />
                        </button>
                        {languageOpen && (
                            <div className="absolute right-0 mt-2 w-60 rounded-lg border border-line-strong bg-surface-1 p-2 shadow-2xl">
                                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                                    {t('Language')}
                                </p>
                                <div className="mt-1 flex flex-col gap-1">
                                    {LANGUAGES.map((entry) => (
                                        <button
                                            key={entry.id}
                                            type="button"
                                            lang={entry.id}
                                            onClick={() => setLanguage(entry.id)}
                                            className={`rounded-md px-2.5 py-2 text-left text-xs font-semibold transition ${
                                                currentLanguage() === entry.id
                                                    ? 'bg-gold-dim text-gold-soft ring-1 ring-gold/50'
                                                    : 'text-ink hover:bg-surface-2'
                                            }`}
                                        >
                                            {entry.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setPerformanceOpen((o) => !o);
                                setLanguageOpen(false);
                                setThemeOpen(false);
                                setUserMenuOpen(false);
                            }}
                            title={t('Performance')}
                            aria-label={t('Performance')}
                            aria-expanded={performanceOpen}
                            className="sx-iconbtn"
                        >
                            <Gauge className="h-4 w-4" />
                        </button>
                        {performanceOpen && (
                            <div className="absolute right-0 mt-2 w-72 rounded-lg border border-line-strong bg-surface-1 p-2 shadow-2xl">
                                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                                    {t('Performance')}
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
                                    <span className="text-xs text-ink">{t('Show frame rate on the table')}</span>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={showFps}
                                        aria-label={t('Show frame rate on the table')}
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
                                        {t('More in your profile')}
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>
                    {user ? (
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setUserMenuOpen((o) => !o);
                                    setLanguageOpen(false);
                                    setThemeOpen(false);
                                    setPerformanceOpen(false);
                                }}
                                aria-expanded={userMenuOpen}
                                aria-haspopup="menu"
                                className="sx-user cursor-pointer transition hover:brightness-110"
                            >
                                <span className="sx-av" style={{ boxShadow: `0 0 0 2px ${user.avatar_color}` }}>
                                    <AvatarMark id={avatar.id} className="h-4 w-4" />
                                </span>
                                <span className="text-left">
                                    <b>{user.name}</b>
                                    <small>{user.title}</small>
                                </span>
                                <ChevronDown
                                    className={`ml-0.5 h-3.5 w-3.5 text-ink-faint transition-transform ${
                                        userMenuOpen ? 'rotate-180' : ''
                                    }`}
                                />
                            </button>

                            {userMenuOpen && (
                                <div
                                    role="menu"
                                    className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-line-strong bg-surface-1 p-2 shadow-2xl"
                                >
                                    <div className="flex items-center gap-3 border-b border-line px-2.5 pb-3 pt-1.5">
                                        <span
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2"
                                            style={{ boxShadow: `0 0 0 2px ${user.avatar_color}` }}
                                        >
                                            <AvatarMark id={avatar.id} className="h-5 w-5" />
                                        </span>
                                        <div className="min-w-0">
                                            <b className="block truncate text-sm font-semibold text-white">
                                                {user.name}
                                            </b>
                                            <span className="block truncate text-[11px] text-ink-faint">
                                                {user.title || t('Planeswalker')}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="mt-1.5 flex flex-col gap-0.5">
                                        <Link
                                            to="/profile"
                                            role="menuitem"
                                            onClick={() => setUserMenuOpen(false)}
                                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition hover:bg-surface-2 hover:text-white"
                                        >
                                            <UserIcon className="h-4 w-4 text-ink-faint" />
                                            <span>{t('My profile')}</span>
                                        </Link>
                                        <Link
                                            to="/decks"
                                            role="menuitem"
                                            onClick={() => setUserMenuOpen(false)}
                                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition hover:bg-surface-2 hover:text-white"
                                        >
                                            <Layers className="h-4 w-4 text-ink-faint" />
                                            <span>{t('My decks')}</span>
                                        </Link>
                                        <Link
                                            to="/profile?tab=account"
                                            role="menuitem"
                                            onClick={() => setUserMenuOpen(false)}
                                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition hover:bg-surface-2 hover:text-white"
                                        >
                                            <Settings className="h-4 w-4 text-ink-faint" />
                                            <span>{t('Account settings')}</span>
                                        </Link>
                                        <Link
                                            to="/profile?tab=display"
                                            role="menuitem"
                                            onClick={() => setUserMenuOpen(false)}
                                            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition hover:bg-surface-2 hover:text-white"
                                        >
                                            <Monitor className="h-4 w-4 text-ink-faint" />
                                            <span>{t('Display settings')}</span>
                                        </Link>
                                        {!inPhoneApp() && (
                                            <a
                                                href={ANDROID_APP}
                                                download
                                                role="menuitem"
                                                onClick={() => setUserMenuOpen(false)}
                                                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition hover:bg-surface-2 hover:text-white"
                                            >
                                                <Smartphone className="h-4 w-4 text-ink-faint" />
                                                <span>{t('Android app')}</span>
                                            </a>
                                        )}
                                    </div>

                                    <div className="mt-1.5 border-t border-line pt-1.5">
                                        <button
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                                setUserMenuOpen(false);
                                                signOut();
                                            }}
                                            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-400 transition hover:bg-rose-500/10 hover:text-rose-300"
                                        >
                                            <LogOut className="h-4 w-4" />
                                            <span>{t('Log out')}</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            <Link to="/login" onClick={forgetNext} className="sx-btn-s">
                                {t('Sign in')}
                            </Link>
                            <Link to="/register" onClick={forgetNext} className="sx-btn-p">
                                {t('Create account')}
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

            <main className={fit ? 'sx-main sx-fit' : 'sx-main'}>{children}</main>
        </div>
    );
};
