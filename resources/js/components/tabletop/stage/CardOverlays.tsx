import React from 'react';
import { ChevronRight, X } from 'lucide-react';
import { catalogImageUrl, fallBackToScryfallImage } from '../../../lib/cardArt';
import { plusCounters } from '../../../lib/counters';
import { cardFromView, hiddenFace } from '../../../lib/matchView';
import { useHoverCardWidth } from '../../../lib/tablePrefs';
import type { CardView, OptionView } from '../../../types/match';
import { ProxyCard } from '../../ProxyCard';
import { OptionLabel } from '../OptionLabel';
import { cardName } from '../../../lib/cardWords';
import { t } from '../../../lib/i18n';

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
                aria-label={t('Actions for {name}', { name: cardName(card.name) })}
                style={{ left: Math.round(left), top, width: popW }}
                className="fixed flex flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#0d1017]/96 p-3.5 text-white shadow-[0_24px_64px_rgba(0,0,0,0.82)] backdrop-blur-md"
            >
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">
                        {`${t('Activate ·')} `}
                        <span className="text-white/90">{cardName(card.name)}</span>
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('Close actions')}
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
                        <span>{t('Inspect card')}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );
};
