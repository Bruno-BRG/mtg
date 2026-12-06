import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppLayout } from '../../layouts/AppLayout';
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

const inputClass =
    'w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30';
const buttonClass =
    'rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40';
const primaryButtonClass =
    'rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-white/85 disabled:cursor-not-allowed disabled:opacity-40';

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
            <div className="mb-6">
                <h1 className="text-2xl font-semibold text-white">Brawl</h1>
                <p className="mt-1 max-w-2xl text-sm text-white/60">
                    Open booster packs from Standard sets, then build a 99-card deck and a legendary commander from what
                    you pulled. Basic lands are free, so they fill whatever the packs did not give you.
                </p>
            </div>

            <div className="mb-6 grid grid-cols-3 gap-3 text-center">
                <Stat label="Packs opened" value={pool.data?.packs_opened ?? 0} />
                <Stat label="Cards in pool" value={cardCount} />
                <Stat label="Possible commanders" value={commanders.length} />
            </div>

            <section className="mb-6 rounded-2xl border border-white/10 bg-black/30 p-5">
                <h2 className="mb-3 text-lg font-semibold text-white">Open packs</h2>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        className={primaryButtonClass}
                        disabled={busy !== null}
                        onClick={() => openPacks(1)}
                    >
                        Open a pack
                    </button>
                    <button type="button" className={buttonClass} disabled={busy !== null} onClick={() => openPacks(6)}>
                        Open 6 packs
                    </button>
                </div>
                {opened.length > 0 && (
                    <div className="mt-5 space-y-5">
                        {opened.map((pack, index) => (
                            <div key={index}>
                                <p className="mb-2 text-xs uppercase tracking-wide text-white/50">
                                    Pack {opened.length - index}
                                </p>
                                <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                                    {pack.map((card, slot) => (
                                        <CardTile key={`${card.name}-${slot}`} name={card.name} />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <section className="mb-6 rounded-2xl border border-white/10 bg-black/30 p-5">
                <h2 className="mb-3 text-lg font-semibold text-white">Pool</h2>
                {cards.length === 0 ? (
                    <p className="text-sm text-white/60">Your pool is empty. Open a pack to start it.</p>
                ) : (
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                        {cards.map((entry) => (
                            <CardTile key={entry.name} name={entry.name} copies={entry.copies} />
                        ))}
                    </div>
                )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-black/30 p-5">
                <h2 className="mb-1 text-lg font-semibold text-white">Build a deck</h2>
                <p className="mb-4 text-sm text-white/60">
                    {commanders.length > 0
                        ? `${commanders.length} legendary creatures in your pool can command a deck.`
                        : 'No legendary creature in your pool yet. Keep opening packs.'}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                        <span className="mb-1.5 block text-sm font-medium text-white/70">Deck name</span>
                        <input
                            className={inputClass}
                            value={deckName}
                            maxLength={100}
                            onChange={(event) => setDeckName(event.target.value)}
                        />
                    </label>
                    <label className="block">
                        <span className="mb-1.5 block text-sm font-medium text-white/70">Commander</span>
                        <select
                            className={inputClass}
                            value={commander}
                            onChange={(event) => setCommander(event.target.value)}
                        >
                            <option value="">Choose for me</option>
                            {commanders.map((name) => (
                                <option key={name} value={name}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                    <button
                        type="button"
                        className={primaryButtonClass}
                        disabled={busy !== null || commanders.length === 0}
                        onClick={buildDeck}
                    >
                        Build deck
                    </button>
                    {built && (
                        <button type="button" className={buttonClass} disabled={busy !== null} onClick={playBot}>
                            Play against a bot
                        </button>
                    )}
                </div>
                {built && (
                    <p className="mt-3 text-sm text-white/60">
                        {built.name} is saved to your decks. The bot will sit down with its own Brawl deck.
                    </p>
                )}
            </section>
        </AppLayout>
    );
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-4">
            <div className="text-2xl font-semibold text-white">{value}</div>
            <div className="mt-1 text-xs uppercase tracking-wide text-white/50">{label}</div>
        </div>
    );
}

function CardTile({ name, copies }: { name: string; copies?: number }) {
    return (
        <div className="relative">
            <img src={cardArtUrl(name)} alt={name} loading="lazy" className="w-full rounded-md" />
            {copies !== undefined && copies > 1 && (
                <span className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-xs font-semibold text-white">
                    ×{copies}
                </span>
            )}
        </div>
    );
}
