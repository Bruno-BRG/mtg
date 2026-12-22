import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useDevice } from '../../../lib/device';
import type { OptionView, PromptView } from '../../../types/match';
import { serverText } from '../../../lib/serverText';
import { t } from '../../../lib/i18n';

/** The nine steps of a turn as the dock's icons, each tied to the phase stop the engine keeps for it. */
const STEPS: { name: string; d: string; stop: string; matches: (p: string) => boolean }[] = [
    { name: t('Untap'), d: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5', stop: 'begin', matches: (p) => p === 'UNTAP' },
    { name: t('Upkeep'), d: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9', stop: 'begin', matches: (p) => p === 'UPKEEP' },
    {
        name: t('Draw|step'),
        d: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM10 8h4',
        stop: 'begin',
        matches: (p) => p === 'DRAW',
    },
    { name: t('Main 1'), d: 'M12 3l8 9-8 9-8-9z', stop: 'main1', matches: (p) => p === 'MAIN1' },
    {
        name: t('Attackers'),
        d: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4',
        stop: 'attackers',
        matches: (p) => p === 'COMBAT_BEGIN' || p === 'COMBAT_DECLARE_ATTACKERS',
    },
    {
        name: t('Blockers'),
        d: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
        stop: 'blockers',
        matches: (p) => p === 'COMBAT_DECLARE_BLOCKERS',
    },
    {
        name: t('Damage'),
        d: 'M12 2l2.2 6.2L20 6l-3.2 5.4L22 14l-6 .6L17 21l-5-4-5 4 1-6.4-6-.6 5.2-2.6L4 6l5.8 2.2z',
        stop: 'damage',
        matches: (p) => p === 'COMBAT_FIRST_STRIKE_DAMAGE' || p === 'COMBAT_DAMAGE' || p === 'COMBAT_END',
    },
    { name: t('Main 2'), d: 'M12 3l8 9-8 9-8-9zM12 9v6', stop: 'main2', matches: (p) => p === 'MAIN2' },
    {
        name: t('End'),
        d: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z',
        stop: 'end',
        matches: (p) => p === 'END_OF_TURN' || p === 'CLEANUP',
    },
];

/** What passing priority does now: resolve a spell, go to combat from the first main phase, or move on. */
function passWording(pass: OptionView, myTurn: boolean, phase: string, stackSize: number): string {
    if (stackSize > 0 || /resolve/i.test(pass.label)) return t('Resolve');
    if (!myTurn) return t('Pass');
    return phase === 'MAIN1' ? t('Combat') : t('Next');
}

/** The engine's way of ending a combat step, whichever side of the fight the seat is on. */
function doneAnswer(options: OptionView[]): OptionView | undefined {
    return options.find(
        (option) =>
            option.kind === 'no_attack' ||
            option.kind === 'no_block' ||
            (option.card_id === null && option.kind === 'block' && /^done\b/i.test(option.label)) ||
            (option.card_id === null && option.kind === 'attack' && /^attack with\b/i.test(option.label)),
    );
}

/** Past this many answers (a creature type, a card name, a colour of many) the dock shows a filter and a scrolling list. */
const LONG_LIST = 8;

/**
 * The offered option for a typed amount, or null when the value lies outside the offered range or off its step.
 * The amount answers stay what the engine offered: a typed value only picks one of them.
 */
export function amountOption(
    options: OptionView[],
    min: number,
    max: number,
    step: number,
    value: number,
): OptionView | null {
    if (!Number.isInteger(value) || value < min || value > max || step <= 0) return null;
    const offset = value - min;
    if (offset % step !== 0) return null;
    return options[offset / step] ?? null;
}

/** A whole amount the seat may type or step to, submitting the offered option for it. */
function AmountEntry({
    options,
    bounds,
    busy,
    onChoose,
}: {
    options: OptionView[];
    bounds: { min: number; max: number; step: number };
    busy: boolean;
    onChoose: (option: OptionView) => void;
}) {
    const [value, setValue] = useState(String(bounds.min));
    const parsed = Number(value);
    const option = amountOption(options, bounds.min, bounds.max, bounds.step, parsed);
    const submit = () => {
        if (option && !busy) onChoose(option);
    };
    const stepBy = (delta: number) => {
        const next = Math.min(
            bounds.max,
            Math.max(bounds.min, (Number.isInteger(parsed) ? parsed : bounds.min) + delta),
        );
        setValue(String(next));
    };
    return (
        <div className="stage-amount">
            <div className="stage-amount-row">
                <button
                    type="button"
                    className="stage-secondary stage-amount-step"
                    aria-label={t('One less')}
                    disabled={busy || option === null || parsed <= bounds.min}
                    onClick={() => stepBy(-bounds.step)}
                >
                    −
                </button>
                <input
                    type="number"
                    inputMode="numeric"
                    min={bounds.min}
                    max={bounds.max}
                    step={bounds.step}
                    value={value}
                    disabled={busy}
                    aria-label={t('Amount, {min} to {max}', { min: bounds.min, max: bounds.max })}
                    className="stage-amount-input"
                    onChange={(event) => setValue(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') submit();
                    }}
                />
                <button
                    type="button"
                    className="stage-secondary stage-amount-step"
                    aria-label={t('One more')}
                    disabled={busy || option === null || parsed >= bounds.max}
                    onClick={() => stepBy(bounds.step)}
                >
                    +
                </button>
            </div>
            <button type="button" className="stage-secondary" disabled={busy || option === null} onClick={submit}>
                {option ? serverText(option.label) : t('Choose {min} to {max}', { min: bounds.min, max: bounds.max })}
            </button>
        </div>
    );
}

/** A long list of answers: a filter box over a list that scrolls inside the dock instead of running off the screen. */
function ChoiceList({
    options,
    busy,
    onChoose,
}: {
    options: OptionView[];
    busy: boolean;
    onChoose: (option: OptionView) => void;
}) {
    const [query, setQuery] = useState('');
    const needle = query.trim().toLowerCase();
    const shown = needle
        ? options.filter((option) => serverText(option.label).toLowerCase().includes(needle))
        : options;
    return (
        <div className="stage-choice">
            <input
                type="search"
                className="stage-choice-filter"
                placeholder={t('Search {count} choices', { count: options.length })}
                aria-label={t('Filter the choices')}
                value={query}
                autoFocus
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && shown.length === 1 && !busy) onChoose(shown[0]);
                }}
            />
            <div className="stage-choice-list" role="listbox" aria-label={t('Choices')}>
                {shown.map((option) => (
                    <button
                        key={option.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        className="stage-choice-item"
                        disabled={busy}
                        onClick={() => onChoose(option)}
                    >
                        {serverText(option.label)}
                    </button>
                ))}
                {shown.length === 0 && <div className="stage-choice-empty">{t('No choice matches')}</div>}
            </div>
        </div>
    );
}

interface StageDockProps {
    /** Someone who only watches: the turn and its steps are there to read, with no stops and no auto-pass. */
    watching?: boolean;
    x: number;
    /** Distance from the bottom of the stage: the dock grows upward when it has more answers. */
    bottom: number;
    prompt: PromptView | null;
    /** The plain answers the dock lists. Card-bound answers stay on their cards. */
    options: OptionView[];
    status: string;
    /** A line under the status: what to click on the table for this prompt. */
    hint?: string | null;
    turn: number;
    phase: string;
    myTurn: boolean;
    stackSize: number;
    busy: boolean;
    stops: Set<string>;
    onToggleStop: (stop: string) => void;
    autoPass: boolean;
    onToggleAutoPass: () => void;
    passTurnOption: OptionView | null;
    attackReady: number;
    attackAll: boolean;
    onToggleAttackAll: () => void;
    onChoose: (option: OptionView) => void;
    /** Full control is on: the seat is asked at every step. A click on the badge turns it off. */
    fullControl: boolean;
    onFullControlOff: () => void;
    /** How many abilities and triggers the seat always lets resolve this match. */
    yieldCount: number;
    /** Turns off auto-pass, full control and every always-resolve. Stops stay: they are settings, not automations. */
    onClearAutomations: () => void;
    /** The card a target is being chosen for, over the status: beside the table, so it covers no card on it. */
    source?: ReactNode;
    /** Buttons of the table's own, such as clearing a picked card, shown with the answers. */
    extra?: ReactNode;
}

/**
 * The action dock at the bottom right (dock() in the prototype): who must act, the turn and its steps as icons, one
 * gold answer, the others under it, and Auto-pass. Clicking a step icon sets or clears a stop there.
 */
export function StageDock(props: StageDockProps) {
    const { prompt, options, phase, busy, onChoose } = props;
    const [hovered, setHovered] = useState<number | null>(null);
    // On a phone or tablet in landscape the nine step icons (about 16 CSS px once the dock is scaled) are replaced
    // by one Stops button and a popover of labelled rows; the desktop markup below is unchanged.
    const { isMobile, orientation } = useDevice();
    const mobileLandscape = isMobile && orientation === 'landscape';
    const [stopsOpen, setStopsOpen] = useState(false);
    const dockRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!mobileLandscape || !stopsOpen) return;
        const close = (event: PointerEvent) => {
            if (!dockRef.current?.contains(event.target as Node)) setStopsOpen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setStopsOpen(false);
        };
        window.addEventListener('pointerdown', close);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('pointerdown', close);
            window.removeEventListener('keydown', onKey);
        };
    }, [mobileLandscape, stopsOpen]);
    const normalized = phase.toUpperCase();
    const now = STEPS.findIndex((step) => step.matches(normalized));
    const pass = prompt?.kind === 'priority' ? options.find((option) => option.kind === 'pass') : undefined;
    const primary =
        pass ??
        doneAnswer(options) ??
        options.find((option) => option.kind === 'confirm' || option.kind === 'keep' || option.kind === 'auto_pay') ??
        null;
    const secondary = options.filter((option) => option !== primary);
    const primaryLabel = pass
        ? passWording(pass, props.myTurn, normalized, props.stackSize)
        : primary && serverText(primary.label);
    const shownStep = hovered ?? now;

    return (
        <div
            ref={dockRef}
            className="stage-hud stage-hud-live stage-dock"
            style={{ left: props.x, bottom: props.bottom }}
            data-kind={prompt?.kind}
        >
            {props.source}
            <div className="stage-dock-status" role="status">
                <span className={`stage-dot${prompt ? '' : ' stage-dot-wait'}`} />
                {props.status}
            </div>
            {props.hint && <div className="stage-dock-hint">{props.hint}</div>}
            <div className="stage-dock-turn">
                <div className="stage-dock-turnline">
                    <span className="stage-dock-turnno">{t('Turn {turn}', { turn: props.turn })}</span>
                    {mobileLandscape && !props.watching ? (
                        <button
                            type="button"
                            className="stage-stops-btn"
                            aria-haspopup="menu"
                            aria-expanded={stopsOpen}
                            onClick={() => setStopsOpen((o) => !o)}
                        >
                            {t('Stops')}
                        </button>
                    ) : (
                        <span>{shownStep >= 0 ? STEPS[shownStep].name : phase}</span>
                    )}
                </div>
                {mobileLandscape ? (
                    !props.watching &&
                    stopsOpen && (
                        <div className="stage-stops-pop" role="menu" aria-label={t('Turn stops')}>
                            {STEPS.map((step, i) => {
                                const stopped = props.stops.has(step.stop);
                                return (
                                    <button
                                        key={step.name}
                                        type="button"
                                        role="menuitemcheckbox"
                                        aria-checked={stopped}
                                        className={`stage-stops-row${i === now ? ' stage-stops-now' : ''}`}
                                        onClick={() => props.onToggleStop(step.stop)}
                                    >
                                        <svg
                                            width="13"
                                            height="13"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            role="img"
                                            aria-label={step.name}
                                        >
                                            <path d={step.d} />
                                        </svg>
                                        <span className="stage-stops-name">{step.name}</span>
                                        <span className="stage-stops-state" aria-hidden="true">
                                            {stopped ? t('Stop') : ''}
                                        </span>
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                role="switch"
                                aria-checked={props.autoPass}
                                className="stage-stops-row stage-stops-auto"
                                onClick={props.onToggleAutoPass}
                            >
                                <svg
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    role="img"
                                    aria-label={t('Auto-pass')}
                                >
                                    <path d="M5 12h14M13 6l6 6-6 6" />
                                </svg>
                                <span className="stage-stops-name">{t('Auto-pass')}</span>
                                <span className="stage-stops-state" aria-hidden="true">
                                    {props.autoPass ? t('On') : t('Off')}
                                </span>
                            </button>
                        </div>
                    )
                ) : (
                    <div
                        className="stage-phases"
                        role="group"
                        aria-label={props.watching ? t('Turn steps') : t('Turn steps. Click one to stop there.')}
                    >
                        {STEPS.map((step, i) => {
                            const stopped = props.stops.has(step.stop);
                            return (
                                <button
                                    key={step.name}
                                    type="button"
                                    className={`stage-ph${i === now ? ' stage-ph-now' : i < now ? ' stage-ph-done' : ''}${stopped ? ' stage-ph-stop' : ''}`}
                                    title={
                                        props.watching
                                            ? step.name
                                            : stopped
                                              ? t('{name} · stop set · click to remove the stop', { name: step.name })
                                              : t('{name} · click to set a stop', { name: step.name })
                                    }
                                    aria-pressed={props.watching ? undefined : stopped}
                                    disabled={props.watching}
                                    onMouseEnter={() => setHovered(i)}
                                    onMouseLeave={() => setHovered(null)}
                                    onClick={() => props.onToggleStop(step.stop)}
                                >
                                    <svg
                                        width="13"
                                        height="13"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        role="img"
                                        aria-label={step.name}
                                    >
                                        <path d={step.d} />
                                    </svg>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
            {primary && (
                <button type="button" className="stage-primary" disabled={busy} onClick={() => onChoose(primary)}>
                    {primaryLabel}
                </button>
            )}
            {props.extra}
            {prompt?.amount_bounds && (
                <AmountEntry
                    key={prompt.prompt_id}
                    options={options}
                    bounds={prompt.amount_bounds}
                    busy={busy}
                    onChoose={onChoose}
                />
            )}
            {secondary.length > LONG_LIST ? (
                <ChoiceList key={prompt?.prompt_id} options={secondary} busy={busy} onChoose={onChoose} />
            ) : (
                secondary.map((option) => (
                    <button
                        key={option.id}
                        type="button"
                        className="stage-secondary"
                        disabled={busy}
                        onClick={() => onChoose(option)}
                    >
                        {serverText(option.label)}
                    </button>
                ))
            )}
            {prompt?.kind === 'attackers' && props.attackReady > 1 && (
                <button type="button" className="stage-secondary" onClick={props.onToggleAttackAll}>
                    {props.attackAll
                        ? t('Stop attacking')
                        : t('Attack with all ({attackReady})', { attackReady: props.attackReady })}
                </button>
            )}
            {props.passTurnOption && (
                <button
                    type="button"
                    className="stage-secondary"
                    disabled={busy}
                    onClick={() => props.passTurnOption && onChoose(props.passTurnOption)}
                >
                    {props.myTurn ? t('End turn') : t('Pass turn')}
                </button>
            )}
            {(props.fullControl || props.yieldCount > 0 || props.autoPass) && (
                <div className="stage-dock-automation">
                    {props.fullControl && (
                        <button
                            type="button"
                            className="stage-fc-badge"
                            disabled={busy}
                            title={t('You are asked at every step. Click to turn it off.')}
                            onClick={props.onFullControlOff}
                        >
                            {t('Full control')}
                        </button>
                    )}
                    {props.yieldCount > 0 && (
                        <span className="stage-dock-yields">
                            {props.yieldCount === 1
                                ? t('{yieldCount} always resolves', { yieldCount: props.yieldCount })
                                : t('{yieldCount} always resolve', { yieldCount: props.yieldCount })}
                        </span>
                    )}
                    <button
                        type="button"
                        className="stage-dock-clear"
                        disabled={busy}
                        title={t('Turn off auto-pass, full control and every always-resolve. Your stops stay.')}
                        onClick={props.onClearAutomations}
                    >
                        {t('Clear automations')}
                    </button>
                </div>
            )}
            {!mobileLandscape && !props.watching && (
                <button
                    type="button"
                    role="switch"
                    aria-checked={props.autoPass}
                    className="stage-auto"
                    onClick={props.onToggleAutoPass}
                >
                    {t('Auto-pass')}
                    <span className={`stage-sw${props.autoPass ? ' stage-sw-on' : ''}`}>
                        <span />
                    </span>
                </button>
            )}
        </div>
    );
}
