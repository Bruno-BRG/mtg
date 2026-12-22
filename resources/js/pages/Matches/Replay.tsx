import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { MatchAnalysis } from '../../components/MatchAnalysis';
import { TONE } from '../../components/tabletop/GameLog';
import { api, errorMessage } from '../../lib/api';
import { RESULT_LABEL, opponentsOf } from '../../lib/matchHistory';
import { useApi, usePageTitle } from '../../lib/useApi';
import { replayLink } from '../../lib/origin';
import type { MatchReplay, ReplayInfo } from '../../types/match';
import { serverText } from '../../lib/serverText';
import { formatLocale, t } from '../../lib/i18n';

/** Time between two lines while the replay plays. */
const STEP_MS = 700;

/** The link that lets anyone watch the match on the table: made, copied and taken back by a player of it. */
function ShareReplay({ matchId }: { matchId: string }) {
    const path = `/api/matches/${encodeURIComponent(matchId)}`;
    const { data, setData } = useApi<ReplayInfo>(`${path}/replay`);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState<string | null>(null);
    if (!data || data.share_token === undefined) return null;

    const act = async (action: () => Promise<string>) => {
        setBusy(true);
        try {
            setStatus(await action());
        } catch (failure) {
            setStatus(errorMessage(failure, t('The link could not be changed.')));
        } finally {
            setBusy(false);
        }
    };
    const share = () =>
        act(async () => {
            const token = data.share_token ?? (await api.post<{ share_token: string }>(`${path}/share`)).share_token;
            setData({ ...data, share_token: token });
            return navigator.clipboard.writeText(replayLink(token)).then(
                () => t('Link copied.'),
                () => t('The browser would not copy the link. Select it above instead.'),
            );
        });
    const unshare = () =>
        act(async () => {
            await api.del(`${path}/share`);
            setData({ ...data, share_token: null });
            return t('The link no longer works.');
        });
    return (
        <section className="sx-panel sx-col">
            <h2 className="sx-h2">{t('Share this replay')}</h2>
            <p className="sx-muted">
                {t(
                    'Anyone with the link watches the match on the table, without an account and with every hand face down.',
                )}
            </p>
            {data.share_token && (
                <input
                    readOnly
                    value={replayLink(data.share_token)}
                    onFocus={(event) => event.target.select()}
                    aria-label={t('Replay link')}
                    className="sx-linkbox border-0 outline-none"
                />
            )}
            <div className="sx-row">
                <button type="button" className="sx-btn-s" disabled={busy} onClick={() => void share()}>
                    {data.share_token ? t('Copy link') : t('Create link')}
                </button>
                {data.share_token && (
                    <button type="button" className="sx-btn-s" disabled={busy} onClick={() => void unshare()}>
                        {t('Stop sharing')}
                    </button>
                )}
                <span role="status" className="sx-small sx-faint">
                    {status}
                </span>
            </div>
        </section>
    );
}

/** One finished match, read back line by line from the log its seat kept. */
export default function MatchReplayPage() {
    usePageTitle(t('Match replay — ManaForge'));
    const { matchId = '' } = useParams();
    const replay = useApi<MatchReplay>(`/api/matches/${encodeURIComponent(matchId)}`);
    const data = replay.data;
    const total = data?.log.length ?? 0;

    // The replay shows lines 1 to shown.
    const [shown, setShown] = useState(0);
    const [playing, setPlaying] = useState(false);
    const isPlaying = playing && shown < total;
    const newest = useRef<HTMLLIElement | null>(null);

    useEffect(() => {
        if (!playing) return;
        // At the end there is nothing left to play: stop, so the button reads Play and no timer keeps waking the page.
        if (shown >= total) {
            setPlaying(false);
            return;
        }
        const timer = window.setTimeout(() => setShown((n) => Math.min(n + 1, total)), STEP_MS);
        return () => window.clearTimeout(timer);
    }, [playing, shown, total]);

    useEffect(() => {
        newest.current?.scrollIntoView({ block: 'nearest' });
    }, [shown]);

    const seek = (line: number) => {
        setPlaying(false);
        setShown(Math.max(0, Math.min(line, total)));
    };

    const togglePlay = () => {
        if (isPlaying) {
            setPlaying(false);
            return;
        }
        if (shown >= total) setShown(0);
        setPlaying(true);
    };

    return (
        <AppLayout>
            <div className="sx-row sx-between">
                <div className="sx-col">
                    <h1 className="sx-h1">{t('Match replay')}</h1>
                    {data && (
                        <span className="sx-muted">
                            {t('Table {table_code} · vs {value} · {value2}', {
                                table_code: data.match.table_code,
                                value: opponentsOf(data.match) || t('nobody'),
                                value2: new Date(data.match.created_at).toLocaleString(formatLocale()),
                            })}
                        </span>
                    )}
                </div>
                <Link to="/profile#matches" className="sx-btn-s">
                    {t('Back to profile')}
                </Link>
            </div>

            {replay.error ? (
                <p role="alert" className="sx-muted">
                    {errorMessage(replay.error, t('The match could not be loaded.'))}
                </p>
            ) : !data ? (
                <p className="sx-muted">{t('Loading match…')}</p>
            ) : (
                <>
                    <section className="sx-panel sx-col">
                        <div className="sx-row">
                            <span className={`sx-chip${data.match.result === 'won' ? ' gold' : ''}`}>
                                {RESULT_LABEL[data.match.result]}
                            </span>
                            <Link to={`/matches/${encodeURIComponent(data.match.match_id)}/table`} className="sx-btn-p">
                                {t('Watch on the table')}
                            </Link>
                            <span className="sx-grow" />
                            <a
                                href={`/api/matches/${encodeURIComponent(data.match.match_id)}/export?format=txt`}
                                download
                                className="sx-btn-s"
                            >
                                {t('Download TXT')}
                            </a>
                            <a
                                href={`/api/matches/${encodeURIComponent(data.match.match_id)}/export?format=json`}
                                download
                                className="sx-btn-s"
                            >
                                {t('Download JSON')}
                            </a>
                        </div>
                    </section>

                    <MatchAnalysis data={data} />

                    <ShareReplay matchId={data.match.match_id} />

                    {total === 0 ? (
                        <p className="sx-muted">{t('This match has no log lines.')}</p>
                    ) : (
                        <section className="sx-panel sx-col">
                            <div className="sx-row">
                                <button
                                    type="button"
                                    onClick={() => seek(0)}
                                    disabled={shown === 0}
                                    aria-label={t('Go to the start')}
                                    className="sx-btn-s"
                                >
                                    <SkipBack className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => seek(shown - 1)}
                                    disabled={shown === 0}
                                    aria-label={t('Previous line')}
                                    className="sx-btn-s"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={togglePlay}
                                    aria-label={isPlaying ? t('Pause') : t('Play|replay')}
                                    className="sx-btn-p"
                                >
                                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => seek(shown + 1)}
                                    disabled={shown >= total}
                                    aria-label={t('Next line')}
                                    className="sx-btn-s"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => seek(total)}
                                    disabled={shown >= total}
                                    aria-label={t('Go to the end')}
                                    className="sx-btn-s"
                                >
                                    <SkipForward className="h-4 w-4" />
                                </button>
                                <span className="sx-grow" />
                                <span className="sx-small sx-faint">
                                    {t('Line {shown} of {total}', { shown: Math.min(shown, total), total })}
                                </span>
                            </div>
                            <input
                                type="range"
                                min={0}
                                max={total}
                                value={Math.min(shown, total)}
                                onChange={(e) => seek(Number(e.target.value))}
                                aria-label={t('Replay position')}
                                className="w-full accent-gold"
                            />
                            {shown === 0 ? (
                                <p className="sx-muted">{t('Press play or step forward to start the replay.')}</p>
                            ) : (
                                <ol aria-label={t('Match log')} className="sx-col" style={{ gap: 4 }}>
                                    {data.log.slice(0, shown).map((line, index) => (
                                        <li
                                            key={index}
                                            ref={index === shown - 1 ? newest : undefined}
                                            className={`text-[13px] leading-snug ${TONE[line.type] ?? 'text-ink-muted'}`}
                                        >
                                            {serverText(line.text)}
                                            {(line.count ?? 1) > 1 && (
                                                <span className="text-gold-soft"> (×{line.count})</span>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>
                    )}
                </>
            )}
        </AppLayout>
    );
}
