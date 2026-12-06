import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Hourglass } from 'lucide-react';
import { stackCard } from '../../lib/matchView';
import type { OptionView, PromptView, StackItem } from '../../types/match';
import { ProxyCard } from '../ProxyCard';

interface StackOverlayProps {
    /** Bottom first, as the engine sends it. The top of the stack is shown first. */
    stack: StackItem[];
    sleeveId?: string | null;
    seatName: (seat: number) => string;
    /** The viewer's own pending decision, when it is the priority the stack gives: then the window holds its answers. */
    prompt: PromptView | null;
    /** The seat whose answer the table waits for, when it is not the viewer. */
    waitingSeat: number | null;
    mySeat: number;
    busy: boolean;
    onChoose: (option: OptionView) => void;
}

const VERB = { spell: 'cast', ability: 'activated', trigger: 'triggered' } as const;

/** Who did what, for the whole table: "Forge bot activated Llanowar Elves", "You cast Lightning Bolt". */
function declaration(item: StackItem, mySeat: number, seatName: (seat: number) => string): string {
    const who = item.controller_seat === mySeat ? 'You' : seatName(item.controller_seat);
    return item.kind === 'trigger'
        ? `${who}${who === 'You' ? 'r' : "'s"} ${item.name} triggered`
        : `${who} ${VERB[item.kind]} ${item.name}`;
}

/**
 * The response window. While something waits on the stack, every seat sees it here before it resolves. The seat holding
 * priority answers here: Resolve, or a response such as a counterspell. The others see whose answer the table waits for.
 * Once every seat lets it go, Forge resolves the top, and its controller makes any choices it asks for.
 */
export const StackOverlay: React.FC<StackOverlayProps> = ({
    stack,
    sleeveId,
    seatName,
    prompt,
    waitingSeat,
    mySeat,
    busy,
    onChoose,
}) => {
    const [collapsed, setCollapsed] = useState(false);
    const top = stack.length > 0 ? stack[stack.length - 1] : null;
    // A new object on top opens the window again, so nobody misses it.
    const topKey = top ? `${stack.length}|${top.name}|${top.controller_seat}` : '';
    useEffect(() => setCollapsed(false), [topKey]);

    if (!top) return null;

    const mine = prompt !== null && prompt.kind === 'priority';
    const resolve = mine ? prompt.options.find((option) => option.kind === 'pass') : undefined;
    const responses = mine ? prompt.options.filter((option) => option.kind !== 'pass') : [];
    const below = [...stack].reverse().slice(1);
    const waitingOn =
        !mine && waitingSeat !== null && waitingSeat !== mySeat
            ? `Waiting for ${seatName(waitingSeat)} to respond…`
            : null;

    if (collapsed) {
        return (
            <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="stack-window-pill fixed top-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-gold/60 bg-surface-1 px-4 py-1.5 text-xs font-semibold text-gold-soft shadow-2xl"
            >
                <span>On the stack: {top.name}</span>
                {mine && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] text-gold-ink">Your answer</span>
                )}
                <ChevronDown className="h-3.5 w-3.5" />
            </button>
        );
    }

    return (
        <aside
            aria-label="Stack"
            role={mine ? 'dialog' : undefined}
            className="stack-window fixed top-16 left-1/2 z-40 flex w-[min(460px,calc(100vw-1.5rem))] -translate-x-1/2 flex-col gap-3 rounded-md border border-gold/50 bg-surface-1/95 p-3 shadow-2xl backdrop-blur-sm"
        >
            <div className="flex items-start gap-3">
                <div className="stack-window-card shrink-0">
                    <ProxyCard
                        card={stackCard(top)}
                        sleeveId={sleeveId}
                        size="sm"
                        interactive={false}
                        className="!w-[112px]"
                    />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-gold">
                            On the stack{stack.length > 1 ? ` · ${stack.length}` : ''}
                        </span>
                        <button
                            type="button"
                            onClick={() => setCollapsed(true)}
                            title="Look at the table"
                            aria-label="Hide the stack"
                            className="rounded p-1 text-ink-muted hover:bg-surface-3 hover:text-ink"
                        >
                            <ChevronUp className="h-3.5 w-3.5" />
                        </button>
                    </div>
                    <h3 className="text-sm font-bold text-ink">{top.name}</h3>
                    <p className="text-[11px] font-semibold text-gold-soft">{declaration(top, mySeat, seatName)}</p>
                    {top.targets.length > 0 && (
                        <p className="text-[11px] text-ink">Targeting: {top.targets.join(', ')}</p>
                    )}
                    {top.description && top.description !== top.name && (
                        <p className="line-clamp-4 text-[11px] leading-snug text-ink">{top.description}</p>
                    )}
                </div>
            </div>

            {below.length > 0 && (
                <ol className="flex flex-col gap-1 border-t border-line pt-2" aria-label="Below it">
                    {below.map((entry, index) => (
                        <li
                            key={`${index}-${entry.name}`}
                            className="flex items-center justify-between gap-2 text-[11px]"
                        >
                            <span className="truncate text-ink">{entry.name}</span>
                            <span className="shrink-0 text-ink-faint">{seatName(entry.controller_seat)}</span>
                        </li>
                    ))}
                </ol>
            )}

            {mine ? (
                <div className="flex flex-col gap-2 border-t border-line pt-2.5">
                    <p className="text-[11px] text-ink-muted">
                        {responses.length > 0
                            ? 'Respond, or let it resolve. You can also tap a highlighted card.'
                            : 'Nothing you can answer with. Let it resolve when you have read it.'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {resolve && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(resolve)}
                                className="btn-primary rounded px-5 py-2 text-sm font-semibold disabled:opacity-40"
                            >
                                Resolve
                            </button>
                        )}
                        {responses.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(option)}
                                className="rounded border border-line-strong bg-surface-2 px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-3 disabled:opacity-40"
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <p className="flex items-center gap-2 border-t border-line pt-2.5 text-[11px] text-ink-muted">
                    <Hourglass className="h-3.5 w-3.5 animate-pulse text-gold" />
                    {waitingOn ?? 'Resolving…'}
                </p>
            )}
        </aside>
    );
};
