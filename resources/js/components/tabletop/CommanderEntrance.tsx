import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { catalogImageUrl } from '../../lib/cardArt';
import { bigAnimationFor, cardMotionStrength, motionMs, readCommanderEntrance } from '../../lib/cardMotion';
import { manaOf } from '../../lib/spellFx';
import { tableSounds } from '../../lib/tableSounds';
import type { CardView, MatchView } from '../../types/match';
import { frameColors, frameVars } from './stage/cardColors';
import { cardName } from '../../lib/cardWords';
import { t } from '../../lib/i18n';

const ENTRANCE_MS = 1700;

interface Entrance {
    key: number;
    card: CardView;
    player: string;
}

/** The commanders that came onto the battlefield from the stack or the command zone between two views. */
function arrivals(before: MatchView, now: MatchView): { card: CardView; seat: number }[] {
    // A commander that was in a zone the table shows (a graveyard, exile, under another player) only moved.
    const placed = new Set(
        before.players.flatMap((p) => [...p.battlefield, ...p.graveyard, ...p.exile]).map((card) => card.id),
    );
    return now.players.flatMap((player) =>
        player.battlefield
            .filter((card) => card.commander && !card.face_down && !placed.has(card.id))
            .map((card) => ({ card, seat: player.seat })),
    );
}

/**
 * A commander entering the battlefield: its art crosses the whole table for a moment, with its name. A press or a key
 * anywhere ends it at once and still does what it was meant to do, so it never holds the game.
 */
export function CommanderEntrance({ view, mySeat }: { view: MatchView; mySeat: number }) {
    const previous = useRef<MatchView | null>(null);
    const key = useRef(0);
    const [queue, setQueue] = useState<Entrance[]>([]);
    const shown = queue[0];

    useLayoutEffect(() => {
        const before = previous.current;
        previous.current = view;
        if (!before || before.match_id !== view.match_id || document.hidden) return;
        if (cardMotionStrength() === 0 || !readCommanderEntrance()) return;
        const fresh = arrivals(before, view)
            .filter(({ card }) => bigAnimationFor(view.match_id, 'commander', card.name))
            .map(({ card, seat }) => ({
                key: ++key.current,
                card,
                player: seat === mySeat ? 'You' : (view.players.find((p) => p.seat === seat)?.name ?? ''),
            }));
        if (fresh.length > 0) setQueue((waiting) => [...waiting, ...fresh]);
    }, [view, mySeat]);

    const current = shown?.key;
    useEffect(() => {
        if (current === undefined) return;
        const next = () => setQueue((waiting) => (waiting[0]?.key === current ? waiting.slice(1) : waiting));
        const skip = () => setQueue([]);
        const timer = window.setTimeout(next, motionMs(ENTRANCE_MS));
        window.addEventListener('pointerdown', skip, { capture: true });
        window.addEventListener('keydown', skip, { capture: true });
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('pointerdown', skip, { capture: true });
            window.removeEventListener('keydown', skip, { capture: true });
        };
    }, [current]);

    useEffect(() => {
        if (shown) tableSounds.commander(manaOf(shown.card)[0]);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per entrance
    }, [current]);

    if (!shown) return null;
    const { card, player } = shown;
    return (
        <div
            key={shown.key}
            aria-hidden="true"
            className="commander-entrance"
            style={{ ...frameVars(frameColors(card)), ['--entrance-ms' as string]: `${motionMs(ENTRANCE_MS)}ms` }}
        >
            <div className="commander-entrance-band">
                {card.scryfall_id && (
                    <img src={catalogImageUrl(card.scryfall_id, 'art_crop')} alt="" draggable={false} />
                )}
                <div className="commander-entrance-text">
                    <span>{player === 'You' ? t('Your commander') : t("{player}'s commander", { player })}</span>
                    <b className="font-display">{cardName(card.name)}</b>
                </div>
                <i className="commander-entrance-glint" />
            </div>
            <span className="commander-entrance-skip">{t('Tap or press any key to skip')}</span>
        </div>
    );
}
