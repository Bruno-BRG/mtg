import type { ReactNode } from 'react';
import { getAvatar } from '../lib/cosmetics';

// Line marks drawn on a 24 grid in the current text colour, so they sit in the same weight as the icon set.
const MARKS: Record<string, ReactNode> = {
    dragon: (
        <>
            <path d="M12 19 C7 17 4 13 3 6 C7 8 9 9 10 11 C9 7 10 4 12 3 C14 4 15 7 14 11 C15 9 17 8 21 6 C20 13 17 17 12 19 Z" />
            <path d="M12 19 V21" />
        </>
    ),
    lotus: (
        <>
            <path d="M12 19 C8 17 6 14 6 11 C8 12 10 12 12 10 C14 12 16 12 18 11 C18 14 16 17 12 19 Z" />
            <path d="M12 10 C11 8 11 6 12 4 C13 6 13 8 12 10 Z" />
            <path d="M12 10 C9 9 8 6 9 5 C10 7 11 8 12 10 Z" />
            <path d="M12 10 C15 9 16 6 15 5 C14 7 13 8 12 10 Z" />
        </>
    ),
    crown: (
        <>
            <path d="M4 18 L3 7 L8 11 L12 5 L16 11 L21 7 L20 18 Z" />
            <path d="M4 21 H20" />
        </>
    ),
    flame: <path d="M12 3 C13 7 17 9 17 14 A5 5 0 0 1 7 14 C7 11 9 10 9 8 C11 9 11 6 12 3 Z" />,
    crystal: (
        <>
            <path d="M7 4 H17 L21 9 L12 21 L3 9 Z" />
            <path d="M3 9 H21 M9 4 L12 9 L15 4 M12 9 V21" />
        </>
    ),
    skull: (
        <>
            <path d="M12 3 C7.5 3 5 6.5 5 10.5 C5 13.5 6.5 15 8 15.5 V19 H16 V15.5 C17.5 15 19 13.5 19 10.5 C19 6.5 16.5 3 12 3 Z" />
            <circle cx="9.5" cy="11" r="1.6" fill="currentColor" />
            <circle cx="14.5" cy="11" r="1.6" fill="currentColor" />
            <path d="M10 19 V21 M12 19 V21 M14 19 V21" />
        </>
    ),
    leaf: (
        <>
            <path d="M5 19 C5 10 10 5 19 5 C19 14 14 19 5 19 Z" />
            <path d="M5 19 L13 11" />
        </>
    ),
    bolt: <path d="M13 3 L5 14 H11 L10 21 L19 9 H13 Z" />,
    moon: <path d="M19 14 A8 8 0 1 1 10 5 A6.5 6.5 0 0 0 19 14 Z" />,
    sword: (
        <>
            <path d="M14 4 H20 V10 L9 21 L7 19 Z" />
            <path d="M5 13 L11 19" />
            <path d="M4 20 L7 17" />
        </>
    ),
};

export function AvatarMark({ id, className = '' }: { id?: string | null; className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            {MARKS[getAvatar(id).id]}
        </svg>
    );
}
