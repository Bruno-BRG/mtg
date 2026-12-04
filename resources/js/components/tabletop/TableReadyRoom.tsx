import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Bot, Swords, UserRound } from 'lucide-react';
import { api, ApiError, errorMessage } from '../../lib/api';
import { analyzeDeck } from '../../lib/deckAnalytics';
import { useSession } from '../../lib/session';
import { useApi } from '../../lib/useApi';
import type { MatchView, Seat } from '../../types/match';
import type { Deck, DeckDetail, DeckSummary, GameTable } from '../../types/mtg';
import { ColorIdentityPips, ManaPip } from '../ManaSymbols';
import { ProxyCard } from '../ProxyCard';
import { TiltCard } from '../TiltCard';

const CURVE_LABELS = ['0', '1', '2', '3', '4', '5', '6', '7+'];
const MANA_TYPES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' } as const;

type StartProblem = { kind: 'unresolved'; cards: string[] } | { kind: 'engine' } | { kind: 'message'; text: string };

function startProblem(failure: unknown): StartProblem {
    if (failure instanceof ApiError) {
        if (failure.status === 503) return { kind: 'engine' };
        if (failure.status === 422 && failure.unresolved.length > 0) {
            return { kind: 'unresolved', cards: failure.unresolved };
        }
    }
    return { kind: 'message', text: errorMessage(failure, 'The match could not be started.') };
}

interface TableReadyRoomProps {
    table: GameTable;
    seats: Seat[];
    isHost: boolean;
    /** Deck handed over from the lobby or deck page; wins over whatever the table already holds. */
    initialPlayerDeckId: number | null;
    onStarted: (match: MatchView) => void;
}

/** Before the match starts: pick decks (host only), then PUT the decks and POST start. */
export function TableReadyRoom({ table, seats, isHost, initialPlayerDeckId, onStarted }: TableReadyRoomProps) {
    const { user } = useSession();
    const decks = useApi<{ decks: DeckSummary[] }>(isHost ? '/api/decks' : null);
    const seatFor = (seat: 0 | 1) => seats.find((entry) => entry.seat === seat);

    const [pickedPlayerDeckId, setPickedPlayerDeckId] = useState<number | null>(
        initialPlayerDeckId ?? seatFor(0)?.deck_id ?? null,
    );
    const [pickedBotDeckId, setPickedBotDeckId] = useState<number | null>(seatFor(1)?.deck_id ?? null);
    const [starting, setStarting] = useState(false);
    const [problem, setProblem] = useState<StartProblem | null>(null);

    const handedOver = useApi<DeckDetail>(
        isHost && initialPlayerDeckId !== null ? `/api/decks/${initialPlayerDeckId}` : null,
    );
    const ownDecks: Deck[] = decks.data?.decks.map((entry) => entry.deck) ?? [];
    // A public deck from another player is playable but is not in the host's own list, so offer it too.
    const handedOverDeck = handedOver.data?.deck;
    const deckChoices: Deck[] =
        handedOverDeck && !ownDecks.some((deck) => deck.id === handedOverDeck.id)
            ? [handedOverDeck, ...ownDecks]
            : ownDecks;
    const playerDeckId = pickedPlayerDeckId ?? deckChoices[0]?.id ?? null;
    const botDeckId = pickedBotDeckId ?? playerDeckId;
    const analysis = useApi<DeckDetail>(isHost && playerDeckId !== null ? `/api/decks/${playerDeckId}` : null);

    const deckName = (deckId: number | null, seat: 0 | 1) =>
        deckChoices.find((deck) => deck.id === deckId)?.name ?? seatFor(seat)?.deck_name ?? 'No deck picked';

    const tablePath = `/api/tables/${encodeURIComponent(table.code)}`;

    async function startMatch() {
        if (playerDeckId === null || botDeckId === null) return;
        setStarting(true);
        setProblem(null);
        try {
            await api.put(`${tablePath}/decks`, { player_deck_id: playerDeckId, bot_deck_id: botDeckId });
            const body = await api.post<{ match: MatchView }>(`${tablePath}/start`);
            onStarted(body.match);
        } catch (failure) {
            setProblem(startProblem(failure));
        } finally {
            setStarting(false);
        }
    }

    const canStart = isHost && playerDeckId !== null && botDeckId !== null && !starting;

    return (
        <div className="ready-room text-ink">
            <header className="ready-header">
                <Link to="/" className="flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
                    <ArrowLeft size={16} /> Lobby
                </Link>
                <span className="text-sm capitalize text-ink-muted">{table.format}</span>
            </header>
            <main className="ready-main">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-display text-4xl leading-tight">{table.name}</h1>
                        <p className="mt-1 text-sm text-ink-muted">
                            {isHost
                                ? 'Pick your decks, then ready up to draw your opening hand.'
                                : 'Waiting for the host to start the match.'}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-ink-faint">Code: {table.code}</p>
                    </div>
                    {isHost && (
                        <div className="flex flex-wrap items-end gap-3">
                            <DeckSelect
                                label="Your deck"
                                value={playerDeckId}
                                decks={deckChoices}
                                onChange={setPickedPlayerDeckId}
                            />
                            <DeckSelect
                                label="Bot deck"
                                value={botDeckId}
                                decks={deckChoices}
                                onChange={setPickedBotDeckId}
                            />
                        </div>
                    )}
                </div>
                <ul className="ready-seats" aria-label="Table seats">
                    <li>
                        <UserRound size={16} className="text-gold" />
                        <div>
                            <strong>{user?.name ?? 'You'}</strong>
                            <small>{deckName(playerDeckId, 0)}</small>
                        </div>
                    </li>
                    <li>
                        <Bot size={16} className="text-ink-faint" />
                        <div>
                            <strong>Forge bot</strong>
                            <small>{deckName(botDeckId, 1)}</small>
                        </div>
                    </li>
                </ul>
                <section className="ready-deck" aria-label="Your deck analysis">
                    {analysis.data ? (
                        <DeckAnalysis detail={analysis.data} format={table.format} />
                    ) : (
                        <p className="text-sm text-ink-muted">
                            {!isHost
                                ? 'The host chooses the decks for this table.'
                                : deckChoices.length === 0 && decks.data
                                  ? 'Build a deck before starting a match.'
                                  : 'Pick a deck to see its analysis.'}
                        </p>
                    )}
                </section>
                {problem && <StartNotice problem={problem} />}
            </main>
            <footer className="ready-footer">
                <span className="text-sm text-ink-muted">{isHost ? 'Solo practice against the Forge bot' : ''}</span>
                <button
                    type="button"
                    onClick={() => void startMatch()}
                    disabled={!canStart}
                    className="arcane-btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
                >
                    <Swords size={16} /> {starting ? 'Starting…' : 'Ready up'}
                </button>
            </footer>
        </div>
    );
}

function DeckSelect({
    label,
    value,
    decks,
    onChange,
}: {
    label: string;
    value: number | null;
    decks: Deck[];
    onChange: (deckId: number) => void;
}) {
    return (
        <label className="flex flex-col gap-1 text-[11px] uppercase tracking-[0.12em] text-ink-faint">
            {label}
            <select
                value={value ?? ''}
                onChange={(event) => onChange(Number(event.target.value))}
                disabled={decks.length === 0}
                className="min-w-[200px] rounded border border-line bg-void px-2.5 py-1.5 text-sm normal-case tracking-normal text-ink focus:border-gold focus:outline-none"
            >
                {decks.length === 0 && <option value="">No decks yet</option>}
                {decks.map((deck) => (
                    <option key={deck.id} value={deck.id}>
                        {deck.name}
                    </option>
                ))}
            </select>
        </label>
    );
}

function StartNotice({ problem }: { problem: StartProblem }) {
    const frame = 'mt-4 rounded-md border border-danger-deep/60 bg-[#1f1014] px-4 py-3 text-xs text-ink';
    if (problem.kind === 'engine') {
        return (
            <p role="alert" className={frame}>
                The Forge engine is still loading. Try again in a moment.
            </p>
        );
    }
    if (problem.kind === 'unresolved') {
        return (
            <div role="alert" className={frame}>
                <p>The Forge engine has no rules for these cards yet, so the match cannot start:</p>
                <ul className="mt-2 list-disc pl-5">
                    {problem.cards.map((name) => (
                        <li key={name}>{name}</li>
                    ))}
                </ul>
                <p className="mt-2 text-ink-muted">Swap them out in the deck editor, then ready up again.</p>
            </div>
        );
    }
    return (
        <p role="alert" className={frame}>
            {problem.text}
        </p>
    );
}

function DeckAnalysis({ detail, format }: { detail: DeckDetail; format: string }) {
    const cards = detail.cards;
    const analytics = useMemo(() => analyzeDeck(cards, format), [cards, format]);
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
        <>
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
                    <h2 className="font-display text-2xl leading-tight">{detail.deck.name}</h2>
                    {commander && <p className="mt-1 text-sm text-ink-muted">{commander.card.name}</p>}
                    {commander && (
                        <div className="mt-2">
                            <ColorIdentityPips identity={commander.card.color_identity} />
                        </div>
                    )}
                    <p className="mt-2 text-sm text-ink-muted">{analytics.totalCards} cards</p>
                    <Link
                        to={`/decks/${detail.deck.id}`}
                        className="mt-3 inline-block text-sm text-gold underline underline-offset-4"
                    >
                        Open deck settings
                    </Link>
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
                                <li key={i} tabIndex={0} aria-label={`Mana value ${CURVE_LABELS[i]}: ${count} cards`}>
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
        </>
    );
}
