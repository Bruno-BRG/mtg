import { useState } from 'react';
import { ChevronUp, Eye } from 'lucide-react';
import { cardFromView, selectionLine } from '../../lib/matchView';
import { plusCounters } from '../../lib/counters';
import type { CardView, OptionView, PromptView } from '../../types/match';
import { ProxyCard } from '../ProxyCard';
import { OptionLabel } from './OptionLabel';

/** Option kinds that place a card somewhere: one card, several answers. */
const PLACEMENT_KINDS = new Set(['top', 'bottom', 'graveyard', 'confirm', 'decline']);

/**
 * Whether a prompt is answered in the choice window rather than on the table: some card it names is in no zone the seat
 * sees (a card looked at in a library), or the answers place a card (keep on top, put on the bottom, yes or no).
 * A choice among cards already on the table or in hand is made there, by tapping them.
 */
export function needsCardChoice(prompt: PromptView | null, onTable: (id: number) => boolean): boolean {
    if (!prompt || prompt.kind === 'priority') return false;
    const named = prompt.options.filter((option) => option.card !== null);
    if (named.length === 0) return false;
    return named.some((option) => !onTable(option.card!.id) || PLACEMENT_KINDS.has(option.kind));
}

interface CardGroup {
    card: CardView;
    options: OptionView[];
}

/** The options grouped by the card they name, in the order offered. */
function groups(prompt: PromptView): CardGroup[] {
    const byId = new Map<number, CardGroup>();
    const result: CardGroup[] = [];
    for (const option of prompt.options) {
        if (!option.card) continue;
        const group = byId.get(option.card.id);
        if (group) {
            group.options.push(option);
        } else {
            const created = { card: option.card, options: [option] };
            byId.set(option.card.id, created);
            result.push(created);
        }
    }
    return result;
}

/**
 * The cards a choice is about, large enough to read, each with its answers below it. A card with a single answer that
 * just picks it is picked with a tap on the card. Answers that name no card (confirm, choose none) sit at the bottom.
 * The window can be lowered to look at the table and raised again.
 */
export function CardChoice({
    prompt,
    busy,
    onChoose,
    onInspect,
}: {
    prompt: PromptView;
    busy: boolean;
    onChoose: (option: OptionView) => void;
    onInspect: (card: CardView) => void;
}) {
    const [lowered, setLowered] = useState(false);
    const cards = groups(prompt);
    const plain = prompt.options.filter((option) => option.card === null);
    const width = cards.length <= 2 ? 190 : cards.length <= 4 ? 160 : cards.length <= 6 ? 132 : 112;
    const progress = selectionLine(prompt);

    if (lowered) {
        return (
            <button
                type="button"
                onClick={() => setLowered(false)}
                className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-gold bg-surface-1 px-4 py-2 text-xs font-semibold text-gold-soft shadow-2xl"
            >
                <ChevronUp className="h-3.5 w-3.5" />
                Back to: {prompt.title}
                {progress && <span className="font-normal text-ink-muted">({progress})</span>}
            </button>
        );
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3">
            <div
                role="dialog"
                aria-modal="true"
                aria-label={prompt.title}
                className="card-choice relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col gap-3 rounded-md border border-gold/50 bg-surface-1 p-4 shadow-2xl"
            >
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="font-display text-base text-gold-soft sm:text-lg">{prompt.title}</h2>
                        {progress && (
                            <p className="mt-0.5 text-xs font-medium text-ink-muted" aria-live="polite">
                                {progress}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setLowered(true)}
                        className="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-surface-3"
                    >
                        <Eye className="h-3.5 w-3.5" />
                        See the table
                    </button>
                </div>

                <div className="flex min-h-0 flex-wrap items-start justify-center gap-4 overflow-y-auto py-1">
                    {cards.map(({ card, options }) => {
                        const pickedByTap = options.length === 1 && options[0].label === card.name;
                        return (
                            <div key={card.id} className="flex flex-col items-center gap-2" style={{ width }}>
                                <button
                                    type="button"
                                    disabled={busy}
                                    // Tapping the card always shows it and the buttons answer: touch screens have no right click.
                                    onClick={() => onInspect(card)}
                                    onContextMenu={(event) => {
                                        event.preventDefault();
                                        onInspect(card);
                                    }}
                                    title={`See ${card.name}`}
                                    className="card-choice-card w-full rounded-[4.8%/3.4%] transition hover:-translate-y-1 disabled:opacity-60"
                                >
                                    <ProxyCard
                                        card={cardFromView(card)}
                                        size={width >= 140 ? 'sm' : 'xs'}
                                        interactive={false}
                                        counters={plusCounters(card.counters)}
                                        className="!w-full"
                                    />
                                </button>
                                <div className="flex w-full flex-col gap-1.5">
                                    {options.map((option) => (
                                        <button
                                            key={option.id}
                                            type="button"
                                            disabled={busy}
                                            onClick={() => onChoose(option)}
                                            className={`rounded px-2 py-1.5 text-xs font-semibold disabled:opacity-40 ${
                                                option.kind === 'decline' ||
                                                option.kind === 'bottom' ||
                                                option.kind === 'graveyard'
                                                    ? 'border border-line-strong bg-surface-2 text-ink hover:bg-surface-3'
                                                    : 'btn-primary'
                                            }`}
                                        >
                                            {pickedByTap ? 'Choose' : optionText(option, card)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {plain.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 border-t border-line pt-3">
                        {plain.map((option) => (
                            <button
                                key={option.id}
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(option)}
                                className="rounded border border-line-strong bg-surface-2 px-4 py-1.5 text-xs font-semibold text-ink hover:bg-surface-3 disabled:opacity-40"
                            >
                                <OptionLabel label={option.label} />
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

/** An answer's words under its card, without repeating the card's name. */
function optionText(option: OptionView, card: CardView): string {
    const suffix = `: ${card.name}`;
    return option.label.endsWith(suffix) ? option.label.slice(0, -suffix.length) : option.label;
}
