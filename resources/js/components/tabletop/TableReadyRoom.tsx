import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Bot, Check, Swords, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import type { OpponentState } from '../../lib/botEngine';
import { getAvatar } from '../../lib/cosmetics';
import { analyzeDeck } from '../../lib/deckAnalytics';
import type { DeckCardWithCard, GameTable } from '../../types/mtg';
import { ColorIdentityPips, ManaPip } from '../ManaSymbols';
import { ProxyCard } from '../ProxyCard';
import { TiltCard } from '../TiltCard';

const CURVE_LABELS = ['0', '1', '2', '3', '4', '5', '6', '7+'];
const MANA_TYPES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' } as const;

export function TableReadyRoom({
    table,
    cards,
    deckName,
    deckSettingsHref,
    playerName,
    opponents,
    withBots,
    onSetBots,
    sandbox,
    onSetSandbox,
    onReady,
}: {
    table: GameTable;
    cards: DeckCardWithCard[];
    deckName: string;
    deckSettingsHref?: string;
    playerName: string;
    opponents: OpponentState[];
    withBots: boolean;
    sandbox: boolean;
    onSetSandbox: (value: boolean) => void;
    onSetBots: (value: boolean) => void;
    onReady: () => void;
}) {
    const analytics = useMemo(() => analyzeDeck(cards, table.format), [cards, table.format]);
    const commander = cards.find((item) => item.zone === 'commander');
    const curve = Array.from({ length: 8 }, () => 0);
    for (const item of cards) {
        if (
            item.zone === 'sideboard' ||
            item.zone === 'maybeboard' ||
            /\bland\b/i.test(item.card.type_line.split('//')[0])
        )
            continue;
        curve[Math.min(7, Math.max(0, Math.floor(item.card.cmc)))] += item.quantity;
    }
    const max = Math.max(1, ...curve);
    const roles = analytics.roleGauges.filter((gauge) =>
        ['ramp', 'draw', 'removal', 'wipes', 'tutors', 'counters'].includes(gauge.role),
    );

    return (
        <div className="ready-room text-ink">
            <Head title={`${table.name} — Table setup`} />
            <header className="ready-header">
                <Link href="/" className="flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
                    <ArrowLeft size={16} /> Lobby
                </Link>
                <span className="text-sm capitalize text-ink-muted">{table.format}</span>
            </header>
            <main className="ready-main">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-4xl leading-tight">{table.name}</h1>
                        <p className="mt-1 text-sm text-ink-muted">Set up your table, then draw your opening hand.</p>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-muted">
                        <input
                            type="checkbox"
                            className="accent-gold"
                            checked={sandbox}
                            onChange={(e) => onSetSandbox(e.target.checked)}
                        />{' '}
                        Sandbox practice
                    </label>
                    {opponents.length > 0 && (
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-muted">
                            <input
                                type="checkbox"
                                className="accent-gold"
                                checked={withBots}
                                onChange={(e) => onSetBots(e.target.checked)}
                            />{' '}
                            Play with bots
                        </label>
                    )}
                </div>
                <ul className="ready-seats" aria-label="Table seats">
                    <li>
                        <UserRound size={16} className="text-gold" />
                        <div>
                            <strong>{playerName}</strong>
                            <small>You</small>
                        </div>
                    </li>
                    {opponents.map((bot) => (
                        <li key={bot.id}>
                            {withBots ? (
                                <span aria-hidden="true">{getAvatar(bot.avatarIcon).glyph}</span>
                            ) : (
                                <Bot size={16} className="text-ink-faint" />
                            )}
                            <div>
                                <strong>{withBots ? bot.name.replace(' (Bot)', '') : 'Empty seat'}</strong>
                                <small>{withBots ? 'Bot ready' : 'No opponent'}</small>
                            </div>
                            {withBots && <Check size={15} className="ml-auto text-ready" aria-hidden="true" />}
                        </li>
                    ))}
                </ul>
                <section className="ready-deck" aria-label="Your deck analysis">
                    <div className="ready-cover">
                        {commander && (
                            <TiltCard className="ready-commander">
                                <ProxyCard
                                    card={commander.card}
                                    finish={commander.finish}
                                    artMode="full"
                                    interactive={false}
                                    size="sm"
                                />
                            </TiltCard>
                        )}
                        <div>
                            <h2 className="font-display text-2xl leading-tight">{deckName}</h2>
                            {commander && <p className="mt-1 text-sm text-ink-muted">{commander.card.name}</p>}
                            {commander && (
                                <div className="mt-2">
                                    <ColorIdentityPips identity={commander.card.color_identity} />
                                </div>
                            )}
                            <p className="mt-2 text-sm text-ink-muted">{analytics.totalCards} cards</p>
                            {deckSettingsHref && (
                                <Link
                                    href={deckSettingsHref}
                                    className="mt-3 inline-block text-sm text-gold underline underline-offset-4"
                                >
                                    Open deck settings
                                </Link>
                            )}
                        </div>
                    </div>
                    <div className="ready-analysis">
                        <dl className="ready-stats">
                            <div>
                                <dt>Avg. mana value</dt>
                                <dd>{analytics.averageCmc.toFixed(1)}</dd>
                            </div>
                            <div>
                                <dt>Game Changers</dt>
                                <dd>{analytics.gameChangers.length}</dd>
                            </div>
                            {analytics.isCommanderFormat && (
                                <div>
                                    <dt>Estimated bracket</dt>
                                    <dd>
                                        {analytics.bracket}{' '}
                                        <span className="text-sm text-ink-muted">{analytics.bracketLabel}</span>
                                    </dd>
                                </div>
                            )}
                        </dl>
                        <div className="ready-charts">
                            <section aria-label="Mana curve">
                                <h3 className="font-display text-lg">Mana curve</h3>
                                <p className="text-xs text-ink-muted">Nonland cards by mana value</p>
                                <ol className="ready-curve">
                                    {curve.map((count, i) => (
                                        <li
                                            key={i}
                                            tabIndex={0}
                                            aria-label={`Mana value ${CURVE_LABELS[i]}: ${count} cards`}
                                        >
                                            <span
                                                className="ready-bar"
                                                aria-hidden="true"
                                                style={{ height: `${count ? Math.max(4, (count / max) * 100) : 0}%` }}
                                            />
                                            <span className="ready-bar-label" aria-hidden="true">
                                                {CURVE_LABELS[i]}
                                            </span>
                                            <span className="ready-bar-tip" aria-hidden="true">
                                                {count}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                                <details className="mt-6 text-xs text-ink-muted">
                                    <summary className="cursor-pointer">View curve as a table</summary>
                                    <table className="mt-2 w-full text-left">
                                        <thead>
                                            <tr>
                                                <th>Mana value</th>
                                                <th>Cards</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {curve.map((count, i) => (
                                                <tr key={i}>
                                                    <th scope="row">{CURVE_LABELS[i]}</th>
                                                    <td>{count}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </details>
                            </section>
                            <section>
                                <h3 className="font-display text-lg">Engine &amp; interaction</h3>
                                <dl className="ready-roles">
                                    {roles.map((role) => (
                                        <div key={role.role}>
                                            <dt>{role.label}</dt>
                                            <dd>{role.count}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                            <section>
                                <h3 className="font-display text-lg">Mana demand</h3>
                                <p className="text-xs text-ink-muted">Symbols in spell costs, not mana sources.</p>
                                <dl className="ready-roles">
                                    {Object.entries(MANA_TYPES).map(([key, name]) => {
                                        const count = analytics.pipCounts[key as keyof typeof MANA_TYPES];
                                        if (!count) return null;
                                        return (
                                            <div key={key}>
                                                <dt className="flex items-center gap-2">
                                                    <span aria-hidden="true">
                                                        <ManaPip symbol={key} size="xs" />
                                                    </span>
                                                    {name}
                                                </dt>
                                                <dd>{count}</dd>
                                            </div>
                                        );
                                    })}
                                </dl>
                                {!analytics.totalPips && (
                                    <p className="mt-2 text-xs text-ink-muted">No counted mana symbols.</p>
                                )}
                            </section>
                            <section>
                                <h3 className="font-display text-lg">Opening hand</h3>
                                <p className="text-xs text-ink-muted">Seven random cards, before mulligans.</p>
                                {analytics.openingHand.librarySize >= 7 ? (
                                    <dl className="ready-roles">
                                        <div>
                                            <dt>Lands in library</dt>
                                            <dd>
                                                {analytics.openingHand.landCount} / {analytics.openingHand.librarySize}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>At least two lands</dt>
                                            <dd>{analytics.openingHand.prob2PlusLands.toFixed(0)}%</dd>
                                        </div>
                                        <div>
                                            <dt>At least three lands</dt>
                                            <dd>{analytics.openingHand.prob3PlusLands.toFixed(0)}%</dd>
                                        </div>
                                    </dl>
                                ) : (
                                    <p className="mt-2 text-xs text-ink-muted">
                                        A seven-card hand requires at least seven library cards.
                                    </p>
                                )}
                            </section>
                        </div>
                    </div>
                </section>
            </main>
            <footer className="ready-footer">
                <span className="text-sm text-ink-muted">
                    {withBots ? `${opponents.length} bots ready` : 'Solo practice'}
                </span>
                <button
                    type="button"
                    onClick={onReady}
                    className="arcane-btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
                >
                    <Swords size={16} /> Ready up
                </button>
            </footer>
        </div>
    );
}
