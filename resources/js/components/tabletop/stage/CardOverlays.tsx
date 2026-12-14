import React from 'react';
import { Check, ChevronRight, Layers, Minimize2, X } from 'lucide-react';
import { catalogImageUrl, fallBackToScryfallImage, scryfallLargeImageUrl } from '../../../lib/cardArt';
import { plusCounters } from '../../../lib/counters';
import { cardFromView, hiddenFace } from '../../../lib/matchView';
import { useHoverCardWidth } from '../../../lib/tablePrefs';
import type { CardView, OptionView, PlayerView, PromptView, StackItem } from '../../../types/match';
import { ProxyCard } from '../../ProxyCard';
import { OptionLabel } from '../OptionLabel';

export interface AnchorRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}

export interface HoveredCardState {
    card: CardView;
    rect: AnchorRect;
    source: 'hand' | 'board' | 'command';
    /** A hand card's own tilt in the fan and its width on screen, so the zoom can grow out of that very card. */
    from?: { rotate: number; width: number };
    /** Held by a finger: open beside the card rather than over it, so the finger does not cover the text. */
    beside?: boolean;
}

export interface ActivatePopoverState {
    card: CardView;
    rect: AnchorRect;
}

const STACK_VERB = { spell: 'CASTING', ability: 'ACTIVATING', trigger: 'TRIGGERED' } as const;

const plainStackText = (text: string) => text.replace(/\s*\(\d+\)/g, '').trim();

/**
 * Razor-sharp floating hover zoom rendered OUTSIDE `.stage` at native 1:1 viewport pixels (zero CSS scale blur).
 * Positioned directly above hand cards or right over/beside battlefield cards, like PlayManafold.
 */
export const FloatingCardHover: React.FC<{
    hovered: HoveredCardState | null;
    hidden: boolean;
    sleeveOf: (seat: number) => string | null;
}> = ({ hovered, hidden, sleeveOf }) => {
    const preferredWidth = useHoverCardWidth();
    const active = hidden ? null : hovered;
    // A hand card shrinks back into its place when the pointer leaves it, so it stays on screen a moment longer.
    const [previous, setPrevious] = React.useState(active);
    const [leaving, setLeaving] = React.useState<HoveredCardState | null>(null);
    if (previous !== active) {
        setPrevious(active);
        setLeaving(!active && (previous?.source === 'hand' || previous?.beside) ? previous : null);
    }
    React.useEffect(() => {
        if (!leaving) return undefined;
        const timer = window.setTimeout(() => setLeaving(null), HAND_SHRINK_MS);
        return () => window.clearTimeout(timer);
    }, [leaving]);
    // The zoom is the hand card itself, lifted out of the fan: the card in the hand is hidden while it is up.
    const lifted = active ?? leaving;
    const liftedHandId = lifted?.source === 'hand' ? lifted.card.id : null;
    React.useLayoutEffect(() => {
        if (liftedHandId === null) return undefined;
        const el = document.querySelector<HTMLElement>(`[data-hand-card="${liftedHandId}"]`);
        el?.setAttribute('data-lifted', '');
        return () => el?.removeAttribute('data-lifted');
    }, [liftedHandId]);

    const shown = active ?? leaving;
    if (!shown) return null;
    const { card, rect, source } = shown;
    const faceDown = hiddenFace(card);

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    const cardW = Math.min(preferredWidth, Math.round(vw * 0.44), Math.round((vh - 36) / 1.394));
    const cardH = Math.round(cardW * 1.394);
    const pad = 16;

    let left: number;
    let top: number;

    if (source === 'hand') {
        // Directly centered above the hovered hand card, rising clean from the bottom fan.
        left = rect.left + rect.width / 2 - cardW / 2;
        top = Math.min(vh - cardH - 18, rect.bottom - cardH - 6);
    } else if (shown.beside) {
        // Beside the held card, on whichever side has more room, centred on the screen's height.
        const gap = 14;
        const roomRight = vw - rect.right - gap - pad;
        const roomLeft = rect.left - gap - pad;
        left = roomRight >= cardW || roomRight >= roomLeft ? rect.right + gap : rect.left - gap - cardW;
        top = vh / 2 - cardH / 2;
    } else {
        // Right over/beside the hovered card on the battlefield (PlayManafold style).
        left = rect.left + rect.width / 2 - cardW / 2;
        top = rect.top + rect.height / 2 - cardH / 2;
    }

    left = Math.max(pad, Math.min(vw - cardW - pad, Math.round(left)));
    top = Math.max(pad, Math.min(vh - cardH - pad, Math.round(top)));

    // Where the card is, relative to the zoom: centre to centre, at its own size and tilt, so the zoom grows out of it.
    const from = source === 'hand' ? shown.from : shown.beside ? { rotate: 0, width: rect.width } : undefined;
    const grow = from
        ? {
              ['--from-x' as string]: `${Math.round(rect.left + rect.width / 2 - (left + cardW / 2))}px`,
              ['--from-y' as string]: `${Math.round(rect.top + rect.height / 2 - (top + cardH / 2))}px`,
              ['--from-s' as string]: String(from.width / cardW),
              ['--from-r' as string]: `${from.rotate}deg`,
          }
        : null;

    return (
        <div
            key={`${card.id}${active ? '' : ':out'}`}
            className={`pointer-events-none fixed z-[60] ${
                grow ? (active ? 'hover-grow' : 'hover-shrink') : 'transition-[left,top] duration-75 ease-out'
            }`}
            style={{ left, top, width: cardW, ...grow }}
            aria-hidden="true"
        >
            <div className="overflow-hidden rounded-[16px] shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_0_2px_rgba(255,255,255,0.42)]">
                <ProxyCard
                    card={cardFromView(card)}
                    size="xl"
                    interactive={false}
                    faceDown={faceDown}
                    sleeveId={sleeveOf(card.controller_seat)}
                    counters={plusCounters(card.counters)}
                    className="!w-full"
                />
            </div>
        </div>
    );
};

/** How long a hand card takes to shrink back into the fan; the CSS animation hover-shrink matches it. */
const HAND_SHRINK_MS = 140;

/**
 * PlayManafold-style ACTIVATE popover anchored right beside the clicked permanent (outside `.stage`, zero blur).
 */
export const CardActivatePopover: React.FC<{
    state: ActivatePopoverState;
    options: OptionView[];
    busy: boolean;
    onChoose: (option: OptionView) => void;
    onInspect: (card: CardView) => void;
    onClose: () => void;
}> = ({ state, options, busy, onChoose, onInspect, onClose }) => {
    const { card, rect } = state;
    const uniqueOptions = options.filter(
        (opt, idx, arr) => arr.findIndex((o) => o.kind === opt.kind && o.label === opt.label) === idx,
    );

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    const popW = 312;
    const estH = Math.min(380, 108 + uniqueOptions.length * 64);
    const gap = 14;
    const pad = 16;

    // Prefer opening to the left of the card (matching PlayManafold), flip right if not enough space.
    const fitsLeft = rect.left - gap - popW >= pad;
    const left = fitsLeft ? rect.left - gap - popW : Math.min(vw - popW - pad, rect.right + gap);
    const top = Math.max(pad, Math.min(vh - estH - pad, Math.round(rect.top + rect.height / 2 - estH / 2)));

    const thumbUrl = card.scryfall_id ? catalogImageUrl(card.scryfall_id, 'art_crop') : null;

    return (
        <div
            className="fixed inset-0 z-[55]"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-label={`Actions for ${card.name}`}
                style={{ left: Math.round(left), top, width: popW }}
                className="fixed flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#0d1017]/96 p-3.5 text-white shadow-[0_24px_64px_rgba(0,0,0,0.82)] backdrop-blur-md"
            >
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">
                        Activate · <span className="text-white/90">{card.name}</span>
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close actions"
                        className="rounded-full p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>

                <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-0.5">
                    {uniqueOptions.map((option) => (
                        <button
                            key={option.id}
                            type="button"
                            disabled={busy}
                            onClick={() => {
                                onClose();
                                onChoose(option);
                            }}
                            className="group flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-left transition hover:border-gold/60 hover:bg-gold-dim/55 disabled:opacity-40"
                        >
                            {thumbUrl && (
                                <img
                                    src={thumbUrl}
                                    alt=""
                                    className="h-10 w-10 shrink-0 rounded-lg border border-white/15 object-cover"
                                    onError={(e) => fallBackToScryfallImage(e, card.scryfall_id ?? '', 'art_crop')}
                                />
                            )}
                            <span className="min-w-0 flex-1 text-xs leading-snug text-white/90 group-hover:text-white">
                                <OptionLabel label={option.label} />
                            </span>
                        </button>
                    ))}
                </div>

                <div className="flex items-center justify-end border-t border-white/10 pt-2">
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onInspect(card);
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-white/60 transition hover:text-gold-soft"
                    >
                        <span>Inspect card</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );
};

/**
 * PlayManafold-style centered Stack / Resolve popup rendered OUTSIDE `.stage` at native 1:1 resolution.
 * Shows the huge crisp stack card on the left and the table priority / Resolve / Pass / Hold card on the right.
 */
export const CenterStackOverlay: React.FC<{
    stack: StackItem[];
    players: PlayerView[];
    mySeat: number;
    activeSeat: number;
    prompt: PromptView | null;
    busy: boolean;
    minimized: boolean;
    onToggleMinimize: () => void;
    onChoose: (option: OptionView) => void;
    seatName: (seat: number) => string;
    /** Lets the top ability or trigger resolve now and every time it comes back this match. Absent for a spell. */
    onAlwaysResolve?: () => void;
}> = ({ stack, players, mySeat, prompt, busy, minimized, onToggleMinimize, onChoose, seatName, onAlwaysResolve }) => {
    const preferredWidth = useHoverCardWidth();
    if (stack.length === 0) return null;

    const top = stack[stack.length - 1];
    const below = [...stack].reverse().slice(1);
    const controller = top.controller_seat === mySeat ? 'YOU' : seatName(top.controller_seat).toUpperCase();
    const targets = top.targets.map(plainStackText).filter(Boolean);

    // Find the engine's exact Resolve / Pass / Confirm option when the viewer holds priority.
    const resolveOption =
        prompt?.options.find((o) => o.kind === 'pass' || o.kind === 'confirm' || /^resolve\b/i.test(o.label)) ?? null;

    const primaryLabel = resolveOption
        ? /pass/i.test(resolveOption.label) && !/resolve/i.test(resolveOption.label)
            ? 'Resolve'
            : /resolve/i.test(resolveOption.label)
              ? 'Resolve'
              : resolveOption.label
        : null;

    if (minimized) {
        return (
            <div
                className="stack-summary fixed top-4 left-1/2 z-50 -translate-x-1/2"
                data-targeted={targets.length || undefined}
            >
                <div
                    data-stack-top="true"
                    className="flex items-center gap-2 rounded-full border border-gold/40 bg-[#0d1017]/95 px-3.5 py-1.5 text-xs text-white shadow-2xl backdrop-blur-md"
                >
                    <Layers className="h-3.5 w-3.5 text-gold-soft" />
                    <span className="truncate font-semibold">
                        Stack ({stack.length}): <span className="text-gold-soft">{top.name}</span>
                    </span>
                    <button
                        type="button"
                        onClick={onToggleMinimize}
                        className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:bg-white/20"
                    >
                        Show
                    </button>
                    {resolveOption && primaryLabel && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => onChoose(resolveOption)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#f5e6c8] px-3 py-0.5 text-[11px] font-bold text-[#15120e] transition hover:brightness-105 disabled:opacity-40"
                        >
                            <Check className="h-3 w-3" />
                            <span>{primaryLabel}</span>
                        </button>
                    )}
                </div>
            </div>
        );
    }

    const imgSrc = top.scryfall_id
        ? (scryfallLargeImageUrl(top.scryfall_id) ?? catalogImageUrl(top.scryfall_id, 'normal'))
        : null;

    return (
        <div
            className="stack-overlay pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4"
            aria-label="Stack"
            data-targeted={targets.length || undefined}
        >
            <div className="pointer-events-auto flex flex-col items-center gap-5 md:flex-row md:items-center md:gap-6">
                {/* Large Razor-Sharp Stack Card */}
                <div
                    data-stack-top="true"
                    className="relative overflow-hidden rounded-[16px] shadow-[0_26px_70px_rgba(0,0,0,0.88),0_0_0_2px_rgba(242,196,109,0.7)]"
                    style={{ width: `min(${preferredWidth}px, 70vw, 64vh)`, aspectRatio: '672 / 936' }}
                    title={plainStackText(top.description)}
                >
                    {imgSrc ? (
                        <img
                            src={imgSrc}
                            alt={`${top.name} on the stack`}
                            draggable={false}
                            className="h-full w-full object-cover"
                            onError={(event) => {
                                const el = event.currentTarget;
                                if (top.scryfall_id && el.dataset.fb !== '1') {
                                    el.dataset.fb = '1';
                                    el.src = catalogImageUrl(top.scryfall_id, 'normal');
                                } else if (top.scryfall_id) {
                                    fallBackToScryfallImage(event, top.scryfall_id, 'normal');
                                }
                            }}
                        />
                    ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-[#151722] p-5 text-center">
                            <b className="text-base text-white">{top.name}</b>
                            <p className="mt-2 text-xs text-white/70">{plainStackText(top.description)}</p>
                        </div>
                    )}
                </div>

                {/* PlayManafold-style Priority / Resolve Control Card */}
                <div className="stack-actions flex max-h-[calc(100dvh-32px)] w-[min(324px,88vw)] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-white/15 bg-[#0d1017]/95 p-4 text-white shadow-[0_26px_70px_rgba(0,0,0,0.85)] backdrop-blur-md">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-gold-soft/80">
                                {controller} · {STACK_VERB[top.kind]}
                            </span>
                            <h3 className="mt-0.5 truncate font-serif text-lg font-bold tracking-wide text-white uppercase">
                                {top.name}
                            </h3>
                            {targets.length > 0 && (
                                <p className="mt-1 text-sm font-semibold text-white">
                                    <span className="text-[#c4afff]">
                                        {targets.length === 1 ? 'Target' : 'Targets'}:
                                    </span>{' '}
                                    {targets.join(', ')}
                                </p>
                            )}
                        </div>
                        <span
                            title="Items on the stack"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-gold/70 bg-black/50 text-xs font-bold text-white"
                        >
                            {stack.length}
                        </span>
                    </div>

                    {/* The card image already prints its text; the words show only when there is no image. */}
                    {top.description && top.kind !== 'spell' && !imgSrc && (
                        <p className="rounded-lg bg-white/[0.04] px-2.5 py-2 text-xs leading-relaxed text-white/80">
                            {plainStackText(top.description)}
                        </p>
                    )}

                    {/* Table Priority Status */}
                    <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2.5">
                        <span className="text-[11px] text-white/50">Waiting on the table</span>
                        {players.map((p) => {
                            const isMe = p.seat === mySeat;
                            const isMyCall = isMe && resolveOption !== null;
                            return (
                                <div key={p.seat} className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-white/90">{isMe ? 'You' : p.name}</span>
                                    <span
                                        className={
                                            isMyCall
                                                ? 'font-semibold text-gold-soft'
                                                : p.seat === top.controller_seat
                                                  ? 'text-emerald-400/90'
                                                  : 'text-white/45'
                                        }
                                    >
                                        {isMyCall ? 'Your call' : p.seat === top.controller_seat ? 'Cast' : 'Waiting'}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    {/* Hold + Resolve/Pass Actions */}
                    <div className="flex items-center gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={onToggleMinimize}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white/90 transition hover:bg-white/12"
                        >
                            <Minimize2 className="h-3.5 w-3.5" />
                            <span>Show table</span>
                        </button>
                        {resolveOption && primaryLabel && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(resolveOption)}
                                className="inline-flex flex-[1.3] items-center justify-center gap-1.5 rounded-full bg-[#f5e6c8] px-5 py-2 text-xs font-bold text-[#14120e] shadow-lg transition hover:brightness-105 disabled:opacity-40"
                            >
                                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                                <span>{primaryLabel}</span>
                            </button>
                        )}
                    </div>
                    {resolveOption && onAlwaysResolve && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={onAlwaysResolve}
                            title="Pass for it by itself whenever it is on the stack, until the match ends or you clear automations"
                            className="-mt-1.5 self-center text-[11px] font-semibold text-white/60 underline-offset-2 transition hover:text-white hover:underline disabled:opacity-40"
                        >
                            Always resolve {top.name}'s {top.kind === 'trigger' ? 'trigger' : 'ability'}
                        </button>
                    )}

                    {below.length > 0 && (
                        <div className="flex flex-col gap-1 border-t border-white/10 pt-2">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                                Underneath on stack
                            </span>
                            {below.map((item, i) => (
                                <div
                                    key={`${stack.length - 2 - i}-${item.name}`}
                                    className="flex items-center justify-between text-[11px] text-white/75"
                                >
                                    <span className="truncate">{item.name}</span>
                                    <span className="ml-2 shrink-0 text-white/45">
                                        {item.controller_seat === mySeat ? 'You' : seatName(item.controller_seat)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
