import { useState } from 'react';
import { Check, ChevronUp, Eye, ZoomIn } from 'lucide-react';
import { cardFromView, selectionLine } from '../../lib/matchView';
import { plusCounters } from '../../lib/counters';
import type { CardView, OptionView, PromptView } from '../../types/match';
import { ProxyCard } from '../ProxyCard';
import { OptionLabel } from './OptionLabel';
import { cardName } from '../../lib/cardWords';
import { serverText } from '../../lib/serverText';
import { t } from '../../lib/i18n';

/** Option kinds that place a card somewhere: one card, several answers. */
const PLACEMENT_KINDS = new Set(['top', 'bottom', 'graveyard', 'confirm', 'decline']);

/**
 * Whether a prompt is answered in the choice window rather than on the table: some card it names is in no zone the seat
 * sees (a card looked at in a library), or the answers place a card (keep on top, put on the bottom, yes or no).
 * Explicit card picks also open here, so a discard can be reviewed before it is sent.
 */
export function needsCardChoice(prompt: PromptView | null, onTable: (id: number) => boolean): boolean {
    if (!prompt || prompt.kind === 'priority') return false;
    const named = prompt.options.filter((option) => option.card !== null);
    if (named.length === 0) return false;
    if (prompt.kind === 'choose_card') return true;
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
 * A single card pick stays local until confirmed. Placement actions and answers that name no card
 * (confirm, choose none) are already explicit choices.
 * The window can be lowered to look at the table and raised again.
 */
export function CardChoice({
    prompt,
    libraryTop,
    busy,
    lowered,
    onLower,
    onChoose,
    onInspect,
}: {
    prompt: PromptView;
    /** The top of the viewer's library while an effect lets them see it. A yes or no (mill it?) shows it to read. */
    libraryTop: CardView | null;
    busy: boolean;
    /** The page holds this, since the table behind takes presses only while the window is lowered. */
    lowered: boolean;
    onLower: (lowered: boolean) => void;
    onChoose: (option: OptionView) => void;
    onInspect: (card: CardView) => void;
}) {
    const [pendingId, setPendingId] = useState<number | null>(null);
    const cards = groups(prompt);
    const top =
        prompt.kind === 'confirm' && libraryTop && !cards.some(({ card }) => card.id === libraryTop.id)
            ? libraryTop
            : null;
    const pending = prompt.options.find((option) => option.id === pendingId);
    const review = cards.some(({ options }) => options.length === 1 && options[0].kind === 'choose_card');
    const plain = prompt.options.filter((option) => option.card === null);
    const width = cards.length + (top ? 1 : 0) <= 2 ? 190 : cards.length <= 4 ? 160 : cards.length <= 6 ? 132 : 112;
    const progress = selectionLine(prompt);

    if (lowered) {
        return (
            <button
                type="button"
                onClick={() => onLower(false)}
                className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-gold bg-surface-1 px-4 py-2 text-xs font-semibold text-gold-soft shadow-2xl"
            >
                <ChevronUp className="h-3.5 w-3.5" />
                {t('Back to: {title}', { title: serverText(prompt.title) })}
                {progress && <span className="font-normal text-ink-muted">({progress})</span>}
            </button>
        );
    }

    return (
        <div
            className="choice-shade fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3"
            onKeyDown={(event) => {
                if (event.key === 'Escape' && !busy) setPendingId(null);
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={serverText(prompt.title)}
                className="card-choice relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col gap-3 rounded-md border border-gold/50 bg-surface-1 p-4 shadow-2xl"
            >
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="font-display text-base text-gold-soft sm:text-lg">{serverText(prompt.title)}</h2>
                        {progress && (
                            <p className="mt-0.5 text-xs font-medium text-ink-muted" aria-live="polite">
                                {progress}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => onLower(true)}
                        className="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-surface-3"
                    >
                        <Eye className="h-3.5 w-3.5" />
                        {t('See the table')}
                    </button>
                </div>

                <div className="choice-grid flex min-h-0 flex-wrap items-start justify-center gap-4 overflow-y-auto py-3">
                    {cards.map(({ card, options }, index) => {
                        const pick = options.length === 1 && options[0].kind === 'choose_card' ? options[0] : null;
                        const selected = pick !== null && pick.id === pendingId;
                        return (
                            <div
                                key={card.id}
                                className="choice-item relative flex flex-col items-center gap-2"
                                style={{ width, animationDelay: `${Math.min(index, 7) * 32}ms` }}
                            >
                                <button
                                    type="button"
                                    disabled={busy}
                                    aria-pressed={pick ? selected : undefined}
                                    aria-label={
                                        pick ? serverText(pick.label) : t('See {name}', { name: cardName(card.name) })
                                    }
                                    onClick={() => (pick ? setPendingId(selected ? null : pick.id) : onInspect(card))}
                                    onContextMenu={(event) => {
                                        event.preventDefault();
                                        onInspect(card);
                                    }}
                                    title={
                                        pick ? serverText(pick.label) : t('See {name}', { name: cardName(card.name) })
                                    }
                                    className="card-choice-card w-full rounded-[4.8%/3.4%] transition hover:-translate-y-1 disabled:opacity-60"
                                >
                                    <ProxyCard
                                        card={cardFromView(card)}
                                        size={width >= 140 ? 'sm' : 'xs'}
                                        interactive={false}
                                        counters={plusCounters(card.counters)}
                                        className="!w-full"
                                    />
                                    {selected && (
                                        <span className="choice-check">
                                            <Check size={18} strokeWidth={3} />
                                        </span>
                                    )}
                                </button>
                                {pick ? (
                                    <button
                                        type="button"
                                        className="choice-inspect"
                                        disabled={busy}
                                        onClick={() => onInspect(card)}
                                        aria-label={t('See {name}', { name: cardName(card.name) })}
                                    >
                                        <ZoomIn size={16} />
                                        <span className="truncate">{cardName(card.name)}</span>
                                    </button>
                                ) : (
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
                                                {optionText(option, card)}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {top && (
                        <div className="choice-item relative flex flex-col items-center gap-2" style={{ width }}>
                            <button
                                type="button"
                                aria-label={t('See {name}, the top card of your library', { name: cardName(top.name) })}
                                onClick={() => onInspect(top)}
                                onContextMenu={(event) => {
                                    event.preventDefault();
                                    onInspect(top);
                                }}
                                title={t('See {name}', { name: cardName(top.name) })}
                                className="card-choice-card w-full rounded-[4.8%/3.4%] transition hover:-translate-y-1"
                            >
                                <ProxyCard
                                    card={cardFromView(top)}
                                    size={width >= 140 ? 'sm' : 'xs'}
                                    interactive={false}
                                    className="!w-full"
                                />
                            </button>
                            <span className="text-center text-xs font-semibold text-gold-soft">
                                {t('Top of your library')}
                            </span>
                        </div>
                    )}
                </div>

                {(review || plain.length > 0) && (
                    <div className="choice-footer flex flex-wrap items-center justify-center gap-2 border-t border-line pt-3">
                        {review && (
                            <span aria-live="polite" className="mr-auto text-sm text-ink-muted">
                                {pending ? serverText(pending.label) : t('Select a card to confirm')}
                            </span>
                        )}
                        {pending && (
                            <button
                                type="button"
                                disabled={busy}
                                className="rounded-full px-4 py-2 text-sm text-white"
                                onClick={() => setPendingId(null)}
                            >
                                {t('Cancel')}
                            </button>
                        )}
                        {!pending &&
                            plain.map((option) => (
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
                        {review && (
                            <button
                                type="button"
                                className="choice-confirm"
                                disabled={busy || !pending}
                                onClick={() => pending && onChoose(pending)}
                            >
                                <Check size={16} />
                                {busy ? t('Confirming…') : t('Confirm choice')}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

/** An answer's words under its card, without repeating the card's name. */
function optionText(option: OptionView, card: CardView): string {
    const suffix = `: ${card.name}`;
    return serverText(option.label.endsWith(suffix) ? option.label.slice(0, -suffix.length) : option.label);
}
