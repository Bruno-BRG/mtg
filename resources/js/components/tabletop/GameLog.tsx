import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ScrollText } from 'lucide-react';
import type { LogLine } from '../../types/match';
import { serverText } from '../../lib/serverText';
import { t } from '../../lib/i18n';

interface GameLogProps {
    lines: LogLine[];
}

/** Kinds of entry worth a colour, so a long log can be scanned: what was cast, what it did, and what it cost. */
export const TONE: Record<string, string> = {
    stack_add: 'text-gold-soft',
    stack_resolve: 'text-ink',
    damage: 'text-danger',
    life: 'text-danger',
    combat: 'text-ink',
    information: 'text-sky-300',
};

/**
 * What has happened in the game, newest last. Effects resolve on their own, so the log is where a player reads what a
 * spell or trigger actually did. Closed, it shows only the latest line.
 */
export const GameLog: React.FC<GameLogProps> = ({ lines }) => {
    const [open, setOpen] = useState(false);
    const end = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (open) end.current?.scrollIntoView({ block: 'end' });
    }, [open, lines.length]);

    const latest = lines.length > 0 ? lines[lines.length - 1] : null;

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={t('Open the game log')}
                className="fixed bottom-3 left-3 z-30 flex max-w-[min(340px,calc(100vw-1.5rem))] items-center gap-2 rounded-full border border-line bg-surface-1/95 px-3 py-1.5 text-left text-[11px] text-ink-muted shadow-lg hover:border-gold/60 hover:text-ink max-sm:top-16 max-sm:bottom-auto max-sm:left-2 max-sm:p-2"
            >
                <ScrollText className="h-3.5 w-3.5 shrink-0 text-gold" />
                {/* On a phone the hand fills the bottom edge, so the log waits under the header as an icon. */}
                <span className="truncate max-sm:sr-only">{latest ? serverText(latest.text) : t('Game log')}</span>
            </button>
        );
    }

    return (
        <aside
            aria-label={t('Game log')}
            className="fixed bottom-3 left-3 z-30 flex max-h-[55vh] max-sm:top-16 max-sm:bottom-auto max-sm:left-2 w-[min(360px,calc(100vw-1.5rem))] flex-col rounded-md border border-line bg-surface-1/95 shadow-2xl pointer-fine:backdrop-blur-sm"
        >
            <div className="flex items-center justify-between border-b border-line px-3 py-2">
                <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
                    <ScrollText className="h-3.5 w-3.5" />
                    {` ${t('Game log')}`}
                </span>
                <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t('Close the game log')}
                    className="rounded p-1 text-ink-muted hover:bg-surface-3 hover:text-ink"
                >
                    <ChevronDown className="h-4 w-4" />
                </button>
            </div>
            <ol className="flex flex-col gap-1 overflow-y-auto px-3 py-2 text-[11px] leading-snug">
                {lines.length === 0 && <li className="text-ink-faint">{t('Nothing has happened yet.')}</li>}
                {lines.map((line, index) => (
                    <li key={index} className={TONE[line.type] ?? 'text-ink-muted'}>
                        {serverText(line.text)}
                        {(line.count ?? 1) > 1 && <span className="text-gold-soft"> (×{line.count})</span>}
                    </li>
                ))}
                <div ref={end} />
            </ol>
        </aside>
    );
};
