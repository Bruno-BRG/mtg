import React from 'react';
import { Cog, FastForward, Hand, Shield, Swords } from 'lucide-react';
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
    attackAll: boolean;
    attackReady: number;
    onChoose: (option: OptionView) => void;
    onToggleAutoPass: () => void;
    onToggleAutoPay: () => void;
    onToggleAttackAll: () => void;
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
    const passLabel = pass ? (/resolve/i.test(pass.label) ? 'Resolve' : 'Pass') : undefined;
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
                    title={pass.label}
                    className="w-full"
                    onClick={() => onChoose(pass)}
                />
            )}

            {!pass && primary && (
                <OptionButton
                    option={primary}
                    emphasis="primary"
                    busy={busy}
                    className="w-full"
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
                        onClick={onToggleAutoPass}
                        data-on={autoPass ? '' : undefined}
                        className="arena-settings-toggle"
                    >
                        <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Auto-pass</span>
                        <span className="arena-settings-state">{autoPass ? 'On' : 'Off'}</span>
                    </button>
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
    );
};
