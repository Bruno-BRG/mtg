import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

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
    realistic: boolean;
    muted: boolean;
    autoPayMana: boolean;
    fullControl: { on: boolean; available: boolean };
    onCloseTable: () => void;
    onConcede: () => void;
    onToggleMode: () => void;
    /** The playmat under the field; choosing moves to the next one. */
    playmatLabel: string;
    onNextPlaymat: () => void;
    /** The battlefield seen straight from above instead of tilted back. */
    flatView: boolean;
    onToggleView: () => void;
    /** How much the table draws; choosing moves to the next mode. The same setting is in the profile. */
    performanceLabel: string;
    onNextPerformance: () => void;
    /** The frame-rate counter over the table. */
    showFps: boolean;
    onToggleFps: () => void;
    onToggleMute: () => void;
    onToggleAutoPay: () => void;
    onToggleFullControl: () => void;
    onEmote: (text: string) => void;
}

const EMOTES = ['Hello!', 'Nice!', 'Thinking…', 'Oops', 'Good game'];

/** The table settings button (settings() in the prototype) and what it opens: the table's switches and exits. */
export function StageMenu(props: StageMenuProps) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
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
                aria-label="Table settings"
                aria-expanded={open}
                style={{ left: props.x, top: props.y }}
                onClick={() => setOpen((o) => !o)}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
                    <circle cx="16" cy="7" r="2" />
                    <circle cx="10" cy="17" r="2" />
                </svg>
                {!props.finished && !props.live && <span className="stage-icon-dot" title="Reconnecting…" />}
            </button>
            {open && (
                <div
                    className="stage-menu"
                    role="menu"
                    style={
                        props.up
                            ? { left: props.x + 44 - 240, top: props.y - 8, transform: 'translateY(-100%)' }
                            : { left: props.x + 44 - 240, top: props.y + 52 }
                    }
                >
                    <Link to="/" role="menuitem">
                        Lobby
                    </Link>
                    {props.viewerIsHost && (
                        <button
                            type="button"
                            role="menuitem"
                            disabled={!props.canCloseTable || props.busy}
                            title={
                                props.canCloseTable
                                    ? 'Close this table'
                                    : 'Finish the match before you close this table'
                            }
                            onClick={run(props.onCloseTable)}
                        >
                            Close table
                        </button>
                    )}
                    {!props.finished && (
                        <button
                            type="button"
                            role="menuitem"
                            className="stage-menu-danger"
                            disabled={props.busy || props.conceded}
                            onClick={run(props.onConcede)}
                        >
                            {props.conceded ? 'Conceded' : 'Concede'}
                        </button>
                    )}
                    <hr />
                    <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={props.realistic}
                        onClick={props.onToggleMode}
                    >
                        Mode <span className="stage-menu-value">{props.realistic ? 'Realistic' : 'Compact'}</span>
                    </button>
                    <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={props.flatView}
                        onClick={props.onToggleView}
                    >
                        View <span className="stage-menu-value">{props.flatView ? 'Top-down' : 'Tilted'}</span>
                    </button>
                    <button type="button" role="menuitem" onClick={props.onNextPlaymat}>
                        Playmat <span className="stage-menu-value">{props.playmatLabel}</span>
                    </button>
                    <button type="button" role="menuitem" onClick={props.onNextPerformance}>
                        Performance <span className="stage-menu-value">{props.performanceLabel}</span>
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={props.showFps}
                        onClick={props.onToggleFps}
                    >
                        FPS counter <span className="stage-menu-value">{props.showFps ? 'On' : 'Off'}</span>
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={!props.muted}
                        onClick={props.onToggleMute}
                    >
                        Sound <span className="stage-menu-value">{props.muted ? 'Off' : 'On'}</span>
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={props.autoPayMana}
                        onClick={props.onToggleAutoPay}
                    >
                        Auto-tap mana <span className="stage-menu-value">{props.autoPayMana ? 'On' : 'Off'}</span>
                    </button>
                    <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={props.fullControl.on}
                        disabled={!props.fullControl.available || props.busy}
                        title="Stop at every step. Hold Ctrl for it, Ctrl+Shift to keep it on."
                        onClick={props.onToggleFullControl}
                    >
                        Full control <span className="stage-menu-value">{props.fullControl.on ? 'On' : 'Off'}</span>
                    </button>
                    <hr />
                    <div className="stage-menu-emotes" role="group" aria-label="Quick emotes">
                        {EMOTES.map((text) => (
                            <button key={text} type="button" onClick={run(() => props.onEmote(text))}>
                                {text}
                            </button>
                        ))}
                    </div>
                    <p className="stage-menu-status">
                        {props.finished ? 'Match over' : props.live ? 'Live' : 'Reconnecting…'}
                    </p>
                </div>
            )}
        </div>
    );
}
