import type { Progress } from '../types/match';
import { t } from '../lib/i18n';

/** The level, how far the player is into it, and what the next one still takes. */
export function XpBar({ progress }: { progress: Progress }) {
    const pct = Math.round((progress.xp_in_level / progress.xp_for_next) * 100);
    return (
        <div className="w-full">
            <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-gold-soft">{t('Level {level}', { level: progress.level })}</span>
                <span className="text-[11px] text-ink-faint">
                    {t('{xpInLevel} / {xpForNext} XP', {
                        xpInLevel: progress.xp_in_level,
                        xpForNext: progress.xp_for_next,
                    })}
                </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                        width: `${Math.max(4, pct)}%`,
                        background: 'linear-gradient(90deg, var(--color-gold-deep), var(--color-gold))',
                    }}
                />
            </div>
            <p className="mt-1 text-right text-[10px] text-ink-faint">
                {t('{value} XP to Level {value2}', {
                    value: progress.xp_for_next - progress.xp_in_level,
                    value2: progress.level + 1,
                })}
                {progress.scope === 'device' && ` · ${t('Matches played on this device')}`}
            </p>
        </div>
    );
}
