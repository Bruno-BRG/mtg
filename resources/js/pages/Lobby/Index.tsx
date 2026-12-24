import { CustomSelect } from '../../components/CustomSelect';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Bot, GraduationCap, Play, Plus, Search, Trash2, X, Scale } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { AvatarMark } from '../../components/AvatarMark';
import { ColorIdentityPips } from '../../components/ManaSymbols';
import { api, errorMessage } from '../../lib/api';
import { cardArtUrl, catalogImageUrl } from '../../lib/cardArt';
import { deckLimits, hasLimits, limitsLine } from '../../lib/tableRules';
import { t } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useForm } from '../../lib/useForm';
import { useApi, usePageTitle } from '../../lib/useApi';
import { useTableEvents } from '../../lib/useTableEvents';
import { usePlayNow } from '../../lib/usePlayNow';
import { dismissTutorial, tutorialOffered, useAfterSignIn, useTutorial } from '../../lib/useTutorial';
import { seatFilled } from '../../types/match';
import type { Deck, DeckSummary, GameTable } from '../../types/mtg';
import { codeName, formatName } from '../../lib/labels';

interface Seat {
    name: string;
    isBot: boolean;
    avatarIcon: string | null;
    avatarColor: string | null;
}

interface TableSummary {
    table: GameTable;
    seats: Seat[];
}

const FORMATS = ['any', 'commander', 'brawl', 'standard', 'modern', 'pauper', 'casual'] as const;

const inputClass =
    'w-full rounded-md border border-line bg-void px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-gold focus:outline-none';

/** Only the seats that hold a person or the bot are shown; the rest are open. */
function summarize(table: GameTable): TableSummary {
    const seats = (table.seats ?? []).filter(seatFilled).map((seat) => ({
        name: seat.is_bot ? (seat.owner_name ?? t('Bot')) : (seat.owner_name ?? t('Player')),
        isBot: seat.is_bot,
        avatarIcon: seat.avatar_icon ?? null,
        avatarColor: seat.avatar_color ?? null,
    }));
    return { table, seats };
}

/** Art for the table cards' backdrops; each table keeps the same one, picked from its code. */
const TABLE_ART = [
    'Lightning Bolt',
    'Counterspell',
    'Llanowar Elves',
    'Swords to Plowshares',
    'Dark Ritual',
    'Serra Angel',
    'Shivan Dragon',
    'Birds of Paradise',
    'Wrath of God',
    'Cultivate',
    'Rhystic Study',
    'Cyclonic Rift',
    'Demonic Tutor',
    'Craterhoof Behemoth',
    'Sol Ring',
    'Command Tower',
];

/** The art of the card a deck is pictured by. */
function deckArt(summary: DeckSummary): string | null {
    return summary.cover ? catalogImageUrl(summary.cover.scryfall_id, 'art_crop') : null;
}

function tableArt(code: string): string {
    let hash = 0;
    for (const char of code) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return cardArtUrl(TABLE_ART[hash % TABLE_ART.length]);
}

const BRACKET_CHOICES: [string, string][] = [
    ['1', t('1 · Exhibition')],
    ['2', t('2 · Core')],
    ['3', t('3 · Upgraded')],
    ['4', t('4 · Optimized')],
    ['5', t('5 · cEDH')],
];

export default function LobbyIndex() {
    usePageTitle(t('Play — ManaForge'));
    const navigate = useNavigate();
    const { user, showToast } = useSession();
    const tables = useApi<{ tables: GameTable[] }>('/api/tables');
    // A table opened, filled or closed by someone else shows up without a refresh.
    useTableEvents(tables.reload);
    const decks = useApi<{ decks: DeckSummary[] }>(user ? '/api/decks' : null);
    const myDecks = useMemo<Deck[]>(() => (decks.data?.decks ?? []).map((item) => item.deck), [decks.data]);
    const tableList = tables.data?.tables ?? [];

    // The deck "Play now" takes: the one used last, or a ready one for someone without a deck.
    const quick = useApi<{ deck: DeckSummary | null }>('/api/play');
    const quickDeck = quick.data?.deck ?? null;
    const playNow = usePlayNow();

    const [showHostModal, setShowHostModal] = useState(false);
    const [showPlayBlade, setShowPlayBlade] = useState(false);
    const [bladeFormat, setBladeFormat] = useState<string>('commander');
    const [bladeDeckId, setBladeDeckId] = useState<number | null>(null);
    const [format, setFormat] = useState<(typeof FORMATS)[number]>('any');
    const [query, setQuery] = useState('');
    const [onlyMine, setOnlyMine] = useState(false);

    const tutorial = useTutorial();
    useAfterSignIn(tutorial.start);
    const [newcomer, setNewcomer] = useState(tutorialOffered);
    const hideNewcomer = () => {
        dismissTutorial();
        setNewcomer(false);
    };

    const hostForm = useForm({
        name: t('Casual Commander Table'),
        format: 'commander',
        players: '2',
        deck_id: '',
        bracket_min: '1',
        bracket_max: '5',
        max_deck_price: '',
        clock_seconds: '0',
    });

    // A table takes decks of its own format only, so every deck list below shows just that format.
    const decksOf = (deckFormat: string) => myDecks.filter((d) => d.format.toLowerCase() === deckFormat);
    const hostDecks = decksOf(hostForm.data.format);
    const bladeDecks = decksOf(bladeFormat);
    const bladeDeck = bladeDecks.find((d) => d.id === bladeDeckId) ?? bladeDecks[0] ?? null;

    const openHostModal = () => {
        const kept = hostDecks.some((d) => String(d.id) === hostForm.data.deck_id);
        hostForm.setData('deck_id', kept ? hostForm.data.deck_id : String(hostDecks[0]?.id ?? ''));
        setShowHostModal(true);
    };

    const chooseHostFormat = (next: string) => {
        hostForm.setData({ format: next, deck_id: String(decksOf(next)[0]?.id ?? '') });
    };

    const handleHostTable = (e: React.FormEvent) => {
        e.preventDefault();
        const playerDeckId = hostForm.data.deck_id ? Number(hostForm.data.deck_id) : null;
        void hostForm.post<{ table: GameTable }>('/api/tables', {
            body: {
                name: hostForm.data.name,
                format: hostForm.data.format,
                max_players: Number(hostForm.data.players),
                bracket_min: Number(hostForm.data.bracket_min),
                bracket_max: Number(hostForm.data.bracket_max),
                max_deck_price: hostForm.data.max_deck_price ? Number(hostForm.data.max_deck_price) : null,
                clock_seconds: Number(hostForm.data.clock_seconds) || 0,
            },
            onSuccess: ({ table }) => {
                setShowHostModal(false);
                void navigate(`/tables/${table.code}`, { state: { playerDeckId } });
            },
        });
    };

    const openPlayBlade = () => {
        if (quickDeck && quickDeck.deck.user_id === user?.id) {
            setBladeFormat(quickDeck.deck.format);
            setBladeDeckId(quickDeck.deck.id);
        }
        setShowPlayBlade(true);
    };

    /** Opens a table in a format the person has no deck for, so they choose a public one there. */
    const openTable = (tableFormat: string) => {
        api.post<{ table: GameTable }>('/api/tables', { name: t('Quick game'), format: tableFormat })
            .then(({ table }) => navigate(`/tables/${table.code}`))
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The table could not be created.'))));
    };

    const summaries = useMemo(() => tableList.map(summarize), [tableList]);

    const visible = summaries.filter(({ table }) => {
        if (format !== 'any' && table.format.toLowerCase() !== format) return false;
        if (onlyMine && table.host_user_id !== user?.id) return false;
        if (query) {
            const q = query.toLowerCase();
            if (!table.name.toLowerCase().includes(q) && !table.code.toLowerCase().includes(q)) return false;
        }
        return true;
    });

    return (
        <AppLayout>
            <div className={newcomer ? 'sx-playrow two' : 'sx-playrow'}>
                <section className="sx-panel sx-tcard sx-playnow">
                    {quickDeck && deckArt(quickDeck) && (
                        <img
                            className="sx-tcard-art"
                            src={deckArt(quickDeck) ?? undefined}
                            alt=""
                            onError={(event) => (event.currentTarget.style.display = 'none')}
                        />
                    )}
                    <div className="sx-tcard-fade" />
                    <div>
                        <h1 className="sx-h1">{t('Play against a bot')}</h1>
                        <p className="sx-muted">
                            {playNow.starting
                                ? t('Shuffling the decks…')
                                : quickDeck === null
                                  ? t('One tap and you are at your first hand.')
                                  : quickDeck.deck.user_id === user?.id
                                    ? t('With your deck {name}.', { name: quickDeck.deck.name })
                                    : t('With the ready deck {name}.', { name: quickDeck.deck.name })}
                        </p>
                    </div>
                    <div className="sx-row">
                        <button
                            type="button"
                            className="sx-btn-p"
                            disabled={playNow.starting}
                            onClick={() => playNow.play()}
                        >
                            <Play className="h-4 w-4 fill-current" />
                            {playNow.starting ? t('Starting…') : t('Play now')}
                        </button>
                        <button type="button" className="sx-btn-s" disabled={playNow.starting} onClick={openPlayBlade}>
                            {t('Choose the deck')}
                        </button>
                    </div>
                </section>

                {newcomer && (
                    <section className="sx-panel sx-newcomer">
                        <div className="sx-row sx-between">
                            <h2 className="sx-h4">{t('New to Magic?')}</h2>
                            <button
                                type="button"
                                className="sx-iconbtn"
                                aria-label={t('Hide this')}
                                title={t('Hide this')}
                                onClick={hideNewcomer}
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <p className="sx-muted">
                            {t('Play a first match against an easy bot, with a lesson at every step.')}
                        </p>
                        <button
                            type="button"
                            className="sx-btn-s"
                            disabled={tutorial.starting}
                            onClick={tutorial.start}
                        >
                            <GraduationCap className="h-3.5 w-3.5" />
                            {tutorial.starting ? t('Starting…') : t('Learn to play')}
                        </button>
                    </section>
                )}
            </div>

            <div className="sx-row sx-between">
                <h2 className="sx-h2">{t('Open tables')}</h2>
                <div className="sx-row">
                    <label className="sx-search sx-lobby-search">
                        <Search className="h-[13px] w-[13px] shrink-0" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t('Name or code')}
                            aria-label={t('Name or code')}
                        />
                    </label>
                    <button type="button" onClick={openHostModal} className="sx-btn-s">
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                        {t('Host a table')}
                    </button>
                </div>
            </div>

            {/* Filter toolbar */}
            <div className="sx-row">
                <div className="sx-seg">
                    {FORMATS.map((f) => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => setFormat(f)}
                            className={format === f ? 'on' : undefined}
                        >
                            {f === 'any' ? t('Any') : f.charAt(0).toUpperCase() + f.slice(1)}
                        </button>
                    ))}
                </div>

                <span className="sx-grow" />
                {tables.data && (
                    <span className="sx-small sx-faint">{t('{count} open', { count: tableList.length })}</span>
                )}

                {user && (
                    <label className="sx-row sx-toggle-row">
                        {t('Only my tables')}
                        <button
                            type="button"
                            role="switch"
                            aria-checked={onlyMine}
                            onClick={() => setOnlyMine(!onlyMine)}
                            className={`sx-switch${onlyMine ? ' on' : ''}`}
                        >
                            <i />
                        </button>
                    </label>
                )}
            </div>

            {tables.error ? (
                <p role="alert" className="sx-muted">
                    {errorMessage(tables.error, t('The tables could not be loaded.'))}
                </p>
            ) : tables.loading && visible.length === 0 ? (
                <p className="sx-muted">{t('Loading tables…')}</p>
            ) : tableList.length === 0 ? (
                <div className="sx-panel">
                    <p className="sx-h4">{t('No open tables now.')}</p>
                    <p className="sx-muted">{t('Host one and send the link to your friends.')}</p>
                </div>
            ) : visible.length === 0 ? (
                <div className="sx-panel">
                    <p className="sx-h4">{t('No tables match.')}</p>
                    <p className="sx-muted">{t('Clear the filters or host one yourself.')}</p>
                </div>
            ) : (
                <div className="sx-tables sx-scroll">
                    {visible.map(({ table, seats }) => {
                        const openSeats = Math.max(0, table.max_players - seats.length);
                        return (
                            <div key={table.id} className="sx-panel sx-tcard">
                                <img
                                    className="sx-tcard-art"
                                    src={tableArt(table.code)}
                                    alt=""
                                    loading="lazy"
                                    onError={(event) => (event.currentTarget.style.display = 'none')}
                                />
                                <div className="sx-tcard-fade" />
                                <div className="sx-row sx-between">
                                    <span className="sx-kick">
                                        {t('{format} · {starting_life} life{value}', {
                                            format: formatName(table.format),
                                            starting_life: table.starting_life,
                                            value: table.clock_seconds
                                                ? ` ${t('· {value} min clocks', { value: Math.round(table.clock_seconds / 60) })}`
                                                : '',
                                        })}
                                    </span>
                                    <span className="sx-status capitalize">
                                        <i className="sx-dot" />
                                        {codeName(table.status)}
                                    </span>
                                </div>

                                <h3 className="sx-h3 clip">{table.name}</h3>

                                {/* Who sits, as avatars: the name is in the tooltip and for screen readers. */}
                                <div className="sx-row sx-seatavs">
                                    {seats.map((seat, idx) => (
                                        <span
                                            key={idx}
                                            className={`sx-seatav${seat.isBot ? ' bot' : ''}`}
                                            title={seat.name}
                                            aria-label={seat.name}
                                            role="img"
                                            style={
                                                seat.avatarColor
                                                    ? { boxShadow: `0 0 0 2px ${seat.avatarColor}` }
                                                    : undefined
                                            }
                                        >
                                            {seat.isBot ? (
                                                <Bot className="h-4 w-4" />
                                            ) : (
                                                <AvatarMark id={seat.avatarIcon} className="h-4 w-4" />
                                            )}
                                        </span>
                                    ))}
                                    {openSeats > 0 && (
                                        <span className="sx-muted sx-small">
                                            {t('+{openSeats} open', { openSeats })}
                                        </span>
                                    )}
                                </div>

                                {hasLimits(deckLimits(table)) && (
                                    <p className="sx-muted sx-small sx-row">
                                        <Scale className="h-[13px] w-[13px]" strokeWidth={1.75} />
                                        {limitsLine(deckLimits(table))}
                                    </p>
                                )}

                                <div className="sx-tfoot">
                                    <span className="sx-mono">{table.code}</span>
                                    <span className="sx-row">
                                        {table.host_user_id === user?.id && (
                                            <button
                                                type="button"
                                                aria-label={t('Close table {code}', { code: table.code })}
                                                onClick={() => {
                                                    if (
                                                        !window.confirm(
                                                            t(
                                                                'Close this table? It leaves the lobby list. Its past matches stay saved.',
                                                            ),
                                                        )
                                                    )
                                                        return;
                                                    api.post(`/api/tables/${encodeURIComponent(table.code)}/close`)
                                                        .then(() => tables.reload())
                                                        .catch((failure: unknown) =>
                                                            showToast(
                                                                errorMessage(
                                                                    failure,
                                                                    t('The table could not be closed.'),
                                                                ),
                                                            ),
                                                        );
                                                }}
                                                title={t('Close table')}
                                                className="sx-iconbtn sx-danger-icon"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        )}
                                        <Link to={`/tables/${table.code}`} className="sx-btn-s">
                                            {t('Open table')}
                                        </Link>
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {showPlayBlade && (
                <div
                    className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
                    onClick={() => setShowPlayBlade(false)}
                >
                    <aside
                        onClick={(e) => e.stopPropagation()}
                        className="flex h-full w-full max-w-md flex-col border-l border-gold/40 bg-surface-1 shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-line px-5 py-4">
                            <div>
                                <h2 className="font-display text-xl text-gold-soft">{t('Play')}</h2>
                                <p className="text-xs text-ink-muted">
                                    {t('Choose a format and deck to jump right in')}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowPlayBlade(false)}
                                aria-label={t('Close Play Blade')}
                                className="rounded p-1.5 text-ink-muted hover:bg-surface-2 hover:text-ink"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
                            <div>
                                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                                    {t('Format')}
                                </p>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {FORMATS.filter((f) => f !== 'any').map((f) => (
                                        <button
                                            key={f}
                                            type="button"
                                            onClick={() => setBladeFormat(f)}
                                            className={`rounded-md border px-3 py-2 text-xs font-semibold capitalize transition ${
                                                bladeFormat === f
                                                    ? 'border-gold bg-gold-dim text-gold-soft'
                                                    : 'border-line bg-surface-2 text-ink-muted hover:text-ink'
                                            }`}
                                        >
                                            {f}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex flex-1 flex-col">
                                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                                    {t('Select Deck ({count})', { count: bladeDecks.length })}
                                </p>
                                {bladeDecks.length === 0 ? (
                                    <p className="rounded border border-dashed border-line p-4 text-xs text-ink-muted">
                                        {t(
                                            'No {format} decks yet. You can still launch a table and pick a public deck there, or',
                                            {
                                                format: formatName(bladeFormat),
                                            },
                                        )}{' '}
                                        <Link to="/decks" className="text-gold underline underline-offset-4">
                                            {t('import or build one')}
                                        </Link>
                                        .
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2">
                                        {bladeDecks.map((deck) => {
                                            const active = bladeDeck?.id === deck.id;
                                            return (
                                                <button
                                                    key={deck.id}
                                                    type="button"
                                                    onClick={() => setBladeDeckId(deck.id)}
                                                    className={`relative flex items-center gap-3 overflow-hidden rounded-lg border p-3 text-left transition ${
                                                        active
                                                            ? 'border-gold bg-gold-dim/70 shadow-[0_0_18px_color-mix(in_srgb,var(--color-gold)_20%,transparent)]'
                                                            : 'border-line bg-surface-2/80 hover:border-line-strong'
                                                    }`}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-sm font-semibold text-ink">
                                                            {deck.name}
                                                        </p>
                                                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                                                            <span className="capitalize">{deck.format}</span>
                                                            {deck.color_identity && (
                                                                <ColorIdentityPips
                                                                    identity={deck.color_identity}
                                                                    size="xs"
                                                                />
                                                            )}
                                                        </div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="border-t border-line bg-surface-2/50 p-4">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowPlayBlade(false);
                                    if (bladeDeck) playNow.play(bladeDeck.id);
                                    else openTable(bladeFormat);
                                }}
                                className="btn-primary flex w-full items-center justify-center gap-2 rounded-md py-3 text-sm font-bold uppercase tracking-wider shadow-[0_6px_24px_color-mix(in_srgb,var(--color-gold)_35%,transparent)]"
                            >
                                <Play className="h-4 w-4 fill-current" />
                                {t('Play {bladeFormat}', { bladeFormat })}
                            </button>
                        </div>
                    </aside>
                </div>
            )}

            {showHostModal && (
                <div
                    className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/70 p-4"
                    onClick={() => setShowHostModal(false)}
                >
                    {/* my-auto, not items-center: a centred child taller than the screen loses its top to the scroll. */}
                    <div
                        className="relative my-auto w-full max-w-lg rounded-xl border border-line bg-surface-1 p-6 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowHostModal(false)}
                            aria-label={t('Close')}
                            className="absolute right-4 top-4 rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        <h2 className="section-title text-base">{t('Host a table')}</h2>
                        <p className="mt-1 text-sm text-ink-muted">
                            {t('Friends join with an invite link. Empty seats can be filled with bots.')}
                        </p>

                        <form onSubmit={handleHostTable} className="mt-6 space-y-4">
                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">{t('Name')}</span>
                                <input
                                    type="text"
                                    required
                                    value={hostForm.data.name}
                                    onChange={(e) => hostForm.setData('name', e.target.value)}
                                    className={inputClass}
                                />
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">{t('Format')}</span>
                                <CustomSelect
                                    value={String(hostForm.data.format)}
                                    onChange={(v) => chooseHostFormat(v)}
                                    options={[
                                        { value: 'commander', label: t('Commander (40 life)') },
                                        { value: 'brawl', label: t('Brawl (40 life)') },
                                        { value: 'standard', label: t('Standard (20 life)') },
                                        { value: 'modern', label: t('Modern (20 life)') },
                                        { value: 'pauper', label: t('Pauper (20 life)') },
                                        { value: 'casual', label: t('Casual (20 life)') },
                                    ]}
                                />
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">{t('Seats')}</span>
                                <CustomSelect
                                    value={String(hostForm.data.players)}
                                    onChange={(v) => hostForm.setData('players', v)}
                                    options={[
                                        { value: '2', label: t('2 players') },
                                        { value: '3', label: t('3 players') },
                                        { value: '4', label: t('4 players') },
                                    ]}
                                />
                            </label>

                            <fieldset className="grid grid-cols-3 gap-3">
                                <legend className="mb-1.5 text-sm font-medium text-ink-muted">
                                    {`${t('Decks allowed')} `}
                                    <span className="text-xs text-ink-faint">{t('(bracket and value)')}</span>
                                </legend>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">{t('Lowest bracket')}</span>
                                    <CustomSelect
                                        value={String(hostForm.data.bracket_min)}
                                        onChange={(v) => {
                                            hostForm.setData('bracket_min', v);
                                            if (Number(v) > Number(hostForm.data.bracket_max)) {
                                                hostForm.setData('bracket_max', v);
                                            }
                                        }}
                                        options={BRACKET_CHOICES.map(([value, label]) => ({
                                            value: String(value),
                                            label: String(label),
                                        }))}
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">{t('Highest bracket')}</span>
                                    <CustomSelect
                                        value={String(hostForm.data.bracket_max)}
                                        onChange={(v) => {
                                            hostForm.setData('bracket_max', v);
                                            if (Number(v) < Number(hostForm.data.bracket_min)) {
                                                hostForm.setData('bracket_min', v);
                                            }
                                        }}
                                        options={BRACKET_CHOICES.map(([value, label]) => ({
                                            value: String(value),
                                            label: String(label),
                                        }))}
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-1 block text-xs text-ink-faint">{t('Max deck value ($)')}</span>
                                    <input
                                        type="number"
                                        min={1}
                                        max={100000}
                                        placeholder={t('Any')}
                                        value={hostForm.data.max_deck_price}
                                        onChange={(e) => hostForm.setData('max_deck_price', e.target.value)}
                                        className={inputClass}
                                    />
                                </label>
                            </fieldset>

                            <label className="block">
                                <span className="mb-1 block text-xs text-ink-faint">
                                    {t('Time bank per player (seconds)')}
                                </span>
                                <input
                                    type="number"
                                    min={0}
                                    max={3600}
                                    step={60}
                                    value={hostForm.data.clock_seconds}
                                    onChange={(e) => hostForm.setData('clock_seconds', e.target.value)}
                                    className={inputClass}
                                />
                                <span className="mt-1 block text-xs text-ink-faint">
                                    {t(
                                        "0 is no clock. Each person's thinking time drains only while they owe a decision; running out loses the game.",
                                    )}
                                </span>
                            </label>

                            <label className="block">
                                <span className="mb-1.5 block text-sm font-medium text-ink-muted">{t('Deck')}</span>
                                {hostDecks.length > 0 ? (
                                    <CustomSelect
                                        value={String(hostForm.data.deck_id)}
                                        onChange={(v) => hostForm.setData('deck_id', v)}
                                        options={hostDecks.map((d) => ({ value: String(d.id), label: String(d.name) }))}
                                    />
                                ) : (
                                    <span className="text-sm text-ink-muted">
                                        {t('No {format} decks yet. Pick a public deck at the table, or', {
                                            format: formatName(hostForm.data.format),
                                        })}{' '}
                                        <Link to="/decks" className="text-gold underline underline-offset-4">
                                            {t('import or build one')}
                                        </Link>
                                        .
                                    </span>
                                )}
                            </label>

                            {hostForm.errors._form && (
                                <p role="alert" className="text-xs text-danger">
                                    {hostForm.errors._form}
                                </p>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowHostModal(false)}
                                    className="rounded-full px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={hostForm.processing}
                                    className="btn-primary rounded px-5 py-2 text-sm font-semibold"
                                >
                                    {hostForm.processing ? t('Creating…') : t('Create table')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
