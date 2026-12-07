import React from 'react';
import { Cog, Hand, Shield, Swords } from 'lucide-react';
import type { OptionView, PromptView } from '../../types/match';
import { OptionButton } from './OptionButton';

/** The short banner above the dock's answers: the fight that needs a decision. */
export interface DockHeading {
    title: string;
    detail: string;
    tone: 'attack' | 'block';
}

interface ActionDockProps {
    prompt: PromptView;
    /** The plain answers the dock lists. Card-bound answers stay on their cards, stops on the phase bar. */
    options: OptionView[];
    heading: DockHeading | null;
    busy: boolean;
    autoPass: boolean;
    autoPayMana: boolean;
    fullControlOn: boolean;
    fullControlOption: OptionView | null;
    /** The engine's "pass until my next decision this turn" answer, shown as Arena's small End Turn button. */
    passTurnOption: OptionView | null;
    /** Whose turn it is and its step, for the big button's colour and wording. */
    myTurn: boolean;
    phase: string;
    stackSize: number;
    attackAll: boolean;
    attackReady: number;
    onChoose: (option: OptionView) => void;
    onToggleAutoPass: () => void;
    onToggleAutoPay: () => void;
    onToggleAttackAll: () => void;
}

/** What passing priority does now, in Arena's words: on to combat from the first main phase, resolve a spell, or next. */
function passWording(pass: OptionView, myTurn: boolean, phase: string, stackSize: number): string {
    if (stackSize > 0 || /resolve/i.test(pass.label)) return 'Resolve';
    if (!myTurn) return 'Pass';
    return phase === 'MAIN1' ? 'Combat' : 'Next';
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

/**
 * Arena's action dock: one big answer for the decision at hand, the other offered answers beside it, and the table's
 * own switches in a small gear menu. Only the prompt's plain answers appear here; a card's actions sit on the card.
 */
export const ActionDock: React.FC<ActionDockProps> = ({
    prompt,
    options,
    heading,
    busy,
    autoPass,
    autoPayMana,
    fullControlOn,
    fullControlOption,
    passTurnOption,
    myTurn,
    phase,
    stackSize,
    attackAll,
    attackReady,
    onChoose,
    onToggleAutoPass,
    onToggleAutoPay,
    onToggleAttackAll,
}) => {
    const pass = prompt.kind === 'priority' ? options.find((option) => option.kind === 'pass') : undefined;
    const primary = pass ?? doneAnswer(options) ?? options.find((option) => option.kind === 'confirm') ?? null;
    const secondary = options.filter((option) => option !== primary);
    const passLabel = pass ? passWording(pass, myTurn, phase, stackSize) : undefined;
    // Gold on your own turn, a dark plate when answering the opponent or a spell.
    const turnTone = myTurn && stackSize === 0 ? 'mine' : 'theirs';
    const HeadingIcon = heading?.tone === 'attack' ? Swords : Shield;

    return (
        <div
            className="fixed right-2 bottom-2 z-30 flex w-fit max-w-[min(17rem,calc(100vw-1rem))] flex-col items-stretch gap-1.5 max-sm:w-[136px] sm:right-5 sm:bottom-5 sm:gap-2"
            data-kind={prompt.kind}
        >
            {heading && (
                <div className="arena-dock-head" data-tone={heading.tone} role="status">
                    <HeadingIcon className="arena-dock-head-icon" aria-hidden="true" />
                    <div className="min-w-0">
                        <strong>{heading.title}</strong>
                        <span>{heading.detail}</span>
                    </div>
                </div>
            )}

            {pass && (
                <OptionButton
                    option={pass}
                    emphasis="primary"
                    busy={busy}
                    label={passLabel}
                    title={`${passLabel} (Space)`}
                    turn={turnTone}
                    className="arena-pill w-full"
                    onClick={() => onChoose(pass)}
                />
            )}

            {!pass && primary && (
                <OptionButton
                    option={primary}
                    emphasis="primary"
                    busy={busy}
                    turn={turnTone}
                    className="arena-pill w-full"
                    onClick={() => onChoose(primary)}
                />
            )}

            {secondary.map((option) => (
                <OptionButton
                    key={option.id}
                    option={option}
                    emphasis="secondary"
                    busy={busy}
                    className="w-full"
                    onClick={() => onChoose(option)}
                />
            ))}

            {passTurnOption && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => onChoose(passTurnOption)}
                    title={`${passTurnOption.label} (Shift+Enter)`}
                    className="arena-pill-small"
                >
                    {myTurn ? 'End Turn' : 'Pass Turn'}
                </button>
            )}

            {prompt.kind === 'attackers' && attackReady > 1 && (
                <button
                    type="button"
                    onClick={onToggleAttackAll}
                    title="Declare every ready attacker, one after another"
                    data-tone="red"
                    className="arena-option arena-option-secondary w-full"
                >
                    <Swords className="arena-option-icon" aria-hidden="true" />
                    <span className="arena-option-text">
                        {attackAll ? 'Stop attacking' : `Attack with all (${attackReady})`}
                    </span>
                </button>
            )}

            <div className="arena-dock-foot">
                <button
                    type="button"
                    role="switch"
                    aria-checked={autoPass}
                    onClick={onToggleAutoPass}
                    title="Pass priority until something needs an answer (Enter)"
                    className="arena-pass-toggle"
                >
                    <span className="arena-pass-switch" aria-hidden="true" />
                    <span>Auto-pass</span>
                </button>
                <details className="arena-dock-settings">
                    <summary title="Dock settings" aria-label="Dock settings">
                        <Cog className="h-3.5 w-3.5" aria-hidden="true" />
                    </summary>
                    <div className="arena-dock-settings-panel">
                        {fullControlOption && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => onChoose(fullControlOption)}
                                data-on={fullControlOn ? '' : undefined}
                                className="arena-settings-toggle"
                            >
                                <Cog className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Full control</span>
                                <span className="arena-settings-state">{fullControlOn ? 'On' : 'Off'}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onToggleAutoPay}
                            data-on={autoPayMana ? '' : undefined}
                            className="arena-settings-toggle"
                        >
                            <Hand className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Auto-tap mana</span>
                            <span className="arena-settings-state">{autoPayMana ? 'On' : 'Off'}</span>
                        </button>
                        <p className="arena-settings-hint">Phase stops: click a step in the phase bar.</p>
                    </div>
                </details>
            </div>
        </div>
    );
};
