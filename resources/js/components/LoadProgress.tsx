/** How far a match being played again has come. */
export function LoadProgress({ percent, label }: { percent: number; label: string }) {
    return (
        <div
            className="sx-progress w-60"
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
        >
            <i style={{ background: '#f2c46d', width: `${percent}%` }} />
        </div>
    );
}
