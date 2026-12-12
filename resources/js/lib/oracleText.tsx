import React from 'react';
import { ManaPip } from '../components/ManaSymbols';

/** Oracle text with each {SYMBOL} drawn as a mana pip. Shared by the card and deck pages. */
export function renderOracleText(text: string): React.ReactNode {
    if (!text) return null;
    const parts = text.split(/(\{[^}]+\})/g);
    return parts.map((part, idx) => {
        if (part.startsWith('{') && part.endsWith('}')) {
            return (
                <span key={idx} className="inline-flex align-middle mx-0.5 -translate-y-[1px]">
                    <ManaPip symbol={part.slice(1, -1)} size="sm" />
                </span>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}
