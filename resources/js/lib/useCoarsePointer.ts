import { useSyncExternalStore } from 'react';

const COARSE_POINTER = '(pointer: coarse)';

/** Whether the main pointer is a finger or a pen. A tap there is not a click, so the table asks twice before it plays a card. */
export function useCoarsePointer(): boolean {
    return useSyncExternalStore(
        (notify) => {
            const query = window.matchMedia(COARSE_POINTER);
            query.addEventListener('change', notify);
            return () => query.removeEventListener('change', notify);
        },
        () => window.matchMedia(COARSE_POINTER).matches,
        () => false,
    );
}
