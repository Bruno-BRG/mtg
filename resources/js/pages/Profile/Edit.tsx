import React from 'react';
import { LogOut, Monitor, Settings, User as UserIcon } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { api, errorMessage } from '../../lib/api';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import { useForm } from '../../lib/useForm';
import type { MatchHistoryEntry, Progress } from '../../types/match';
import type { CardArtMode, DeckSummary, User } from '../../types/mtg';
import { AccountSettingsTab, type ProfileFormData } from './AccountSettingsTab';
import { DisplaySettingsTab } from './DisplaySettingsTab';
import { ProfileOverviewTab } from './ProfileOverviewTab';
import { t } from '../../lib/i18n';

type ProfileTab = 'overview' | 'account' | 'display';

function resolveTab(param: string | null, hash: string): ProfileTab {
    if (param === 'account' || param === 'display' || param === 'overview') return param;
    if (hash === '#performance' || hash === '#table') return 'display';
    return 'overview';
}

export default function ProfileEdit() {
    const { user } = useSession();
    if (!user) return null;
    return <ProfileHub user={user} />;
}

function ProfileHub({ user }: { user: User }) {
    usePageTitle(t('Profile — ManaForge'));
    const { setUser, logout, showToast } = useSession();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [savingArtMode, setSavingArtMode] = React.useState(false);

    const activeTab = resolveTab(searchParams.get('tab'), window.location.hash);

    const setTab = (tab: ProfileTab) => {
        if (tab === 'overview') {
            setSearchParams({}, { replace: true });
        } else {
            setSearchParams({ tab }, { replace: true });
        }
    };

    // Support anchor links from header / table settings (#performance, #table, #matches).
    React.useEffect(() => {
        const target = window.location.hash.slice(1);
        if (target === 'performance' || target === 'table' || target === 'matches') {
            requestAnimationFrame(() => {
                document.getElementById(target)?.scrollIntoView({ block: 'start' });
            });
        }
    }, [activeTab]);

    const history = useApi<{ matches: MatchHistoryEntry[] }>('/api/matches');
    const progress = useApi<Progress>('/api/progress');
    const decksApi = useApi<{ decks: DeckSummary[] }>('/api/decks');

    const form = useForm<ProfileFormData>({
        name: user.name,
        title: user.title,
        avatar_icon: user.avatar_icon,
        avatar_color: user.avatar_color,
        default_sleeve: user.default_sleeve,
        default_playmat: user.default_playmat,
        card_art_mode: user.card_art_mode || 'full',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        void form.patch<{ user: User }>('/api/profile', {
            onSuccess: (body) => {
                setUser(body.user);
                showToast(t('Profile saved.'));
            },
        });
    };

    const handleCardArtModeChange = async (mode: CardArtMode) => {
        if (mode === form.data.card_art_mode) return;
        form.setData('card_art_mode', mode);
        setSavingArtMode(true);
        try {
            const body = await api.patch<{ user: User }>('/api/profile', {
                ...form.data,
                card_art_mode: mode,
            });
            setUser(body.user);
            showToast(t('Card art updated.'));
        } catch (err: unknown) {
            showToast(errorMessage(err, t('Could not save card art preference.')));
        } finally {
            setSavingArtMode(false);
        }
    };

    const handleSignOut = () => {
        logout()
            .then(() => navigate('/'))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('Sign out failed.'))));
    };

    const tabs: { id: ProfileTab; label: string; icon: React.ReactNode }[] = [
        { id: 'overview', label: t('My profile'), icon: <UserIcon className="h-3.5 w-3.5" /> },
        { id: 'account', label: t('Account settings'), icon: <Settings className="h-3.5 w-3.5" /> },
        { id: 'display', label: t('Display settings'), icon: <Monitor className="h-3.5 w-3.5" /> },
    ];

    return (
        <AppLayout>
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 pb-8">
                {/* Centered Pill Navigation Bar */}
                <div className="flex justify-center">
                    <nav
                        aria-label={t('Profile sections')}
                        className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-line-strong bg-surface-1/90 p-1 shadow-lg"
                    >
                        {tabs.map((tab) => {
                            const active = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setTab(tab.id)}
                                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
                                        active
                                            ? 'bg-surface-3 text-white shadow-sm ring-1 ring-white/15'
                                            : 'text-ink-faint hover:text-ink'
                                    }`}
                                >
                                    {tab.icon}
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                        <span className="mx-1 hidden h-4 w-px bg-line sm:inline-block" aria-hidden="true" />
                        <button
                            type="button"
                            onClick={handleSignOut}
                            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-rose-400/90 transition hover:bg-rose-500/10 hover:text-rose-300"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>{t('Log out')}</span>
                        </button>
                    </nav>
                </div>

                {/* Active Tab Content */}
                {activeTab === 'overview' && (
                    <ProfileOverviewTab
                        user={user}
                        progress={progress.data}
                        matches={history.data?.matches ?? []}
                        matchesLoading={history.loading}
                        matchesError={history.error}
                        decks={decksApi.data?.decks ?? []}
                        decksLoading={decksApi.loading}
                    />
                )}

                {activeTab === 'account' && (
                    <AccountSettingsTab
                        user={user}
                        data={form.data}
                        processing={form.processing}
                        errors={form.errors}
                        onChange={(key, value) => form.setData(key, value)}
                        onSubmit={handleSubmit}
                        onSignOut={handleSignOut}
                    />
                )}

                {activeTab === 'display' && (
                    <DisplaySettingsTab
                        cardArtMode={form.data.card_art_mode}
                        savingArtMode={savingArtMode}
                        onChangeCardArtMode={(mode) => void handleCardArtModeChange(mode)}
                    />
                )}
            </div>
        </AppLayout>
    );
}
