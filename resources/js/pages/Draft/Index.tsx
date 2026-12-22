import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CustomSelect } from '../../components/CustomSelect';
import { AppLayout } from '../../layouts/AppLayout';
import { api, ApiError, errorMessage } from '../../lib/api';
import type { BoosterSet, DraftKind, DraftStatus, DraftSummary, DraftView } from '../../lib/draft';
import { t } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useApi, usePageTitle } from '../../lib/useApi';

const POD_SIZES = ['8', '6', '4', '3', '2'];

const STATUS_NAMES: Record<DraftStatus, string> = {
    waiting: t('Waiting for players'),
    drafting: t('Drafting'),
    building: t('Building decks'),
};

/** Draft and sealed: choose a set, sit down with bots or friends, and go back to the pods already open. */
export default function DraftIndex() {
    usePageTitle(t('Draft'));
    const navigate = useNavigate();
    const { showToast } = useSession();
    const sets = useApi<{ sets: BoosterSet[]; solo?: boolean }>('/api/drafts/sets');
    const mine = useApi<{ drafts: DraftSummary[] }>('/api/drafts');
    const [kind, setKind] = useState<DraftKind>('draft');
    const [chosenSet, setChosenSet] = useState('');
    const [seats, setSeats] = useState('8');
    const [busy, setBusy] = useState(false);

    const set = chosenSet || (sets.data?.sets[0]?.code ?? '');
    const drafts = mine.data?.drafts ?? [];

    // Right after the server starts, its card database still loads; the sets come once it is ready.
    const { error: setsError, reload: reloadSets } = sets;
    useEffect(() => {
        if (!(setsError instanceof ApiError) || setsError.status !== 503) return;
        const retry = window.setTimeout(reloadSets, 3000);
        return () => window.clearTimeout(retry);
    }, [setsError, reloadSets]);

    const open = (withFriends: boolean) => {
        setBusy(true);
        api.post<{ draft: DraftView }>('/api/drafts', { kind, set, seats: Number(seats) })
            .then(({ draft }) =>
                (withFriends ? Promise.resolve(null) : api.post(`/api/drafts/${draft.code}/start`)).then(() =>
                    navigate(`/drafts/${draft.code}`),
                ),
            )
            .catch((failure: unknown) => showToast(errorMessage(failure, t('The packs could not be opened.'))))
            .finally(() => setBusy(false));
    };

    return (
        <AppLayout fit>
            <div className="sx-brawl">
                <aside className="sx-brawl-side">
                    <div className="sx-col" style={{ gap: 4 }}>
                        <h1 className="sx-h1">{t('Draft')}</h1>
                        <p className="sx-muted sx-small">
                            {kind === 'draft'
                                ? t('Pick one card from each pack and pass it on. Three packs make a 40-card deck.')
                                : t('Open six packs and build a 40-card deck from them.')}
                        </p>
                    </div>
                    <div className="sx-seg" role="group" aria-label={t('Event')}>
                        <button type="button" className={kind === 'draft' ? 'on' : ''} onClick={() => setKind('draft')}>
                            {t('Booster draft')}
                        </button>
                        <button
                            type="button"
                            className={kind === 'sealed' ? 'on' : ''}
                            onClick={() => setKind('sealed')}
                        >
                            {t('Sealed deck')}
                        </button>
                    </div>
                    <CustomSelect
                        label={t('Set')}
                        value={set}
                        onChange={setChosenSet}
                        disabled={!sets.data}
                        options={(sets.data?.sets ?? []).map(({ code, name, released }) => ({
                            value: code,
                            label: `${name} (${released.slice(0, 4)})`,
                        }))}
                    />
                    <CustomSelect
                        label={t('Players in the pod')}
                        value={seats}
                        onChange={setSeats}
                        options={POD_SIZES.map((count) => ({ value: count, label: t('{count} players', { count }) }))}
                    />
                    {sets.error && <p className="sx-muted sx-small">{errorMessage(sets.error)}</p>}
                    <div className="sx-row">
                        <button
                            type="button"
                            className="sx-btn-p sx-grow"
                            disabled={busy || set === ''}
                            onClick={() => open(false)}
                        >
                            {t('Play bots')}
                        </button>
                        {!sets.data?.solo && (
                            <button
                                type="button"
                                className="sx-btn-s sx-grow"
                                disabled={busy || set === ''}
                                onClick={() => open(true)}
                            >
                                {t('Invite friends')}
                            </button>
                        )}
                    </div>
                </aside>

                <div className="sx-panel sx-brawl-pool">
                    <h2 className="sx-h4">{t('Your drafts')}</h2>
                    {drafts.length === 0 ? (
                        <p className="sx-muted">
                            {t('None open. The packs you open here stay until you leave the pod.')}
                        </p>
                    ) : (
                        <ul className="sx-draftlist">
                            {drafts.map((draft) => (
                                <li key={draft.code}>
                                    <Link to={`/drafts/${draft.code}`}>
                                        <b>{draft.set_name}</b>
                                        <span className="sx-muted sx-small">
                                            {draft.kind === 'draft' ? t('Booster draft') : t('Sealed deck')}
                                            {' · '}
                                            {t('people: {people} of {seats}', {
                                                people: draft.people,
                                                seats: draft.seats,
                                            })}
                                        </span>
                                        <span className={`sx-pill${draft.status === 'waiting' ? ' warn' : ''}`}>
                                            {STATUS_NAMES[draft.status]}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
