import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, errorMessage } from '../../lib/api';
import { cardName } from '../../lib/cardWords';
import { BASIC_LANDS, laidOut, LIMITED_DECK_SIZE, type DraftBuild, type DraftView } from '../../lib/draft';
import { t } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { ManaPip } from '../../components/ManaSymbols';
import { CardTile } from './CardTile';
import { Heading, LeaveButton } from './PodSide';

const MAX_OPPONENTS = 3;

/** The pool of a draft or a sealed event turned into a deck, and the matches it plays against the pod. */
export function DeckBuilder({
    draft,
    path,
    busy,
    send,
    onLeave,
}: {
    draft: DraftView;
    path: string;
    busy: boolean;
    send: (request: Promise<{ draft: DraftView }>, fallback: string) => Promise<void>;
    onLeave: () => void;
}) {
    const navigate = useNavigate();
    const { showToast } = useSession();
    const [build, setBuild] = useState<DraftBuild>(() =>
        draft.deck ? { main: draft.deck.main, lands: draft.deck.lands } : { main: [], lands: {} },
    );
    const [changed, setChanged] = useState(draft.deck === null);
    const [opponents, setOpponents] = useState<number[]>([]);
    const [opening, setOpening] = useState(false);

    const order = useMemo(() => laidOut(draft.pool), [draft.pool]);
    const main = new Set(build.main);
    const lands = Object.values(build.lands).reduce((sum, count) => sum + count, 0);
    const total = build.main.length + lands;
    const creatures = build.main.filter((place) => draft.pool[place]?.type_line.includes('Creature')).length;
    const others = draft.players.filter((player) => player.seat !== draft.seat);

    const change = (next: DraftBuild) => {
        setBuild(next);
        setChanged(true);
    };
    const move = (place: number) =>
        change({
            ...build,
            main: main.has(place) ? build.main.filter((other) => other !== place) : [...build.main, place],
        });
    const addLand = (name: string, step: number) =>
        change({ ...build, lands: { ...build.lands, [name]: Math.max(0, (build.lands[name] ?? 0) + step) } });

    const buildForMe = () => {
        api.get<{ build: DraftBuild }>(`${path}/build`)
            .then((answer) => change(answer.build))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The deck could not be built.'))));
    };
    const save = () =>
        send(api.put(`${path}/deck`, build), t('The deck could not be saved.')).then(() => setChanged(false));

    const toggle = (seat: number) =>
        setOpponents((seats) =>
            seats.includes(seat) ? seats.filter((other) => other !== seat) : [...seats, seat].slice(-MAX_OPPONENTS),
        );
    const play = () => {
        setOpening(true);
        api.post<{ code: string }>(`${path}/tables`, { seats: opponents })
            .then(({ code }) => navigate(`/tables/${code}`))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The table could not be created.'))))
            .finally(() => setOpening(false));
    };

    return (
        <div className="sx-brawl">
            <aside className="sx-brawl-side sx-buildside">
                <Heading draft={draft} />
                <p className="sx-brawl-stats">
                    <span>
                        <b>
                            {total}/{LIMITED_DECK_SIZE}
                        </b>{' '}
                        {t('cards')}
                    </span>
                    <span>
                        <b>{creatures}</b> {t('creatures')}
                    </span>
                    <span>
                        <b>{lands}</b> {t('lands')}
                    </span>
                </p>
                <ul className="sx-landrow">
                    {BASIC_LANDS.map(({ name, color }) => (
                        <li key={name}>
                            <button
                                type="button"
                                aria-label={t('One more {land}', { land: cardName(name) })}
                                onClick={() => addLand(name, 1)}
                            >
                                +
                            </button>
                            <span title={cardName(name)}>
                                <ManaPip symbol={color} />
                                <b>{build.lands[name] ?? 0}</b>
                            </span>
                            <button
                                type="button"
                                aria-label={t('One {land} less', { land: cardName(name) })}
                                disabled={!build.lands[name]}
                                onClick={() => addLand(name, -1)}
                            >
                                −
                            </button>
                        </li>
                    ))}
                </ul>
                <div className="sx-row">
                    <button type="button" className="sx-btn-s sx-grow" disabled={busy} onClick={buildForMe}>
                        {t('Build for me')}
                    </button>
                    <button
                        type="button"
                        className="sx-btn-p sx-grow"
                        disabled={busy || !changed || total < LIMITED_DECK_SIZE}
                        onClick={() => void save()}
                    >
                        {changed ? t('Save deck') : t('Deck saved')}
                    </button>
                </div>
                {draft.deck && !changed && (
                    <section className="sx-col sx-brawl-build">
                        <h2 className="sx-h4">{t('Who do you play?')}</h2>
                        <div className="sx-podpick">
                            {others.map((player) => (
                                <button
                                    key={player.seat}
                                    type="button"
                                    className={`sx-chip${opponents.includes(player.seat) ? ' on' : ''}`}
                                    aria-pressed={opponents.includes(player.seat)}
                                    disabled={!player.deck_ready}
                                    title={player.deck_ready ? undefined : t('Still building a deck')}
                                    onClick={() => toggle(player.seat)}
                                >
                                    {player.name}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            className="sx-btn-p"
                            disabled={opening || opponents.length === 0}
                            onClick={play}
                        >
                            {t('Open a table')}
                        </button>
                    </section>
                )}
                {draft.tables.length > 0 && (
                    <section className="sx-col sx-brawl-build">
                        <h2 className="sx-h4">{t('Your tables')}</h2>
                        {draft.tables.map((table) => (
                            <Link key={table.code} to={`/tables/${table.code}`} className="sx-link">
                                {table.players.join(' · ')}
                            </Link>
                        ))}
                    </section>
                )}
                <LeaveButton onLeave={onLeave} />
            </aside>
            <div className="sx-panel sx-brawl-pool">
                <section className="sx-col" style={{ gap: 10 }}>
                    <h2 className="sx-h4">{t('Deck ({count})', { count: build.main.length })}</h2>
                    {build.main.length === 0 ? (
                        <p className="sx-muted">
                            {t('Click a card of the pool to put it in the deck, or let ManaForge build it.')}
                        </p>
                    ) : (
                        <div className="sx-poolgrid">
                            {order
                                .filter((place) => main.has(place))
                                .map((place) => (
                                    <CardTile key={place} card={draft.pool[place]!} onClick={() => move(place)} />
                                ))}
                        </div>
                    )}
                </section>
                <section className="sx-col" style={{ gap: 10 }}>
                    <h2 className="sx-h4">{t('Pool ({count})', { count: draft.pool.length - build.main.length })}</h2>
                    <div className="sx-poolgrid">
                        {order
                            .filter((place) => !main.has(place))
                            .map((place) => (
                                <CardTile key={place} card={draft.pool[place]!} onClick={() => move(place)} />
                            ))}
                    </div>
                </section>
            </div>
        </div>
    );
}
