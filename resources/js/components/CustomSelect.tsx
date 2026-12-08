import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
    value: string;
    label: string;
}

interface CustomSelectProps {
    value: string;
    options: SelectOption[];
    onChange: (value: string) => void;
    label?: string;
    prefix?: string;
    className?: string;
    disabled?: boolean;
    /** Shown when no option matches the value (a deck not chosen yet). */
    placeholder?: string;
    /** Tighter trigger for rows that hold several controls. */
    compact?: boolean;
}

/**
 * Custom styled dropdown matching ManaForge's dark obsidian + gold palette,
 * replacing native OS <select> menus.
 */
export const CustomSelect: React.FC<CustomSelectProps> = ({
    value,
    options,
    onChange,
    label,
    prefix,
    className = '',
    disabled = false,
    placeholder,
    compact = false,
}) => {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const selected = options.find((o) => o.value === value) ?? (placeholder ? undefined : options[0]);

    useEffect(() => {
        if (!open) return;
        const onClick = (e: MouseEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <div ref={rootRef} className={`relative ${className}`}>
            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={label}
                disabled={disabled}
                onClick={() => setOpen((o) => !o)}
                className={`flex w-full items-center justify-between gap-2 rounded-md border bg-void/90 text-left text-xs font-medium text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    compact ? 'px-2 py-1' : 'px-3 py-2'
                } ${open ? 'border-gold' : 'border-line hover:border-line-strong'}`}
            >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                    {prefix && <span className="text-ink-faint">{prefix}</span>}
                    <span className="truncate font-semibold text-ink">{selected?.label ?? placeholder ?? value}</span>
                </span>
                <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180 text-gold' : ''}`}
                />
            </button>

            {open && !disabled && (
                <ul
                    role="listbox"
                    className="absolute right-0 left-0 z-50 mt-1.5 max-h-60 min-w-[160px] overflow-y-auto rounded-md border border-line-strong bg-surface-1 p-1 shadow-2xl"
                >
                    {options.map((opt) => {
                        const isSelected = opt.value === value;
                        return (
                            <li key={opt.value} role="option" aria-selected={isSelected}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onChange(opt.value);
                                        setOpen(false);
                                    }}
                                    className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                                        isSelected
                                            ? 'bg-gold-dim font-semibold text-gold-soft'
                                            : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                                    }`}
                                >
                                    <span className="truncate">{opt.label}</span>
                                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-gold" />}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
};
