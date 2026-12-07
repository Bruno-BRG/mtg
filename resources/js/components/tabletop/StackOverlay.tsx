import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Cog, Crosshair, Hourglass, Sparkles, Zap } from 'lucide-react';
import { stackCard } from '../../lib/matchView';
import type { OptionView, PromptView, StackItem } from '../../types/match';
import { ProxyCard, renderOracleWithSymbols } from '../ProxyCard';
import { OptionLabel } from './OptionLabel';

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
    /** Auto-collapse to a slim pill while the player is picking a target on the board. */
    autoCollapse?: boolean;
}

const KIND = {
    spell: { label: 'Spell', Icon: Zap },
    ability: { label: 'Ability', Icon: Cog },
    trigger: { label: 'Trigger', Icon: Sparkles },
} as const;

/** Forge writes "Bolt (20) - Bolt (20) deals…": the card ids and the doubled name mean nothing to a player. */
function readable(name: string, text: string): string {
    const plain = text.replace(/\s*\(\d+\)/g, '');
    return plain.startsWith(`${name} - `) ? plain.slice(name.length + 3) : plain;
}

const VERB = {
    spell: 'cast',
    ability: 'activated',
    trigger: 'triggered',
} as const;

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
    autoCollapse = false,
}) => {
    const [collapsed, setCollapsed] = useState(false);
    const top = stack.length > 0 ? stack[stack.length - 1] : null;
    // A new object on top opens the window again, so nobody misses it.
    const topKey = top ? `${stack.length}|${top.name}|${top.controller_seat}` : '';
    useEffect(() => setCollapsed(false), [topKey]);

    if (!top) return null;

    const isCollapsed = collapsed || autoCollapse;

    const mine = prompt !== null && prompt.kind === 'priority';
    const resolve = mine ? prompt.options.find((option) => option.kind === 'pass') : undefined;
    const responses = mine ? prompt.options.filter((option) => option.kind !== 'pass') : [];
    const below = [...stack].reverse().slice(1);
    const waitingOn =
        !mine && waitingSeat !== null && waitingSeat !== mySeat
            ? `Waiting for ${seatName(waitingSeat)} to respond…`
            : null;

    if (isCollapsed) {
        return (
            <button
                type="button"
                data-stack-top="true"
                onClick={() => setCollapsed(false)}
                className="stack-window-pill fixed top-16 right-4 z-40 flex items-center gap-2 rounded-full border border-gold/60 bg-surface-1 px-4 py-1.5 text-xs font-semibold text-gold-soft shadow-2xl"
            >
                <span>On the stack: {top.name}</span>
                {mine && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] text-gold-ink">Resolve</span>
                )}
                <ChevronDown className="h-3.5 w-3.5" />
            </button>
        );
    }

    const { label: kindLabel, Icon: KindIcon } = KIND[top.kind];
    const ownerIsMe = top.controller_seat === mySeat;

    return (
        <aside
            aria-label="Stack"
            role={mine ? 'dialog' : undefined}
            data-kind={top.kind}
            data-mine={ownerIsMe ? 'true' : 'false'}
            className="stack-window fixed top-16 right-4 z-40 flex max-h-[calc(100dvh-5.5rem)] w-[min(300px,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-gold/60 bg-surface-1/95 shadow-2xl pointer-fine:backdrop-blur-sm"
        >
            <div className="stack-window-bar flex items-center justify-between gap-2 px-3 py-1.5">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]">
                    <KindIcon className="h-3.5 w-3.5" />
                    {kindLabel} on the stack{stack.length > 1 ? ` · ${stack.length}` : ''}
                </span>
                <button
                    type="button"
                    onClick={() => setCollapsed(true)}
                    title="Look at the table"
                    aria-label="Hide the stack"
                    className="rounded p-1 hover:bg-black/20"
                >
                    <ChevronUp className="h-3.5 w-3.5" />
                </button>
            </div>

            <div className="flex flex-col items-center gap-2.5 overflow-y-auto p-3">
                <p className="flex w-full items-center gap-2 text-[11px] font-semibold text-gold-soft">
                    <span className="stack-owner-dot shrink-0" aria-hidden="true">
                        {(ownerIsMe ? 'Y' : seatName(top.controller_seat).charAt(0)).toUpperCase()}
                    </span>
                    <span className="truncate">{declaration(top, mySeat, seatName)}</span>
                </p>

                <div key={topKey} data-stack-top="true" className="stack-window-card shrink-0">
                    <ProxyCard
                        card={stackCard(top)}
                        sleeveId={sleeveId}
                        size="lg"
                        interactive={false}
                        className="!w-[168px] shadow-xl sm:!w-[236px]"
                    />
                </div>

                {top.targets.length > 0 && (
                    <ul className="flex w-full flex-wrap justify-center gap-1.5" aria-label="Targets">
                        {top.targets.map((target, index) => (
                            <li
                                key={`${index}-${target}`}
                                className="stack-target flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            >
                                <Crosshair className="h-3 w-3" />
                                {target}
                            </li>
                        ))}
                    </ul>
                )}

                {top.description && top.description !== top.name && (
                    <p className="w-full rounded border border-line bg-void/70 px-2.5 py-2 text-xs leading-snug text-ink">
                        {renderOracleWithSymbols(readable(top.name, top.description))}
                    </p>
                )}
            </div>

            {below.length > 0 && (
                <ol
                    className="stack-queue mx-3 mb-3 flex flex-col gap-1 rounded border border-line bg-surface-2/60 p-2"
                    aria-label="Below it"
                >
                    {below.map((entry, index) => (
                        <li key={`${index}-${entry.name}`} className="flex items-center gap-2 text-[11px]">
                            <span className="w-4 text-center font-bold text-gold">{index + 2}</span>
                            <span className="min-w-0 flex-1 truncate font-semibold text-ink">{entry.name}</span>
                            <span className="shrink-0 text-ink-faint">
                                {entry.controller_seat === mySeat ? 'You' : seatName(entry.controller_seat)}
                            </span>
                        </li>
                    ))}
                </ol>
            )}

            {mine ? (
                <div className="flex flex-col gap-2 border-t border-line bg-surface-2/40 px-3 py-3">
                    <p className="text-[11px] text-ink-muted">
                        {responses.length > 0
                            ? 'Respond, or let it resolve. You can also tap a highlighted card.'
                            : 'Nothing you can answer with. Let it resolve when you have read it.'}
                    </p>
                    <div className="flex flex-wrap items-stretch gap-2">
                        {resolve && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(resolve)}
                                className="btn-primary stack-resolve rounded px-6 py-2 text-sm font-bold disabled:opacity-40"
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
                                className="max-w-full rounded border border-line-strong bg-surface-2 px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-3 disabled:opacity-40"
                            >
                                <OptionLabel label={option.label} />
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <p className="flex items-center gap-2 border-t border-line bg-surface-2/40 px-3 py-3 text-[11px] text-ink-muted">
                    <Hourglass className="h-3.5 w-3.5 animate-pulse text-gold" />
                    {waitingOn ?? 'Resolving…'}
                </p>
            )}
        </aside>
    );
};
