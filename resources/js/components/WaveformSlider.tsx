import React from 'react';

interface WaveformSliderProps {
    label?: string;
    subtitle?: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    valueLabel: string;
    valueDetail?: string;
    accentColor?: string;
    trackGradient?: string;
    disabled?: boolean;
    onChange: (value: number) => void;
}

const BARS = 29;

/**
 * Manafold-inspired waveform equalizer slider: vertical bars rise smoothly around the
 * current thumb position over a sleek colored track with a crisp pill thumb.
 */
export const WaveformSlider: React.FC<WaveformSliderProps> = ({
    label,
    subtitle,
    value,
    min,
    max,
    step = 1,
    valueLabel,
    valueDetail,
    accentColor = '#a78bfa',
    trackGradient = 'linear-gradient(90deg, #38bdf8, #818cf8, #c084fc)',
    disabled = false,
    onChange,
}) => {
    const ratio = max === min ? 0 : (value - min) / (max - min);
    const pct = Math.max(0, Math.min(100, ratio * 100));

    return (
        <div className="flex flex-col gap-1.5">
            {(label || subtitle) && (
                <div>
                    {label && <p className="text-xs font-semibold text-ink">{label}</p>}
                    {subtitle && <p className="text-[11px] text-ink-faint">{subtitle}</p>}
                </div>
            )}

            {/* Equalizer waveform bars */}
            <div aria-hidden="true" className="flex h-6 items-end justify-between gap-[2px] px-0.5">
                {Array.from({ length: BARS }).map((_, i) => {
                    const barPos = i / (BARS - 1);
                    const dist = Math.abs(barPos - ratio);
                    const heightPct = Math.max(14, Math.round(Math.exp(-(dist * dist) * 28) * 100));
                    const active = dist < 0.24;
                    return (
                        <span
                            key={i}
                            className="w-[2.5px] rounded-full transition-all duration-150"
                            style={{
                                height: `${heightPct}%`,
                                backgroundColor: active ? accentColor : 'rgb(255 255 255 / 0.14)',
                                opacity: active ? 0.95 : 0.55,
                            }}
                        />
                    );
                })}
            </div>

            {/* Interactive slider track */}
            <div className="relative flex h-5 items-center">
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-surface-3">
                    <div
                        className="h-full rounded-full transition-all duration-100"
                        style={{ width: `${pct}%`, background: trackGradient }}
                    />
                </div>
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 shadow-md transition-all duration-100"
                    style={{ left: `${pct}%`, backgroundColor: accentColor }}
                />
                <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    disabled={disabled}
                    value={value}
                    onChange={(e) => onChange(Number(e.target.value))}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
            </div>

            {/* Centered value readout */}
            <div className="flex items-center justify-center gap-1.5 text-xs">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accentColor }} />
                <span className="font-semibold text-ink">{valueLabel}</span>
                {valueDetail && <span className="text-ink-faint">· {valueDetail}</span>}
            </div>
        </div>
    );
};
