import { CustomSelect } from '../../components/CustomSelect';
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
import { DEVICE_OPTIONS, setDeviceSetting, useDevice } from '../../lib/device';
import {
    levelOf,
    PERFORMANCE_MODES,
    setPerformanceMode,
    setShowFps,
    usePerformanceMode,
    useShowFps,
} from '../../lib/performance';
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
    const performanceMode = usePerformanceMode();
    const showFps = useShowFps();
    const device = useDevice();
    // The header's performance menu links here by anchor, which the router does not scroll to by itself.
    React.useEffect(() => {
        if (window.location.hash === '#performance') {
            document.getElementById('performance')?.scrollIntoView({ block: 'start' });
        }
    }, []);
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
            <div className="sx-row sx-between">
                <div className="sx-col">
                    <h1 className="sx-h1">Profile</h1>
                    <span className="sx-muted">Your name, avatar, and the sleeves and playmat you play with.</span>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="sx-prof">
                {/* Left: live preview */}
                <section className="sx-panel sx-col">
                    <span className="sx-label">Preview</span>
                    <div className="sx-matshow" style={playmatStyle(selectedPlaymat.id)}>
                        <span className="sx-matring" />
                        <div className="sx-matrow">
                            <span
                                className="sx-bigav"
                                style={{ boxShadow: `inset 0 0 0 2px ${form.data.avatar_color}` }}
                            >
                                <AvatarMark id={selectedAvatar.id} className="h-7 w-7" />
                            </span>
                            <div className="sx-col" style={{ gap: 6 }}>
                                <b className="sx-h4">{form.data.name || 'Planeswalker'}</b>
                                <span className="sx-pill">{form.data.title || 'Planeswalker'}</span>
                            </div>
                        </div>
                        <div className="sx-matfoot">
                            <div className="sx-col" style={{ gap: 2 }}>
                                <span className="sx-small" style={{ opacity: 0.8 }}>
                                    Playmat
                                </span>
                                <b>{selectedPlaymat.name}</b>
                            </div>
                            <div className="sx-slvsmall" style={{ width: 96 }}>
                                <SleeveBack sleeveId={form.data.default_sleeve} />
                            </div>
                        </div>
                    </div>
                    <button type="submit" disabled={form.processing} className="sx-btn-p sx-block">
                        {form.processing ? 'Saving…' : 'Save changes'}
                    </button>
                </section>

                {/* Right: the settings, stacked */}
                <div className="sx-col sx-pcol">
                    <section className="sx-panel sx-col">
                        <h2 className="sx-h4">Account</h2>
                        <div className="sx-fields">
                            <label className="sx-field">
                                <span>Name</span>
                                <input
                                    type="text"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                />
                            </label>
                            <label className="sx-field">
                                <span>Title</span>
                                <input
                                    type="text"
                                    value={form.data.title}
                                    onChange={(e) => form.setData('title', e.target.value)}
                                    placeholder="e.g. Archmage"
                                />
                            </label>
                        </div>
                        <div className="sx-col" style={{ gap: 8 }}>
                            <span className="sx-small sx-muted">Avatar</span>
                            <div className="sx-avgrid">
                                {AVATAR_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => form.setData('avatar_icon', opt.id)}
                                        title={opt.label}
                                        className={`sx-avopt${form.data.avatar_icon === opt.id ? ' on' : ''}`}
                                    >
                                        <i>
                                            <AvatarMark id={opt.id} className="h-5 w-5" />
                                        </i>
                                        <small>{opt.label}</small>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="sx-col" style={{ gap: 8 }}>
                            <span className="sx-small sx-muted">Avatar colour</span>
                            <div className="sx-swatches">
                                {AVATAR_COLORS.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        aria-label={`Avatar colour ${hex}`}
                                        onClick={() => form.setData('avatar_color', hex)}
                                        className={`sx-swatch${form.data.avatar_color === hex ? ' on' : ''}`}
                                        style={{ backgroundColor: hex }}
                                    />
                                ))}
                            </div>
                        </div>
                    </section>

                    <section className="sx-panel sx-col">
                        <h2 className="sx-h4">Card art</h2>
                        <span className="sx-small sx-muted">
                            How cards look in the catalogue, in decks and on the table.
                        </span>
                        <div className="sx-optgrid">
                            {CARD_ART_MODES.map((mode) => {
                                const active = form.data.card_art_mode === mode.id;
                                return (
                                    <button
                                        key={mode.id}
                                        type="button"
                                        onClick={() => form.setData('card_art_mode', mode.id)}
                                        className={`sx-optrow${active ? ' on' : ''}`}
                                    >
                                        <span className="sx-thumb">
                                            <ProxyCard
                                                card={STARTER_COMMANDER_DECK[0].card}
                                                artMode={mode.id}
                                                size="xs"
                                                interactive={false}
                                                className="shrink-0"
                                            />
                                        </span>
                                        <div>
                                            <b>{mode.name}</b>
                                            <small>{mode.description}</small>
                                        </div>
                                        {active && (
                                            <span className="sx-check">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="sx-motion">
                            <label htmlFor="card-motion" className="sx-label2">
                                Card motion
                            </label>
                            <span id="card-motion-help" className="sx-small sx-muted">
                                Saved on this browser. Off keeps drag and tap controls without tilt.
                            </span>
                            <CustomSelect
                                value={String(motion)}
                                onChange={(v) => {
                                    const value = v as CardMotion;
                                    setMotion(value);
                                    setCardMotion(value);
                                }}
                                options={[
                                    { value: 'full', label: 'Full' },
                                    { value: 'subtle', label: 'Subtle' },
                                    { value: 'off', label: 'Off' },
                                ]}
                            />
                        </div>
                        {form.errors.card_art_mode && <p className="sx-danger">{form.errors.card_art_mode}</p>}
                    </section>

                    <section className="sx-panel sx-col" id="performance" style={{ scrollMarginTop: 72 }}>
                        <h2 className="sx-h4">Performance</h2>
                        <span className="sx-small sx-muted">
                            How much the table and the pages draw. Saved on this browser, so a tablet can run lighter
                            than your computer.
                        </span>
                        <div className="sx-optgrid">
                            {PERFORMANCE_MODES.map((entry) => {
                                const active = performanceMode === entry.id;
                                return (
                                    <button
                                        key={entry.id}
                                        type="button"
                                        onClick={() => setPerformanceMode(entry.id)}
                                        className={`sx-optrow${active ? ' on' : ''}`}
                                    >
                                        <div>
                                            <b>{entry.name}</b>
                                            <small>{entry.description}</small>
                                        </div>
                                        {active && (
                                            <span className="sx-check">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <span className="sx-small sx-muted">
                            This device draws at <b>{levelOf(performanceMode)}</b>.
                        </span>
                        <div className="sx-motion">
                            <label className="sx-row sx-toggle-row">
                                Show frame rate on the table
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={showFps}
                                    onClick={() => setShowFps(!showFps)}
                                    className={`sx-switch${showFps ? ' on' : ''}`}
                                >
                                    <i />
                                </button>
                            </label>
                            <span className="sx-small sx-muted">
                                A counter in the corner of the table, to compare the modes on your device.
                            </span>
                        </div>
                    </section>

                    <section className="sx-panel sx-col">
                        <h2 className="sx-h4">Interface</h2>
                        <span className="sx-small sx-muted">
                            Auto picks the layout from the screen and touch input.
                        </span>
                        <div className="sx-optgrid">
                            {DEVICE_OPTIONS.map((entry) => {
                                const active = device.setting === entry.id;
                                return (
                                    <button
                                        key={entry.id}
                                        type="button"
                                        onClick={() => setDeviceSetting(entry.id)}
                                        className={`sx-optrow${active ? ' on' : ''}`}
                                    >
                                        <div>
                                            <b>{entry.name}</b>
                                            <small>{entry.description}</small>
                                        </div>
                                        {active && (
                                            <span className="sx-check">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <section className="sx-panel sx-col">
                        <h2 className="sx-h4">Sleeves</h2>
                        <div className="sx-sleeves">
                            {SLEEVE_OPTIONS.map((sleeve) => {
                                const active = form.data.default_sleeve === sleeve.id;
                                return (
                                    <button
                                        key={sleeve.id}
                                        type="button"
                                        onClick={() => form.setData('default_sleeve', sleeve.id)}
                                        className={`sx-sleeve${active ? ' on' : ''}`}
                                    >
                                        <div style={{ width: 96 }}>
                                            <SleeveBack sleeveId={sleeve.id} compact />
                                        </div>
                                        <b>{sleeve.name}</b>
                                        <small>{sleeve.subtitle}</small>
                                        {active && (
                                            <span className="sx-check">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <section className="sx-panel sx-col">
                        <h2 className="sx-h4">Playmats</h2>
                        <div className="sx-matgrid">
                            {PLAYMAT_OPTIONS.map((mat) => {
                                const active = form.data.default_playmat === mat.id;
                                return (
                                    <button
                                        key={mat.id}
                                        type="button"
                                        onClick={() => form.setData('default_playmat', mat.id)}
                                        className={`sx-mat${active ? ' on' : ''}`}
                                        style={playmatStyle(mat.id)}
                                    >
                                        <b>{mat.name}</b>
                                        <small>{mat.subtitle}</small>
                                        {active && (
                                            <span className="sx-check">
                                                <Check className="h-3 w-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                </div>
            </form>
        </AppLayout>
    );
}
