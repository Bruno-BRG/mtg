import React from 'react';
import { Check } from 'lucide-react';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { usePageTitle } from '../../lib/useApi';
import { AppLayout } from '../../layouts/AppLayout';
import { SleeveBack } from '../../components/SleeveBack';
import { AvatarMark } from '../../components/AvatarMark';
import { playmatStyle } from '../../lib/cosmeticArt';
import {
    AVATAR_COLORS,
    AVATAR_OPTIONS,
    PLAYMAT_OPTIONS,
    SLEEVE_OPTIONS,
    getAvatar,
    getPlaymat,
} from '../../lib/cosmetics';
import { readCardMotion, setCardMotion, type CardMotion } from '../../lib/cardMotion';
import { CARD_ART_MODES } from '../../lib/cardArt';
import { ProxyCard } from '../../components/ProxyCard';
import { STARTER_COMMANDER_DECK } from '../../lib/starterDeck';
import type { User } from '../../types/mtg';

export default function ProfileEdit() {
    const { user } = useSession();
    if (!user) return null;
    return <ProfileForm user={user} />;
}

function ProfileForm({ user }: { user: User }) {
    usePageTitle('Profile — ManaForge');
    const { setUser, showToast } = useSession();
    const [motion, setMotion] = React.useState<CardMotion>('full');
    React.useEffect(() => setMotion(readCardMotion()), []);
    const form = useForm({
        name: user.name,
        title: user.title,
        avatar_icon: user.avatar_icon,
        avatar_color: user.avatar_color,
        default_sleeve: user.default_sleeve,
        default_playmat: user.default_playmat,
        card_art_mode: user.card_art_mode || 'full',
    });

    const selectedAvatar = getAvatar(form.data.avatar_icon);
    const selectedPlaymat = getPlaymat(form.data.default_playmat);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        void form.patch<{ user: User }>('/api/profile', {
            onSuccess: (body) => {
                setUser(body.user);
                showToast('Profile saved.');
            },
        });
    };

    return (
        <AppLayout>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="page-title">Profile</h1>
                    <p className="mt-1 text-sm text-ink-muted">
                        Your name, avatar, and the sleeves and playmat you play with.
                    </p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left Column: Live Preview Card */}
                <div className="lg:col-span-4 space-y-5">
                    <div className="rounded-lg border border-line bg-surface-1 p-6">
                        <p className="mb-4 text-sm font-medium text-ink-muted">Preview</p>

                        {/* Playmat + Profile + Sleeve Live Showcase */}
                        <div
                            className="relative overflow-hidden rounded-md border border-line p-5"
                            style={playmatStyle(selectedPlaymat.id)}
                        >
                            <div className="flex items-center gap-3.5">
                                <div
                                    className="flex h-14 w-14 items-center justify-center rounded-md text-2xl"
                                    style={{
                                        backgroundColor: '#0e0e10',
                                        boxShadow: `inset 0 0 0 2px ${form.data.avatar_color}`,
                                    }}
                                >
                                    <AvatarMark id={selectedAvatar.id} className="h-7 w-7" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-semibold text-ink">
                                        {form.data.name || 'Planeswalker'}
                                    </h2>
                                    <span className="inline-block rounded border border-line bg-surface-1 px-2.5 py-0.5 text-xs font-medium text-gold-soft">
                                        {form.data.title || 'Planeswalker'}
                                    </span>
                                </div>
                            </div>

                            <div className="mt-6 flex items-end justify-between gap-4">
                                <div className="text-xs text-ink-muted">
                                    <span className="block text-xs text-ink-faint">Playmat</span>
                                    <span className="font-semibold text-ink">{selectedPlaymat.name}</span>
                                </div>
                                <div className="w-24 shrink-0 rotate-3">
                                    <SleeveBack sleeveId={form.data.default_sleeve} />
                                </div>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="mt-5 w-full rounded-md bg-gold px-4 py-2.5 text-sm font-semibold text-gold-ink transition hover:bg-gold-soft disabled:opacity-50"
                        >
                            {form.processing ? 'Saving…' : 'Save changes'}
                        </button>
                    </div>
                </div>

                {/* Right Column: Controls */}
                <div className="lg:col-span-8 space-y-6">
                    {/* Identity & Avatar */}
                    <div className="rounded-lg border border-line bg-surface-1 p-6">
                        <h2 className="section-title mb-4">Account</h2>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">Name</label>
                                <input
                                    type="text"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-ink-muted">Title</label>
                                <input
                                    type="text"
                                    value={form.data.title}
                                    onChange={(e) => form.setData('title', e.target.value)}
                                    placeholder="e.g. Archmage"
                                    className="w-full rounded-md border border-line bg-void px-4 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none"
                                />
                            </div>
                        </div>

                        <div className="mt-5">
                            <label className="mb-2 block text-sm font-medium text-ink-muted">Avatar</label>
                            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                                {AVATAR_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => form.setData('avatar_icon', opt.id)}
                                        title={opt.label}
                                        className={`flex h-11 items-center justify-center rounded-md text-xl transition ${
                                            form.data.avatar_icon === opt.id
                                                ? 'border-2 border-gold bg-surface-2'
                                                : 'border border-line bg-void hover:bg-surface-2'
                                        }`}
                                    >
                                        <AvatarMark id={opt.id} className="h-5 w-5" />
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="mt-5">
                            <label className="mb-2 block text-sm font-medium text-ink-muted">Avatar colour</label>
                            <div className="flex flex-wrap gap-3">
                                {AVATAR_COLORS.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => form.setData('avatar_color', hex)}
                                        className={`h-8 w-8 rounded-full transition ${
                                            form.data.avatar_color === hex
                                                ? 'scale-115 ring-2 ring-ink ring-offset-2 ring-offset-surface-1'
                                                : 'opacity-75 hover:opacity-100'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Card Art Display Preference */}
                    <div className="rounded-lg border border-line bg-surface-1 p-6">
                        <h2 className="section-title mb-1">Card art</h2>
                        <p className="mb-4 text-sm text-ink-muted">
                            How cards look in the catalogue, in decks and on the table.
                        </p>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {CARD_ART_MODES.map((mode) => {
                                const active = form.data.card_art_mode === mode.id;
                                return (
                                    <button
                                        key={mode.id}
                                        type="button"
                                        onClick={() => form.setData('card_art_mode', mode.id)}
                                        className={`group relative flex items-center gap-4 rounded-md border p-3 text-left transition ${
                                            active
                                                ? 'border-gold bg-surface-2'
                                                : 'border-line bg-void hover:border-line-strong hover:bg-surface-2'
                                        }`}
                                    >
                                        <ProxyCard
                                            card={STARTER_COMMANDER_DECK[0].card}
                                            artMode={mode.id}
                                            size="xs"
                                            interactive={false}
                                            className="shrink-0"
                                        />
                                        <span>
                                            <span className="block text-sm font-semibold text-ink">{mode.name}</span>
                                            <span className="mt-1 block text-xs text-ink-muted">
                                                {mode.description}
                                            </span>
                                        </span>
                                        {active && (
                                            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded bg-gold text-gold-ink">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <fieldset className="mt-5 border-t border-line pt-4">
                            <legend className="sr-only">Card motion</legend>
                            <label htmlFor="card-motion" className="block text-sm font-semibold">
                                Card motion
                            </label>
                            <p id="card-motion-help" className="mb-2 text-xs text-ink-muted">
                                Saved on this browser. Off keeps drag and tap controls without tilt or glare.
                            </p>
                            <select
                                id="card-motion"
                                aria-describedby="card-motion-help"
                                value={motion}
                                onChange={(e) => {
                                    const value = e.target.value as CardMotion;
                                    setMotion(value);
                                    setCardMotion(value);
                                }}
                                className="rounded border border-line bg-void px-3 py-2 text-sm"
                            >
                                <option value="full">Full</option>
                                <option value="subtle">Subtle</option>
                                <option value="off">Off</option>
                            </select>
                        </fieldset>
                        {form.errors.card_art_mode && (
                            <p className="mt-2 text-xs text-danger">{form.errors.card_art_mode}</p>
                        )}
                    </div>

                    {/* Sleeves Selector */}
                    <div className="rounded-lg border border-line bg-surface-1 p-6">
                        <h2 className="section-title mb-4">Sleeves</h2>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                            {SLEEVE_OPTIONS.map((sleeve) => {
                                const active = form.data.default_sleeve === sleeve.id;
                                return (
                                    <button
                                        key={sleeve.id}
                                        type="button"
                                        onClick={() => form.setData('default_sleeve', sleeve.id)}
                                        className={`group relative flex flex-col items-center rounded-md border p-3 text-left transition ${
                                            active
                                                ? 'border-gold bg-surface-2'
                                                : 'border-line bg-void hover:border-line-strong hover:bg-surface-2'
                                        }`}
                                    >
                                        <div className="w-24">
                                            <SleeveBack sleeveId={sleeve.id} compact />
                                        </div>
                                        <span className="mt-2.5 text-xs font-semibold text-ink">{sleeve.name}</span>
                                        <span className="text-center text-xs text-ink-muted line-clamp-1">
                                            {sleeve.subtitle}
                                        </span>
                                        {active && (
                                            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded bg-gold text-gold-ink">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Playmat Selector */}
                    <div className="rounded-lg border border-line bg-surface-1 p-6">
                        <h2 className="section-title mb-4">Playmats</h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {PLAYMAT_OPTIONS.map((mat) => {
                                const active = form.data.default_playmat === mat.id;
                                return (
                                    <button
                                        key={mat.id}
                                        type="button"
                                        onClick={() => form.setData('default_playmat', mat.id)}
                                        className={`relative flex min-h-32 flex-col justify-end overflow-hidden rounded-md border p-4 text-left transition ${
                                            active ? 'border-gold' : 'border-line hover:border-line-strong'
                                        }`}
                                        style={playmatStyle(mat.id)}
                                    >
                                        <p className="mt-3 text-sm font-semibold text-ink">{mat.name}</p>
                                        <p className="text-xs text-ink-muted">{mat.subtitle}</p>
                                        {active && (
                                            <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded bg-gold text-gold-ink">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
