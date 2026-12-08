import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
import { CustomSelect } from '../../components/CustomSelect';
import { api, errorMessage } from '../../lib/api';
import { cardArtUrl } from '../../lib/cardArt';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';
import type { GameTable } from '../../types/mtg';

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
    usePageTitle('Brawl');
    const navigate = useNavigate();
    const { showToast } = useSession();
    const pool = useApi<PoolView>('/api/brawl/pool');
    const [opened, setOpened] = useState<PackCard[][]>([]);
    const [busy, setBusy] = useState<Busy | null>(null);
    const [deckName, setDeckName] = useState('Brawl deck');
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
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The packs could not be opened.')))
            .finally(() => setBusy(null));
    };

    const buildDeck = () => {
        setBusy('build');
        api.post<BuiltDeck>('/api/brawl/decks', { name: deckName, commander: commander || null })
            .then((result) => {
                setBuilt({ id: result.deck.id, name: result.deck.name });
                showToast(`${result.deck.name} is ready.`);
            })
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The deck could not be built.')))
            .finally(() => setBusy(null));
    };

    const playBot = () => {
        if (!built) return;
        setBusy('play');
        api.post<{ table: GameTable }>('/api/tables', { name: `Brawl · ${built.name}`, format: 'brawl' })
            .then(({ table }) =>
                api
                    .post(`/api/tables/${table.code}/seats/1/bot`)
                    .then(() => navigate(`/tables/${table.code}`, { state: { playerDeckId: built.id } })),
            )
            .catch((failure: unknown) => showToast(errorMessage(failure, 'The table could not be created.')))
            .finally(() => setBusy(null));
    };

    return (
        <AppLayout>
            <div className="sx-col sx-mb" style={{ gap: 6 }}>
                <h1 className="sx-h1">Brawl</h1>
                <p className="sx-muted" style={{ maxWidth: 720 }}>
                    Open booster packs from Standard sets, then build a 99-card deck and a legendary commander from what
                    you pulled. Basic lands are free, so they fill whatever the packs did not give you.
                </p>
            </div>

            <div className="sx-stats3 wide sx-mb">
                <Stat label="Packs opened" value={pool.data?.packs_opened ?? 0} />
                <Stat label="Cards in pool" value={cardCount} />
                <Stat label="Possible commanders" value={commanders.length} />
            </div>

            <section className="sx-panel sx-col sx-mb">
                <h2 className="sx-h4">Open packs</h2>
                <div className="sx-row">
                    <button
                        type="button"
                        className="sx-btn-p"
                        style={{ width: 150 }}
                        disabled={busy !== null}
                        onClick={() => openPacks(1)}
                    >
                        Open a pack
                    </button>
                    <button
                        type="button"
                        className="sx-btn-s"
                        style={{ width: 150 }}
                        disabled={busy !== null}
                        onClick={() => openPacks(6)}
                    >
                        Open 6 packs
                    </button>
                </div>
                {opened.length > 0 && (
                    <div className="sx-col" style={{ gap: 14, marginTop: 6 }}>
                        {opened.map((pack, index) => (
                            <div key={index} className="sx-col" style={{ gap: 6 }}>
                                <p className="sx-small sx-muted">Pack {opened.length - index}</p>
                                <div className="sx-packrow">
                                    {pack.map((card, slot) => (
                                        <CardTile key={`${card.name}-${slot}`} name={card.name} width={72} />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <section className="sx-panel sx-col sx-mb">
                <h2 className="sx-h4">Pool</h2>
                {cards.length === 0 ? (
                    <p className="sx-muted">Your pool is empty. Open a pack to start it.</p>
                ) : (
                    <div className="sx-poolgrid">
                        {cards.map((entry) => (
                            <CardTile key={entry.name} name={entry.name} copies={entry.copies} />
                        ))}
                    </div>
                )}
            </section>

            <section className="sx-panel sx-col">
                <h2 className="sx-h4">Build a deck</h2>
                <p className="sx-muted sx-small">
                    {commanders.length > 0
                        ? `${commanders.length} legendary creatures in your pool can command a deck.`
                        : 'No legendary creature in your pool yet. Keep opening packs.'}
                </p>
                <div className="sx-fields">
                    <label className="sx-field">
                        <span>Deck name</span>
                        <input value={deckName} maxLength={100} onChange={(event) => setDeckName(event.target.value)} />
                    </label>
                    <div className="sx-field">
                        <span>Commander</span>
                        <CustomSelect
                            label="Commander"
                            value={commander}
                            onChange={setCommander}
                            options={[
                                { value: '', label: 'Choose for me' },
                                ...commanders.map((name) => ({ value: name, label: name })),
                            ]}
                        />
                    </div>
                </div>
                <div className="sx-row">
                    <button
                        type="button"
                        className="sx-btn-p"
                        style={{ width: 150 }}
                        disabled={busy !== null || commanders.length === 0}
                        onClick={buildDeck}
                    >
                        Build deck
                    </button>
                    {built && (
                        <button
                            type="button"
                            className="sx-btn-s"
                            style={{ width: 180 }}
                            disabled={busy !== null}
                            onClick={playBot}
                        >
                            Play against a bot
                        </button>
                    )}
                </div>
                {built && (
                    <p className="sx-muted">
                        {built.name} is saved to your decks. The bot will sit down with its own Brawl deck.
                    </p>
                )}
            </section>
        </AppLayout>
    );
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div>
            <span>{label}</span>
            <b>{value}</b>
        </div>
    );
}

function CardTile({ name, copies, width }: { name: string; copies?: number; width?: number }) {
    return (
        <div className="sx-btile" style={width ? { width } : undefined}>
            <img src={cardArtUrl(name)} alt={name} loading="lazy" />
            {copies !== undefined && copies > 1 && <span>×{copies}</span>}
        </div>
    );
}
