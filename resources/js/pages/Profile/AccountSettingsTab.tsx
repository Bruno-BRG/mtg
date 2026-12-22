import React from 'react';
import { Check, LogOut } from 'lucide-react';
import { AvatarMark } from '../../components/AvatarMark';
import { SleeveBack } from '../../components/SleeveBack';
import { playmatStyle } from '../../lib/cosmeticArt';
import {
    AVATAR_COLORS,
    AVATAR_OPTIONS,
    PLAYMAT_OPTIONS,
    SLEEVE_OPTIONS,
    getAvatar,
    getPlaymat,
} from '../../lib/cosmetics';
import type { CardArtMode, User } from '../../types/mtg';
import { t } from '../../lib/i18n';

export interface ProfileFormData {
    name: string;
    title: string;
    avatar_icon: string;
    avatar_color: string;
    default_sleeve: string;
    default_playmat: string;
    card_art_mode: CardArtMode;
}

interface AccountSettingsTabProps {
    user: User;
    data: ProfileFormData;
    processing: boolean;
    errors: Partial<Record<keyof ProfileFormData, string>>;
    onChange: <K extends keyof ProfileFormData>(key: K, value: ProfileFormData[K]) => void;
    onSubmit: (e: React.FormEvent) => void;
    onSignOut: () => void;
}

export const AccountSettingsTab: React.FC<AccountSettingsTabProps> = ({
    user,
    data,
    processing,
    errors,
    onChange,
    onSubmit,
    onSignOut,
}) => {
    const selectedAvatar = getAvatar(data.avatar_icon);
    const selectedPlaymat = getPlaymat(data.default_playmat);

    return (
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
            {/* Profile Picture & Identity */}
            <section className="sx-panel flex flex-col gap-5">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                        {t('Profile Identity')}
                    </span>
                    <button type="submit" disabled={processing} className="sx-btn-p">
                        {processing ? t('Saving…') : t('Save changes')}
                    </button>
                </div>

                <div className="flex items-center gap-4 rounded-xl border border-line bg-surface-2/60 p-4">
                    <span
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface-1 shadow-md"
                        style={{ boxShadow: `0 0 0 2.5px ${data.avatar_color}` }}
                    >
                        <AvatarMark id={selectedAvatar.id} className="h-7 w-7" />
                    </span>
                    <div className="min-w-0">
                        <b className="block truncate text-lg font-bold text-white">{data.name || t('Planeswalker')}</b>
                        <span className="mt-0.5 inline-block rounded-full border border-gold/30 bg-gold-dim px-2.5 py-0.5 text-[11px] font-medium text-gold-soft">
                            {data.title || t('Planeswalker')}
                        </span>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-xs font-medium text-ink-faint">{t('Avatar emblem')}</span>
                    <div className="sx-avgrid">
                        {AVATAR_OPTIONS.map((opt) => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => onChange('avatar_icon', opt.id)}
                                title={opt.label}
                                className={`sx-avopt${data.avatar_icon === opt.id ? ' on' : ''}`}
                            >
                                <i>
                                    <AvatarMark id={opt.id} className="h-5 w-5" />
                                </i>
                                <small>{opt.label}</small>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-xs font-medium text-ink-faint">{t('Ring colour')}</span>
                    <div className="sx-swatches">
                        {AVATAR_COLORS.map((hex) => (
                            <button
                                key={hex}
                                type="button"
                                aria-label={t('Avatar colour {hex}', { hex })}
                                onClick={() => onChange('avatar_color', hex)}
                                className={`sx-swatch${data.avatar_color === hex ? ' on' : ''}`}
                                style={{ backgroundColor: hex }}
                            />
                        ))}
                    </div>
                </div>
            </section>

            {/* Account Details */}
            <section className="sx-panel flex flex-col gap-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">{t('Account')}</span>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="sx-field">
                        <span>{t('Display name')}</span>
                        <input
                            type="text"
                            value={data.name}
                            onChange={(e) => onChange('name', e.target.value)}
                            placeholder={t('Your display name')}
                        />
                        {errors.name && <small className="sx-danger">{errors.name}</small>}
                    </label>
                    <label className="sx-field">
                        <span>{t('Title')}</span>
                        <input
                            type="text"
                            value={data.title}
                            onChange={(e) => onChange('title', e.target.value)}
                            placeholder={t('e.g. Archmage')}
                        />
                        {errors.title && <small className="sx-danger">{errors.title}</small>}
                    </label>
                </div>
                <label className="sx-field">
                    <span>{t('Email')}</span>
                    <input type="email" value={user.email} disabled className="opacity-65 cursor-not-allowed" />
                </label>
            </section>

            {/* Cosmetics: Sleeves & Playmats */}
            <section className="sx-panel flex flex-col gap-5">
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                            {t('Table Cosmetics')}
                        </span>
                        <p className="mt-0.5 text-xs text-ink-faint">
                            {t('Your default sleeves and playmat when sitting down at a table.')}
                        </p>
                    </div>
                    <button type="submit" disabled={processing} className="sx-btn-p">
                        {processing ? t('Saving…') : t('Save changes')}
                    </button>
                </div>

                {/* Live Playmat & Sleeve Preview */}
                <div className="sx-matshow" style={playmatStyle(selectedPlaymat.id, data.default_sleeve)}>
                    <span className="sx-matring" />
                    <div className="sx-matrow">
                        <span className="sx-bigav" style={{ boxShadow: `inset 0 0 0 2px ${data.avatar_color}` }}>
                            <AvatarMark id={selectedAvatar.id} className="h-7 w-7" />
                        </span>
                        <div className="flex flex-col gap-1">
                            <b className="sx-h4">{data.name || t('Planeswalker')}</b>
                            <span className="sx-pill">{data.title || t('Planeswalker')}</span>
                        </div>
                    </div>
                    <div className="sx-matfoot">
                        <div className="flex flex-col gap-0.5">
                            <span className="sx-small" style={{ opacity: 0.8 }}>
                                {t('Playmat')}
                            </span>
                            <b>{selectedPlaymat.name}</b>
                        </div>
                        <div className="sx-slvsmall" style={{ width: 88 }}>
                            <SleeveBack sleeveId={data.default_sleeve} />
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-xs font-medium text-ink-faint">{t('Sleeves')}</span>
                    <div className="sx-sleeves">
                        {SLEEVE_OPTIONS.map((sleeve) => {
                            const active = data.default_sleeve === sleeve.id;
                            return (
                                <button
                                    key={sleeve.id}
                                    type="button"
                                    onClick={() => onChange('default_sleeve', sleeve.id)}
                                    className={`sx-sleeve${active ? ' on' : ''}`}
                                >
                                    <div style={{ width: 90 }}>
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
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-xs font-medium text-ink-faint">{t('Playmats')}</span>
                    <div className="sx-matgrid">
                        {PLAYMAT_OPTIONS.map((mat) => {
                            const active = data.default_playmat === mat.id;
                            return (
                                <button
                                    key={mat.id}
                                    type="button"
                                    onClick={() => onChange('default_playmat', mat.id)}
                                    className={`sx-mat${active ? ' on' : ''}`}
                                    style={playmatStyle(mat.id, data.default_sleeve)}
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
                </div>
            </section>

            {/* Session / Danger Zone */}
            <section className="rounded-2xl border border-rose-500/25 bg-rose-950/15 p-5">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-rose-400">{t('Session')}</span>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <b className="block text-sm font-semibold text-ink">{t('Sign out of ManaForge')}</b>
                        <span className="text-xs text-ink-faint">{t('End your current session on this browser.')}</span>
                    </div>
                    <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                    >
                        <LogOut className="h-3.5 w-3.5" />
                        {t('Sign out')}
                    </button>
                </div>
            </section>
        </form>
    );
};
