import { useState } from 'react';
import {
    Crown,
    Gauge,
    Layers,
    Lightbulb,
    Loader2,
    ShieldAlert,
    Sparkles,
    Swords,
    TriangleAlert,
    Zap,
} from 'lucide-react';
import { useApi } from '../lib/useApi';
import { catalogImageUrl } from '../lib/cardArt';
import { ManaPip } from './ManaSymbols';
import type { DeckCardScore, DeckProfile, DeckRoleStat } from '../types/mtg';
import { cardName } from '../lib/cardWords';
import { serverText } from '../lib/serverText';
import { t } from '../lib/i18n';

interface DeckProfilePanelProps {
    deckId: number;
    /** Changes whenever the deck's cards change, so the profile is read again. */
    revision?: string;
    /** The short form for the ready room: plan, themes and the top notes. */
    compact?: boolean;
}

const STATUS_TONE: Record<DeckRoleStat['status'], string> = {
    low: 'text-[#f3a3a3]',
    ok: 'text-emerald-300',
    high: 'text-amber-300',
};

const STATUS_BAR: Record<DeckRoleStat['status'], string> = {
    low: 'bg-[#e06c6c]',
    ok: 'bg-emerald-400',
    high: 'bg-amber-400',
};

const SPEED_TONE: Record<string, string> = {
    Explosive: 'border-[#e06c6c]/60 text-[#f3a3a3]',
    Fast: 'border-amber-400/60 text-amber-200',
    Medium: 'border-gold/50 text-gold-soft',
    Slow: 'border-line-strong text-ink-muted',
};

function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
    return (
        <h4 className="mb-2 mt-5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
            {icon}
            {children}
        </h4>
    );
}

function ThemeBars({ profile }: { profile: DeckProfile }) {
    if (profile.themes.length === 0 && !profile.tribe) {
        return <p className="text-xs text-ink-muted">{t('No theme stands out yet.')}</p>;
    }
    return (
        <ul className="space-y-2">
            {profile.tribe && (
                <li className="profile-theme">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-ink">
                            {t('{type} tribal', { type: profile.tribe.type })}
                        </span>
                        <span className="tabular-nums text-ink-faint">
                            {t('{creatures} creatures · {payoffs} payoffs', {
                                creatures: profile.tribe.creatures,
                                payoffs: profile.tribe.payoffs,
                            })}
                        </span>
                    </div>
                    <div className="profile-bar">
                        <span
                            className="bg-gold"
                            style={{
                                width: `${Math.min(100, profile.tribe.creatures * 4 + profile.tribe.payoffs * 6)}%`,
                            }}
                        />
                    </div>
                </li>
            )}
            {profile.themes.map((theme) => (
                <li
                    key={theme.id}
                    className="profile-theme"
                    title={t('{blurb}\n{payoffs} payoffs, {enablers} enablers\n{value}', {
                        blurb: serverText(theme.blurb),
                        payoffs: theme.payoffs,
                        enablers: theme.enablers,
                        value: theme.examples.map(cardName).join(', '),
                    })}
                >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1 font-semibold text-ink">
                            {serverText(theme.label)}
                            {theme.commander && (
                                <Crown
                                    className="h-3 w-3 text-gold"
                                    aria-label={t('Your commander plays this theme')}
                                />
                            )}
                        </span>
                        <span className="tabular-nums text-ink-faint">
                            {t('{cards} cards · {strength}%', { cards: theme.cards, strength: theme.strength })}
                        </span>
                    </div>
                    <div className="profile-bar">
                        <span className="bg-gold" style={{ width: `${theme.strength}%` }} />
                    </div>
                </li>
            ))}
        </ul>
    );
}

function RoleGauge({ role }: { role: DeckRoleStat }) {
    const top = Math.max(role.max, role.count, 1) * 1.15;
    return (
        <li className="profile-role" title={role.cards.slice(0, 20).join(', ') || t('None yet')}>
            <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="truncate text-ink-muted">{serverText(role.label)}</span>
                <span className={`font-semibold tabular-nums ${STATUS_TONE[role.status]}`}>{role.count}</span>
            </div>
            <div className="profile-bar relative">
                {role.max < 99 && (
                    <span
                        className="profile-band"
                        style={{ left: `${(role.min / top) * 100}%`, width: `${((role.max - role.min) / top) * 100}%` }}
                    />
                )}
                <span className={STATUS_BAR[role.status]} style={{ width: `${(role.count / top) * 100}%` }} />
            </div>
            {role.max < 99 && (
                <p className="mt-0.5 text-[10px] tabular-nums text-ink-faint">
                    {t('aim {min}–{max}', { min: role.min, max: role.max })}
                </p>
            )}
        </li>
    );
}

function CardChips({ cards, empty }: { cards: DeckCardScore[]; empty: string }) {
    if (cards.length === 0) return <p className="text-xs text-ink-muted">{empty}</p>;
    return (
        <ul className="flex flex-col gap-1">
            {cards.map((card) => (
                <li
                    key={cardName(card.name)}
                    className="profile-card"
                    title={[...card.themes, ...card.roles].join(' · ') || t('No theme or key role')}
                >
                    {card.scryfall_id ? (
                        <img src={catalogImageUrl(card.scryfall_id, 'art_crop')} alt="" loading="lazy" />
                    ) : (
                        <span className="profile-card-empty" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-xs text-ink">{cardName(card.name)}</span>
                    <span className="text-[10px] tabular-nums text-ink-faint">{card.synergy}</span>
                </li>
            ))}
        </ul>
    );
}

function Notes({ notes }: { notes: DeckProfile['notes'] }) {
    if (notes.length === 0) return null;
    return (
        <ul className="space-y-1.5">
            {notes.map((note) => (
                <li key={note.text} className={`profile-note profile-note-${note.level}`}>
                    {note.level === 'warn' ? (
                        <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : note.level === 'good' ? (
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{serverText(note.text)}</span>
                </li>
            ))}
        </ul>
    );
}

function Header({ profile }: { profile: DeckProfile }) {
    return (
        <>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-gold">
                <Layers className="h-3.5 w-3.5" />
                {` ${t('Deck profile')}`}
            </p>
            <h3 className="mt-1 font-display text-xl leading-tight text-ink">{serverText(profile.archetype)}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{serverText(profile.archetype_blurb)}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
                <span
                    className={`profile-chip ${SPEED_TONE[profile.speed.label] ?? SPEED_TONE.Medium}`}
                    title={serverText(profile.speed.detail)}
                >
                    <Zap className="h-3 w-3" /> {serverText(profile.speed.label)} · {profile.speed.score}
                </span>
                <span
                    className="profile-chip border-line-strong text-ink-muted"
                    title={t('{total} answers, {cheap} at two mana or less, {instant_speed} at instant speed', {
                        total: profile.interaction.total,
                        cheap: profile.interaction.cheap,
                        instant_speed: profile.interaction.instant_speed,
                    })}
                >
                    <Swords className="h-3 w-3" />
                    {`  ${t('{rating} interaction', { rating: serverText(profile.interaction.rating) })}`}
                </span>
                <span className="profile-chip border-line-strong text-ink-muted">
                    <Gauge className="h-3 w-3" />
                    {` ${t('MV {value}', { value: profile.mana.average_cmc.toFixed(2) })}`}
                </span>
            </div>
        </>
    );
}

/**
 * The deck read the way a Commander player reads one: its plan (archetype, themes, tribe), the jobs its cards do
 * against the usual counts, how its mana holds up, how fast and interactive it is, which cards carry the plan and which
 * do least for it, and what to look at first.
 */
export function DeckProfilePanel({ deckId, revision = '', compact = false }: DeckProfilePanelProps) {
    const profile = useApi<DeckProfile>(`/api/decks/${deckId}/profile${revision ? `?r=${revision}` : ''}`);
    const [allRoles, setAllRoles] = useState(false);
    const data = profile.data;

    if (!data) {
        return (
            <section className="rounded-lg border border-line bg-surface-1 p-5">
                {profile.error ? (
                    <p className="flex items-center gap-2 text-xs text-ink-muted">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {` ${t('The deck profile could not be read.')}`}
                    </p>
                ) : (
                    <p className="flex items-center gap-2 text-xs text-ink-muted">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" />
                        {` ${t('Reading the deck…')}`}
                    </p>
                )}
            </section>
        );
    }

    if (compact) {
        return (
            <section className="profile-panel profile-compact">
                <Header profile={data} />
                <SectionTitle icon={<Sparkles className="h-3 w-3" />}>{t('Plan')}</SectionTitle>
                <ThemeBars profile={data} />
                {data.notes.length > 0 && (
                    <>
                        <SectionTitle icon={<Lightbulb className="h-3 w-3" />}>{t('Worth a look')}</SectionTitle>
                        <Notes notes={data.notes.slice(0, 3)} />
                    </>
                )}
            </section>
        );
    }

    const keyRoles = data.roles.filter((role) => role.max < 99 || role.count > 0);
    const shownRoles = allRoles ? keyRoles : keyRoles.slice(0, 9);
    const curveMax = Math.max(1, ...data.mana.curve);

    return (
        <section className="profile-panel rounded-lg border border-line bg-surface-1 p-5">
            <Header profile={data} />

            <SectionTitle icon={<Sparkles className="h-3 w-3" />}>{t('Themes')}</SectionTitle>
            <ThemeBars profile={data} />

            <SectionTitle icon={<Gauge className="h-3 w-3" />}>{t('Roles vs. the usual counts')}</SectionTitle>
            <ul className="grid grid-cols-3 gap-x-3 gap-y-2.5">
                {shownRoles.map((role) => (
                    <RoleGauge key={role.id} role={role} />
                ))}
            </ul>
            {keyRoles.length > 9 && (
                <button
                    type="button"
                    onClick={() => setAllRoles((value) => !value)}
                    className="mt-2 text-[11px] text-gold underline underline-offset-4"
                >
                    {allRoles ? t('Fewer roles') : t('All {count} roles', { count: keyRoles.length })}
                </button>
            )}

            <SectionTitle icon={<Layers className="h-3 w-3" />}>{t('Mana')}</SectionTitle>
            <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="profile-stat">
                    <dt>{t('Lands')}</dt>
                    <dd
                        className={
                            data.mana.lands < data.mana.land_min
                                ? 'text-[#f3a3a3]'
                                : data.mana.lands > data.mana.land_max
                                  ? 'text-amber-300'
                                  : ''
                        }
                    >
                        {data.mana.lands}
                    </dd>
                    <span>
                        {t('aim {land_min}–{land_max}', { land_min: data.mana.land_min, land_max: data.mana.land_max })}
                    </span>
                </div>
                <div className="profile-stat">
                    <dt>{t('Rocks & dorks')}</dt>
                    <dd>{data.mana.mana_rocks_and_dorks}</dd>
                    <span>{t('{nonlands} spells', { nonlands: data.mana.nonlands })}</span>
                </div>
                <div className="profile-stat">
                    <dt>{t('Speed')}</dt>
                    <dd>{data.speed.early_plays}</dd>
                    <span>{t('plays ≤ 2 MV')}</span>
                </div>
            </dl>
            <div className="profile-curve mt-3" aria-label={t('Mana curve')}>
                {data.mana.curve.map((count, cmc) => (
                    <div
                        key={cmc}
                        title={t('{count} spells at {value}', {
                            count,
                            value: cmc === data.mana.curve.length - 1 ? `${cmc}+` : cmc,
                        })}
                    >
                        <span style={{ height: `${(count / curveMax) * 100}%` }} />
                        <small>{cmc === data.mana.curve.length - 1 ? `${cmc}+` : cmc}</small>
                    </div>
                ))}
            </div>
            {data.mana.colors.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                    {data.mana.colors.map((color) => (
                        <li
                            key={color.color}
                            className="grid grid-cols-[18px_1fr_auto] items-center gap-2 text-[11px]"
                            title={t('{pips} coloured pips, {sources} sources', {
                                pips: color.pips,
                                sources: color.sources,
                            })}
                        >
                            <ManaPip symbol={color.color} size="xs" />
                            <div className="space-y-0.5">
                                <div className="profile-bar thin">
                                    <span className="bg-ink-muted" style={{ width: `${color.pip_share}%` }} />
                                </div>
                                <div className="profile-bar thin">
                                    <span
                                        className={STATUS_BAR[color.status]}
                                        style={{ width: `${color.source_share}%` }}
                                    />
                                </div>
                            </div>
                            <span className={`tabular-nums ${STATUS_TONE[color.status]}`}>
                                {color.pip_share}% / {color.source_share}%
                            </span>
                        </li>
                    ))}
                    <li className="text-[10px] text-ink-faint">
                        {t('Coloured costs / mana sources for each colour.')}
                    </li>
                </ul>
            )}

            <SectionTitle icon={<Crown className="h-3 w-3" />}>{t('Carries the plan')}</SectionTitle>
            <CardChips cards={data.core.slice(0, 8)} empty={t('No card stands out on the plan yet.')} />

            <SectionTitle icon={<TriangleAlert className="h-3 w-3" />}>{t('Weakest links')}</SectionTitle>
            <CardChips cards={data.weakest.slice(0, 6)} empty={t('Every card does a job or serves the plan.')} />

            {data.notes.length > 0 && (
                <>
                    <SectionTitle icon={<Lightbulb className="h-3 w-3" />}>{t('Worth a look')}</SectionTitle>
                    <Notes notes={data.notes} />
                </>
            )}
        </section>
    );
}

/** A short signature of a deck's cards, so the profile is read again after an edit. */
export function deckRevision(cards: { quantity: number; zone: string; card: { name: string } }[]): string {
    let hash = 0;
    for (const item of cards) {
        const line = `${item.quantity}${item.zone}${item.card.name}`;
        for (let i = 0; i < line.length; i++) hash = (hash * 31 + line.charCodeAt(i)) | 0;
    }
    return (hash >>> 0).toString(36);
}
