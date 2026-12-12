import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { AppLayout } from '../../layouts/AppLayout';
import { TONE } from '../../components/tabletop/GameLog';
import { errorMessage } from '../../lib/api';
import { RESULT_LABEL, opponentsOf } from '../../lib/matchHistory';
import { useApi, usePageTitle } from '../../lib/useApi';
import type { MatchReplay } from '../../types/match';

/** Time between two lines while the replay plays. */
const STEP_MS = 700;

/** One finished match, read back line by line from the log its seat kept. */
export default function MatchReplayPage() {
    usePageTitle('Match replay — ManaForge');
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
                    <h1 className="sx-h1">Match replay</h1>
                    {data && (
                        <span className="sx-muted">
                            Table {data.match.table_code} · vs {opponentsOf(data.match) || 'nobody'} ·{' '}
                            {new Date(data.match.created_at).toLocaleString()}
                        </span>
                    )}
                </div>
                <Link to="/profile#matches" className="sx-btn-s">
                    Back to profile
                </Link>
            </div>

            {replay.error ? (
                <p role="alert" className="sx-muted">
                    {errorMessage(replay.error, 'The match could not be loaded.')}
                </p>
            ) : !data ? (
                <p className="sx-muted">Loading match…</p>
            ) : (
                <>
                    <section className="sx-panel sx-col">
                        <div className="sx-row">
                            <span className={`sx-chip${data.match.result === 'won' ? ' gold' : ''}`}>
                                {RESULT_LABEL[data.match.result]}
                            </span>
                            <span className="sx-grow" />
                            <a
                                href={`/api/matches/${encodeURIComponent(data.match.match_id)}/export?format=txt`}
                                download
                                className="sx-btn-s"
                            >
                                Download TXT
                            </a>
                            <a
                                href={`/api/matches/${encodeURIComponent(data.match.match_id)}/export?format=json`}
                                download
                                className="sx-btn-s"
                            >
                                Download JSON
                            </a>
                        </div>
                    </section>

                    {total === 0 ? (
                        <p className="sx-muted">This match has no log lines.</p>
                    ) : (
                        <section className="sx-panel sx-col">
                            <div className="sx-row">
                                <button
                                    type="button"
                                    onClick={() => seek(0)}
                                    disabled={shown === 0}
                                    aria-label="Go to the start"
                                    className="sx-btn-s"
                                >
                                    <SkipBack className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => seek(shown - 1)}
                                    disabled={shown === 0}
                                    aria-label="Previous line"
                                    className="sx-btn-s"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={togglePlay}
                                    aria-label={isPlaying ? 'Pause' : 'Play'}
                                    className="sx-btn-p"
                                >
                                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => seek(shown + 1)}
                                    disabled={shown >= total}
                                    aria-label="Next line"
                                    className="sx-btn-s"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => seek(total)}
                                    disabled={shown >= total}
                                    aria-label="Go to the end"
                                    className="sx-btn-s"
                                >
                                    <SkipForward className="h-4 w-4" />
                                </button>
                                <span className="sx-grow" />
                                <span className="sx-small sx-faint">
                                    Line {Math.min(shown, total)} of {total}
                                </span>
                            </div>
                            <input
                                type="range"
                                min={0}
                                max={total}
                                value={Math.min(shown, total)}
                                onChange={(e) => seek(Number(e.target.value))}
                                aria-label="Replay position"
                                className="w-full accent-gold"
                            />
                            {shown === 0 ? (
                                <p className="sx-muted">Press play or step forward to start the replay.</p>
                            ) : (
                                <ol aria-label="Match log" className="sx-col" style={{ gap: 4 }}>
                                    {data.log.slice(0, shown).map((line, index) => (
                                        <li
                                            key={index}
                                            ref={index === shown - 1 ? newest : undefined}
                                            className={`text-[13px] leading-snug ${TONE[line.type] ?? 'text-ink-muted'}`}
                                        >
                                            {line.text}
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
