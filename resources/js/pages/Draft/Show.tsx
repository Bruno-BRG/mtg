import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { api, ApiError, errorMessage } from '../../lib/api';
import { draftLink, laidOut, type DraftView } from '../../lib/draft';
import { t } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { usePageTitle } from '../../lib/useApi';
import { CardTile, DraftCardImage } from './CardTile';
import { DeckBuilder } from './DeckBuilder';
import { Heading, LeaveButton } from './PodSide';

/** How often the page asks for the pod while other people can change it. */
const POLL_MILLIS = 2000;

/** One pod: its waiting room, its packs, and the deck built from them. */
export default function DraftShow() {
    const { code = '' } = useParams();
    const navigate = useNavigate();
    const { showToast } = useSession();
    const [draft, setDraft] = useState<DraftView | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    usePageTitle(draft ? `${draft.set_name} · ${t('Draft')}` : t('Draft'));

    const path = `/api/drafts/${encodeURIComponent(code)}`;
    const load = useCallback(
        () =>
            api
                .get<{ draft: DraftView }>(path)
                .then((answer) => {
                    setDraft(answer.draft);
                    setProblem(null);
                })
                .catch((failure: unknown) => setProblem(errorMessage(failure))),
        [path],
    );
    useEffect(() => {
        void load();
    }, [load]);

    const people = draft?.players.filter((player) => !player.bot && player.name !== null).length ?? 0;
    const shared = draft !== null && (draft.status === 'waiting' || people > 1);
    useEffect(() => {
        if (!shared || busy) return;
        const poll = window.setInterval(() => {
            if (!document.hidden) void load();
        }, POLL_MILLIS);
        return () => window.clearInterval(poll);
    }, [shared, busy, load]);

    const send = useCallback(
        (request: Promise<{ draft: DraftView }>, fallback: string) => {
            setBusy(true);
            return request
                .then((answer) => setDraft(answer.draft))
                .catch((failure: unknown) => {
                    // The pod moved on without this page, as when a card was taken for someone who took too long.
                    if (failure instanceof ApiError && failure.status === 409) void load();
                    showToast(errorMessage(failure, fallback));
                })
                .finally(() => setBusy(false));
        },
        [load, showToast],
    );

    const leave = () => {
        if (!window.confirm(t('Leave this pod? Its packs and your picks are lost; a saved deck stays yours.'))) return;
        api.post(`${path}/leave`)
            .then(() => navigate('/drafts'))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The pod could not be left.'))));
    };

    if (!draft) {
        return (
            <AppLayout>
                <p className="sx-muted">{problem ?? t('Loading…')}</p>
                {problem && (
                    <Link to="/drafts" className="sx-link">
                        {t('Back to drafts')}
                    </Link>
                )}
            </AppLayout>
        );
    }

    return (
        <AppLayout fit>
            {draft.status === 'waiting' && (
                <WaitingRoom
                    draft={draft}
                    busy={busy}
                    onJoin={() => void send(api.post(`${path}/join`), t('The pod could not be joined.'))}
                    onStart={() => void send(api.post(`${path}/start`), t('The packs could not be opened.'))}
                    onLeave={leave}
                />
            )}
            {draft.status === 'drafting' && (
                <PickRoom
                    draft={draft}
                    busy={busy}
                    onPick={(card) =>
                        void send(
                            api.post(`${path}/picks`, { card, taken: draft.pool.length }),
                            t('The card could not be taken.'),
                        )
                    }
                    onLeave={leave}
                />
            )}
            {draft.status === 'building' && (
                <DeckBuilder draft={draft} path={path} busy={busy} send={send} onLeave={leave} />
            )}
        </AppLayout>
    );
}

function WaitingRoom({
    draft,
    busy,
    onJoin,
    onStart,
    onLeave,
}: {
    draft: DraftView;
    busy: boolean;
    onJoin: () => void;
    onStart: () => void;
    onLeave: () => void;
}) {
    const { showToast } = useSession();
    const copy = () => {
        navigator.clipboard
            .writeText(draftLink(draft.code))
            .then(() => showToast(t('Link copied.')))
            .catch(() => showToast(t('The browser would not copy the link. Select it and copy it by hand.')));
    };
    return (
        <div className="sx-brawl">
            <aside className="sx-brawl-side">
                <Heading draft={draft} />
                {draft.seat === null ? (
                    <button type="button" className="sx-btn-p" disabled={busy} onClick={onJoin}>
                        {t('Take a seat')}
                    </button>
                ) : (
                    <>
                        <p className="sx-muted sx-small">
                            {t('Send this link to your friends. Bots take the seats nobody holds.')}
                        </p>
                        <code className="sx-draftlink">{draftLink(draft.code)}</code>
                        <div className="sx-row">
                            <button type="button" className="sx-btn-s sx-grow" onClick={copy}>
                                {t('Copy link')}
                            </button>
                            {draft.host && (
                                <button type="button" className="sx-btn-p sx-grow" disabled={busy} onClick={onStart}>
                                    {t('Open the packs')}
                                </button>
                            )}
                        </div>
                        {!draft.host && <p className="sx-muted">{t('The host opens the packs.')}</p>}
                        <LeaveButton onLeave={onLeave} />
                    </>
                )}
            </aside>
            <div className="sx-panel sx-brawl-pool">
                <h2 className="sx-h4">{t('Players in the pod')}</h2>
                <Players draft={draft} />
            </div>
        </div>
    );
}

function PickRoom({
    draft,
    busy,
    onPick,
    onLeave,
}: {
    draft: DraftView;
    busy: boolean;
    onPick: (card: number) => void;
    onLeave: () => void;
}) {
    const [chosen, setChosen] = useState<number | null>(null);
    // Another pack stands here after each pick, whose places mean other cards.
    useEffect(() => setChosen(null), [draft.pool.length]);
    const secondsLeft = useCountdown(draft);
    const card = chosen === null ? null : (draft.pack[chosen] ?? null);

    return (
        <div className="sx-brawl">
            <aside className="sx-brawl-side sx-pickside">
                <Heading draft={draft} />
                <p className="sx-brawl-stats">
                    <span>{t('Pack {round} of {rounds}', { round: draft.round, rounds: draft.rounds })}</span>
                    <span>{t('{count} cards left in it', { count: draft.pack.length })}</span>
                    {secondsLeft !== null && (
                        <span className={secondsLeft <= 15 ? 'sx-hurry' : undefined}>
                            {t('{seconds} s to pick', { seconds: secondsLeft })}
                        </span>
                    )}
                </p>
                <div className="sx-pickcard">
                    {card ? (
                        <DraftCardImage key={card.name} card={card} large />
                    ) : (
                        <p className="sx-muted sx-small">{t('Choose a card to read it here.')}</p>
                    )}
                </div>
                <p className="sx-holdhint">{t('Hold a card to read it.')}</p>
                <button
                    type="button"
                    className="sx-btn-p"
                    disabled={busy || chosen === null || card === null}
                    onClick={() => chosen !== null && onPick(chosen)}
                >
                    {t('Take this card')}
                </button>
                <LeaveButton onLeave={onLeave} />
            </aside>
            <div className="sx-panel sx-brawl-pool">
                <section className="sx-col" style={{ gap: 10 }}>
                    <h2 className="sx-h4">{t('Pack')}</h2>
                    {draft.pack.length === 0 ? (
                        <p className="sx-muted">
                            {t('The other players are still picking. Your next pack is coming.')}
                        </p>
                    ) : (
                        <div className="sx-packgrid">
                            {draft.pack.map((option, place) => (
                                <CardTile
                                    key={`${option.set_code}-${option.collector_number}-${place}`}
                                    card={option}
                                    selected={chosen === place}
                                    disabled={busy}
                                    onClick={() => setChosen(place)}
                                    onDoubleClick={() => onPick(place)}
                                />
                            ))}
                        </div>
                    )}
                </section>
                <section className="sx-col" style={{ gap: 10 }}>
                    <h2 className="sx-h4">{t('Your picks ({count})', { count: draft.pool.length })}</h2>
                    {draft.pool.length === 0 ? (
                        <p className="sx-muted">{t('The cards you take are kept here.')}</p>
                    ) : (
                        <div className="sx-poolgrid">
                            {laidOut(draft.pool).map((place) => (
                                <CardTile key={place} card={draft.pool[place]!} />
                            ))}
                        </div>
                    )}
                </section>
                <Players draft={draft} />
            </div>
        </div>
    );
}

/** The seconds left to pick, counted here between the server's answers. */
function useCountdown(draft: DraftView): number | null {
    const [left, setLeft] = useState(draft.seconds_left);
    useEffect(() => {
        setLeft(draft.seconds_left);
        if (draft.seconds_left === null) return;
        const tick = window.setInterval(() => setLeft((value) => Math.max(0, (value ?? 0) - 1)), 1000);
        return () => window.clearInterval(tick);
    }, [draft]);
    return left;
}

function Players({ draft }: { draft: DraftView }) {
    return (
        <ul className="sx-podlist">
            {draft.players.map((player) => (
                <li key={player.seat} className={player.seat === draft.seat ? 'on' : undefined}>
                    <b>{player.name ?? t('Open seat')}</b>
                    <span className="sx-muted sx-small">{seatNote(draft, player)}</span>
                </li>
            ))}
        </ul>
    );
}

function seatNote(draft: DraftView, player: DraftView['players'][number]): string {
    if (player.seat === draft.seat) return t('You');
    if (player.name === null) return t('A bot sits here at the start');
    if (draft.status === 'waiting') return t('Ready');
    if (player.bot) return t('Bot');
    return player.packs > 0 ? t('Picking') : t('Waiting for a pack');
}
