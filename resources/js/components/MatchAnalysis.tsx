import { useMemo, useState, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { LoadProgress } from './LoadProgress';
import { TONE } from './tabletop/GameLog';
import { errorMessage } from '../lib/api';
import { useReplaySteps } from '../lib/boardReplay';
import { chancePoints, turningPoints, type ChancePoint, type TurningPoint } from '../lib/matchAnalysis';
import type { MatchReplay } from '../types/match';
import { serverText } from '../lib/serverText';
import { t } from '../lib/i18n';

/** Where the match turned: the player's chance to win turn by turn, and the turns that moved it most. */
export function MatchAnalysis({ data }: { data: MatchReplay }) {
    const id = encodeURIComponent(data.match.match_id);
    // The server plays the whole match again for this, so it waits to be asked.
    const [asked, setAsked] = useState(false);
    const replay = useReplaySteps(asked ? `/api/matches/${id}/replay/steps` : null);
    const points = useMemo(
        () =>
            replay.views ? chancePoints(data.match, replay.turns, replay.views[replay.views.length - 1].turn) : null,
        [data.match, replay.turns, replay.views],
    );
    const turning = useMemo(() => (points ? turningPoints(points, data.log) : []), [points, data.log]);

    return (
        <section className="sx-panel sx-col">
            <h2 className="sx-h2">{t('Where the match turned')}</h2>
            {!asked ? (
                <>
                    <p className="sx-muted">
                        {t('See your chance to win turn by turn, and the turns that changed it most.')}
                    </p>
                    <div className="sx-row">
                        <button type="button" className="sx-btn-p" onClick={() => setAsked(true)}>
                            {t('Analyze match')}
                        </button>
                    </div>
                </>
            ) : replay.error ? (
                <p role="alert" className="sx-muted">
                    {errorMessage(replay.error, t('The match could not be analyzed.'))}
                </p>
            ) : !points ? (
                <>
                    <p className="sx-muted" role="status">
                        {t('Playing the match again to judge every turn…')}
                    </p>
                    <LoadProgress percent={replay.percent ?? 0} label={t('Analysis progress')} />
                </>
            ) : points.length < 3 ? (
                <p className="sx-muted">{t('This match ended too soon to analyze.')}</p>
            ) : (
                <>
                    <ChanceChart points={points} turning={turning} />
                    {turning.length === 0 ? (
                        <p className="sx-muted">{t('No single turn changed your chances by much.')}</p>
                    ) : (
                        <ol className="analysis-turns" aria-label={t('Turning points')}>
                            {turning.map((turn) => (
                                <TurningTurn key={`${turn.point.turn}:${turn.point.final}`} turn={turn} matchId={id} />
                            ))}
                        </ol>
                    )}
                    <details className="sx-small sx-muted">
                        <summary className="cursor-pointer">{t('Every turn')}</summary>
                        <table className="analysis-table">
                            <thead>
                                <tr>
                                    <th scope="col">{t('Turn')}</th>
                                    <th scope="col">{t('Chance to win')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {points.map((point, index) => (
                                    <tr key={index}>
                                        <th scope="row">{pointName(point)}</th>
                                        <td>{point.percent}%</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                    <p className="sx-small sx-faint">
                        {t(
                            'An estimate from the same model the bots use. It reads the board and your own hand as each turn ended, never what another player held.',
                        )}
                        {data.match.seats.length > 2 && ` ${t('With more than two players it is rougher.')}`}
                    </p>
                </>
            )}
        </section>
    );
}

function pointName(point: ChancePoint): string {
    if (point.final) return t('Match over');
    return point.turn === 0 ? t('Start') : t('Turn {turn}', { turn: point.turn });
}

function TurningTurn({ turn, matchId }: { turn: TurningPoint; matchId: string }) {
    const { point, before, plays } = turn;
    const change = point.percent - before;
    return (
        <li>
            <div className="sx-row">
                <strong>{point.final ? t('Turn {turn}, the last', { turn: point.turn }) : pointName(point)}</strong>
                <span className={change > 0 ? 'text-gold-soft' : 'text-danger'}>
                    {change > 0 ? '▲' : '▼'} {before}% → {point.percent}%
                </span>
                <span className="sx-grow" />
                <Link to={`/matches/${matchId}/table?turn=${point.turn}`} className="sx-btn-s">
                    {t('Watch this turn')}
                </Link>
            </div>
            {plays.length > 0 && (
                <ul className="text-[13px] leading-snug">
                    {plays.map((line, index) => (
                        <li key={index} className={TONE[line.type] ?? 'text-ink-muted'}>
                            {serverText(line.text)}
                        </li>
                    ))}
                </ul>
            )}
        </li>
    );
}

/** One line on a scale of 0 to 100%, with the turning points marked. The pointer reads the nearest turn. */
function ChanceChart({ points, turning }: { points: ChancePoint[]; turning: TurningPoint[] }) {
    const [near, setNear] = useState<number | null>(null);
    const last = points.length - 1;
    const x = (index: number) => (100 * index) / last;
    const line = points.map((point, index) => `${x(index)},${100 - point.percent}`).join(' ');
    const read = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        const at = Math.round(((event.clientX - box.left) / box.width) * last);
        setNear(Math.max(0, Math.min(at, last)));
    };
    const shown = near === null ? null : points[near];
    return (
        <figure className="analysis-chart">
            <figcaption className="sx-small sx-faint">{t('Your chance to win as each turn ended')}</figcaption>
            <div
                className="analysis-plot"
                onPointerMove={read}
                onPointerDown={read}
                onPointerLeave={() => setNear(null)}
            >
                {[100, 50, 0].map((percent) => (
                    <span key={percent} className="analysis-grid" style={{ top: `${100 - percent}%` }}>
                        {percent}%
                    </span>
                ))}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <polygon points={`0,100 ${line} 100,100`} />
                    <polyline points={line} />
                </svg>
                {turning.map(({ point }) => (
                    <i
                        key={`${point.turn}:${point.final}`}
                        className="analysis-mark"
                        style={{ left: `${x(points.indexOf(point))}%`, top: `${100 - point.percent}%` }}
                    />
                ))}
                {shown && near !== null && (
                    <>
                        <i className="analysis-hair" style={{ left: `${x(near)}%` }} />
                        <span className="analysis-tip" style={{ left: `${Math.max(8, Math.min(92, x(near)))}%` }}>
                            <b>{shown.percent}%</b> {pointName(shown)}
                        </span>
                    </>
                )}
            </div>
            <div className="sx-row sx-between sx-small sx-faint" aria-hidden="true">
                <span>{t('Start')}</span>
                <span>{points[last].final ? t('Match over') : pointName(points[last])}</span>
            </div>
        </figure>
    );
}
