import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { t } from '../../../lib/i18n';

export const REPLAY_SPEEDS = [0.5, 1, 2, 4];

interface ReplayControlsProps {
    at: number;
    total: number;
    playing: boolean;
    speed: number;
    /** The player's chance to win as this turn began, in percent; null when the replay carries none. */
    chance: number | null;
    onSeek: (step: number) => void;
    onStep: (by: 1 | -1) => void;
    /** To the start of the next turn, or back to the start of this one and then of the one before. */
    onTurn: (by: 1 | -1) => void;
    onTogglePlay: () => void;
    onSpeed: (speed: number) => void;
}

/** What drives a replay, in the dock where a live match has its answers. */
export function ReplayControls(props: ReplayControlsProps) {
    const { at, total, playing, speed, chance, onSeek, onStep, onTurn, onTogglePlay } = props;
    const last = total - 1;
    // The slider follows the pointer and the table jumps when it is let go: a jump lays the whole table out again.
    const [dragged, setDragged] = useState<number | null>(null);
    const drop = () => {
        if (dragged !== null) onSeek(dragged);
        setDragged(null);
    };

    // The page's own keys, as in a video: Space plays, the arrows step, and with Shift they jump a turn.
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            const target = event.target as HTMLElement;
            if (event.key === ' ' && target.closest('button, a, [role="dialog"]')) return;
            if (event.key === ' ') onTogglePlay();
            else if (event.key === 'ArrowRight') (event.shiftKey ? onTurn : onStep)(1);
            else if (event.key === 'ArrowLeft') (event.shiftKey ? onTurn : onStep)(-1);
            else return;
            event.preventDefault();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [onStep, onTogglePlay, onTurn]);

    const shown = dragged ?? at;
    return (
        <div className="stage-replay" role="group" aria-label={t('Replay controls')}>
            <input
                type="range"
                min={0}
                max={last}
                value={shown}
                aria-label={t('Replay position')}
                aria-valuetext={t('Step {value} of {total}', { value: shown + 1, total })}
                onChange={(event) => setDragged(Number(event.target.value))}
                onPointerUp={drop}
                onPointerCancel={() => setDragged(null)}
                onBlur={drop}
            />
            <div className="stage-replay-row">
                <button type="button" aria-label={t('Previous turn')} disabled={at === 0} onClick={() => onTurn(-1)}>
                    <SkipBack />
                </button>
                <button type="button" aria-label={t('Previous step')} disabled={at === 0} onClick={() => onStep(-1)}>
                    <ChevronLeft />
                </button>
                <button
                    type="button"
                    className="stage-replay-play"
                    aria-label={playing ? t('Pause') : t('Play|replay')}
                    onClick={onTogglePlay}
                >
                    {playing ? <Pause /> : <Play />}
                </button>
                <button type="button" aria-label={t('Next step')} disabled={at >= last} onClick={() => onStep(1)}>
                    <ChevronRight />
                </button>
                <button type="button" aria-label={t('Next turn')} disabled={at >= last} onClick={() => onTurn(1)}>
                    <SkipForward />
                </button>
            </div>
            <div className="stage-replay-foot">
                <span>{t('Step {value} of {total}', { value: shown + 1, total })}</span>
                {chance !== null && (
                    <span title={t('Your chance to win as this turn began')}>{t('{chance}% to win', { chance })}</span>
                )}
                <button
                    type="button"
                    aria-label={t('Speed {speed}×. Change speed', { speed })}
                    onClick={() =>
                        props.onSpeed(REPLAY_SPEEDS[(REPLAY_SPEEDS.indexOf(speed) + 1) % REPLAY_SPEEDS.length])
                    }
                >
                    {speed}×
                </button>
            </div>
        </div>
    );
}
