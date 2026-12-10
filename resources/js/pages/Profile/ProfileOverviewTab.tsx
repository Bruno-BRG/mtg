import React from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Download, Play, Swords, Trophy } from 'lucide-react';
import { AvatarMark } from '../../components/AvatarMark';
import { SxPips } from '../../components/SxPips';
import { errorMessage } from '../../lib/api';
import { catalogImageUrl } from '../../lib/cardArt';
import { playmatStyle } from '../../lib/cosmeticArt';
import { getAvatar, getPlaymat } from '../../lib/cosmetics';
import { RESULT_LABEL, hasLog, opponentsOf } from '../../lib/matchHistory';
import type { MatchHistoryEntry } from '../../types/match';
import type { DeckSummary, User } from '../../types/mtg';
import { computePlayerStats } from './profileStats';

interface ProfileOverviewTabProps {
    user: User;
    matches: MatchHistoryEntry[];
    matchesLoading: boolean;
    matchesError: unknown;
    decks: DeckSummary[];
    decksLoading: boolean;
}

export const ProfileOverviewTab: React.FC<ProfileOverviewTabProps> = ({
    user,
    matches,
    matchesLoading,
    matchesError,
    decks,
    decksLoading,
}) => {
    const stats = React.useMemo(() => computePlayerStats(matches, decks), [matches, decks]);
    const avatar = getAvatar(user.avatar_icon);
    const playmat = getPlaymat(user.default_playmat);
    const memberSince = user.created_at
        ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
        : null;

    const topDecks = decks.slice(0, 5);

    return (
        <div className="flex flex-col gap-5">
            {/* Hero Banner */}
            <section
                className="relative overflow-hidden rounded-2xl border border-line-strong p-6 shadow-xl"
                style={playmatStyle(playmat.id)}
            >
                <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                        background:
                            'linear-gradient(90deg, rgba(10,11,16,0.92) 0%, rgba(10,11,16,0.72) 55%, rgba(10,11,16,0.45) 100%)',
                    }}
                />
                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                        <div className="relative shrink-0">
                            <span
                                className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-1/90 shadow-lg"
                                style={{ boxShadow: `0 0 0 2.5px ${user.avatar_color}` }}
                            >
                                <AvatarMark id={avatar.id} className="h-8 w-8" />
                            </span>
                            <span className="absolute -bottom-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full border border-line-strong bg-surface-1 px-1.5 text-[11px] font-bold text-gold-soft">
                                {stats.level}
                            </span>
                        </div>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="truncate text-2xl font-bold tracking-tight text-white">{user.name}</h1>
                                <span className="rounded-full border border-gold/30 bg-gold-dim/80 px-2.5 py-0.5 text-[11px] font-semibold text-gold-soft">
                                    {user.title || 'Planeswalker'}
                                </span>
                            </div>
                            <p className="mt-0.5 text-xs text-ink-faint">
                                {user.email}
                                {memberSince ? ` · Joined ${memberSince}` : ''}
                            </p>
                        </div>
                    </div>

                    <div className="w-full sm:w-64">
                        <div className="flex items-baseline justify-between text-xs">
                            <span className="font-semibold text-gold-soft">Level {stats.level}</span>
                            <span className="text-[11px] text-ink-faint">
                                {stats.xpInLevel} / {stats.xpForNext} XP
                            </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                            <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                    width: `${Math.max(4, stats.xpPct)}%`,
                                    background: 'linear-gradient(90deg, var(--color-gold-deep), var(--color-gold))',
                                }}
                            />
                        </div>
                        <p className="mt-1 text-right text-[10px] text-ink-faint">
                            {stats.xpForNext - stats.xpInLevel} XP to Level {stats.level + 1}
                        </p>
                    </div>
                </div>
            </section>

            {/* 6-Card KPI Strip */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <KpiCard label="Games played" value={String(stats.gamesPlayed)} sub="finished" />
                <KpiCard
                    label="Win rate"
                    value={`${stats.winRate}%`}
                    sub={stats.gamesPlayed > 0 ? `${stats.wins}W · ${stats.losses}L` : 'no games yet'}
                />
                <KpiCard
                    label="Current streak"
                    value={stats.streakLabel}
                    sub={stats.streakTone === 'win' ? 'winning' : stats.streakTone === 'loss' ? 'losing' : 'neutral'}
                    accent={stats.streakTone === 'win' ? 'gold' : stats.streakTone === 'loss' ? 'red' : undefined}
                />
                <KpiCard label="Total wins" value={String(stats.wins)} sub="victories" />
                <KpiCard label="Decks" value={String(stats.decksCount)} sub="in library" />
                <KpiCard label="Formats" value={String(stats.formatsCount)} sub="played" />
            </section>

            {/* 2-Column Insights Grid */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Colours you trust */}
                <div className="sx-panel flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                            Colours you trust
                        </span>
                        <span className="text-xs text-ink-faint">Across {stats.decksCount} decks</span>
                    </div>
                    {decksLoading ? (
                        <p className="text-xs text-ink-faint">Loading deck colours…</p>
                    ) : stats.decksCount === 0 ? (
                        <p className="text-xs text-ink-faint">Build a deck to see your mana identity breakdown.</p>
                    ) : (
                        <div className="flex flex-col gap-2.5">
                            {stats.colors.map((c) => (
                                <div key={c.code} className="flex items-center gap-3">
                                    <span
                                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 text-[11px] font-bold text-black"
                                        style={{ backgroundColor: c.color }}
                                        title={c.name}
                                    >
                                        {c.code}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                                            <div
                                                className="h-full rounded-full transition-all duration-500"
                                                style={{
                                                    width: `${c.pct}%`,
                                                    backgroundColor: c.color,
                                                }}
                                            />
                                        </div>
                                    </div>
                                    <span className="w-10 text-right text-xs font-medium text-ink">{c.pct}%</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Brackets & Outcomes */}
                <div className="sx-panel flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                            Brackets &amp; Match Outcomes
                        </span>
                        <Trophy className="h-3.5 w-3.5 text-gold-soft" />
                    </div>

                    {stats.brackets.length > 0 ? (
                        <div className="flex flex-col gap-2">
                            {stats.brackets.map((b) => (
                                <div key={b.bracket} className="flex items-center gap-3">
                                    <span className="w-36 shrink-0 truncate text-xs text-ink">{b.label}</span>
                                    <div className="min-w-0 flex-1">
                                        <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                                            <div
                                                className="h-full rounded-full bg-gold transition-all duration-500"
                                                style={{ width: `${b.pct}%` }}
                                            />
                                        </div>
                                    </div>
                                    <span className="w-10 text-right text-xs text-ink-faint">{b.pct}%</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-xs text-ink-faint">No rated decks yet.</p>
                    )}

                    <div className="grid grid-cols-3 gap-2 border-t border-line pt-3">
                        <div className="rounded-lg bg-surface-2/80 px-3 py-2">
                            <span className="block text-[10px] uppercase tracking-wider text-ink-faint">Won</span>
                            <b className="text-base font-semibold text-gold-soft">{stats.wins}</b>
                        </div>
                        <div className="rounded-lg bg-surface-2/80 px-3 py-2">
                            <span className="block text-[10px] uppercase tracking-wider text-ink-faint">Lost</span>
                            <b className="text-base font-semibold text-ink">{stats.losses}</b>
                        </div>
                        <div className="rounded-lg bg-surface-2/80 px-3 py-2">
                            <span className="block text-[10px] uppercase tracking-wider text-ink-faint">Draw / Live</span>
                            <b className="text-base font-semibold text-ink">{stats.draws + stats.inProgress}</b>
                        </div>
                    </div>
                </div>
            </section>

            {/* Most Piloted / Your Decks */}
            <section className="sx-panel flex flex-col gap-3">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                        Your Decks
                    </span>
                    <Link to="/decks" className="flex items-center gap-1 text-xs text-gold-soft hover:underline">
                        View all <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                </div>

                {decksLoading ? (
                    <p className="text-xs text-ink-faint">Loading decks…</p>
                ) : topDecks.length === 0 ? (
                    <div className="flex items-center justify-between rounded-xl border border-dashed border-line-strong p-4">
                        <p className="text-xs text-ink-faint">You haven&apos;t built any decks yet.</p>
                        <Link to="/decks/wizard" className="sx-btn-s">
                            Create a deck
                        </Link>
                    </div>
                ) : (
                    <div className="flex flex-col divide-y divide-line">
                        {topDecks.map((item) => (
                            <Link
                                key={item.deck.id}
                                to={`/decks/${item.deck.id}`}
                                className="flex items-center gap-3.5 py-2.5 transition hover:bg-surface-2/50 -mx-2 px-2 rounded-lg"
                            >
                                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-line-strong bg-surface-2">
                                    {item.cover?.scryfall_id ? (
                                        <img
                                            src={catalogImageUrl(item.cover.scryfall_id, 'art_crop') ?? undefined}
                                            alt={item.cover.name}
                                            loading="lazy"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-ink-faint">
                                            <Swords className="h-4 w-4" />
                                        </div>
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                        <b className="truncate text-sm font-semibold text-ink">{item.deck.name}</b>
                                        <span className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-ink-faint">
                                            {item.deck.format}
                                        </span>
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-faint">
                                        {item.deck.commander_name && (
                                            <span className="truncate">{item.deck.commander_name}</span>
                                        )}
                                        {item.deck.color_identity && (
                                            <SxPips identity={item.deck.color_identity} />
                                        )}
                                    </div>
                                </div>
                                <div className="hidden shrink-0 items-center gap-3 sm:flex">
                                    {item.power && (
                                        <span className="rounded-full border border-line-strong bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-gold-soft">
                                            Bracket {item.power.bracket}
                                        </span>
                                    )}
                                    <span className="w-16 text-right text-xs text-ink-faint">
                                        {item.total_cards} cards
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>

            {/* Recent Matches */}
            <section className="sx-panel flex flex-col gap-3" id="matches" style={{ scrollMarginTop: 72 }}>
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                            Recent Matches
                        </span>
                        <p className="mt-0.5 text-xs text-ink-faint">
                            Newest first. Replay a finished match or export its log.
                        </p>
                    </div>
                </div>

                {matchesError ? (
                    <p role="alert" className="text-xs text-ink-faint">
                        {errorMessage(matchesError, 'Your matches could not be loaded.')}
                    </p>
                ) : matchesLoading && matches.length === 0 ? (
                    <p className="text-xs text-ink-faint">Loading matches…</p>
                ) : matches.length === 0 ? (
                    <p className="text-xs text-ink-faint">No matches yet. Join or host a table to get started!</p>
                ) : (
                    <ul className="flex flex-col divide-y divide-line">
                        {matches.map((entry) => (
                            <li
                                key={entry.match_id}
                                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                            >
                                <div className="min-w-0 flex-1">
                                    <b className="block truncate text-sm font-medium text-ink">
                                        vs {opponentsOf(entry) || 'nobody'}
                                    </b>
                                    <span className="text-[11px] text-ink-faint">
                                        {entry.table_code} · {new Date(entry.created_at).toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`sx-chip${entry.result === 'won' ? ' gold' : ''}`}>
                                        {RESULT_LABEL[entry.result]}
                                    </span>
                                    {hasLog(entry) && (
                                        <>
                                            <Link
                                                to={`/matches/${encodeURIComponent(entry.match_id)}`}
                                                className="sx-btn-s inline-flex items-center gap-1"
                                            >
                                                <Play className="h-3 w-3" /> Replay
                                            </Link>
                                            <a
                                                href={`/api/matches/${encodeURIComponent(entry.match_id)}/export?format=txt`}
                                                download
                                                className="sx-btn-s inline-flex items-center gap-1"
                                                title="Download TXT log"
                                            >
                                                <Download className="h-3 w-3" /> TXT
                                            </a>
                                            <a
                                                href={`/api/matches/${encodeURIComponent(entry.match_id)}/export?format=json`}
                                                download
                                                className="sx-btn-s inline-flex items-center gap-1"
                                                title="Download JSON log"
                                            >
                                                <Download className="h-3 w-3" /> JSON
                                            </a>
                                        </>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
};

function KpiCard({
    label,
    value,
    sub,
    accent,
}: {
    label: string;
    value: string;
    sub: string;
    accent?: 'gold' | 'red';
}) {
    return (
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface-1/90 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">{label}</span>
            <div className="mt-2 flex items-baseline gap-1.5">
                <b
                    className={`text-2xl font-bold tracking-tight ${
                        accent === 'gold' ? 'text-gold-soft' : accent === 'red' ? 'text-rose-400' : 'text-white'
                    }`}
                >
                    {value}
                </b>
                <span className="truncate text-[11px] text-ink-faint">{sub}</span>
            </div>
        </div>
    );
}
