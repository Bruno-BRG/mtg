import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowLeft, ChevronUp, Eye } from 'lucide-react';
import { cardFromView } from '../../lib/matchView';
import type { CardView, OptionView, PromptView } from '../../types/match';
import { ProxyCard } from '../ProxyCard';
import { cardName } from '../../lib/cardWords';
import { serverText } from '../../lib/serverText';
import { t } from '../../lib/i18n';

/** The arrangement the person settled on: the cards for the top, top card first, and the cards sent away. */
export interface ArrangePlan {
    top: number[];
    away: number[];
}

/** How far a pointer moves before a press becomes a drag rather than a tap. */
const DRAG_SLOP = 6;

/**
 * Cards looked at in a library, laid out as one spread (an `arrange` prompt, docs/API.md). Drag a card along the row to
 * put it in order, the top card on the left; tap it to send it to the bottom or the graveyard, and tap it there to bring
 * it back. Confirm sends the engine's own answers one after another: each card sent away, Done, then the order. The
 * arrangement is kept in `plan`, which outlives this window, so the answers carry on as each new prompt comes.
 */
export function LibraryArrange({
    prompt,
    busy,
    plan,
    onChoose,
    onInspect,
}: {
    prompt: PromptView;
    busy: boolean;
    plan: MutableRefObject<ArrangePlan | null>;
    onChoose: (option: OptionView) => void;
    onInspect: (card: CardView) => void;
}) {
    const split = prompt.options.some((option) => option.kind === 'confirm');
    const awayKind = prompt.options.find((option) => option.kind === 'bottom' || option.kind === 'graveyard')?.kind;
    const cards = prompt.options.flatMap((option) => (option.card ? [option.card] : []));
    const [top, setTop] = useState<CardView[]>(() =>
        cards.filter((card) => !split || optionFor(prompt, card.id)?.kind !== 'top'),
    );
    const [away, setAway] = useState<CardView[]>(() =>
        split ? cards.filter((card) => optionFor(prompt, card.id)?.kind === 'top') : [],
    );
    const [lowered, setLowered] = useState(false);
    const [dragging, setDragging] = useState<number | null>(null);
    const rowRef = useRef<HTMLDivElement>(null);
    const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
    const answered = useRef<number | null>(null);

    // While a plan runs, each new prompt of the arrangement is answered from it.
    useEffect(() => {
        const current = plan.current;
        if (!current || busy || answered.current === prompt.prompt_id) return;
        const next = nextAnswer(prompt, current);
        if (!next) {
            plan.current = null;
            return;
        }
        answered.current = prompt.prompt_id;
        onChoose(next);
    }, [prompt.prompt_id, busy]);

    const running = plan.current !== null;
    const where = awayKind === 'graveyard' ? t('Graveyard') : t('Bottom of library');

    function confirm() {
        plan.current = { top: top.map((card) => card.id), away: away.map((card) => card.id) };
        const next = nextAnswer(prompt, plan.current);
        if (!next) {
            plan.current = null;
            return;
        }
        answered.current = prompt.prompt_id;
        onChoose(next);
    }

    function toggle(card: CardView) {
        if (!split || running) return;
        if (away.some((c) => c.id === card.id)) {
            setAway((list) => list.filter((c) => c.id !== card.id));
            setTop((list) => [...list, card]);
        } else {
            setTop((list) => list.filter((c) => c.id !== card.id));
            setAway((list) => [...list, card]);
        }
    }

    function onPointerDown(event: ReactPointerEvent, card: CardView) {
        if (running) return;
        press.current = { id: card.id, x: event.clientX, y: event.clientY, moved: false };
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }

    function onPointerMove(event: ReactPointerEvent) {
        const held = press.current;
        if (!held) return;
        if (!held.moved && Math.hypot(event.clientX - held.x, event.clientY - held.y) < DRAG_SLOP) return;
        held.moved = true;
        setDragging(held.id);
        const slots = Array.from(rowRef.current?.querySelectorAll<HTMLElement>('[data-arrange-id]') ?? []);
        const target = slots.findIndex((slot) => {
            const box = slot.getBoundingClientRect();
            return event.clientX < box.left + box.width / 2;
        });
        setTop((list) => {
            const from = list.findIndex((c) => c.id === held.id);
            if (from < 0) return list;
            const to = target < 0 ? list.length - 1 : target > from ? target - 1 : target;
            if (to === from) return list;
            const next = [...list];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
        });
    }

    function onPointerUp(card: CardView) {
        const held = press.current;
        press.current = null;
        setDragging(null);
        if (held && !held.moved) toggle(card);
    }

    if (lowered) {
        return (
            <button
                type="button"
                onClick={() => setLowered(false)}
                className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-gold bg-surface-1 px-4 py-2 text-xs font-semibold text-gold-soft shadow-2xl"
            >
                <ChevronUp className="h-3.5 w-3.5" />
                {t('Back to: {title}', { title: serverText(prompt.title) })}
            </button>
        );
    }

    const width = cards.length <= 3 ? 150 : cards.length <= 5 ? 128 : 104;
    const hint = split
        ? awayKind === 'graveyard'
            ? t('Drag to put them in order. Tap a card to send it to the graveyard.')
            : t('Drag to put them in order. Tap a card to send it to the bottom.')
        : t('Drag to put them in order.');

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3">
            <div
                role="dialog"
                aria-modal="true"
                aria-label={serverText(prompt.title)}
                className="card-choice relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col gap-3 rounded-md border border-gold/50 bg-surface-1 p-4 shadow-2xl"
            >
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="font-display text-base text-gold-soft sm:text-lg">
                            {serverText(headline(prompt.title))}
                        </h2>
                        <p className="mt-0.5 text-xs font-medium text-ink-muted">{hint}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setLowered(true)}
                        className="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-surface-3"
                    >
                        <Eye className="h-3.5 w-3.5" />
                        {t('See the table')}
                    </button>
                </div>

                <section className="library-arrange-zone" aria-label={t('Top of library')}>
                    <p className="library-arrange-label">
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('Top of library')}
                    </p>
                    <div ref={rowRef} className="library-arrange-row">
                        {top.map((card, index) => (
                            <button
                                key={card.id}
                                type="button"
                                data-arrange-id={card.id}
                                data-dragging={dragging === card.id ? '' : undefined}
                                disabled={running}
                                onPointerDown={(event) => onPointerDown(event, card)}
                                onPointerMove={onPointerMove}
                                onPointerUp={() => onPointerUp(card)}
                                onDragStart={(event) => event.preventDefault()}
                                onPointerCancel={() => {
                                    press.current = null;
                                    setDragging(null);
                                }}
                                onContextMenu={(event) => {
                                    event.preventDefault();
                                    onInspect(card);
                                }}
                                title={
                                    split
                                        ? t('{name}: drag to move, tap to send away', { name: cardName(card.name) })
                                        : t('{name}: drag to move', { name: cardName(card.name) })
                                }
                                className="library-arrange-card"
                                style={{ width }}
                            >
                                <span className="library-arrange-place">{index + 1}</span>
                                <ProxyCard
                                    card={cardFromView(card)}
                                    size={width >= 140 ? 'sm' : 'xs'}
                                    interactive={false}
                                    className="!w-full"
                                />
                            </button>
                        ))}
                        {top.length === 0 && <p className="library-arrange-empty">{t('Nothing stays on top.')}</p>}
                    </div>
                </section>

                {split && (
                    <section className="library-arrange-zone" data-away={awayKind} aria-label={where}>
                        <p className="library-arrange-label">{where}</p>
                        <div className="library-arrange-row">
                            {away.map((card) => (
                                <button
                                    key={card.id}
                                    type="button"
                                    disabled={running}
                                    onClick={() => toggle(card)}
                                    onContextMenu={(event) => {
                                        event.preventDefault();
                                        onInspect(card);
                                    }}
                                    title={t('{name}: tap to keep it on top', { name: cardName(card.name) })}
                                    className="library-arrange-card"
                                    style={{ width: Math.round(width * 0.8) }}
                                >
                                    <ProxyCard
                                        card={cardFromView(card)}
                                        size="xs"
                                        interactive={false}
                                        className="!w-full"
                                    />
                                </button>
                            ))}
                            {away.length === 0 && (
                                <p className="library-arrange-empty">{t('Tap a card above to send it here.')}</p>
                            )}
                        </div>
                    </section>
                )}

                <div className="flex justify-center border-t border-line pt-3">
                    <button
                        type="button"
                        disabled={busy || running}
                        onClick={confirm}
                        className="btn-primary rounded px-6 py-2 text-sm font-semibold disabled:opacity-50"
                    >
                        {running
                            ? t('Placing…')
                            : split
                              ? t('Confirm: {count} on top, {count2} away', { count: top.length, count2: away.length })
                              : t('Confirm order')}
                    </button>
                </div>
            </div>
        </div>
    );
}

function optionFor(prompt: PromptView, cardId: number): OptionView | undefined {
    return prompt.options.find((option) => option.card_id === cardId);
}

/** "Scry 3: choose the cards for the bottom" reads as "Scry 3" over the spread. */
function headline(title: string): string {
    return title.replace(/: choose the cards for .*$/, '');
}

/**
 * The engine's next answer toward the plan, or null when the prompt does not fit it. On the first step a card that is
 * not where the plan puts it is moved, and Done comes once every card is in place. On an ordering step the next card of
 * the plan is picked: from the top, or from the bottom when the step counts from there.
 */
export function nextAnswer(prompt: PromptView, plan: ArrangePlan): OptionView | null {
    if (prompt.kind !== 'arrange') return null;
    // A card the plan never saw means another arrangement (a second scry): the person arranges that one afresh.
    const planned = new Set([...plan.top, ...plan.away]);
    if (prompt.options.some((option) => option.card_id !== null && !planned.has(option.card_id))) return null;
    const done = prompt.options.find((option) => option.kind === 'confirm');
    if (done) {
        const away = new Set(plan.away);
        const misplaced = prompt.options.find(
            (option) =>
                option.card_id !== null &&
                (option.kind === 'top' ? !away.has(option.card_id) : away.has(option.card_id)),
        );
        return misplaced ?? done;
    }
    const offered = new Map(
        prompt.options.flatMap((option) => (option.card_id === null ? [] : [[option.card_id, option]])),
    );
    const order = /bottom/i.test(prompt.title) ? [...plan.top].reverse() : plan.top;
    const id = order.find((cardId) => offered.has(cardId));
    return id === undefined ? null : (offered.get(id) ?? null);
}
