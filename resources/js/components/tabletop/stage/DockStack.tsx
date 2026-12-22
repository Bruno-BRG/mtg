import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { catalogImageUrl, fallBackToScryfallImage, scryfallLargeImageUrl } from '../../../lib/cardArt';
import { useHoverCardWidth } from '../../../lib/tablePrefs';
import type { StackItem } from '../../../types/match';
import { cardName } from '../../../lib/cardWords';
import { serverText } from '../../../lib/serverText';
import { t } from '../../../lib/i18n';

const STACK_VERB = { spell: t('Casting'), ability: t('Activating'), trigger: t('Triggered') } as const;

const plainStackText = (text: string) => text.replace(/\s*\(\d+\)/g, '').trim();

interface DockStackProps {
    stack: StackItem[];
    mySeat: number;
    seatName: (seat: number) => string;
    /** Card and words side by side: the dock has less height free above it. */
    compact: boolean;
    /** The player's own plate reaches the dock's column (several opponents, or the top-down view): a phone's card steps aside. */
    plateBeside: boolean;
    busy: boolean;
    /** Lets the top ability or trigger resolve now and every time it comes back this match. Absent for a spell. */
    onAlwaysResolve?: () => void;
}

/**
 * The top of the stack, on top of the dock whose gold button resolves it: beside the table, so it covers no card on it.
 * Pointing at the card, or a tap, opens it large to read.
 */
export function DockStack({ stack, mySeat, seatName, compact, plateBeside, busy, onAlwaysResolve }: DockStackProps) {
    const card = useRef<HTMLButtonElement>(null);
    const [zoomed, setZoomed] = useState(false);
    const byMouse = useRef(false);
    const top = stack[stack.length - 1];
    const topKey = `${stack.length}:${top.name}`;
    // The next item on the stack starts closed, even under a resting pointer.
    const [shownKey, setShownKey] = useState(topKey);
    if (shownKey !== topKey) {
        setShownKey(topKey);
        setZoomed(false);
    }
    useEffect(() => {
        if (!zoomed) return undefined;
        const close = (event: PointerEvent) => {
            if (!card.current?.contains(event.target as Node)) setZoomed(false);
        };
        window.addEventListener('pointerdown', close);
        return () => window.removeEventListener('pointerdown', close);
    }, [zoomed]);

    const targets = top.targets.map(plainStackText).filter(Boolean).map(serverText);
    const below = [...stack].reverse().slice(1);
    const text = serverText(plainStackText(top.description));
    const art = top.scryfall_id ? catalogImageUrl(top.scryfall_id, 'normal') : null;
    return (
        <div
            className="stage-topstack"
            data-compact={compact ? '' : undefined}
            data-plate-beside={plateBeside ? '' : undefined}
            aria-label={t('Stack')}
            role="group"
        >
            <button
                ref={card}
                type="button"
                data-stack-top="true"
                className="stage-topstack-card"
                title={text}
                aria-label={t('See {name}', { name: cardName(top.name) })}
                onPointerEnter={(event) => {
                    byMouse.current = event.pointerType === 'mouse';
                    if (byMouse.current) setZoomed(true);
                }}
                onPointerLeave={(event) => event.pointerType === 'mouse' && setZoomed(false)}
                onClick={() => setZoomed((open) => byMouse.current || !open)}
            >
                {art ? (
                    <img
                        key={art}
                        src={art}
                        alt=""
                        draggable={false}
                        onError={(event) =>
                            top.scryfall_id && fallBackToScryfallImage(event, top.scryfall_id, 'normal')
                        }
                    />
                ) : (
                    <span>{text || top.name}</span>
                )}
            </button>
            <div className="stage-topstack-words">
                <span className="stage-topstack-who">
                    {top.controller_seat === mySeat ? t('You') : seatName(top.controller_seat)} · {STACK_VERB[top.kind]}
                </span>
                <b>{cardName(top.name)}</b>
                {targets.length > 0 && (
                    <span className="stage-topstack-targets">
                        <i>{targets.length === 1 ? t('Target') : t('Targets')}:</i> {targets.join(', ')}
                    </span>
                )}
                {below.length > 0 && (
                    <span className="stage-topstack-below" title={below.map((item) => cardName(item.name)).join(', ')}>
                        {t('{count} underneath: {value}', {
                            count: below.length,
                            value: below.map((item) => cardName(item.name)).join(', '),
                        })}
                    </span>
                )}
            </div>
            {onAlwaysResolve && (
                <button
                    type="button"
                    className="stage-dock-clear stage-topstack-always"
                    disabled={busy}
                    onClick={onAlwaysResolve}
                    title={t(
                        'Pass for it by itself whenever it is on the stack, until the match ends or you clear automations',
                    )}
                >
                    {top.kind === 'trigger' ? t('Always resolve this trigger') : t('Always resolve this ability')}
                </button>
            )}
            {zoomed && top.scryfall_id && <StackZoom item={top} anchor={card.current} />}
        </div>
    );
}

/** The card at reading size, left of the dock. Outside the stage, so its text is drawn at the screen's own pixels. */
function StackZoom({ item, anchor }: { item: StackItem; anchor: HTMLElement | null }) {
    const preferredWidth = useHoverCardWidth();
    const [at, setAt] = useState<{ left: number; top: number; width: number } | null>(null);
    useLayoutEffect(() => {
        if (!anchor) return;
        const box = anchor.getBoundingClientRect();
        const pad = 16;
        const width = Math.min(preferredWidth, window.innerWidth * 0.44, (window.innerHeight - 2 * pad) / 1.394);
        const height = width * 1.394;
        const middle = box.top + box.height / 2 - height / 2;
        setAt({
            left: Math.max(pad, box.left - 14 - width),
            top: Math.max(pad, Math.min(window.innerHeight - height - pad, middle)),
            width,
        });
    }, [anchor, preferredWidth]);
    if (!at || !item.scryfall_id) return null;
    const id = item.scryfall_id;
    return createPortal(
        <img
            className="stage-topstack-zoom"
            style={at}
            src={scryfallLargeImageUrl(id) ?? catalogImageUrl(id, 'normal')}
            alt={cardName(item.name)}
            onError={(event) => {
                const el = event.currentTarget;
                if (el.dataset.fb === '1') return fallBackToScryfallImage(event, id, 'normal');
                el.dataset.fb = '1';
                el.src = catalogImageUrl(id, 'normal');
            }}
        />,
        document.body,
    );
}
