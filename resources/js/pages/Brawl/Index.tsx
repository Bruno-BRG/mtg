import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { CustomSelect } from '../../components/CustomSelect';
import { api, errorMessage } from '../../lib/api';
import { cardArtUrl } from '../../lib/cardArt';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import type { GameTable } from '../../types/mtg';
import { cardName } from '../../lib/cardWords';
import { t } from '../../lib/i18n';

/** A card a booster pack printed. */
interface PackCard {
    name: string;
    set_code: string;
    collector_number: string;
}

/** A card name in the pool, with how many copies the player has opened. */
interface PoolEntry {
    name: string;
    set_code: string;
    copies: number;
    identity: string;
    commander: boolean;
}

interface PoolView {
    packs_opened: number;
    cards: PoolEntry[];
    commanders: string[];
}

interface OpenedPacks {
    packs: PackCard[][];
}

interface BuiltDeck {
    deck: { id: number; name: string };
    imported: number;
    unresolved: string[];
}

type Busy = 'open' | 'build' | 'play';

/** Brawl: open packs from Standard sets, build a 99-card deck and a commander from them, and play a bot. */
export default function BrawlIndex() {
    usePageTitle(t('Brawl'));
    const navigate = useNavigate();
    const { showToast } = useSession();
    const pool = useApi<PoolView>('/api/brawl/pool');
    const [opened, setOpened] = useState<PackCard[][]>([]);
    const [busy, setBusy] = useState<Busy | null>(null);
    const [commander, setCommander] = useState('');
    const [built, setBuilt] = useState<{ id: number; name: string } | null>(null);

    const cards = pool.data?.cards ?? [];
    const commanders = pool.data?.commanders ?? [];
    const cardCount = useMemo(() => cards.reduce((sum, entry) => sum + entry.copies, 0), [cards]);

    const openPacks = (count: number) => {
        setBusy('open');
        api.post<OpenedPacks>('/api/brawl/packs', { count })
            .then((result) => {
                setOpened(result.packs);
                setBuilt(null);
                pool.reload();
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The packs could not be opened.'))))
            .finally(() => setBusy(null));
    };

    const buildDeck = () => {
        setBusy('build');
        api.post<BuiltDeck>('/api/brawl/decks', {
            name: commander ? t('Brawl · {commander}', { commander }) : t('Brawl deck'),
            commander: commander || null,
        })
            .then((result) => {
                setBuilt({ id: result.deck.id, name: result.deck.name });
                showToast(t('{name} is ready.', { name: result.deck.name }));
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The deck could not be built.'))))
            .finally(() => setBusy(null));
    };

    const playBot = () => {
        if (!built) return;
        setBusy('play');
        api.post<{ table: GameTable }>('/api/tables', {
            name: t('Brawl · {name}', { name: built.name }),
            format: 'brawl',
        })
            .then(({ table }) =>
                api
                    .post(`/api/tables/${table.code}/seats/1/bot`)
                    .then(() => navigate(`/tables/${table.code}`, { state: { playerDeckId: built.id } })),
            )
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The table could not be created.'))))
            .finally(() => setBusy(null));
    };

    return (
        <AppLayout fit>
            {/* Controls on the left stay in view; the pool on the right is the one part that scrolls. */}
            <div className="sx-brawl">
                <aside className="sx-brawl-side">
                    <div className="sx-col" style={{ gap: 4 }}>
                        <h1 className="sx-h1">{t('Brawl')}</h1>
                        <p className="sx-muted sx-small">
                            {t(
                                'Open Standard packs, then build a 99-card deck and a commander from what you pulled. Basic lands are free.',
                            )}
                        </p>
                    </div>

                    <p className="sx-brawl-stats">
                        <Stat label={t('packs')} value={pool.data?.packs_opened ?? 0} />
                        <Stat label={t('cards')} value={cardCount} />
                        <Stat label={t('commanders')} value={commanders.length} />
                    </p>

                    <div className="sx-row">
                        <button
                            type="button"
                            className="sx-btn-p sx-grow"
                            disabled={busy !== null}
                            onClick={() => openPacks(1)}
                        >
                            {t('Open a pack')}
                        </button>
                        <button
                            type="button"
                            className="sx-btn-s sx-grow"
                            disabled={busy !== null}
                            onClick={() => openPacks(6)}
                        >
                            {t('Open 6')}
                        </button>
                    </div>

                    <section className="sx-col sx-brawl-build">
                        <h2 className="sx-h4">{t('Build a deck')}</h2>
                        <div className="sx-col" style={{ gap: 4 }}>
                            <span className="sx-small sx-muted">{t('Commander')}</span>
                            <CustomSelect
                                label={t('Commander')}
                                value={commander}
                                onChange={setCommander}
                                options={[
                                    { value: '', label: t('Choose for me') },
                                    ...commanders.map((name) => ({ value: name, label: cardName(name) })),
                                ]}
                            />
                        </div>
                        <div className="sx-row">
                            <button
                                type="button"
                                className="sx-btn-p sx-grow"
                                disabled={busy !== null || commanders.length === 0}
                                title={
                                    commanders.length === 0
                                        ? t('Open packs until one gives you a legendary creature.')
                                        : undefined
                                }
                                onClick={buildDeck}
                            >
                                {t('Build deck')}
                            </button>
                            {built && (
                                <button
                                    type="button"
                                    className="sx-btn-s sx-grow"
                                    disabled={busy !== null}
                                    onClick={playBot}
                                >
                                    {t('Play a bot')}
                                </button>
                            )}
                        </div>
                        {built && (
                            <p className="sx-muted sx-small">
                                {t('{name} is saved to your decks.', { name: built.name })}
                            </p>
                        )}
                    </section>
                </aside>

                <div className="sx-panel sx-brawl-pool">
                    {opened.length > 0 && (
                        <section className="sx-col" style={{ gap: 10 }}>
                            <h2 className="sx-h4">{t('Just opened')}</h2>
                            {opened.map((pack, index) => (
                                <div key={index} className="sx-packrow">
                                    {pack.map((card, slot) => (
                                        <CardTile key={`${card.name}-${slot}`} name={card.name} width={72} />
                                    ))}
                                </div>
                            ))}
                        </section>
                    )}
                    <section className="sx-col" style={{ gap: 10 }}>
                        <h2 className="sx-h4">
                            {t('Pool')}
                            {commanders.length === 0 && cards.length > 0 && (
                                <span className="sx-muted sx-small">{` ${t('· no legendary creature yet')}`}</span>
                            )}
                        </h2>
                        {cards.length === 0 ? (
                            <p className="sx-muted">{t('Your pool is empty. Open a pack to start it.')}</p>
                        ) : (
                            <div className="sx-poolgrid">
                                {cards.map((entry) => (
                                    <CardTile key={entry.name} name={entry.name} copies={entry.copies} />
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <span>
            <b>{value}</b> {label}
        </span>
    );
}

function CardTile({ name, copies, width }: { name: string; copies?: number; width?: number }) {
    return (
        <div className="sx-btile" style={width ? { width } : undefined}>
            <img src={cardArtUrl(name)} alt={cardName(name)} loading="lazy" />
            {copies !== undefined && copies > 1 && <span>×{copies}</span>}
        </div>
    );
}
