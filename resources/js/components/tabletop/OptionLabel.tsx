import React from 'react';
import { renderOracleWithSymbols } from '../ProxyCard';
import { serverText } from '../../lib/serverText';

const MAX_DETAIL = 54;

/** The words of an answer split into what it does (head) and the rules text behind it (detail), kept short. */
export function splitLabel(label: string): {
    head: string;
    detail: string | null;
    full: string;
} {
    const at = label.indexOf(' · ');
    if (at < 0) {
        return { head: label, detail: null, full: label };
    }
    let detail = label.slice(at + 3);
    // Reminder text follows the cost in brackets ("Cycling {U} ({U}, Discard this card: Draw a card.)"): the tooltip keeps it.
    const reminder = detail.indexOf(' (');
    if (reminder > 0) {
        detail = detail.slice(0, reminder);
    }
    if (detail.length > MAX_DETAIL) {
        detail = detail.slice(0, MAX_DETAIL - 1);
        // Never cut a mana symbol in half.
        const open = detail.lastIndexOf('{');
        if (open > detail.lastIndexOf('}')) {
            detail = detail.slice(0, open);
        }
        detail = `${detail.trimEnd()}…`;
    }
    return {
        head: label.slice(0, at),
        detail,
        full: label.replace(' · ', ' — '),
    };
}

/** An answer's label for a button: mana symbols drawn as pips, long rules text cut short, the whole text in the tooltip. */
export const OptionLabel: React.FC<{ label: string }> = ({ label }) => {
    const { head, detail, full } = splitLabel(serverText(label));
    return (
        <span
            className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center"
            title={full}
        >
            <span>{renderOracleWithSymbols(head)}</span>
            {detail && <span className="font-normal opacity-80">{renderOracleWithSymbols(detail)}</span>}
        </span>
    );
};
