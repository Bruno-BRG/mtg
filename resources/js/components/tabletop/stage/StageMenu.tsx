import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { EMOTES, type EmoteId } from '../../../lib/emotes';
import { t } from '../../../lib/i18n';

interface StageMenuProps {
    x: number;
    y: number;
    /** Open the menu downward from the button, or upward when the button sits low. */
    up?: boolean;
    live: boolean;
    finished: boolean;
    busy: boolean;
    conceded: boolean;
    viewerIsHost: boolean;
    canCloseTable: boolean;
    muted: boolean;
    /** Whether the table vibrates; null on a device that cannot. */
    haptics: boolean | null;
    /** Whether a notification says the table waits, while the page is away; null where there are none to show. */
    turnAlerts: boolean | null;
    autoPayMana: boolean;
    fullControl: { on: boolean; available: boolean };
    /** Letting the bot play this seat's turn, in a match against bots only; null elsewhere. */
    autopilot: { available: boolean; onRun: () => void } | null;
    onCloseTable: () => void;
    onConcede: () => void;
    onToggleMute: () => void;
    onToggleHaptics: () => void;
    onToggleTurnAlerts: () => void;
    onToggleAutoPay: () => void;
    onToggleFullControl: () => void;
    hideOpponentEmotes: boolean;
    onToggleOpponentEmotes: () => void;
    onEmote: (emote: EmoteId) => void;
    onShowLog: () => void;
    /** For someone who only watches: the other seats the table can be seen from. Null for a player. */
    watching: { sides: { seat: number; name: string }[]; onSide: (seat: number) => void } | null;
    /** Who may watch this table without a seat. */
    watchers: string[];
    /** Copies the link that lets a friend watch; null when the viewer has no link to give. */
    onCopyWatchLink: (() => void) | null;
    /** For a replay: the way to the match's page and the link to share, and none of what acts on a match. */
    replay?: { matchPath: string | null; onShare: (() => void) | null };
}

/** The table settings button (settings() in the prototype) and what it opens: the table's switches and exits. */
export function StageMenu(props: StageMenuProps) {
    const [open, setOpen] = useState(false);
    /** The person has a seat in a match under way, and so everything that plays it. */
    const plays = !props.watching && !props.replay;
    const root = useRef<HTMLDivElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    // The menu opens under a button that can sit halfway down the screen (four players): it ends a little above the
    // screen's bottom edge and scrolls, whatever scale the stage and the touch chrome draw it at.
    useLayoutEffect(() => {
        const el = menu.current;
        if (!open || !el || props.up) return;
        el.style.maxHeight = '';
        const fit = () => {
            el.style.maxHeight = '';
            const rect = el.getBoundingClientRect();
            const scale = el.offsetHeight > 0 ? rect.height / el.offsetHeight : 1;
            const room = window.innerHeight - 12 - rect.top;
            if (rect.bottom > window.innerHeight - 12 && scale > 0) {
                el.style.maxHeight = `${Math.max(120, Math.floor(room / scale))}px`;
            }
        };
        fit();
        window.addEventListener('resize', fit);
        return () => window.removeEventListener('resize', fit);
    }, [open, props.up]);
    useEffect(() => {
        if (!open) return;
        const close = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        window.addEventListener('pointerdown', close);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('pointerdown', close);
            window.removeEventListener('keydown', onKey);
        };
    }, [open]);
    const run = (fn: () => void) => () => {
        setOpen(false);
        fn();
    };
    return (
        <div ref={root}>
            <button
                type="button"
                className="stage-icon"
                aria-label={t('Table settings')}
                aria-expanded={open}
                style={{ left: props.x, top: props.y }}
                onClick={() => setOpen((o) => !o)}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
                    <circle cx="16" cy="7" r="2" />
                    <circle cx="10" cy="17" r="2" />
                </svg>
                {!props.finished && !props.live && <span className="stage-icon-dot" title={t('Reconnecting…')} />}
            </button>
            {open && (
                <div
                    ref={menu}
                    className="stage-menu"
                    role="menu"
                    style={
                        props.up
                            ? { left: props.x + 44 - 240, top: props.y - 8, transform: 'translateY(-100%)' }
                            : { left: props.x + 44 - 240, top: props.y + 52 }
                    }
                >
                    <button type="button" role="menuitem" onClick={run(props.onShowLog)}>
                        {t('Game log')}
                    </button>
                    {props.watching?.sides.map((side) => (
                        <button
                            key={side.seat}
                            type="button"
                            role="menuitem"
                            onClick={run(() => props.watching?.onSide(side.seat))}
                        >
                            {t("Watch from {name}'s side", { name: side.name })}
                        </button>
                    ))}
                    {props.onCopyWatchLink && (
                        <button type="button" role="menuitem" onClick={run(props.onCopyWatchLink)}>
                            {t('Copy watch link')}
                        </button>
                    )}
                    {props.replay?.onShare && (
                        <button type="button" role="menuitem" onClick={run(props.replay.onShare)}>
                            {t('Share replay link')}
                        </button>
                    )}
                    {props.replay?.matchPath && (
                        <Link to={props.replay.matchPath} role="menuitem">
                            {t('Match page')}
                        </Link>
                    )}
                    <Link to="/" role="menuitem">
                        {t('Lobby')}
                    </Link>
                    <Link to="/profile?tab=display" role="menuitem">
                        {t('Display settings')}
                    </Link>
                    {props.viewerIsHost && (
                        <button
                            type="button"
                            role="menuitem"
                            disabled={!props.canCloseTable || props.busy}
                            title={
                                props.canCloseTable
                                    ? t('Close this table')
                                    : t('Finish the match before you close this table')
                            }
                            onClick={run(props.onCloseTable)}
                        >
                            {t('Close table')}
                        </button>
                    )}
                    {!props.finished && plays && (
                        <button
                            type="button"
                            role="menuitem"
                            className="stage-menu-danger"
                            disabled={props.busy || props.conceded}
                            onClick={run(props.onConcede)}
                        >
                            {props.conceded ? t('Conceded') : t('Concede')}
                        </button>
                    )}
                    <hr />
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={!props.muted}
                        onClick={props.onToggleMute}
                    >
                        {`${t('Sound')} `}
                        <span className="stage-menu-value">{props.muted ? t('Off') : t('On')}</span>
                    </button>
                    {props.haptics !== null && (
                        <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={props.haptics}
                            onClick={props.onToggleHaptics}
                        >
                            {`${t('Vibration')} `}
                            <span className="stage-menu-value">{props.haptics ? t('On') : t('Off')}</span>
                        </button>
                    )}
                    {plays && props.turnAlerts !== null && (
                        <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={props.turnAlerts}
                            title={t('A notification when the table waits for you and ManaForge is not on screen')}
                            onClick={props.onToggleTurnAlerts}
                        >
                            {`${t('Turn alerts')} `}
                            <span className="stage-menu-value">{props.turnAlerts ? t('On') : t('Off')}</span>
                        </button>
                    )}
                    {plays && (
                        <>
                            <button
                                type="button"
                                role="menuitemcheckbox"
                                aria-checked={props.autoPayMana}
                                onClick={props.onToggleAutoPay}
                            >
                                {`${t('Auto-tap mana')} `}
                                <span className="stage-menu-value">{props.autoPayMana ? t('On') : t('Off')}</span>
                            </button>
                            <button
                                type="button"
                                role="menuitemcheckbox"
                                aria-checked={props.fullControl.on}
                                disabled={!props.fullControl.available || props.busy}
                                title={t('Stop at every step. Hold Ctrl for it, Ctrl+Shift to keep it on.')}
                                onClick={props.onToggleFullControl}
                            >
                                {`${t('Full control')} `}
                                <span className="stage-menu-value">{props.fullControl.on ? t('On') : t('Off')}</span>
                            </button>
                        </>
                    )}
                    {props.autopilot && (
                        <button
                            type="button"
                            role="menuitem"
                            disabled={!props.autopilot.available || props.busy}
                            title={t('The bot plays the rest of this turn for you. Offered on your own turn.')}
                            onClick={run(props.autopilot.onRun)}
                        >
                            {t('Let the bot play this turn')}
                        </button>
                    )}
                    <hr />
                    {plays && (
                        <div className="stage-menu-emotes" role="group" aria-label={t('Quick emotes')}>
                            {EMOTES.map((emote) => (
                                <button key={emote.id} type="button" onClick={run(() => props.onEmote(emote.id))}>
                                    {emote.text}
                                </button>
                            ))}
                        </div>
                    )}
                    {!props.replay && (
                        <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={!props.hideOpponentEmotes}
                            onClick={props.onToggleOpponentEmotes}
                        >
                            {props.watching ? t("Players' emotes") : t("Opponents' emotes")}{' '}
                            <span className="stage-menu-value">
                                {props.hideOpponentEmotes ? t('Hidden') : t('Shown')}
                            </span>
                        </button>
                    )}
                    <p className="stage-menu-status">
                        {props.replay
                            ? t('Replay')
                            : props.finished
                              ? t('Match over')
                              : props.live
                                ? t('Live')
                                : t('Reconnecting…')}
                        {props.watchers.length > 0 &&
                            ` ${t('· Can watch: {value}', { value: props.watchers.join(', ') })}`}
                    </p>
                </div>
            )}
        </div>
    );
}
