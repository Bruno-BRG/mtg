import React from 'react';
import {
    ArrowDown,
    ArrowUp,
    Ban,
    Check,
    ChevronRight,
    Cog,
    Coins,
    Crosshair,
    Eye,
    FastForward,
    Hand,
    Hourglass,
    Layers,
    Play,
    RefreshCw,
    Shield,
    ShieldAlert,
    Skull,
    Sparkles,
    Swords,
    UserRound,
    Wand2,
    X,
    type LucideIcon,
} from 'lucide-react';
import type { OptionKind, OptionView } from '../../types/match';
import { OptionLabel } from './OptionLabel';

/** The colour family of an answer. The primary action is always gold; secondary answers take their kind's colour. */
export type OptionTone = 'gold' | 'red' | 'blue' | 'green' | 'grey' | 'arcane';

const TONES: Partial<Record<OptionKind, OptionTone>> = {
    pass: 'gold',
    pass_turn: 'grey',
    play_land: 'gold',
    cast: 'gold',
    activate: 'gold',
    target: 'blue',
    mode: 'blue',
    choose_card: 'blue',
    choose_player: 'blue',
    decline: 'grey',
    confirm: 'green',
    keep: 'green',
    mulligan: 'arcane',
    play_first: 'green',
    draw_first: 'blue',
    attack: 'red',
    no_attack: 'grey',
    attack_pile: 'red',
    block: 'blue',
    no_block: 'grey',
    block_pile: 'blue',
    auto_block: 'blue',
    top: 'blue',
    bottom: 'grey',
    graveyard: 'grey',
    auto_pay: 'gold',
    pay_pool: 'gold',
    tap_mana: 'gold',
    full_control: 'grey',
    set_stop: 'grey',
    other: 'grey',
};

const ICONS: Partial<Record<OptionKind, LucideIcon>> = {
    pass: FastForward,
    pass_turn: FastForward,
    play_land: Layers,
    cast: Sparkles,
    activate: Wand2,
    target: Crosshair,
    mode: ChevronRight,
    choose_card: Eye,
    choose_player: UserRound,
    decline: X,
    confirm: Check,
    keep: Check,
    mulligan: RefreshCw,
    play_first: Play,
    draw_first: Layers,
    attack: Swords,
    no_attack: Ban,
    attack_pile: Swords,
    block: Shield,
    no_block: ShieldAlert,
    block_pile: Shield,
    auto_block: Wand2,
    top: ArrowUp,
    bottom: ArrowDown,
    graveyard: Skull,
    auto_pay: Wand2,
    pay_pool: Coins,
    tap_mana: Hand,
    full_control: Cog,
    set_stop: Hourglass,
    other: ChevronRight,
};

export function optionTone(kind: OptionKind): OptionTone {
    return TONES[kind] ?? 'grey';
}

export function optionIcon(kind: OptionKind): LucideIcon | undefined {
    return ICONS[kind];
}

interface OptionButtonProps {
    option: OptionView;
    /** primary is the one big gold answer; secondary keeps its kind's colour and icon. */
    emphasis?: 'primary' | 'secondary';
    busy: boolean;
    /** The answer's short label, when the engine's wording is too long for the button. */
    label?: React.ReactNode;
    title?: string;
    /** Whose turn the answer moves on: the dock's main button is gold leaf on yours, a dark plate on the opponent's. */
    turn?: 'mine' | 'theirs';
    className?: string;
    onClick: () => void;
}

/** One engine answer as a button. The browser only sends the option back; it never decides legality. */
export const OptionButton: React.FC<OptionButtonProps> = ({
    option,
    emphasis = 'secondary',
    busy,
    label,
    title,
    turn,
    className = '',
    onClick,
}) => {
    const Icon = optionIcon(option.kind);
    return (
        <button
            type="button"
            disabled={busy}
            onClick={onClick}
            title={title ?? option.label}
            data-kind={option.kind}
            data-tone={optionTone(option.kind)}
            data-turn={turn}
            className={`arena-option ${
                emphasis === 'primary' ? 'arena-option-primary' : 'arena-option-secondary'
            } ${className}`}
        >
            {Icon && <Icon className="arena-option-icon" aria-hidden="true" />}
            <span className="arena-option-text">{label ?? <OptionLabel label={option.label} />}</span>
        </button>
    );
};
